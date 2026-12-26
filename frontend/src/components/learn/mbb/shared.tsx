'use client';

import { useEffect, useState } from 'react';

/** 轻量 JSON 加载（按需加载，失败显示错误） */
export function useJson<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!url) return;
    let live = true;
    setData(null);
    setError(null);
    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => { if (live) setData(d); })
      .catch((e) => { if (live) setError(String(e)); });
    return () => { live = false; };
  }, [url]);
  return { data, error, loading: !!url && !data && !error };
}

/** 从 L02_Ch6_RiskAndPipelineManagement 反推导图 id */
export function mapIdFromName(name: string): string | null {
  const ch = (name.match(/L01_Ch(\d+)/) || name.match(/L02_Ch(\d+)/))?.[0];
  if (!ch) return null;
  const book = name.startsWith('L01') ? 'l01' : 'l02';
  const n = Number(ch.match(/(\d+)/)?.[1] || 0);
  return `${book}-ch${String(n).padStart(2, '0')}`;
}

export function Loading() {
  return <div className="py-16 text-center text-sm text-mckinsey-muted">数据加载中…</div>;
}

export function ErrorBox({ msg }: { msg: string }) {
  return (
    <div className="bg-white rounded-xl border border-red-200 p-6 text-sm text-red-700">
      数据加载失败：{msg}。请刷新页面重试。
    </div>
  );
}

export function SectionTitle({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
      <div>
        <h2 className="text-xl font-semibold text-mckinsey-navy">{title}</h2>
        {sub && <p className="text-sm text-mckinsey-muted mt-1">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function Chip({ active, onClick, children, count }: {
  active: boolean; onClick: () => void; children: React.ReactNode; count?: number;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 text-xs rounded-full border transition whitespace-nowrap ${
        active
          ? 'bg-mckinsey-navy text-white border-mckinsey-navy'
          : 'bg-white text-mckinsey-muted border-mckinsey-border hover:border-mckinsey-teal hover:text-mckinsey-navy'
      }`}
    >
      {children}{count != null && <span className="ml-1 opacity-70">{count}</span>}
    </button>
  );
}

export function SearchInput({ value, onChange, placeholder }: {
  value: string; onChange: (v: string) => void; placeholder: string;
}) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full md:w-72 px-3 py-2 text-sm rounded-lg border border-mckinsey-border bg-white text-mckinsey-navy outline-none focus:border-mckinsey-teal"
    />
  );
}

/** 章节练习一键直达：go=1 让 /bank/ 直接进入答题界面，不再经过二次点击 */
export function bankChapterHref(ch: string, book: 'L02' | 'CSSBB' = 'L02'): string {
  const bank = book === 'L02' ? 'MBB' : 'CSSBB';
  return `/bank/?bank=${bank}&book=${book}&ch=${encodeURIComponent(ch)}&go=1`;
}

/** L01 官方卷一键直达：SIM 模拟考试 / PRA 练习考试 */
export function bankPaperHref(paper: 'SIM' | 'PRA'): string {
  return `/bank/?bank=MBB&book=L01&ch=${paper}&go=1`;
}

/** 从 BOK 的 L02_Ch6_... 等字段提取章节号 */
export function chapterOfL02Name(name: string): string | null {
  const m = (name || '').match(/L02_Ch(\d+)/i);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 1 && n <= 26 ? `Ch${n}` : null;
}

/** 统一的「练本章题」原生链接：移动端不被弹窗拦截，桌面端不丢当前页 */
export function PracticeLink({ ch, book = 'L02', label = '练本章题 →', className, children }: {
  ch: string; book?: 'L02' | 'CSSBB'; label?: string; className?: string; children?: React.ReactNode;
}) {
  return (
    <a href={bankChapterHref(ch, book)} target="_blank" rel="noopener noreferrer" className={className}>
      {children || label}
    </a>
  );
}

export function MiniStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-white rounded-lg border border-mckinsey-border px-4 py-3">
      <div className="text-xs text-mckinsey-muted">{label}</div>
      <div className="text-xl font-semibold text-mckinsey-navy mt-0.5">{value}</div>
      {sub && <div className="text-xs text-mckinsey-muted mt-0.5">{sub}</div>}
    </div>
  );
}
