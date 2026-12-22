'use client';

import { useEffect, useState } from 'react';
import type { PlanData } from './types';
import { Chip, ErrorBox, Loading, MiniStat, SectionTitle, useJson } from './shared';

const PASSES = [
  { n: '第 1 遍', en: 'MAP · 宏观建模', wk: 'W1–W2', goal: '建骨架，不抠细节',
    how: '读前言、完整目录、每章首尾段；画 7 Section 能力全景 + MBB vs BB 角色跃迁表。',
    out: '1 张全景图 + 1 页角色跃迁表', pass: '凭记忆画出 7 板块链条' },
  { n: '第 2 遍', en: 'DEEP READ · 细节精读', wk: 'W3–W22', goal: '逐章攻，软硬分治',
    how: '每章四问卡：解决什么问题 / 核心框架术语 / BB 与 MBB 差别 / 真实组织怎么用。软线画框架对比表，硬线公式→例题→软件复现。',
    out: '每章 1 张精读卡 + 硬线复现笔记', pass: '不看书写出一章四问' },
  { n: '第 3 遍', en: 'VERIFY · 确认闭环', wk: 'W23–W26', goal: '用书自带习题系统闭环',
    how: '每个 Section 闭卷做 Questions → 对答案 → 错题回正文定位；错题分三类（没记住 / 理解偏差 / MBB 视角没转变）。',
    out: '错漏台账 + 错题分布热力图', pass: 'Section 题正确率 ≥85%' },
  { n: '第 4 步', en: 'FILL · 查缺补漏', wk: 'W27–W28', goal: '范文 + 模考 + 回补',
    how: '范文先写提纲 45min 再逐句拆结构；100 题全真模考严格计时；错题全部回补入台账，二刷只做错题。',
    out: '模考分数 + 4 篇范文拆解', pass: '模考错题全部定位到正文' },
];

const IDEAS = [
  ['1', '解决项目 → 构建系统', 'MBB 从解题者转为体系构建者'],
  ['2', '战略对齐', '所有改进回溯到战略，目标层层分解'],
  ['3', '方法适配', 'DMAIC / DFSS / Lean / BPM 因问题而选'],
  ['4', '组织能力是约束', '文化、治理、资源决定改进能否持续'],
  ['5', '组合思维', '按战略选择与排序，管道动态重排'],
  ['6', '教练式杠杆', '通过辅导他人放大影响力'],
  ['7', '严谨性即信誉', '测量与证据是所有判断的基础'],
  ['8', '情景判断', '用 BOK 语言回答真实组织问题'],
];

