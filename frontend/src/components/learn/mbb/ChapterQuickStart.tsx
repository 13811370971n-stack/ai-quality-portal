'use client';

import { useState } from 'react';
import { bankChapterHref, bankPaperHref } from './shared';

const SOURCES = [
  { id: 'L02', label: 'L02 分节习题（Ch1–Ch26）', book: 'L02' as const, chapters: Array.from({ length: 26 }, (_, i) => `Ch${i + 1}`) },
  { id: 'PRIMER', label: 'Primer 课后题（P2–P11）', book: 'CSSBB' as const, chapters: ['P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9', 'P10', 'P11'] },
  { id: 'SAMPLE', label: 'CSSBB 官方样卷（Ch1–Ch9）', book: 'CSSBB' as const, chapters: Array.from({ length: 9 }, (_, i) => `Ch${i + 1}`) },
];

const KEY = 'mbb_quick_chapter_v1';
function readLast(): { book: 'L02' | 'CSSBB'; ch: string } | null {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (d && (d.book === 'L02' || d.book === 'CSSBB') && typeof d.ch === 'string') return d;
  } catch { /* ignore */ }
  return null;
}

export default function ChapterQuickStart() {
  const [srcId, setSrcId] = useState('L02');
  const [ch, setCh] = useState('Ch1');
  const [last, setLast] = useState<{ book: 'L02' | 'CSSBB'; ch: string } | null>(() => readLast());
  const src = SOURCES.find((s) => s.id === srcId) || SOURCES[0];
  const selected = src.chapters.includes(ch) ? ch : src.chapters[0];

  const remember = () => {
    const v = { book: src.book, ch: selected };
    setLast(v);
    try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* ignore */ }
  };

  return (
    <div className="bg-white rounded-xl border border-mckinsey-border p-5">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <h3 className="text-base font-semibold text-mckinsey-navy">按章节一键开练</h3>
        <span className="text-xs text-mckinsey-muted">选好章节直接进答题界面，按书上原序、做完统一提交</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select value={srcId} onChange={(e) => { setSrcId(e.target.value); setCh((SOURCES.find(s => s.id === e.target.value) || SOURCES[0]).chapters[0]); }}
          className="text-sm px-3 py-2 rounded-lg border border-mckinsey-border bg-white text-mckinsey-navy outline-none focus:border-mckinsey-teal">
          {SOURCES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
        <select value={selected} onChange={(e) => setCh(e.target.value)}
          className="text-sm px-3 py-2 rounded-lg border border-mckinsey-border bg-white text-mckinsey-navy outline-none focus:border-mckinsey-teal">
          {src.chapters.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <a href={bankChapterHref(selected, src.book)} target="_blank" rel="noopener noreferrer" onClick={remember}
          className="text-sm px-5 py-2 rounded-lg bg-mckinsey-navy text-white hover:bg-mckinsey-navy/90">直接开练 →</a>
        {last && (
          <a href={bankChapterHref(last.ch, last.book)} target="_blank" rel="noopener noreferrer"
            className="text-xs px-3 py-2 rounded-lg border border-mckinsey-teal/40 text-mckinsey-teal hover:bg-mckinsey-teal/5">
            继续上次：{last.book === 'L02' ? 'L02' : 'CSSBB'} {last.ch} →
          </a>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-mckinsey-border">
        <span className="text-xs text-mckinsey-muted">官方整卷：</span>
        <a href={bankPaperHref('SIM')} target="_blank" rel="noopener noreferrer"
          className="text-xs px-3 py-1.5 rounded-full bg-mckinsey-navy/10 border border-mckinsey-navy/25 text-mckinsey-navy hover:bg-mckinsey-navy hover:text-white">L01 模拟卷 100 题 →</a>
        <a href={bankPaperHref('PRA')} target="_blank" rel="noopener noreferrer"
          className="text-xs px-3 py-1.5 rounded-full bg-mckinsey-navy/10 border border-mckinsey-navy/25 text-mckinsey-navy hover:bg-mckinsey-navy hover:text-white">L01 练习卷 100 题 →</a>
      </div>
    </div>
  );
}
