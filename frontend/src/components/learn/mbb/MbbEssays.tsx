'use client';

import { useState } from 'react';
import type { CaseData, Essay } from './types';
import { Chip, ErrorBox, Loading, SectionTitle, useJson } from './shared';

function ParaList({ xs }: { xs: string[] }) {
  return <div className="space-y-1.5">{(xs || []).map((s, i) => <p key={i} className="text-sm text-mckinsey-muted leading-relaxed">{s}</p>)}</div>;
}

function QBox({ text }: { text: string }) {
  return (
    <div className="rounded-lg border-l-4 border-mckinsey-gold bg-mckinsey-gold/5 px-4 py-3">
      <div className="text-[11px] font-semibold text-amber-700 mb-1">题目要求</div>
      <div className="text-sm text-mckinsey-navy leading-relaxed">{text}</div>
    </div>
  );
}

function PartA({ p, lang }: { p: any; lang: 'zh' | 'en' }) {
  return (
    <div className="space-y-4">
      <h5 className="font-semibold text-mckinsey-navy">{p.title}</h5>
      <ParaList xs={p.context} />
      {p.strategicObjectives?.length > 0 && (
        <div>
          <div className="text-xs font-semibold text-mckinsey-teal mb-1.5">{lang === 'zh' ? '战略目标' : 'Strategic objectives'}</div>
          <ul className="list-disc pl-5 space-y-1">{p.strategicObjectives.map((s: string, i: number) => <li key={i} className="text-sm text-mckinsey-muted">{s}</li>)}</ul>
        </div>
      )}
      {p.projects?.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="bg-mckinsey-light text-xs text-mckinsey-muted">
              <tr><th className="text-left px-3 py-2">#</th><th className="text-left px-3 py-2">{lang === 'zh' ? '项目' : 'Project'}</th><th className="text-left px-3 py-2">{lang === 'zh' ? '内容' : 'Detail'}</th></tr>
            </thead>
            <tbody>
              {p.projects.map((x: any) => (
                <tr key={x.n} className="border-t border-mckinsey-border">
                  <td className="px-3 py-2 font-mono text-mckinsey-teal">{x.n}</td>
                  <td className="px-3 py-2 font-medium text-mckinsey-navy">{x.title}</td>
                  <td className="px-3 py-2 text-mckinsey-muted">{x.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <QBox text={p.question} />
      {p.answer && (
        <details className="rounded-lg border border-mckinsey-border bg-mckinsey-light/50 px-4 py-3">
          <summary className="cursor-pointer text-sm font-semibold text-mckinsey-teal">{p.answer.title || (lang === 'zh' ? '参考答案' : 'Reference answer')}</summary>
          <div className="mt-3 space-y-3">
            {p.answer.inputs?.length > 0 && (
              <div><div className="text-xs font-semibold text-mckinsey-navy mb-1">{lang === 'zh' ? '决策输入' : 'Inputs'}</div><ul className="list-disc pl-5 space-y-1">{p.answer.inputs.map((s: string, i: number) => <li key={i} className="text-sm text-mckinsey-muted">{s}</li>)}</ul></div>
            )}
            {p.answer.assessment?.length > 0 && (
              <div className="space-y-2">
                {p.answer.assessment.map((x: any) => (
                  <div key={x.n} className="rounded-lg border border-mckinsey-border bg-white px-3 py-2">
                    <div className="text-sm font-medium text-mckinsey-navy">{x.n}. {x.project}</div>
                    <div className="text-xs text-mckinsey-muted mt-1">{x.linkage}</div>
                    <div className="text-xs text-mckinsey-teal mt-1">{x.decision}</div>
                  </div>
                ))}
              </div>
            )}
            {p.answer.conclusion && (
              <div className="rounded-lg bg-mckinsey-navy text-white px-4 py-3 text-sm">{p.answer.conclusion}</div>
            )}
          </div>
        </details>
      )}
    </div>
  );
}

function PartB({ p, lang }: { p: any; lang: 'zh' | 'en' }) {
  return (
    <div className="space-y-4">
      <h5 className="font-semibold text-mckinsey-navy">{p.title}</h5>
      <ParaList xs={p.context} />
      {p.selectedProjects?.length > 0 && (
        <div>
          <div className="text-xs font-semibold text-mckinsey-teal mb-1.5">{lang === 'zh' ? '管理层选定的四个项目' : 'Four selected projects'}</div>
          <ul className="list-disc pl-5 space-y-1">{p.selectedProjects.map((s: string, i: number) => <li key={i} className="text-sm text-mckinsey-muted">{s}</li>)}</ul>
        </div>
      )}
      {p.statusTitle && <div className="text-xs font-semibold text-mckinsey-navy">{p.statusTitle}</div>}
      {p.statuses?.length > 0 && (
        <div className="space-y-2">
          {p.statuses.map((x: any) => (
            <div key={x.n} className="rounded-lg border border-mckinsey-border px-3 py-2">
              <div className="text-sm font-medium text-mckinsey-navy">{x.n}. {x.title}</div>
              <div className="text-xs text-mckinsey-muted mt-1 leading-relaxed">{x.summary}</div>
            </div>
          ))}
        </div>
      )}
      <QBox text={p.question} />
      {p.answer && (
        <details className="rounded-lg border border-mckinsey-border bg-mckinsey-light/50 px-4 py-3">
          <summary className="cursor-pointer text-sm font-semibold text-mckinsey-teal">{p.answer.title || (lang === 'zh' ? '参考答案' : 'Reference answer')}</summary>
          <div className="mt-3 space-y-3">
            {p.answer.intro && <p className="text-sm text-mckinsey-muted leading-relaxed">{p.answer.intro}</p>}
            {p.answer.assessments?.length > 0 && (
              <div className="space-y-2">
                {p.answer.assessments.map((x: any) => (
                  <div key={x.n} className="rounded-lg border border-mckinsey-border bg-white px-3 py-2">
                    <div className="text-sm font-medium text-mckinsey-navy">{x.n}. {x.title}</div>
                    <div className="text-xs text-mckinsey-muted mt-1 leading-relaxed">{x.discussion}</div>
                  </div>
                ))}
              </div>
            )}
            {p.answer.conclusion && (
              <div className="rounded-lg bg-mckinsey-navy text-white px-4 py-3 text-sm leading-relaxed">{p.answer.conclusion}</div>
            )}
          </div>
        </details>
      )}
    </div>
  );
}

export default function MbbEssays() {
  const e = useJson<Essay[]>('/mbb/essays.json');
  const c = useJson<CaseData[]>('/mbb/cases.json');
  const [open, setOpen] = useState<string | null>(null);
  const [lang, setLang] = useState<'zh' | 'en'>('zh');

  if (e.loading || c.loading) return <Loading />;
  if (e.error || c.error || !e.data || !c.data) return <ErrorBox msg={e.error || c.error || '无数据'} />;

  const cs = c.data[0];
  const L = cs.languages[lang];

  return (
    <div>
      <SectionTitle
        title="范文与情景案例"
        sub="L02 书末 4 篇 Performance-Based 范文（PB-1~PB-4）+ Supreme Motors 绩效案例（题面 p346–348 / 答案 p360–363）。范文是情景题的标准答案范式，案例用于实战演练。"
      />

      <div className="space-y-3 mb-8">
        {e.data.map((essay) => {
          const isOpen = open === essay.id;
          return (
            <div key={essay.id} className="bg-white rounded-xl border border-mckinsey-border overflow-hidden">
              <button
                onClick={() => setOpen(isOpen ? null : essay.id)}
                className="w-full text-left px-5 py-4 flex items-center gap-3 hover:bg-mckinsey-light/50"
              >
                <span className="font-mono text-xs px-2 py-1 rounded bg-mckinsey-navy text-white">{essay.id}</span>
                <span className="font-semibold text-mckinsey-navy">{essay.titleCn}</span>
                <span className="text-xs text-mckinsey-muted hidden md:inline">{essay.titleEn}</span>
                <span className="ml-auto text-xs text-mckinsey-muted">{essay.chars.toLocaleString()} 字符</span>
                <span className="text-mckinsey-teal">{isOpen ? '▾' : '▸'}</span>
              </button>
              {isOpen && (
                <div className="px-5 pb-5 border-t border-mckinsey-border grid lg:grid-cols-2 gap-5 pt-4">
                  <div>
                    <div className="text-xs font-semibold text-mckinsey-teal mb-2">题目 Prompt</div>
                    <div className="rounded-lg bg-mckinsey-light p-4 text-sm text-mckinsey-navy leading-relaxed whitespace-pre-wrap">{essay.prompt}</div>
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-mckinsey-teal mb-2">范文 Response（英文原文）</div>
                    <div className="rounded-lg bg-mckinsey-light p-4 text-sm text-mckinsey-navy leading-relaxed whitespace-pre-wrap max-h-[420px] overflow-y-auto">{essay.response}</div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="bg-white rounded-xl border border-mckinsey-border p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-mckinsey-gold/20 text-amber-800">CASE</span>
              <h3 className="text-lg font-semibold text-mckinsey-navy">{lang === 'zh' ? cs.titleCn : cs.titleEn}</h3>
            </div>
            <div className="text-xs text-mckinsey-muted">{cs.source} · {cs.pages}</div>
          </div>
          <div className="flex gap-2">
            {(['zh', 'en'] as const).map((l) => <Chip key={l} active={lang === l} onClick={() => setLang(l)}>{l === 'zh' ? '中文' : 'English'}</Chip>)}
          </div>
        </div>

        <div className="rounded-lg border border-mckinsey-border bg-mckinsey-light/50 px-4 py-3 mb-5">
          <div className="text-xs font-semibold text-mckinsey-navy mb-2">{lang === 'zh' ? '做题指令' : 'Instructions'}</div>
          <ol className="list-decimal pl-5 space-y-1">
            {cs.instructions[lang].map((s, i) => <li key={i} className="text-sm text-mckinsey-muted">{s}</li>)}
          </ol>
        </div>

        <div className="space-y-4">
          <details open className="rounded-xl border border-mckinsey-border px-4 py-3">
            <summary className="cursor-pointer font-semibold text-mckinsey-navy">Part A · 项目选择</summary>
            <div className="pt-4"><PartA p={L.partA} lang={lang} /></div>
          </details>
          <details className="rounded-xl border border-mckinsey-border px-4 py-3">
            <summary className="cursor-pointer font-semibold text-mckinsey-navy">Part B · 干预判断</summary>
            <div className="pt-4"><PartB p={L.partB} lang={lang} /></div>
          </details>
        </div>
      </div>
    </div>
  );
}
