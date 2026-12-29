import Head from 'next/head';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import MbbMaps from '@/components/learn/mbb/MbbMaps';
import MbbMapping from '@/components/learn/mbb/MbbMapping';
import MbbIndex from '@/components/learn/mbb/MbbIndex';
import MbbBok from '@/components/learn/mbb/MbbBok';
import MbbPlan from '@/components/learn/mbb/MbbPlan';
import MbbEssays from '@/components/learn/mbb/MbbEssays';
import MbbMe from '@/components/learn/mbb/MbbMe';
import ChapterQuickStart from '@/components/learn/mbb/ChapterQuickStart';
import AuthGuard from '@/components/auth/AuthGuard';

type Tab = 'overview' | 'maps' | 'mapping' | 'index' | 'bok' | 'plan' | 'essays' | 'me';

const TABS: [Tab, string][] = [
  ['overview', '总览'],
  ['maps', '思维导图 87'],
  ['mapping', '双书对读 32'],
  ['index', '开卷速查'],
  ['bok', 'BOK 84'],
  ['plan', '28 周计划'],
  ['essays', '范文与案例'],
  ['me', '我的学习成果'],
];

const HERO = [
  { label: '题库总量', value: '891', sub: 'CSSBB 475 + MBB 416' },
  { label: '思维导图', value: '87', sub: '42 对中英 + 3 宏观' },
  { label: '导图节点', value: '5,226', sub: 'L02 27 章 + L01 8 章' },
  { label: '学习计划', value: '28 周', sub: 'P0 启动 → P5 冲刺' },
  { label: 'BOK 对照', value: '84 条', sub: 'Create/Evaluate 29 条' },
  { label: '范文 / 案例', value: '4 + 1', sub: 'PB-1~4 + Supreme Motors' },
  { label: '开卷索引', value: '62 术语', sub: '12 公式 · L01 独有清单' },
  { label: '一键开练', value: 'go=1', sub: '导图 / BOK / 索引直达答题' },
];

const FEATURES: { tab: Tab; icon: string; title: string; desc: string; stat: string }[] = [
  { tab: 'maps', icon: '🗺', title: '三层思维导图', desc: '宏观全景 / 7 个分节 / 27 单章 + L01 八章精读图；中英双语、节点搜索、考点定位、xmind 下载。', stat: '87 张 · 5,226 节点' },
  { tab: 'mapping', icon: '📖', title: '双书对读表', desc: '32 个主题精准对位：L01 查 BOK 原文，L02 查题与范文；按优先级和周次筛选。', stat: 'L01 × L02' },
  { tab: 'index', icon: '⚡', title: '开卷双索引', desc: '术语 / 章页 / 公式 / L01 独有内容 / 题型反查，考场上 30 秒定位。', stat: '62 + 27 + 12' },
  { tab: 'bok', icon: '🎯', title: 'BOK 逐条对照', desc: '84 条官方 BOK 落到双书页码与导图，标出 29 条 Create/Evaluate 情景命题层级。', stat: '84 条 · 6 域' },
  { tab: 'plan', icon: '📅', title: '28 周学习计划', desc: '六阶段、四级情景题阶梯、三遍四步读法、rubric、周节奏、CSSBB 支线与月度里程碑。', stat: 'W1 → W28' },
  { tab: 'essays', icon: '✍️', title: '范文与情景案例', desc: 'PB-1~4 英文范文原文 + Supreme Motors 案例（题面 / 参考答案，中英双语）。', stat: '4 篇 + 1 案例' },
  { tab: 'me', icon: '📊', title: '我的学习成果', desc: '读取题库记录：做题量、正确率、按来源/能力域分布、周打卡、范文与案例已读。', stat: '只读看板' },
  { tab: 'overview', icon: '🧭', title: '两本书的分工', desc: 'L01（Kubiak）是 ASQ 官方手册、BOK 原文权威；L02（Urdhwareshe）是备考书，题与范文最值钱。', stat: '双书主线' },
];

