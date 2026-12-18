import Head from 'next/head';
import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';

// 供应商 8D 审核（移植自 RCA Coach）。
// 服务端（backend/app/services/supplier8d.py）返回完整结果：模型的逐条判断，以及由此算出的
// 结论 / 计数 / 颜色 / 要求函。本页只负责展示，从不重新计数，所以结论和评分卡不会对不上。

type St = 'ok' | 'part' | 'no';
interface Crit { id: string; level: 'MUST' | 'SHOULD'; label: string; status: St; evidence: string; pages: string; ask: string }
interface Phase { phase: string; name: string; status: St; met: number; applicable: number; must_open: number; criteria: Crit[]; red_flags: { text: string; pages: string }[] }
interface KeyItem { id: string; phase: string; label: string; text: string; pages: string }
interface Result {
  file: { name: string; type: string; pages: number; chars: number; images: number };
  facts: Record<string, string> & { response_days: number | null };
  summary: string;
  verdict: { code: 'RETURN' | 'CONDITIONAL' | 'ACCEPT'; label: string; why: string };
  counts: { must_total: number; must_met: number; must_no: number; must_part: number; should_total: number; should_met: number };
  phases: Phase[];
  asks: { phase: string; id: string; label: string; ask: string }[];
  letter: string;
  key_info: KeyItem[];
  pages: { n: number; text: string }[];
  source?: string;
}

const ICON: Record<St, string> = { ok: '✅', part: '⚠️', no: '❌' };
const BG: Record<St, string> = { ok: 'bg-[#0F9D58]', part: 'bg-[#E8A317]', no: 'bg-[#D93025]' };
const VERDICT_BG = { RETURN: 'bg-[#D93025]', CONDITIONAL: 'bg-[#E8A317]', ACCEPT: 'bg-[#0F9D58]' };
const GROUP: Record<string, string> = {
  D2: 'D2 问题描述', D3: 'D3 围堵', D4: 'D4 根本原因', D5: 'D5 纠正措施', D6: 'D6 效果验证', D7: 'D7 预防再发',
};

