'use client';

import { useState } from 'react';
import type { IndexData } from './types';
import { Chip, ErrorBox, Loading, SearchInput, SectionTitle, useJson } from './shared';

type Sub = 'terms' | 'chapters' | 'formulas' | 'l01only' | 'bytype';

export default function MbbIndex({ onOpenMap, onPractice }: { onOpenMap: (id: string) => void; onPractice?: (ch: string) => void }) {
  const { data, error, loading } = useJson<IndexData>('/mbb/index.json');
  const [sub, setSub] = useState<Sub>('terms');
  const [q, setQ] = useState('');
  const d = data;

  if (loading) return <Loading />;
  if (error || !d) return <ErrorBox msg={error || '无数据'} />;

  const tabs: [Sub, string, number][] = [
    ['terms', '术语双索引', d.terms.length],
    ['chapters', '章→页速查', d.chapters.length],
    ['formulas', '公式速查', d.formulas.length],
    ['l01only', 'L01 独有', d.l01only.length],
    ['bytype', '题型反查', d.byType.length],
  ];
  const term = q.trim().toLowerCase();
  const terms = d.terms.filter((r) => !term || [r.zh, r.en, r.note, r.l01ch, r.l02ch].join(' ').toLowerCase().includes(term));
  const chapters = d.chapters.filter((r) => !term || [r.l02ch, r.topic, r.l01ch].join(' ').toLowerCase().includes(term));
  const formulas = d.formulas.filter((r) => !term || [r.name, r.formula].join(' ').toLowerCase().includes(term));
  const l01only = d.l01only.filter((r) => !term || [r.item, r.pos, r.why].join(' ').toLowerCase().includes(term));

  return (
    <div>
      <SectionTitle
        title="开卷双索引速查"
        sub="考场 30 秒定位：术语 / 公式 / 章页 / L01 独有清单 / 题型反查。全部按 L01×L02 双书印刷页对照。"
      />

      <div className="flex flex-wrap gap-2 mb-4">
        {tabs.map(([k, label, n]) => (
          <Chip key={k} active={sub === k} onClick={() => setSub(k)} count={n}>{label}</Chip>
        ))}
        <div className="ml-auto"><SearchInput value={q} onChange={setQ} placeholder="搜索当前表…" /></div>
      </div>

      <div className="bg-white rounded-xl border border-mckinsey-border overflow-hidden">
        {sub === 'terms' && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="bg-mckinsey-light text-xs text-mckinsey-muted">
                <tr>{['术语（中文）', 'English', 'L01 页 / 章', 'L02 页 / 章', '备注'].map((h) => <th key={h} className="text-left px-4 py-2.5 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody>
                {terms.map((r, i) => (
                  <tr key={i} className="border-t border-mckinsey-border hover:bg-mckinsey-light/60 align-top">
                    <td className="px-4 py-2.5 text-mckinsey-navy font-medium">{r.zh}</td>
                    <td className="px-4 py-2.5 text-mckinsey-steel">{r.en}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-xs"><span className="font-mono text-mckinsey-navy">{r.l01page}</span> <span className="text-mckinsey-muted">/ {r.l01ch}</span></td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-xs"><span className="font-mono text-mckinsey-navy">{r.l02page}</span> <span className="text-mckinsey-muted">/ {r.l02ch}</span></td>
                    <td className="px-4 py-2.5 text-xs text-mckinsey-muted leading-snug">{r.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!terms.length && <div className="py-14 text-center text-sm text-mckinsey-muted">没有匹配术语</div>}
          </div>
        )}

        {sub === 'chapters' && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-mckinsey-light text-xs text-mckinsey-muted">
                <tr>{['L02 章', '主题', 'L02 页', 'L01 章 / 页', 'L01 导图', '章节练习'].map((h) => <th key={h} className="text-left px-4 py-2.5 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody>
                {chapters.map((r, i) => (
                  <tr key={i} className="border-t border-mckinsey-border hover:bg-mckinsey-light/60">
                    <td className="px-4 py-2.5 font-mono text-mckinsey-navy">{r.l02ch}</td>
                    <td className="px-4 py-2.5">{r.topic}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-mckinsey-muted">p{r.l02page}</td>
                    <td className="px-4 py-2.5 text-xs"><span className="font-mono text-mckinsey-navy">{r.l01ch}</span> <span className="text-mckinsey-muted">p{r.l01page}</span></td>
                    <td className="px-4 py-2.5">
                      {r.l01map ? (
                        <button onClick={() => onOpenMap(r.l01map)} className="text-xs px-2 py-1 rounded-full bg-mckinsey-teal/10 border border-mckinsey-teal/30 text-mckinsey-teal hover:bg-mckinsey-teal hover:text-white">打开导图 ↗</button>
                      ) : <span className="text-xs text-mckinsey-muted">退回 L02 导图</span>}
                    </td>
                    <td className="px-4 py-2.5">
                      {onPractice && r.l02ch !== 'Ch27' && (
                        <button onClick={() => onPractice(r.l02ch)}
                          className="text-xs px-2 py-1 rounded-full bg-mckinsey-navy/10 border border-mckinsey-navy/25 text-mckinsey-navy hover:bg-mckinsey-navy hover:text-white">练本章题 →</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {sub === 'formulas' && (
          <div className="divide-y divide-mckinsey-border">
            {formulas.map((r, i) => (
              <div key={i} className="grid md:grid-cols-[160px_1fr_160px] gap-3 px-5 py-3 items-center">
                <div className="font-medium text-mckinsey-navy">{r.name}</div>
                <div className="text-sm text-mckinsey-steel">{r.formula}</div>
                <div className="text-xs text-mckinsey-muted md:text-right">L01 {r.l01} · L02 {r.l02}</div>
              </div>
            ))}
            {!formulas.length && <div className="py-14 text-center text-sm text-mckinsey-muted">没有匹配公式</div>}
          </div>
        )}

        {sub === 'l01only' && (
          <div className="divide-y divide-mckinsey-border">
            {l01only.map((r, i) => (
              <div key={i} className="grid md:grid-cols-[220px_140px_1fr] gap-3 px-5 py-3">
                <div className="font-medium text-mckinsey-navy text-sm">{r.item}</div>
                <div className="font-mono text-xs text-mckinsey-teal">{r.pos}</div>
                <div className="text-sm text-mckinsey-muted">{r.why}</div>
              </div>
            ))}
          </div>
        )}

        {sub === 'bytype' && (
          <div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="bg-mckinsey-light text-xs text-mckinsey-muted">
                  <tr>{['题型', '第一步', '第二步', '落点'].map((h) => <th key={h} className="text-left px-4 py-2.5 font-medium">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {d.byType.map((r, i) => (
                    <tr key={i} className="border-t border-mckinsey-border">
                      <td className="px-4 py-2.5 font-medium text-mckinsey-navy">{r.type}</td>
                      <td className="px-4 py-2.5 text-mckinsey-muted">{r.s1}</td>
                      <td className="px-4 py-2.5 text-mckinsey-muted">{r.s2}</td>
                      <td className="px-4 py-2.5 text-mckinsey-steel">{r.land}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t border-mckinsey-border bg-mckinsey-light/50 px-5 py-4 space-y-2">
              <div className="text-xs font-semibold text-mckinsey-navy mb-2">开卷动线（建议）</div>
              {d.route.map((r, i) => (
                <div key={i} className="text-sm">
                  <span className="font-medium text-mckinsey-teal mr-2">{i + 1}. {r.t}</span>
                  <span className="text-mckinsey-muted">{r.d}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