export default function MbbOverviewPage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('overview');
  const [mapId, setMapId] = useState<string | null>(null);

  useEffect(() => {
    const m = router.query.map;
    if (typeof m === 'string' && m) { setMapId(m); setTab('maps'); }
  }, [router.query.map]);

  const openMap = (id: string) => { setMapId(id); setTab('maps'); };

  return (
    <>
      <Head>
        <title>MBB 双书精读 · 导图与题库 | AI Quality Portal</title>
        <meta name="description" content="ASQ CMBB 备考：87 张思维导图、双书对读、BOK 84 条、28 周计划、范文案例与个人学习成果看板。" />
      </Head>

      <div className="min-h-screen bg-mckinsey-light">
        {/* ---------- Hero ---------- */}
        <div className="bg-mckinsey-navy text-white">
          <div className="max-w-7xl mx-auto px-6 py-12">
            <div className="inline-block text-xs px-2.5 py-1 rounded-full border border-mckinsey-gold/50 text-mckinsey-gold mb-4">MBB · Certified Master Black Belt</div>
            <span className="inline-block ml-2 text-xs px-2.5 py-1 rounded-full bg-mckinsey-gold text-mckinsey-navy font-semibold mb-4">VIP 专享</span>
            <h1 className="text-3xl md:text-4xl font-semibold mb-3">MBB 备考 · 双书精读与导图总览</h1>
            <p className="text-sm text-white/70 max-w-3xl leading-relaxed mb-8">
              把读书助手的全部成果搬上网站：L01 官方手册 × L02 备考书双线对读、
              87 张中英思维导图、84 条 BOK 对照、28 周计划、4 篇范文与 Supreme Motors 案例，
              并接入题库 /bank/ 的个人学习成果看板。
            </p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {HERO.map((s) => (
                <div key={s.label} className="bg-white/5 rounded-lg p-3.5 border border-white/10">
                  <div className="text-[11px] text-white/50">{s.label}</div>
                  <div className="text-xl font-semibold mt-0.5">{s.value}</div>
                  <div className="text-[11px] text-white/50 mt-0.5">{s.sub}</div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-3 mt-6">
              <button onClick={() => setTab('maps')} className="text-sm px-5 py-2 rounded-lg bg-mckinsey-teal text-white hover:bg-mckinsey-teal/90">开始看导图 →</button>
              <button onClick={() => setTab('me')} className="text-sm px-5 py-2 rounded-lg border border-white/25 text-white hover:bg-white/10">查看我的成果</button>
              <a href="/bank/" className="text-sm px-5 py-2 rounded-lg border border-mckinsey-gold/50 text-mckinsey-gold hover:bg-mckinsey-gold/10">打开题库 /bank/ ↗</a>
            </div>
          </div>
        </div>

        {/* 导图、BOK、计划、范文、学习成果与题库仅对 VIP 开放；数据 /mbb/* 另由 nginx 门禁 */}
        <AuthGuard requiredRole="vip" fallback="upgrade">
        {/* ---------- Tabs ---------- */}
        <div className="sticky top-16 z-30 bg-white/95 backdrop-blur border-b border-mckinsey-border">
          <div className="max-w-7xl mx-auto px-6">
            <div className="flex gap-1 overflow-x-auto py-2">
              {TABS.map(([k, label]) => (
                <button
                  key={k}
                  onClick={() => setTab(k)}
                  className={`px-3.5 py-2 text-sm whitespace-nowrap rounded-lg transition ${
                    tab === k ? 'bg-mckinsey-navy text-white' : 'text-mckinsey-muted hover:bg-mckinsey-light hover:text-mckinsey-navy'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ---------- Body ---------- */}
        <div className="max-w-7xl mx-auto px-6 py-8">
          {tab === 'overview' && (
            <div>
              <div className="mb-6"><ChapterQuickStart /></div>
              <div className="bg-white rounded-xl border border-mckinsey-border p-6 mb-6">
                <h2 className="text-xl font-semibold text-mckinsey-navy mb-2">读书助手的全部成果，一页进入</h2>
                <p className="text-sm text-mckinsey-muted leading-relaxed mb-5">
                  这套体系按「官方 BOK → 双书对读 → 导图内化 → 计划执行 → 情景产出 → 题库验证」组织。
                  上方每个模块都是可浏览、可筛选的；思维导图全部可下载原文件，题库入口与学习成果看板共用 /bank/ 账号。
                </p>
                <div className="grid md:grid-cols-2 gap-3">
                  {FEATURES.map((f) => (
                    <button
                      key={f.title}
                      onClick={() => setTab(f.tab)}
                      className="text-left rounded-xl border border-mckinsey-border p-4 hover:border-mckinsey-teal hover:shadow-sm transition bg-white"
                    >
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="text-lg">{f.icon}</span>
                        <span className="font-semibold text-mckinsey-navy">{f.title}</span>
                        <span className="ml-auto text-[11px] font-mono text-mckinsey-teal">{f.stat}</span>
                      </div>
                      <p className="text-xs text-mckinsey-muted leading-relaxed">{f.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-5">
                <div className="bg-mckinsey-navy text-white rounded-xl p-6">
                  <h3 className="font-semibold mb-3">L01 · Kubiak 官方手册</h3>
                  <p className="text-sm text-white/75 leading-relaxed mb-3">
                    《The Certified Six Sigma Master Black Belt Handbook》——ASQ 指定教材。
                    章节几乎就是 BOK 编号，Appendix 2（印刷 p459–469）收录官方 BOK 原文。
                  </p>
                  <p className="text-xs text-mckinsey-gold">定位：定义权威、原文在哪。已做 8 个 P0 章的精读导图（Ch1/2/3/5/6/9/13/16）。</p>
                </div>
                <div className="bg-white rounded-xl border border-mckinsey-border p-6">
                  <h3 className="font-semibold text-mckinsey-navy mb-3">L02 · Urdhwareshe 备考书</h3>
                  <p className="text-sm text-mckinsey-muted leading-relaxed mb-3">
                    《Becoming a Certified Six Sigma Master Black Belt》——27 章、7 个 Section。
                    分节习题、100 题全真模考、4 篇范文都在这里。
                  </p>
                  <p className="text-xs text-mckinsey-teal">定位：框架、题感与范文。27 章 + 7 分节 + 3 宏观导图，中英双版齐全。</p>
                </div>
              </div>

              <p className="text-xs text-mckinsey-muted leading-relaxed border-t border-mckinsey-border pt-6 mt-8">
                内容由读书助手依据两本教材、ASQ BOK 与现有学习资料整理；本站与 ASQ 及任何认证机构无隶属关系。
                考试形式、报名条件与可携带资料请以最新官方简章为准。题库 /bank/ 与本站共用门户账号，章页表与导图均可一键直达对应章节题目。
              </p>
            </div>
          )}

          {tab === 'maps' && <MbbMaps requestedId={mapId} />}
          {tab === 'mapping' && <MbbMapping />}
          {tab === 'index' && <MbbIndex onOpenMap={openMap} />}
          {tab === 'bok' && <MbbBok onOpenMap={openMap} />}
          {tab === 'plan' && <MbbPlan />}
          {tab === 'essays' && <MbbEssays />}
          {tab === 'me' && <MbbMe />}
        </div>
        </AuthGuard>
      </div>
    </>
  );
}