export default function Supplier8dPage() {
  const { token } = useAuth();
  const [mode, setMode] = useState<'file' | 'text'>('file');
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'score' | 'letter' | 'source'>('score');
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState('');
  const [drag, setDrag] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const show = (r: Result) => {
    setResult(r); setTab('score');
    setOpen(new Set(r.phases.filter(p => p.status !== 'ok').map(p => p.phase)));
    setChecked(new Set(r.key_info.map(k => k.id)));
  };

  const loadDemo = async () => {
    setError(''); setBusy(true);
    try {
      const r = await fetch('/api/v1/ai/supplier-8d/demo');
      const d = await r.json();
      if (!r.ok || d.error) setError(d.error || `HTTP ${r.status}`); else show(d);
    } catch (e) { setError(String(e)); }
    setBusy(false);
  };

  const pick = (f?: File | null) => { if (f) { setFile(f); setError(''); } };

  const canRun = !!token && !busy && (mode === 'file' ? !!file : text.trim().length >= 200);

  const runReview = async () => {
    if (!canRun) return;
    setBusy(true); setError('');
    const fd = new FormData();
    if (mode === 'file' && file) fd.append('file', file); else fd.append('text', text);
    try {
      const r = await fetch('/api/v1/ai/supplier-8d/review', {
        method: 'POST', body: fd, headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const d = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
      if (r.status === 401) setError('登录已过期，请重新登录。');
      else if (!r.ok || d.error) setError(d.error || d.detail || `HTTP ${r.status}`);
      else show(d);
    } catch (e) { setError(String(e)); }
    setBusy(false);
  };

  const goPhase = (ph: string) => {
    setTab('score'); setOpen(prev => new Set(prev).add(ph));
    setTimeout(() => document.getElementById(`sup-${ph}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };
  const goPage = (pages: string) => {
    const n = (pages.match(/\d+/) || [])[0];
    if (!n) return;
    setTab('source');
    setTimeout(() => document.getElementById(`sup-page-${n}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  const groups = useMemo(() => {
    const g: Record<string, KeyItem[]> = {};
    result?.key_info.forEach(k => { (g[k.phase] ||= []).push(k); });
    return Object.entries(g).sort(([a], [b]) => a.localeCompare(b));
  }, [result]);

  const copy = (what: string, s: string) => {
    navigator.clipboard?.writeText(s).then(() => { setCopied(what); setTimeout(() => setCopied(''), 1500); });
  };
  const keyInfoText = () => {
    if (!result) return '';
    const src = [result.facts.supplier, result.facts.report_no, result.facts.revision].filter(Boolean).join(' ');
    return result.key_info.filter(k => checked.has(k.id))
      .map(k => `[${k.phase}] ${k.label ? k.label + '：' : ''}${k.text}（来源：供应商 8D ${src}${k.pages ? ' ' + k.pages : ''}）`)
      .join('\n');
  };

  const f = result?.facts;
  const c = result?.counts;
  const PageRef = ({ p }: { p: string }) => p
    ? <button onClick={() => goPage(p)} className="text-mckinsey-teal font-semibold mr-1.5 hover:underline" title="查看原文">{p}</button>
    : <span className="text-mckinsey-muted mr-1.5">—</span>;

  return (
    <>
      <Head><title>供应商 8D 审核 - AI Quality Portal</title></Head>
      <div className="pt-16" data-supplier8d>
        <div className="bg-mckinsey-light border-b border-mckinsey-border px-6 lg:px-16 py-3">
          <div className="max-w-7xl mx-auto flex items-center gap-2 text-sm">
            <Link href="/tools" className="text-mckinsey-muted hover:text-mckinsey-navy">AI工具集</Link>
            <span className="text-mckinsey-muted">/</span>
            <span className="text-mckinsey-navy font-medium">供应商 8D 审核</span>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-6 lg:px-16 py-6">
          <h1 className="text-2xl font-bold text-mckinsey-navy">🔎 供应商 8D 审核</h1>
          <p className="text-sm text-mckinsey-muted mt-1 mb-5">
            按 D1–D8 共 36 条准则（18 条 MUST / 18 条 SHOULD）逐条评审供应商 8D 报告。AI 只判断每一条并给出页码；
            结论、计数和补充要求函由规则算出。只读文字，报告中的图片不读取。
          </p>

          {/* ① 输入 */}
          <div className="card p-5">
            <div className="flex items-center gap-2 mb-4">
              {(['file', 'text'] as const).map(m => (
                <button key={m} onClick={() => setMode(m)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${mode === m ? 'bg-mckinsey-navy text-white border-mckinsey-navy' : 'border-mckinsey-border text-mckinsey-muted hover:bg-mckinsey-light'}`}>
                  {m === 'file' ? '上传文件' : '粘贴文本'}
                </button>
              ))}
              <button onClick={loadDemo} disabled={busy} data-demo
                className="ml-auto px-3 py-1.5 text-xs font-medium rounded-lg border border-mckinsey-teal text-mckinsey-teal hover:bg-mckinsey-teal/5 disabled:opacity-40">
                查看示例评审
              </button>
            </div>

            {mode === 'file' ? (
              <div onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
                onDrop={e => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
                onClick={() => inputRef.current?.click()}
                className={`cursor-pointer flex items-center gap-4 border-2 border-dashed rounded-xl px-5 py-4 transition ${drag ? 'border-mckinsey-teal bg-mckinsey-teal/5' : 'border-mckinsey-border hover:border-mckinsey-teal/50'}`}>
                <span className="text-3xl" aria-hidden>📄</span>
                <div className="min-w-0">
                  <div className="font-semibold text-sm truncate">{file ? file.name : '拖入供应商 8D 报告，或点击选择文件'}</div>
                  <div className="text-xs text-mckinsey-muted">
                    {file ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : 'PDF · PPTX · DOCX · XLSX · TXT，最大 25 MB'}
                  </div>
                </div>
                <input ref={inputRef} type="file" accept=".pdf,.pptx,.docx,.xlsx,.xls,.txt,.md" className="hidden"
                  aria-label="选择文件" onChange={e => pick(e.target.files?.[0])} />
              </div>
            ) : (
              <textarea value={text} onChange={e => setText(e.target.value)} rows={8}
                placeholder="把供应商 8D 报告的文字粘贴到这里（至少 200 字）"
                className="w-full px-3 py-2.5 rounded-lg border border-mckinsey-border text-sm focus:outline-none focus:ring-2 focus:ring-mckinsey-teal/20 resize-y" />
            )}

            <div className="flex items-center gap-3 mt-4">
              <button onClick={runReview} disabled={!canRun} data-run
                className="px-5 py-2.5 rounded-xl bg-mckinsey-navy text-white text-sm font-semibold disabled:opacity-40 hover:bg-mckinsey-blue transition-colors">
                {busy ? '评审中…' : '▶ 开始评审'}
              </button>
              {!token && <span className="text-xs text-mckinsey-muted">
                评审自己的报告需要 <Link href="/login" className="text-mckinsey-teal hover:underline">登录</Link>；示例评审无需登录。
              </span>}
              {token && mode === 'text' && text.trim().length > 0 && text.trim().length < 200 &&
                <span className="text-xs text-mckinsey-muted">还需 {200 - text.trim().length} 字</span>}
            </div>
          </div>

          {busy && <div className="mt-4 px-4 py-3 rounded-xl bg-mckinsey-teal/5 border border-mckinsey-teal/30 text-sm text-mckinsey-navy">
            ⏳ 正在按 D1–D8 准则逐条评审，通常需要 1–3 分钟，请不要关闭页面…</div>}
          {error && <div role="alert" className="mt-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">⚠️ {error}</div>}
          {!result && !busy && !error && <div className="mt-6 card p-8 text-center text-sm text-mckinsey-muted">
            评审后这里会显示：结论、D1–D8 评分卡、给供应商的补充要求函，以及可带入我方 8D 的关键信息。</div>}

          {result && f && c && <>
            {result.source === 'demo' && <div className="mt-5 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              这是示例评审：供应商、人名和编号均为虚构。</div>}

            {/* ② 结论 + 关键事实 */}
            <div className="mt-5 grid gap-5 lg:grid-cols-[270px_1fr]">
              <div className={`rounded-2xl p-5 text-white ${VERDICT_BG[result.verdict.code]}`} data-verdict={result.verdict.code}>
                <div className="text-xs tracking-widest opacity-85">结论</div>
                <div className="text-2xl font-extrabold my-1.5 leading-tight">{result.verdict.label}</div>
                <div className="text-sm leading-snug">{result.verdict.why}</div>
                {result.summary && <div className="text-sm leading-snug mt-2 opacity-95">{result.summary}</div>}
                <div className="text-[11px] mt-3 opacity-75">规则：任一 MUST 未满足 → 退回；只有部分满足或 SHOULD 缺口 → 有条件接受</div>
              </div>
              <div className="card p-5">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-x-5 gap-y-3 text-sm">
                  {([
                    ['供应商', f.supplier],
                    ['零件', f.part],
                    ['报告', [f.report_no, f.revision && `版本 ${f.revision}`].filter(Boolean).join(' · ')],
                    ['缺陷', f.defect],
                    ['反馈 → 回复', [f.feedback_date || '?', f.reply_date || '?'].join(' → ')],
                    ['响应时间', f.response_days != null ? `${f.response_days} 天` : '—'],
                    ['风险数量', [f.population_at_risk, f.lots && `（批次 ${f.lots}）`].filter(Boolean).join(' ')],
                    ['准则满足', `MUST ${c.must_met}/${c.must_total} · SHOULD ${c.should_met}/${c.should_total}`],
                  ] as [string, string][]).map(([k, v], i) => (
                    <div key={k}><span className="block text-[11.5px] text-mckinsey-muted">{k}</span>
                      <span className={i === 5 && (f.response_days ?? 0) > 60 ? 'text-[#D93025] font-semibold' : ''}>{v || '—'}</span></div>
                  ))}
                </div>
                <div className="grid grid-cols-4 md:grid-cols-8 gap-2 mt-4">
                  {result.phases.map(p => (
                    <button key={p.phase} onClick={() => goPhase(p.phase)} data-tile={p.phase} data-status={p.status}
                      className={`rounded-xl px-2.5 py-2 text-left text-white text-xs hover:brightness-110 transition ${BG[p.status]}`}>
                      <b className="block text-base">{p.phase}</b>{p.name} · {p.met}/{p.applicable}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-4 mt-2 text-xs text-mckinsey-muted">
                  <span><i className={`inline-block w-2.5 h-2.5 rounded-full mr-1 ${BG.ok}`} />MUST 全部满足</span>
                  <span><i className={`inline-block w-2.5 h-2.5 rounded-full mr-1 ${BG.part}`} />MUST 部分满足</span>
                  <span><i className={`inline-block w-2.5 h-2.5 rounded-full mr-1 ${BG.no}`} />有 MUST 未满足</span>
                  <span>n/m = 满足 / 准则数 · 点击跳转</span>
                </div>
                {result.file.images > 0 && <div className="mt-3 text-xs text-amber-800">
                  🖼 报告中有 {result.file.images} 张图片未读取，图片里的证据不计入评审。</div>}
              </div>
            </div>

            {/* ③ 标签页 */}
            <div role="tablist" className="flex gap-1.5 mt-6 mb-3 border-b border-mckinsey-border">
              {([['score', '评分卡', null], ['letter', '给供应商的要求', result.asks.length], ['source', '原文', result.pages.length]] as const).map(([id, label, n]) => (
                <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} data-tab={id}
                  className={`px-4 py-2.5 text-sm font-semibold border-b-[3px] -mb-px transition ${tab === id ? 'text-mckinsey-navy border-mckinsey-teal' : 'text-mckinsey-muted border-transparent hover:text-mckinsey-navy'}`}>
                  {label}{n != null && <span className="ml-1.5 bg-mckinsey-light rounded-full px-2 text-xs">{n}</span>}
                </button>
              ))}
            </div>

            <div className="flex flex-col xl:flex-row gap-5 items-start">
              <div className="flex-1 min-w-0 w-full">
                {tab === 'score' && result.phases.map(p => {
                  const isOpen = open.has(p.phase);
                  return (
                    <div key={p.phase} id={`sup-${p.phase}`} className="card p-0 mb-3 overflow-hidden scroll-mt-28" data-phase={p.phase}>
                      <button className="w-full flex items-center gap-3 px-5 py-3 text-left" aria-expanded={isOpen}
                        onClick={() => setOpen(prev => { const s = new Set(prev); if (s.has(p.phase)) s.delete(p.phase); else s.add(p.phase); return s; })}>
                        <span className={`min-w-[46px] text-center rounded-lg text-white font-bold py-1 ${BG[p.status]}`}>{p.phase}</span>
                        <span className="font-bold text-mckinsey-navy">{p.name}</span>
                        <span className="text-xs text-mckinsey-muted">{p.must_open ? `${p.must_open} 项 MUST 未闭环` : 'MUST 全部满足'}</span>
                        {p.red_flags.length > 0 && <span className="text-xs text-[#8c1d18]">🚩 {p.red_flags.length}</span>}
                        <span className="ml-auto text-xs text-mckinsey-muted">{p.met}/{p.applicable} 满足</span>
                        <span aria-hidden>{isOpen ? '▾' : '▸'}</span>
                      </button>
                      {isOpen && <>
                        {p.criteria.map(cr => (
                          <div key={cr.id} data-crit={cr.id} data-status={cr.status}
                            className="border-t border-mckinsey-border grid grid-cols-[28px_64px_1fr] gap-2.5 px-5 py-2.5 text-[13.5px]">
                            <div className="text-base text-center" aria-label={cr.status}>{ICON[cr.status]}</div>
                            <div className={`text-[10.5px] font-bold rounded px-1.5 py-0.5 h-fit text-center ${cr.level === 'MUST' ? 'bg-[#FDECEA] text-[#D93025]' : 'bg-[#EEF2F6] text-[#5f7387]'}`}>{cr.level}</div>
                            <div>
                              <b>{cr.id} {cr.label}</b>
                              <div className="mt-1 text-[12.5px] text-[#3c4a57] bg-mckinsey-light border-l-[3px] border-mckinsey-border px-2.5 py-1.5 rounded">
                                <PageRef p={cr.pages} />{cr.evidence}</div>
                              {cr.ask && <div className="mt-1 text-[12.5px] text-[#8a4b00]">↩ 要求供应商：{cr.ask}</div>}
                            </div>
                          </div>
                        ))}
                        {p.red_flags.map((r, i) => (
                          <div key={i} className="border-t border-mckinsey-border px-5 py-2.5 text-[13px] bg-[#FFF5F4] text-[#8c1d18]">
                            🚩 红旗：{r.text}{r.pages && <span className="ml-1.5"><PageRef p={r.pages} /></span>}</div>
                        ))}
                      </>}
                    </div>
                  );
                })}

                {tab === 'letter' && <div className="card p-5">
                  <div className="flex items-center mb-3">
                    <span className="text-sm text-mckinsey-muted">{result.asks.length} 项要求，来自评分卡中的“要求供应商”</span>
                    <button onClick={() => copy('letter', result.letter)}
                      className="ml-auto px-4 py-2 rounded-xl bg-mckinsey-teal text-white text-sm font-semibold">
                      {copied === 'letter' ? '✓ 已复制' : '📋 复制'}</button>
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-[13.5px] leading-relaxed" data-letter>{result.letter}</pre>
                </div>}

                {tab === 'source' && <div className="card p-5">
                  <p className="text-xs text-mckinsey-muted mb-3">从文件中读取的文字（逐页）。图片中的内容不在此列。</p>
                  {result.pages.map(pg => (
                    <div key={pg.n} id={`sup-page-${pg.n}`} className="mb-4 scroll-mt-28">
                      <div className="text-xs font-bold text-mckinsey-teal mb-1">p.{pg.n}</div>
                      <pre className="whitespace-pre-wrap font-sans text-[12.5px] bg-mckinsey-light rounded-lg p-3 max-h-80 overflow-auto">{pg.text}</pre>
                    </div>
                  ))}
                </div>}
              </div>

              {/* ④ 带入我方 8D 的关键信息 */}
              <aside className="card p-5 w-full xl:w-[400px] xl:flex-none xl:sticky xl:top-20" aria-label="带入我方 8D 的关键信息">
                <h3 className="text-base font-bold text-mckinsey-navy">带入我方 8D 的关键信息</h3>
                <p className="text-xs text-mckinsey-muted mb-2">勾选需要的条目后复制，每条保留来源（供应商、报告、页码）。</p>
                {groups.map(([ph, items]) => (
                  <div key={ph}>
                    <div className="text-[11.5px] font-bold text-mckinsey-teal tracking-wide mt-3 mb-1.5">{GROUP[ph] || ph}</div>
                    {items.map(k => (
                      <label key={k.id} className="flex gap-2.5 border border-mckinsey-border rounded-xl px-3 py-2 mb-1.5 text-[13px] cursor-pointer hover:border-mckinsey-teal/40">
                        <input type="checkbox" className="mt-1" checked={checked.has(k.id)}
                          onChange={() => setChecked(prev => { const s = new Set(prev); if (s.has(k.id)) s.delete(k.id); else s.add(k.id); return s; })} />
                        <div className="flex-1 min-w-0">
                          {k.label && <div className="text-[11.5px] text-mckinsey-muted">{k.label}</div>}
                          {k.text}
                        </div>
                        <span className="text-[11.5px] text-mckinsey-teal whitespace-nowrap">{k.pages}</span>
                      </label>
                    ))}
                  </div>
                ))}
                <button onClick={() => copy('keys', keyInfoText())} disabled={!checked.size} data-copy-keys
                  className="mt-3 w-full px-4 py-2 rounded-xl bg-mckinsey-teal text-white text-sm font-semibold disabled:opacity-40">
                  {copied === 'keys' ? '✓ 已复制' : `📋 复制选中的 ${checked.size} 条`}</button>
              </aside>
            </div>
          </>}
        </div>
      </div>
    </>
  );
}