export default function MbbPlan() {
  const { data, error, loading } = useJson<PlanData>('/mbb/plan.json');
  const [phase, setPhase] = useState('ALL');
  const [cur, setCur] = useState(0);

  useEffect(() => {
    if (!data) return;
    const start = data.defaults.startDate || '2026-12-21';
    const days = Math.floor((Date.now() - new Date(start + 'T00:00:00').getTime()) / 86400000);
    setCur(Math.max(1, Math.min(data.weeks.length, Math.floor(days / 7) + 1)));
  }, [data]);

  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox msg={error || '无数据'} />;

  const weeks = data.weeks.filter((w) => {
    if (phase === 'ALL') return true;
    const p = data.phases.find((x) => x.id === phase);
    const n = Number(w.id.replace(/\D/g, ''));
    return !!p && n >= p.from && n <= p.to;
  });

  return (
    <div>
      <SectionTitle title="28 周学习计划" sub={`双书主线 · 情景强化 · CSSBB 查漏。起点 ${data.defaults.startDate} · 目标考试 ${data.examDate} · 报名截止 ${data.regDeadline} · 每周基准 ${data.defaults.weeklyGoalMin / 60}h。`} />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        <MiniStat label="当前周" value={cur ? `W${cur}` : '—'} sub={cur ? `共 ${data.weeks.length} 周` : ''} />
        <MiniStat label="考试日期" value={data.examDate} sub="倒排计划" />
        <MiniStat label="阶段" value={`${data.phases.length} 个`} sub="P0 启动 → P5 冲刺" />
        <MiniStat label="情景题阶梯" value={`${data.staircase.length} 级`} sub="12 篇成稿 + 4 篇逆拆" />
      </div>

      {/* 双书用法 */}
      <div className="bg-mckinsey-navy text-white rounded-xl p-6 mb-5">
        <h3 className="font-semibold mb-3">双书怎么用（先说硬事实）</h3>
        <p className="text-sm text-white/80 leading-relaxed mb-4">{data.guide}</p>
        <div className="grid md:grid-cols-2 gap-3">
          {data.guideSteps.map((s, i) => (
            <div key={i} className="bg-white/5 rounded-lg border border-white/10 px-4 py-3 text-sm leading-relaxed">{s}</div>
          ))}
        </div>
        <p className="text-xs text-mckinsey-gold mt-4">{data.guideNote}</p>
      </div>

      {/* 阶段 */}
      <div className="grid md:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
        {data.phases.map((p) => (
          <div key={p.id} className="bg-white rounded-xl border border-mckinsey-border p-4">
            <div className="flex items-center justify-between mb-1">
              <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-mckinsey-navy text-white">{p.id}</span>
              <span className="text-[11px] text-mckinsey-muted">W{p.from}–W{p.to}</span>
            </div>
            <div className="text-sm font-semibold text-mckinsey-navy mb-2">{p.name}</div>
            <div className="text-[11px] text-mckinsey-muted leading-relaxed">{p.focus}</div>
            <div className="text-[11px] text-mckinsey-teal mt-2">产出：{p.deliver}</div>
          </div>
        ))}
      </div>

      {/* 三遍四步 */}
      <div className="bg-white rounded-xl border border-mckinsey-border p-6 mb-5">
        <h3 className="font-semibold text-mckinsey-navy mb-1">三遍四步深读法</h3>
        <p className="text-xs text-mckinsey-muted mb-4">把「宏观 → 精读 → 确认 → 查缺补漏」固化成可重复的读法（来自 L02 单书精读法）</p>
        <div className="grid md:grid-cols-2 gap-3">
          {PASSES.map((p) => (
            <div key={p.n} className="rounded-lg border border-mckinsey-border bg-mckinsey-light/50 p-4">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-mckinsey-teal/10 text-mckinsey-teal">{p.n}</span>
                <span className="text-sm font-semibold text-mckinsey-navy">{p.en}</span>
                <span className="text-[11px] text-mckinsey-muted ml-auto">{p.wk}</span>
              </div>
              <div className="text-xs text-mckinsey-steel">{p.goal}</div>
              <p className="text-xs text-mckinsey-muted leading-relaxed mt-2">{p.how}</p>
              <div className="text-[11px] text-mckinsey-teal mt-2">产出：{p.out} · 判准：{p.pass}</div>
            </div>
          ))}
        </div>
      </div>

      {/* 八条思想精华 */}
      <details className="bg-white rounded-xl border border-mckinsey-border p-5 mb-5">
        <summary className="cursor-pointer font-semibold text-mckinsey-navy">八条思想精华 · 内化锚点（点击展开）</summary>
        <div className="grid md:grid-cols-2 gap-3 mt-4">
          {IDEAS.map(([n, t, d]) => (
            <div key={n} className="flex gap-3 rounded-lg border border-mckinsey-border px-3 py-2.5">
              <span className="w-6 h-6 shrink-0 rounded-full bg-mckinsey-gold/15 text-amber-700 flex items-center justify-center text-xs font-semibold">{n}</span>
              <div><div className="text-sm font-medium text-mckinsey-navy">{t}</div><div className="text-xs text-mckinsey-muted mt-0.5">{d}</div></div>
            </div>
          ))}
        </div>
      </details>

      {/* 周表 */}
      <div className="bg-white rounded-xl border border-mckinsey-border p-5 mb-5">
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <h3 className="font-semibold text-mckinsey-navy mr-2">逐周任务</h3>
          <Chip active={phase === 'ALL'} onClick={() => setPhase('ALL')}>全部 {data.weeks.length}</Chip>
          {data.phases.map((p) => <Chip key={p.id} active={phase === p.id} onClick={() => setPhase(p.id)}>{p.id}</Chip>)}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] text-sm">
            <thead className="bg-mckinsey-light text-xs text-mckinsey-muted">
              <tr>{['周', 'MBB 双书主线（L02 → L01）', 'MBB 产出', '情景题任务', 'CSSBB 支线', '里程碑 / 验收'].map((h) => <th key={h} className="text-left px-3 py-2.5 font-medium whitespace-nowrap">{h}</th>)}</tr>
            </thead>
            <tbody>
              {weeks.map((w) => {
                const n = Number(w.id.replace(/\D/g, ''));
                const active = n === cur;
                return (
                  <tr key={w.id} className={`border-t border-mckinsey-border align-top ${active ? 'bg-mckinsey-teal/5' : ''}`}>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className={`font-mono text-xs px-2 py-0.5 rounded ${active ? 'bg-mckinsey-teal text-white' : 'bg-mckinsey-light text-mckinsey-navy'}`}>{w.id}</span>
                      {active && <div className="text-[10px] text-mckinsey-teal mt-1">本周</div>}
                    </td>
                    <td className="px-3 py-3 min-w-[240px] text-mckinsey-navy leading-relaxed">{w.mbb}</td>
                    <td className="px-3 py-3 text-xs text-mckinsey-muted leading-relaxed min-w-[180px]">{w.out}</td>
                    <td className="px-3 py-3 text-xs text-mckinsey-steel leading-relaxed min-w-[180px]">{w.case}</td>
                    <td className="px-3 py-3 text-xs text-mckinsey-muted leading-relaxed min-w-[180px]">{w.cssbb}</td>
                    <td className="px-3 py-3 text-xs text-mckinsey-teal leading-relaxed min-w-[160px]">{w.ms}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 阶梯 + rubric */}
      <div className="grid lg:grid-cols-2 gap-5 mb-5">
        <div className="bg-white rounded-xl border border-mckinsey-border p-5">
          <h3 className="font-semibold text-mckinsey-navy mb-3">情景题四级阶梯</h3>
          <div className="space-y-3">
            {data.staircase.map((s) => (
              <div key={s.lv} className="rounded-lg border border-mckinsey-border p-3">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-mckinsey-navy text-white">{s.lv}</span>
                  <span className="text-sm font-medium text-mckinsey-navy">{s.name}</span>
                  <span className="text-[11px] text-mckinsey-muted ml-auto">{s.weeks} · {s.count}</span>
                </div>
                <div className="text-xs text-mckinsey-muted leading-relaxed">{s.how}</div>
                <div className="text-[11px] text-mckinsey-teal mt-1.5">通过标准：{s.pass}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-mckinsey-border p-5">
          <h3 className="font-semibold text-mckinsey-navy mb-3">范文评分口径（rubric）</h3>
          <ol className="space-y-2">
            {data.rubric.map((r, i) => (
              <li key={i} className="flex gap-3 text-xs text-mckinsey-muted leading-relaxed">
                <span className="w-5 h-5 shrink-0 rounded-full bg-mckinsey-light text-mckinsey-steel flex items-center justify-center text-[11px] font-semibold">{i + 1}</span>
                <span>{r}</span>
              </li>
            ))}
          </ol>
          <h4 className="font-semibold text-mckinsey-navy mt-5 mb-2">周节奏</h4>
          <div className="space-y-1.5">
            {data.rhythm.map((r, i) => (
              <div key={i} className="flex gap-3 text-xs">
                <span className="w-16 shrink-0 font-medium text-mckinsey-teal">{r.slot}</span>
                <span className="text-mckinsey-muted">{r.content}</span>
                <span className="ml-auto text-mckinsey-muted">{r.hours}h</span>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-mckinsey-muted mt-3 leading-relaxed">{data.rhythmNotes}</p>
        </div>
      </div>

      {/* CSSBB 支线 + 里程碑 */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border border-mckinsey-border p-5">
          <h3 className="font-semibold text-mckinsey-navy mb-2">CSSBB 支线 · 查缺补漏</h3>
          <p className="text-xs text-mckinsey-muted leading-relaxed mb-3">{data.cssNotes}</p>
          <div className="space-y-1.5">
            {data.cssUnits.map((u) => (
              <div key={u.unit} className="flex gap-3 text-xs border-b border-mckinsey-border pb-1.5">
                <span className="font-mono text-mckinsey-teal w-5">{u.unit}</span>
                <span className="text-mckinsey-navy w-24 shrink-0">{u.name}</span>
                <span className="text-mckinsey-muted flex-1">{u.bok} · {u.weeks}</span>
                <span className="text-mckinsey-muted text-right">{u.out}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-mckinsey-border p-5">
          <h3 className="font-semibold text-mckinsey-navy mb-3">月度里程碑</h3>
          <div className="space-y-3">
            {data.milestones.map((m) => (
              <div key={m.month} className="rounded-lg border border-mckinsey-border px-3 py-2.5">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono text-xs text-mckinsey-teal">{m.month}</span>
                  <span className="text-[11px] text-mckinsey-muted">{m.weeks}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {m.items.map((it, i) => <span key={i} className="text-[11px] px-2 py-0.5 rounded-full bg-mckinsey-light text-mckinsey-navy">{it}</span>)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
