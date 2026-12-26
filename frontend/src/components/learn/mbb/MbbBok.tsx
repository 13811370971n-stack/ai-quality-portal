'use client';

import { useState } from 'react';
import type { BokData, ChecklistData } from './types';
import { Chip, ErrorBox, Loading, PracticeLink, SearchInput, SectionTitle, useJson } from './shared';
import { mapIdFromName } from './shared';

type Sub = 'all' | 'ce' | 'pb';

export default function MbbBok({ onOpenMap }: { onOpenMap: (id: string) => void }) {
  const b = useJson<BokData>('/mbb/bok.json');
  const c = useJson<ChecklistData>('/mbb/checklist.json');
  const [sub, setSub] = useState<Sub>('all');
  const [domain, setDomain] = useState('ALL');
  const [level, setLevel] = useState('ALL');
  const [q, setQ] = useState('');

  if (b.loading || c.loading) return <Loading />;
  if (b.error || c.error || !b.data || !c.data) return <ErrorBox msg={b.error || c.error || '无数据'} />;

  const all = b.data.rows;
  const ceRows = c.data.ce;
  const term = q.trim().toLowerCase();
  const source = sub === 'ce' ? ceRows : all;
  const rows = source.filter((r: any) => {
    if (sub !== 'ce' && domain !== 'ALL' && r.domain !== domain) return false;
    if (level !== 'ALL' && r.level !== level) return false;
    if (!term) return true;
    return [r.bno, r.zh, r.en, r.l02ch, r.l02map, r.week].join(' ').toLowerCase().includes(term);
  });

  return (
    <div>
      <SectionTitle
        title="BOK 逐条对照 · 84 条"
        sub="官方 MBB Body of Knowledge 逐条落到 L01 印刷页、L02 章与导图，并标注 Bloom 认知层级。Create / Evaluate 两级是情景评估的命题层级。"
      />

      <div className="grid md:grid-cols-3 lg:grid-cols-6 gap-3 mb-4">
        {b.data.domains.map((d) => (
          <button
            key={d.name}
            onClick={() => { setDomain(domain === d.name ? 'ALL' : d.name); setSub('all'); }}
            className={`text-left rounded-xl border p-3 transition ${
              domain === d.name ? 'border-mckinsey-teal bg-mckinsey-teal/5' : 'border-mckinsey-border bg-white hover:border-mckinsey-teal/60'
            }`}
          >
            <div className="text-[11px] text-mckinsey-muted truncate">{d.name.split(' / ')[0]}</div>
            <div className="text-lg font-semibold text-mckinsey-navy mt-0.5">{d.n} 条</div>
            <div className="text-[11px] text-mckinsey-teal">Domain {d.q} 题</div>
          </button>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-mckinsey-border p-4 mb-4">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <Chip active={sub === 'all'} onClick={() => setSub('all')} count={b.data.total}>全部 BOK</Chip>
          <Chip active={sub === 'ce'} onClick={() => { setSub('ce'); setDomain('ALL'); }} count={c.data.ceCount}>Create / Evaluate</Chip>
          <Chip active={sub === 'pb'} onClick={() => setSub('pb')} count={c.data.pb.length}>PB 四域</Chip>
          <div className="ml-auto"><SearchInput value={q} onChange={setQ} placeholder="搜索 BOK / 条目 / 导图…" /></div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-mckinsey-muted">认知层级：</span>
          <Chip active={level === 'ALL'} onClick={() => setLevel('ALL')}>全部</Chip>
          {b.data.dist.map((d) => (
            <Chip key={d.level} active={level === d.level} onClick={() => setLevel(d.level)}>
              {d.level} <span className="opacity-70">{d.n}</span>
            </Chip>
          ))}
        </div>
        {domain !== 'ALL' && (
          <div className="text-xs text-mckinsey-teal mt-2">已按能力域筛选：{domain}（再次点击卡片可取消）</div>
        )}
      </div>

      {sub === 'pb' ? (
        <div className="grid md:grid-cols-2 gap-4">
          {c.data.pb.map((p) => (
            <div key={p.id} className="bg-white rounded-xl border border-mckinsey-border p-5">
              <div className="flex items-center gap-2 mb-2">
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-mckinsey-navy text-white">{p.id}</span>
                <span className="text-sm font-medium text-mckinsey-teal">{p.essay}</span>
              </div>
              <p className="text-sm text-mckinsey-muted leading-relaxed">{p.desc}</p>
              <button onClick={() => setSub('ce')} className="mt-3 text-xs text-mckinsey-teal hover:underline">查看该层级 BOK 条目 →</button>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-mckinsey-border overflow-x-auto">
          <table className="w-full min-w-[1100px] text-sm">
            <thead className="bg-mckinsey-light text-xs text-mckinsey-muted">
              <tr>{['BOK', '层级', '条目', 'L01 页', 'L02 导图', '优先级', '周次', '章节练习'].map((h) => <th key={h} className="text-left px-3 py-2.5 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r: any) => {
                const mid = mapIdFromName(r.l02map || '');
                return (
                  <tr key={r.bno} className="border-t border-mckinsey-border hover:bg-mckinsey-light/60 align-top">
                    <td className="px-3 py-2.5 font-mono text-xs text-mckinsey-navy whitespace-nowrap">{r.bno}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span className={`text-[11px] px-1.5 py-0.5 rounded border ${
                        r.level === 'Create' ? 'bg-purple-50 text-purple-700 border-purple-200'
                          : r.level === 'Evaluate' ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}>{r.level}</span>
                    </td>
                    <td className="px-3 py-2.5 min-w-[240px]">
                      <div className="text-mckinsey-navy">{r.zh}</div>
                      <div className="text-[11px] text-mckinsey-muted mt-0.5">{r.en}</div>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-mckinsey-muted whitespace-nowrap">p{r.l01page}</td>
                    <td className="px-3 py-2.5 text-xs whitespace-nowrap">
                      {mid ? (
                        <button onClick={() => onOpenMap(mid)} className="text-mckinsey-teal hover:underline">{r.l02ch || r.l02map}</button>
                      ) : <span className="text-mckinsey-muted">{r.l02ch || '—'}</span>}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-mckinsey-muted">{r.pri || '—'}</td>
                    <td className="px-3 py-2.5 font-mono text-xs text-mckinsey-muted">{r.week || '—'}</td>
                    <td className="px-3 py-2.5 text-xs whitespace-nowrap">
                      {/^Ch(\d+)$/i.test(r.l02ch || '') && +r.l02ch.slice(2) <= 26 && (
                        <PracticeLink ch={r.l02ch} label="练本章题 →"
                          className="text-mckinsey-navy hover:underline font-medium" />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!rows.length && <div className="py-14 text-center text-sm text-mckinsey-muted">没有匹配的 BOK 条目</div>}
        </div>
      )}
      <p className="text-xs text-mckinsey-muted mt-4 leading-relaxed">
        共 {b.data.total} 条 BOK；Create 14 条 + Evaluate 15 条 = 29 条（35%）直接对应情景评估的命题层级。
        点击 L02 导图列可跳到导图馆对应章节；点击「练本章题」直接打开该章原序练习，无需二次设置。
      </p>
    </div>
  );
}
