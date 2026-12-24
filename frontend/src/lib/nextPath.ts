/** 登录/注册后的安全回跳：只允许站内路径，避免开放重定向 */
export function safeNextPath(raw: unknown): string {
  if (typeof raw !== 'string') return '/';
  const p = raw.trim();
  if (!p.startsWith('/') || p.startsWith('//') || /[\\\r\n\0]/.test(p)) return '/';
  if (/^\/(login|register)(\/|$|\?)/.test(p)) return '/';
  return p;
}
