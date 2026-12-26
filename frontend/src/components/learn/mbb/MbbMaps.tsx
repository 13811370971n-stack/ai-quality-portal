'use client';

import { useEffect, useMemo, useState } from 'react';
import type { MapEntry, MapsData, TreeNode } from './types';
import { bankPaperHref, Chip, ErrorBox, Loading, PracticeLink, SearchInput, SectionTitle, useJson } from './shared';

type Props = { requestedId?: string | null };
type LangMode = 'bi' | 'zh' | 'en';
type ImgIndex = Record<string, { label: string; book: string; modes: Partial<Record<LangMode, { file: string; w: number; h: number }>> }>;

const norm = (s: string) => s.replace(/\s|·|\(|\)|（|）/g, '').toLowerCase();
const LANG_LABEL: Record<LangMode, string> = { bi: '中英双语', zh: '中文', en: 'English' };

function countHits(node: TreeNode, q: string): number {
  let n = node.t.toLowerCase().includes(q) ? 1 : 0;
  for (const c of node.c || []) n += countHits(c, q);
  return n;
}

function expandHits(node: TreeNode, path: string, q: string, set: Set<string>) {
  const kids = node.c || [];
  if (!kids.length) return;
  if (node.t.toLowerCase().includes(q) || kids.some((c) => countHits(c, q) > 0)) {
    set.add(path);
    kids.forEach((c, i) => expandHits(c, `${path}-${i}`, q, set));
  }
}

function initialExpanded(tree: TreeNode): Set<string> {
  const set = new Set<string>(['0']);
  (tree.c || []).forEach((_, i) => set.add(`0-${i}`));
  return set;
}

function findPath(node: TreeNode, target: string, path: string): string | null {
  const t = norm(node.t), needle = norm(target);
  if (t.includes(needle) || needle.includes(t)) return path;
  for (let i = 0; i < (node.c || []).length; i++) {
    const found = findPath(node.c![i], target, `${path}-${i}`);
    if (found) return found;
  }
  return null;
}

