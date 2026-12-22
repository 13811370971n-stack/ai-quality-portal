'use client';

import { useMemo, useState } from 'react';
import type { DuiduRow } from './types';
import { Chip, ErrorBox, Loading, SearchInput, SectionTitle, useJson } from './shared';

export default function MbbMapping() {
  const { data, error, loading } = useJson<{ total: number; rows: DuiduRow[] }>('/mbb/duidu.json');
  const [pri, setPri] = useState('ALL');
  const [domain, setDomain] = useState('ALL');
  const [q, setQ] = useState('');

  const rows = data?.rows || [];
  const domains = useMemo(() => Array.from(new Set(rows.map((r) => r.domain))).filter(Boolean), [rows]);
  const pris = useMemo(() => Array.from(new Set(rows.map((r) => r.pri))).filter(Boolean), [rows]);
  const filtered = rows.filter((r) => {
    if (pri !== 'ALL' && r.pri !== pri) return false;
    if (domain !== 'ALL' && r.domain !== domain) return false;
    if (!q.trim()) return true;
    const t = q.trim().toLowerCase();
    return [r.topic, r.how, r.l01ch, r.l02ch, r.week].join(' ').toLowerCase().includes(t);
  });

  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox msg={error || '无数据'} />;

  return (
    <div>
      <SectionTitle
        title="双书对读表"
        sub={`${data.total} 个主题的 L01×L02 精准对位：L01 管「BOK 原文在哪」，L02 管「题与范文在哪」。按优先级、能力域、周次筛选。`}
      />

      <div className="bg-white rounded-xl border border-mckinsey-border p-4 mb-5">
        <div className="flex flex-wrap gap-3 items-center">
          <SearchInput value={q} onChange={setQ} placeholder="搜索主题 / 章节 / 用法…" />
          <span className="text-xs text-mckinsey-muted ml-auto">优先级</span>
          <Chip active={pri === 'ALL'} onClick={() => setPri('ALL')}>全部</Chip>
          {pris.map((p) => <Chip key={p} active={pri === p} onClick={() => setPri(p)}>{p}</Chip>)}
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          <Chip active={domain === 'ALL'} onClick={() => setDomain('ALL')}>全部能力域</Chip>
          {domains.map((d) => <Chip key={d} active={domain === d} onClick={() => setDomain(d)}>{d}</Chip>)}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-mckinsey-border overflow-x-auto">
        <table className="w-full min-w-[1000px] text-sm">
          <thead className="bg-mckinsey-navy text-white text-xs">
            <tr>
              {['#', 'BOK 域 / 主题', 'L01', 'L02', 'L02 习题·答案', '优先级', '周次', '双书用法'].map((h) => (
                <th key={h} className="text-left px-3 py-2.5 font-medium whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.no} className="border-t border-mckinsey-border hover:bg-mckinsey-light/60 align-top">
                <td className="px-3 py-3 text-xs font-mono text-mckinsey-muted">{r.no}</td>
                <td className="px-3 py-3 min-w-[260px]">
                  <div className="text-xs text-mckinsey-teal mb-0.5">{r.domain}</div>
                  <div className="text-mckinsey-navy font-medium leading-snug">{r.topic}</div>
                  {r.status && <div className="text-[11px] text-mckinsey-muted mt-0.5">{r.status}</div>}
                </td>
                <td className="px-3 py-3 whitespace-nowrap">
                  <div className="font-mono text-mckinsey-navy">{r.l01ch}</div>
                  <div className="text-xs text-mckinsey-muted">p{r.l01page}</div>
                </td>
                <td className="px-3 py-3 whitespace-nowrap">
                  <div className="font-mono text-mckinsey-navy">{r.l02ch}</div>
                  <div className="text-xs text-mckinsey-muted">p{r.l02page}</div>
                </td>
                <td className="px-3 py-3 text-xs text-mckinsey-muted whitespace-nowrap">{r.qa || '—'}</td>
                <td className="px-3 py-3">
                  <span className={`text-xs px-2 py-0.5 rounded border ${
                    r.pri === 'P0' ? 'bg-red-50 text-red-700 border-red-200'
                      : r.pri === 'P1' ? 'bg-amber-50 text-amber-700 border-amber-200'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}>{r.pri}</span>
                </td>
                <td className="px-3 py-3 font-mono text-xs text-mckinsey-navy">{r.week}</td>
                <td className="px-3 py-3 text-xs text-mckinsey-muted leading-relaxed min-w-[280px]">{r.how}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!filtered.length && <div className="py-14 text-center text-sm text-mckinsey-muted">没有匹配的主题</div>}
      </div>
    </div>
  );
}
