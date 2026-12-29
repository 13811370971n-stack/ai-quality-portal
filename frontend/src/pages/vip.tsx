import Head from 'next/head';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import AuthGuard from '@/components/auth/AuthGuard';
import { safeNextPath } from '@/lib/nextPath';

// VIP 中转页。nginx 拦截 /bank/ 等 VIP 内容时 302 到 /vip?next=<原始 $request_uri>。
//   未登录 → AuthGuard 显示登录（登录后回到本页）
//   非 VIP → AuthGuard 显示升级
//   VIP    → AuthProvider 调 /auth/me 时已写入会话 cookie，这里跳回原地址
// nginx 传的是未再编码的 $request_uri，所以取 "next=" 之后的全部内容（保留 ?go=...&ch=...）。

function readNext(): string {
  const s = window.location.search;
  const i = s.indexOf('next=');
  return safeNextPath(i >= 0 ? s.slice(i + 5) : '/learn/mbb');
}

const BOUNCE_KEY = 'aiqp_vip_bounce';

function Bounce() {
  const [stuck, setStuck] = useState(false);
  const [next, setNext] = useState('/learn/mbb');

  useEffect(() => {
    const target = readNext();
    setNext(target);
    const now = Date.now();
    let hist: number[] = [];
    try { hist = (JSON.parse(sessionStorage.getItem(BOUNCE_KEY) || '[]') as number[]).filter((t) => now - t < 30000); } catch { hist = []; }
    // 30 秒内已经跳过两次还回到这里，说明会话 cookie 没有生效，停下来避免死循环
    if (hist.length >= 2) { setStuck(true); return; }
    try { sessionStorage.setItem(BOUNCE_KEY, JSON.stringify(hist.concat(now))); } catch { /* ignore */ }
    window.location.replace(target);
  }, []);

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <div className="text-center max-w-md">
        {stuck ? (
          <>
            <h2 className="text-xl font-bold text-mckinsey-navy mb-3">无法进入 VIP 内容</h2>
            <p className="text-sm text-mckinsey-muted mb-6">登录会话没有生效。请退出后重新登录；如果仍然不行，请通过页面右下角反馈告诉我们。</p>
            <button onClick={() => { try { sessionStorage.removeItem(BOUNCE_KEY); } catch { /* ignore */ } window.location.replace(next); }}
              className="btn-primary">重试</button>
          </>
        ) : (
          <p className="text-mckinsey-muted animate-pulse">正在进入 VIP 内容…</p>
        )}
      </div>
    </div>
  );
}

export default function VipGatePage() {
  return (
    <>
      <Head><title>VIP 专享 - AI Quality Portal</title></Head>
      <div className="pt-16">
        <div className="max-w-3xl mx-auto px-6 pt-10 text-center">
          <span className="inline-block text-xs px-2.5 py-1 rounded-full bg-mckinsey-gold text-mckinsey-navy font-semibold">VIP 专享</span>
          <p className="text-sm text-mckinsey-muted mt-3">
            <Link href="/learn/mbb" className="text-mckinsey-teal hover:underline">MBB 学习</Link> 与 题库 仅对 VIP 会员开放。
          </p>
        </div>
        <AuthGuard requiredRole="vip" fallback="upgrade">
          <Bounce />
        </AuthGuard>
      </div>
    </>
  );
}