function Highlight({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>;
  const i = text.toLowerCase().indexOf(q);
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="bg-mckinsey-gold/40 text-mckinsey-navy rounded px-0.5">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

function TreeView({
  tree, q, expanded, toggle, depth = 0, path = '0', branchIdx,
}: {
  tree: TreeNode; q: string; expanded: Set<string>; toggle: (p: string) => void;
  depth?: number; path?: string; branchIdx?: number;
}) {
  const kids = tree.c || [];
  const open = expanded.has(path);
  const isBranch = depth === 1;
  return (
    <div id={isBranch ? `mbb-branch-${branchIdx}` : undefined} className={depth > 0 ? 'mt-1.5' : ''}>
      <div
        onClick={() => kids.length && toggle(path)}
        className={`flex items-start gap-2 rounded-md px-2 py-1.5 ${
          kids.length ? 'cursor-pointer hover:bg-mckinsey-light' : ''
        } ${
          depth === 0
            ? 'text-base font-semibold text-mckinsey-navy bg-mckinsey-light'
            : depth === 1
            ? 'text-sm font-medium text-mckinsey-navy'
            : depth === 2
            ? 'text-[13px] text-mckinsey-navy/85'
            : 'text-xs text-mckinsey-muted'
        }`}
      >
        {kids.length > 0 ? (
          <span className="text-mckinsey-teal w-3 shrink-0 select-none">{open ? '▾' : '▸'}</span>
        ) : (
          <span className="w-3 shrink-0 text-mckinsey-border">·</span>
        )}
        <span className="leading-relaxed"><Highlight text={tree.t} q={q} /></span>
      </div>
      {open && kids.length > 0 && (
        <div className="ml-4 pl-3 border-l border-mckinsey-border">
          {kids.map((c, i) => (
            <TreeView
              key={`${path}-${i}`}
              tree={c}
              q={q}
              expanded={expanded}
              toggle={toggle}
              depth={depth + 1}
              path={`${path}-${i}`}
              branchIdx={isBranch ? undefined : i}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function MbbMaps({ requestedId }: Props) {
  const { data, error, loading } = useJson<MapsData>('/mbb/maps-all.json');
  const { data: imgIndex } = useJson<ImgIndex>('/mbb/img-index.json');
  const [book, setBook] = useState<'ALL' | 'L02' | 'L01'>('ALL');
  const [series, setSeries] = useState<'ALL' | 'macro' | 'section' | 'chapter'>('ALL');
  const [lang, setLang] = useState<LangMode>('bi');
  const [view, setView] = useState<'image' | 'text'>('image');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [lightbox, setLightbox] = useState(false);

  const maps = useMemo(() => data?.maps || [], [data]);

  const filtered = useMemo(() => {
    const term = norm(q.trim());
    return maps.filter((e) => {
      if (book !== 'ALL' && e.book !== book) return false;
      if (series !== 'ALL' && e.series !== series) return false;
      if (!term) return true;
      const tree = e.zh?.tree || e.en?.tree;
      return !!tree && countHits(tree, term) > 0;
    });
  }, [maps, book, series, q]);

  useEffect(() => {
    if (!filtered.length) { setSelected(null); return; }
    if (requestedId && filtered.some((e) => e.id === requestedId)) {
      setSelected(requestedId);
      return;
    }
    setSelected((cur) => (cur && filtered.some((e) => e.id === cur) ? cur : filtered[0].id));
  }, [filtered, requestedId]);

  const entry = maps.find((e) => e.id === selected) || null;
  const textLang: 'zh' | 'en' = lang === 'en' ? 'en' : 'zh';
  const textData = entry ? (entry[textLang] || entry.zh || entry.en) : null;

  // 图片模式回退：双语 → 中文 → 英文
  const imgInfo = useMemo(() => {
    if (!entry || !imgIndex) return null;
    const modes = imgIndex[entry.id]?.modes;
    if (!modes) return null;
    const order: LangMode[] = [lang, 'bi', 'zh', 'en'];
    for (const m of order) if (modes[m]) return { mode: m, ...modes[m]! };
    return null;
  }, [entry, imgIndex, lang]);

  useEffect(() => {
    if (!textData) { setExpanded(new Set()); return; }
    const term = norm(q.trim());
    const set = term ? new Set<string>() : initialExpanded(textData.tree);
    if (term) expandHits(textData.tree, '0', term, set);
    setExpanded(set);
  }, [entry?.id, textLang, q]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setLightbox(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox]);

  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox msg={error || '无数据'} />;

  const toggle = (p: string) => setExpanded((prev) => {
    const next = new Set(prev);
    if (next.has(p)) next.delete(p); else next.add(p);
    return next;
  });

  const locate = (branch: string) => {
    if (!textData) return;
    const path = findPath(textData.tree, branch, '0');
    if (!path) return;
    setView('text');
    setExpanded((prev) => {
      const next = new Set(prev);
      let p = path;
      next.add(p);
      while (p.includes('-')) { p = p.slice(0, p.lastIndexOf('-')); next.add(p); }
      return next;
    });
    setTimeout(() => document.getElementById(`mbb-branch-${path.split('-')[1]}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
  };

  const counts = {
    all: maps.length,
    l02: maps.filter((e) => e.book === 'L02').length,
    l01: maps.filter((e) => e.book === 'L01').length,
    macro: maps.filter((e) => e.series === 'macro').length,
    section: maps.filter((e) => e.series === 'section').length,
    chapter: maps.filter((e) => e.series === 'chapter').length,
  };

  return (
    <div>
      <SectionTitle
        title="思维导图馆"
        sub={`三层导图体系：宏观 ${counts.macro} 张 · 分节 S1–S7 ${counts.section} 张 · 单章 ${counts.chapter} 张；共 ${data.meta.files} 个 xmind 文件、${data.meta.nodes} 个节点。图片版支持中英双语（英文在上、中文在下）/ 中文 / English 切换。`}
        right={
          <div className="flex flex-wrap items-center gap-2">
            {(['bi', 'zh', 'en'] as const).map((l) => (
              <Chip key={l} active={lang === l} onClick={() => setLang(l)}>{LANG_LABEL[l]}</Chip>
            ))}
          </div>
        }
      />

      <div className="grid lg:grid-cols-[minmax(280px,360px)_1fr] gap-5">
        {/* 左：筛选与导图列表 */}
        <div className="bg-white rounded-xl border border-mckinsey-border p-4">
          <SearchInput value={q} onChange={setQ} placeholder="搜索导图节点（如 Hoshin、EVM、Kappa…）" />
          <div className="flex flex-wrap gap-2 mt-3">
            {([['ALL', '全部'], ['L02', 'L02 备考书'], ['L01', 'L01 官方手册']] as const).map(([k, label]) => (
              <Chip key={k} active={book === k} onClick={() => setBook(k)} count={counts[k === 'ALL' ? 'all' : k.toLowerCase() as 'l02' | 'l01']}>{label}</Chip>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 mt-2">
            {([['ALL', '全部层级'], ['macro', '宏观'], ['section', '分节'], ['chapter', '单章']] as const).map(([k, label]) => (
              <Chip key={k} active={series === k} onClick={() => setSeries(k)}>
                {label}{k !== 'ALL' && <span className="ml-1 opacity-70">{counts[k]}</span>}
              </Chip>
            ))}
          </div>
          <div className="text-xs text-mckinsey-muted mt-3 mb-2">共 {filtered.length} 张导图</div>
          <div className="max-h-[68vh] overflow-y-auto space-y-2 pr-1">
            {filtered.map((e) => {
              const active = e.id === selected;
              return (
                <button
                  key={e.id}
                  onClick={() => setSelected(e.id)}
                  className={`w-full text-left rounded-lg border px-3 py-2.5 transition ${
                    active ? 'border-mckinsey-teal bg-mckinsey-teal/5' : 'border-mckinsey-border hover:border-mckinsey-teal/60'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                      e.book === 'L02' ? 'bg-mckinsey-teal/10 text-mckinsey-teal' : 'bg-mckinsey-gold/15 text-amber-700'
                    }`}>{e.book}</span>
                    <span className="text-[10px] text-mckinsey-muted">
                      {e.series === 'macro' ? '宏观' : e.series === 'section' ? `S${e.num}` : `Ch${e.num}`}
                    </span>
                    <span className="text-[10px] text-mckinsey-muted ml-auto">{e.nodes} 节点</span>
                  </div>
                  <div className="text-sm text-mckinsey-navy leading-snug">{e.label}</div>
                  {e.points && <div className="text-[11px] text-mckinsey-muted mt-1 truncate">{e.points.kw}</div>}
                </button>
              );
            })}
            {!filtered.length && <div className="py-10 text-center text-sm text-mckinsey-muted">没有匹配的导图</div>}
          </div>
        </div>

        {/* 右：导图详情（默认图片） */}
        <div className="bg-white rounded-xl border border-mckinsey-border p-5 min-w-0">
          {!entry ? (
            <div className="py-20 text-center text-sm text-mckinsey-muted">选择左侧导图查看</div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-mckinsey-border">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-mckinsey-navy text-white">{entry.id}</span>
                    <span className="text-xs text-mckinsey-muted">
                      {view === 'image' ? `图片版 · ${LANG_LABEL[imgInfo?.mode || lang]}` : `文本大纲 · ${textLang === 'zh' ? '中文' : 'English'}`}
                    </span>
                    {imgInfo && imgInfo.mode !== lang && view === 'image' &&
                      <span className="text-xs text-amber-600">暂无{LANG_LABEL[lang]}图片，已自动切换</span>}
                  </div>
                  <h3 className="text-lg font-semibold text-mckinsey-navy leading-snug">{entry.label}</h3>
                  <div className="text-xs text-mckinsey-muted mt-1">
                    {entry.nodes} 节点 · {entry.leaves} 个要点 · {entry.book === 'L02' ? 'L02 备考书' : 'L01 官方手册'}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Chip active={view === 'image'} onClick={() => setView('image')}>图片视图</Chip>
                  <Chip active={view === 'text'} onClick={() => setView('text')}>文本大纲</Chip>
                  {imgInfo && (
                    <a href={`/mbb/img/${imgInfo.file}`} download={imgInfo.file}
                       className="text-xs px-3 py-1.5 rounded-lg bg-mckinsey-teal text-white hover:bg-mckinsey-teal/90">下载图片</a>
                  )}
                  {entry.book === 'L02' && entry.series === 'chapter' && entry.num >= 1 && entry.num <= 26 && (
                    <PracticeLink ch={`Ch${entry.num}`}
                      className="text-xs px-3 py-1.5 rounded-lg bg-mckinsey-navy text-white hover:bg-mckinsey-navy/90">练本章题 →</PracticeLink>
                  )}
                  {entry.book === 'L01' && (
                    <>
                      <a href={bankPaperHref('SIM')} target="_blank" rel="noopener noreferrer"
                        className="text-xs px-3 py-1.5 rounded-lg bg-mckinsey-navy text-white hover:bg-mckinsey-navy/90">练 L01 模拟卷 →</a>
                      <a href={bankPaperHref('PRA')} target="_blank" rel="noopener noreferrer"
                        className="text-xs px-3 py-1.5 rounded-lg border border-mckinsey-navy/30 text-mckinsey-navy hover:bg-mckinsey-navy/5">练 L01 练习卷 →</a>
                    </>
                  )}
                  {(entry.zh || entry.en) && (
                    <a href={`/mbb/maps/${(entry.zh || entry.en)!.file}`} download={(entry.zh || entry.en)!.src}
                       className="text-xs px-3 py-1.5 rounded-lg border border-mckinsey-border text-mckinsey-muted hover:border-mckinsey-teal">下载 .xmind</a>
                  )}
                </div>
              </div>

              {(entry.points || entry.bok.length > 0) && (
                <div className="py-3 border-b border-mckinsey-border space-y-2">
                  {entry.points && (
                    <>
                      <div className="text-xs text-mckinsey-muted">高频考点：{entry.points.kw}</div>
                      <div className="flex flex-wrap gap-1.5">
                        {entry.points.branches.map((b, i) => (
                          <button key={i} onClick={() => locate(b)}
                            className="text-[11px] px-2 py-1 rounded-full border border-mckinsey-gold/50 bg-mckinsey-gold/5 text-amber-800 hover:bg-mckinsey-gold/15">
                            {b} ↗
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  {entry.bok.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-mckinsey-muted">BOK：</span>
                      {entry.bok.map((b) => <span key={b} className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-mckinsey-light text-mckinsey-steel">{b}</span>)}
                    </div>
                  )}
                </div>
              )}

              {view === 'image' ? (
                <div className="py-4">
                  {imgInfo ? (
                    <>
                      <div className="text-xs text-mckinsey-muted mb-2">点击图片可放大查看 · 原图 {imgInfo.w} × {imgInfo.h} px</div>
                      <button type="button" onClick={() => setLightbox(true)} className="block w-full text-left" title="点击放大">
                        <img src={`/mbb/img/${imgInfo.file}`} alt={`${entry.label} · ${LANG_LABEL[imgInfo.mode]}`}
                             className="w-full h-auto rounded-lg border border-mckinsey-border bg-white" />
                      </button>
                    </>
                  ) : (
                    <div className="py-16 text-center text-sm text-mckinsey-muted">该导图尚未生成图片，请切换到「文本大纲」查看</div>
                  )}
                </div>
              ) : (
                <div className="py-4 max-h-[62vh] overflow-y-auto pr-1">
                  {textData ? (
                    <>
                      <div className="flex gap-2 mb-3">
                        <button onClick={() => setExpanded(new Set())} className="text-xs px-3 py-1.5 rounded-lg border border-mckinsey-border text-mckinsey-muted hover:border-mckinsey-teal">全部折叠</button>
                        <button onClick={() => {
                          const set = new Set<string>();
                          const walk = (n: TreeNode, p: string) => {
                            if (n.c?.length) { set.add(p); n.c.forEach((c, i) => walk(c, `${p}-${i}`)); }
                          };
                          walk(textData.tree, '0');
                          setExpanded(set);
                        }} className="text-xs px-3 py-1.5 rounded-lg border border-mckinsey-border text-mckinsey-muted hover:border-mckinsey-teal">全部展开</button>
                      </div>
                      <TreeView tree={textData.tree} q={norm(q.trim())} expanded={expanded} toggle={toggle} />
                    </>
                  ) : <div className="py-10 text-center text-sm text-mckinsey-muted">无文本大纲</div>}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <p className="text-xs text-mckinsey-muted mt-5 leading-relaxed">
        导图图片由读书助手依据教材结构与 BOK 整理，中英双语版按同一骨架制作（英文在上、中文在下），可在「中英双语 / 中文 / English」间切换，也可下载高清图片或 .xmind 源文件。
      </p>

      {lightbox && imgInfo && entry && (
        <div className="fixed inset-0 z-50 bg-mckinsey-navy/80 overflow-auto p-4 md:p-8" onClick={() => setLightbox(false)}>
          <div className="max-w-5xl mx-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-white">{entry.label} · {LANG_LABEL[imgInfo.mode]}（点击空白处或按 Esc 关闭）</span>
              <div className="flex gap-2">
                <a href={`/mbb/img/${imgInfo.file}`} download={imgInfo.file}
                   className="text-xs px-3 py-1.5 rounded-lg bg-mckinsey-teal text-white">下载图片</a>
                <button onClick={() => setLightbox(false)} className="text-xs px-3 py-1.5 rounded-lg bg-white/20 text-white hover:bg-white/30">关闭</button>
              </div>
            </div>
            <img src={`/mbb/img/${imgInfo.file}`} alt={entry.label} className="w-full h-auto rounded-lg bg-white" />
          </div>
        </div>
      )}
    </div>
  );
}
