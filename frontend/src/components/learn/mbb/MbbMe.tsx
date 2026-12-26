'use client';

import { useEffect, useMemo, useState } from 'react';
import type { MbbState, PlanData, QIndex, QIndexRow } from './types';
import { ErrorBox, Loading, MiniStat, SectionTitle, useJson } from './shared';
import ChapterQuickStart from './ChapterQuickStart';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const pct = (n: number, d: number) => (d ? Math.round(n / d * 100) : 0);
const fmt = (ts: number) => {
  if (!ts) return '—';
  const d = new Date(ts);
  return `${d.getMonth() + 1}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const dayStr = (ts: number) => new Date(ts).toDateString();

type Bucket = { n: number; done: number; ok: number };
type Stat = {
  attempted: number; correct: number; accuracy: number; coverage: number; score: number;
  activeDays: number; doneWeeks: number; passed: number; today: number; week: number;
  byBank: Record<string, Bucket>; bySource: Record<string, Bucket>; byDomain: Record<string, Bucket & { name: string; bank: string }>;
  wrong: { q: QIndexRow; t: number }[]; due: number;
  sessions: NonNullable<MbbState['sessions']>; logs: NonNullable<MbbState['logs']>;
};

function compute(st: MbbState, qi: QIndex, plan: PlanData): Stat {
  const qmap = new Map(qi.rows.map((r) => [r[0], r]));
  const ans = st.ans || {};
  const now = Date.now();
  const wkStart = new Date(); wkStart.setHours(0, 0, 0, 0); wkStart.setDate(wkStart.getDate() - ((wkStart.getDay() + 6) % 7));
  const out: Stat = {
    attempted: 0, correct: 0, accuracy: 0, coverage: 0, score: 0, activeDays: 0,
    doneWeeks: 0, passed: 0, today: 0, week: 0,
    byBank: { CSSBB: { n: 0, done: 0, ok: 0 }, MBB: { n: 0, done: 0, ok: 0 } },
    bySource: {}, byDomain: {}, wrong: [], due: 0,
    sessions: (st.sessions || []).slice().sort((a, b) => b.at - a.at),
    logs: (st.logs || []).slice().sort((a, b) => b.at - a.at),
  };
  const bump = (bag: Record<string, Bucket>, k: string, bank: string) => {
    if (!bag[k]) bag[k] = { n: 0, done: 0, ok: 0 };
    bag[k].n++;
    const rec = ans[qid];
    if (rec && rec.n > 0) {
      out.byBank[bank].done++;
      bag[k].done++;
      if (rec.ok) { out.byBank[bank].ok++; bag[k].ok++; }
    }
  };
  let qid = '';
  for (const r of qi.rows) {
    qid = r[0];
    const bank = r[1] === 0 ? 'CSSBB' : 'MBB';
    const type = r[2] || '未分类';
    const domKey = bank === 'MBB' ? (r[5] || r[3] || '其他') : (r[3] || '其他');
    const domName = bank === 'MBB' ? (r[6] || domKey) : (r[4] || domKey);
    out.byBank[bank].n++;
    bump(out.bySource, `${bank} · ${type}`, bank);
    if (!out.byDomain[domKey]) out.byDomain[domKey] = { n: 0, done: 0, ok: 0, name: domName, bank };
    out.byDomain[domKey].n++;
    const rec = ans[qid];
    if (!rec || !rec.n) continue;
    out.attempted++; out.today++; out.week++;
    const d = out.byDomain[domKey]; d.done++;
    if (rec.ok) { out.correct++; d.ok++; }
    if (rec.t && now - rec.t < 14 * 86400000) { /* 活跃天数在下方统一统计 */ }
    if (rec.t >= wkStart.getTime()) { /* 本周计数使用 rec.t 过滤，下面单独算 */ }
    if (!rec.ok) out.wrong.push({ q: r, t: rec.t || 0 });
    else if (now - (rec.t || 0) > 6 * 86400000) out.due++;
  }
  // today / week 用时间戳精确过滤
  out.today = 0; out.week = 0;
  for (const r of qi.rows) {
    const rec = ans[r[0]];
    if (!rec || !rec.n || !rec.t) continue;
    if (dayStr(rec.t) === dayStr(now)) out.today++;
    if (rec.t >= wkStart.getTime()) out.week++;
  }
  out.accuracy = pct(out.correct, out.attempted);
  out.coverage = pct(out.attempted, qi.total);
  out.wrong.sort((a, b) => b.t - a.t);

  const active = new Set<string>();
  Object.values(ans).forEach((r) => { if (r.t && now - r.t < 14 * 86400000) active.add(dayStr(r.t)); });
  (st.logs || []).forEach((l) => { const t = new Date(l.date + 'T00:00:00').getTime(); if (now - t < 14 * 86400000) active.add(l.date); });
  out.activeDays = active.size;

  const start = st.startDate || plan.defaults.startDate || '2026-12-21';
  const days = Math.floor((now - new Date(start + 'T00:00:00').getTime()) / 86400000);
  out.passed = clamp(Math.floor(days / 7) + 1, 1, plan.weeks.length);
  out.doneWeeks = plan.weeks.filter((w) => st.tasks?.[w.id]?.done).length;
  const covPts = qi.total ? out.attempted / qi.total * 30 : 0;
  const accPts = out.attempted ? out.correct / out.attempted * 30 * Math.min(1, out.attempted / 20) : 0;
  const consPts = Math.min(10, out.activeDays) / 10 * 20;
  const planPts = Math.min(1, out.passed ? out.doneWeeks / out.passed : 0) * 20;
  out.score = Math.round(clamp(covPts + accPts + consPts + planPts, 0, 100));
  return out;
}

function Bar({ done, total, color = '#00A0AF' }: { done: number; total: number; color?: string }) {
  return (
    <div className="h-1.5 bg-mckinsey-light rounded-full overflow-hidden">
      <div className="h-full rounded-full" style={{ width: `${pct(done, total)}%`, background: color }} />
    </div>
  );
}

export default function MbbMe() {
  const qiQ = useJson<QIndex>('/mbb/qindex.json');
  const planQ = useJson<PlanData>('/mbb/plan.json');
  const [st, setSt] = useState<MbbState | null>(null);
  const [token, setToken] = useState('');
  const [user, setUser] = useState('');
  const [source, setSource] = useState<'local' | 'server'>('local');
  const [sync, setSync] = useState<{ rev: number; updatedAt: number } | null>(null);
  const [note, setNote] = useState('');

  const load = async () => {
    let local: MbbState | null = null;
    try { local = JSON.parse(localStorage.getItem('mbb_state_v1') || 'null'); } catch { local = null; }
    // 与 /bank/ 共用门户 auth_token（统一身份）
    const tk = localStorage.getItem('auth_token') || localStorage.getItem('mbb_token') || '';
    let u = '';
    if (tk) {
      try {
        const me = await fetch('/api/v1/auth/me', { headers: { Authorization: 'Bearer ' + tk } });
        if (me.ok) {
          const p = await me.json();
          u = p.nickname || p.email || p.phone || '';
        } else if (me.status === 401) {
          localStorage.removeItem('auth_token');
          localStorage.removeItem('mbb_token');
          setToken(''); setUser(''); setSt(local); setSource('local');
          return;
        }
      } catch { /* 离线时回退本机缓存 */ }
    }
    if (!u) {
      try { u = JSON.parse(localStorage.getItem('mbb_user') || 'null')?.display || ''; } catch { u = ''; }
    }
    setToken(tk); setUser(u); setSt(local); setSource('local');
    if (tk) {
      try {
        const r = await fetch('/bank/api/state', { headers: { Authorization: 'Bearer ' + tk } });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const d = await r.json();
        if (d.state) { setSt(d.state); setSource('server'); setSync({ rev: d.rev || 0, updatedAt: d.updatedAt || 0 }); }
      } catch (e) {
        setNote('在线同步读取失败，当前显示本机记录（' + String(e) + '）');
      }
    }
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (qiQ.loading || planQ.loading) return <Loading />;
  if (qiQ.error || planQ.error || !qiQ.data || !planQ.data) return <ErrorBox msg={qiQ.error || planQ.error || '无数据'} />;

  const qi = qiQ.data, plan = planQ.data;
  const s = useMemo(() => st ? compute(st, qi, plan) : null, [st, qi, plan]);
  const wi = s ? clamp(s.passed, 1, plan.weeks.length) : 1;
  const week = plan.weeks[wi - 1];
  const reads = Object.keys(st?.reads || {}).filter((k) => (st?.reads || {})[k]);
  const caseReads = Object.keys(st?.caseReads || {}).filter((k) => (st?.caseReads || {})[k]);
  const msDone = Object.values(st?.ms || {}).filter((v) => v?.done).length;

  return (
    <div>
      <SectionTitle
        title="我的学习成果"
        sub="使用 aidmaic.top 门户账号，直接读取题库（/bank/）的同一份学习记录：做题、正确率、按来源/能力域分布、周打卡、范文与案例已读。只读展示。"
      />

      {/* 同步状态 */}
      <div className="bg-mckinsey-navy text-white rounded-xl p-5 mb-5 flex flex-wrap items-center gap-4">
        <div className="flex-1 min-w-[240px]">
          <div className="text-sm font-semibold">{token ? (user ? `门户账号 · ${user}` : '门户账号已登录') : '本机模式 · 未登录门户账号'}</div>
          <div className="text-xs text-white/60 mt-1">
            数据来源：{source === 'server' ? '云端同步（/bank/api/state）' : '本机浏览器 localStorage'}
            {sync ? ` · rev ${sync.rev} · 更新于 ${fmt(sync.updatedAt)}` : ''}
            {note ? ` · ${note}` : ''}
          </div>
        </div>
        <button onClick={load} className="text-xs px-3 py-1.5 rounded-lg border border-white/20 hover:bg-white/10">刷新</button>
        <a href={token ? '/bank/' : '/login?next=%2Flearn%2Fmbb'} className="text-xs px-3 py-1.5 rounded-lg bg-mckinsey-teal hover:bg-mckinsey-teal/90">
          {token ? '打开题库' : '前往门户登录'}
        </a>
      </div>

      <div className="mb-5"><ChapterQuickStart /></div>

      {!s || !st ? (
        <div className="bg-white rounded-xl border border-mckinsey-border p-16 text-center">
          <div className="text-4xl mb-4">📊</div>
          <h3 className="text-lg font-semibold text-mckinsey-navy mb-2">还没有学习记录</h3>
          <p className="text-sm text-mckinsey-muted mb-5">到题库做一组诊断题，或按计划打卡本周任务，这里就会自动显示成果。</p>
          <a href="/bank/" className="inline-block text-sm px-5 py-2 rounded-lg bg-mckinsey-teal text-white">进入题库 →</a>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
            <MiniStat label="学习状态分" value={`${s.score} / 100`} sub={s.score >= 80 ? '状态很好' : s.score >= 60 ? '在轨' : s.score >= 40 ? '需要加力' : '刚起步'} />
            <MiniStat label="已做题" value={`${s.attempted} / ${qi.total}`} sub={`覆盖率 ${s.coverage}%`} />
            <MiniStat label="正确率" value={`${s.accuracy}%`} sub={`对 ${s.correct} 题`} />
            <MiniStat label="今日 / 本周" value={`${s.today} / ${s.week}`} sub={`近 14 天活跃 ${s.activeDays} 天`} />
          </div>

          <div className="bg-white rounded-xl border border-mckinsey-border p-5 mb-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-mckinsey-navy">题库覆盖</h3>
              <span className="text-xs text-mckinsey-muted">共 {qi.total} 题 · MBB 416 / CSSBB 475</span>
            </div>
            <div className="space-y-3">
              {(['MBB', 'CSSBB'] as const).map((b) => (
                <div key={b}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-mckinsey-navy">{b}</span>
                    <span className="text-mckinsey-muted">{s.byBank[b].done} / {s.byBank[b].n} · 正确率 {pct(s.byBank[b].ok, s.byBank[b].done)}%</span>
                  </div>
                  <Bar done={s.byBank[b].done} total={s.byBank[b].n} color={b === 'MBB' ? '#00A0AF' : '#C5A572'} />
                </div>
              ))}
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-5 mb-5">
            <div className="bg-white rounded-xl border border-mckinsey-border p-5">
              <h3 className="font-semibold text-mckinsey-navy mb-3">按来源</h3>
              <div className="space-y-2.5">
                {Object.entries(s.bySource).map(([k, v]) => (
                  <div key={k}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-mckinsey-navy">{k}</span>
                      <span className="text-mckinsey-muted">{v.done}/{v.n} · {pct(v.ok, v.done)}%</span>
                    </div>
                    <Bar done={v.done} total={v.n} />
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-mckinsey-border p-5">
              <h3 className="font-semibold text-mckinsey-navy mb-1">按能力域 · 掌握热力</h3>
              <p className="text-[11px] text-mckinsey-muted mb-3">每格：已做 / 总题 · 正确率</p>
              <div className="grid grid-cols-3 gap-2">
                {Object.entries(s.byDomain).map(([k, v]) => {
                  const acc = pct(v.ok, v.done);
                  const bg = v.done === 0 ? '#F5F7FA' : acc >= 85 ? '#D1FAE5' : acc >= 60 ? '#FEF3C7' : '#FEE2E2';
                  return (
                    <div key={k} className="rounded-lg border border-mckinsey-border px-2 py-2" style={{ background: bg }}>
                      <div className="text-[10px] font-mono text-mckinsey-navy">{k}</div>
                      <div className="text-[11px] text-mckinsey-muted truncate" title={v.name}>{v.name}</div>
                      <div className="text-xs font-medium text-mckinsey-navy mt-0.5">{v.done}/{v.n} · {acc}%</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-5 mb-5">
            <div className="bg-white rounded-xl border border-mckinsey-border p-5">
              <h3 className="font-semibold text-mckinsey-navy mb-1">本周任务 · {week?.id || '—'}</h3>
              <p className="text-[11px] text-mckinsey-muted mb-3">已打卡 {s.doneWeeks} / 已过 {s.passed} 周（计划执行分 {Math.round(Math.min(1, s.doneWeeks / s.passed) * 20)}/20）</p>
              {week && (
                <div className="space-y-2 text-xs">
                  <div><span className="font-semibold text-mckinsey-teal">双书主线：</span><span className="text-mckinsey-muted">{week.mbb}</span></div>
                  <div><span className="font-semibold text-mckinsey-teal">产出：</span><span className="text-mckinsey-muted">{week.out}</span></div>
                  <div><span className="font-semibold text-mckinsey-teal">情景题：</span><span className="text-mckinsey-muted">{week.case}</span></div>
                  <div><span className="font-semibold text-mckinsey-teal">CSSBB：</span><span className="text-mckinsey-muted">{week.cssbb}</span></div>
                  <div><span className="font-semibold text-mckinsey-teal">里程碑：</span><span className="text-mckinsey-muted">{week.ms}</span></div>
                  <div className={`pt-2 ${st.tasks?.[week.id]?.done ? 'text-emerald-700' : 'text-mckinsey-muted'}`}>
                    {st.tasks?.[week.id]?.done ? '✓ 本周已打卡' : '○ 本周尚未打卡（在题库计划页打卡）'}
                  </div>
                </div>
              )}
            </div>
            <div className="bg-white rounded-xl border border-mckinsey-border p-5">
              <h3 className="font-semibold text-mckinsey-navy mb-3">产出与里程碑</h3>
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="rounded-lg border border-mckinsey-border px-3 py-2">
                  <div className="text-xs text-mckinsey-muted">范文已读</div>
                  <div className="text-sm font-medium text-mckinsey-navy mt-0.5">{reads.length} / 4</div>
                  <div className="text-[11px] text-mckinsey-muted mt-1">{reads.join(' · ') || '—'}</div>
                </div>
                <div className="rounded-lg border border-mckinsey-border px-3 py-2">
                  <div className="text-xs text-mckinsey-muted">案例已读</div>
                  <div className="text-sm font-medium text-mckinsey-navy mt-0.5">{caseReads.length ? '已完成' : '未开始'}</div>
                  <div className="text-[11px] text-mckinsey-muted mt-1">{caseReads.join(' · ') || 'SML-CASE'}</div>
                </div>
                <div className="rounded-lg border border-mckinsey-border px-3 py-2">
                  <div className="text-xs text-mckinsey-muted">月度里程碑</div>
                  <div className="text-sm font-medium text-mckinsey-navy mt-0.5">{msDone} / {plan.milestones.length}</div>
                </div>
                <div className="rounded-lg border border-mckinsey-border px-3 py-2">
                  <div className="text-xs text-mckinsey-muted">收藏 / 待复习</div>
                  <div className="text-sm font-medium text-mckinsey-navy mt-0.5">{Object.keys(st.starred || {}).length} / {s.due}</div>
                </div>
              </div>
              <div className="text-xs font-semibold text-mckinsey-navy mb-2">最近练习记录</div>
              <div className="space-y-1.5">
                {s.sessions.slice(0, 5).map((x) => (
                  <div key={x.id} className="flex gap-2 text-[11px] border-b border-mckinsey-border pb-1.5">
                    <span className="font-mono text-mckinsey-muted w-20 shrink-0">{fmt(x.at)}</span>
                    <span className="text-mckinsey-navy flex-1 truncate">{x.label || x.mode}</span>
                    <span className="text-mckinsey-muted">{x.correct}/{x.total} · {Math.round(x.durSec / 60)}min</span>
                  </div>
                ))}
                {!s.sessions.length && <div className="text-[11px] text-mckinsey-muted">暂无做题记录</div>}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-mckinsey-border p-5">
            <h3 className="font-semibold text-mckinsey-navy mb-3">错题本 · 最近 {Math.min(12, s.wrong.length)} 题</h3>
            <div className="space-y-2">
              {s.wrong.slice(0, 12).map(({ q, t }) => (
                <div key={q[0]} className="flex gap-3 rounded-lg border border-mckinsey-border px-3 py-2">
                  <span className="font-mono text-[10px] text-mckinsey-muted w-24 shrink-0 pt-0.5">{q[0]}</span>
                  <span className="text-xs text-mckinsey-navy flex-1 leading-relaxed">{q[7] || q[3]}</span>
                  <span className="text-[10px] text-mckinsey-muted shrink-0">{fmt(t)}</span>
                </div>
              ))}
              {!s.wrong.length && <div className="text-sm text-mckinsey-muted">暂无错题（或尚未开始做题）</div>}
            </div>
            <div className="mt-4 flex gap-3">
              <a href="/bank/" className="text-xs px-3 py-1.5 rounded-lg border border-mckinsey-border text-mckinsey-muted hover:border-mckinsey-teal">到题库二刷错题 →</a>
              <a href="/learn/mbb" className="text-xs px-3 py-1.5 rounded-lg border border-mckinsey-border text-mckinsey-muted hover:border-mckinsey-teal">回到总览</a>
            </div>
          </div>
        </>
      )}
      <p className="text-xs text-mckinsey-muted mt-5 leading-relaxed">
        统计口径与题库 APP 一致：状态分 = 覆盖度 30 + 正确率 30（题量不足打折）+ 近 14 天持续性 20 + 计划执行 20。
        「本机模式」时数据来自当前浏览器；登录题库账号后可读取云端最新记录。
      </p>
    </div>
  );
}
