// 从反向代理请求里取客户端 IP（零依赖，可单测）。
//
// Cloudflare 部署不经过这里：那是 functions/api/daylight.js 用 request.cf。
// 本文件只服务「搬到自建服务器后 server/index.mjs 经 Nginx/Caddy 反代」的场景。
//
// 安全规则：
//   1. 只有 TCP 对端（req.socket.remoteAddress）在 TRUSTED_PROXIES 里时才看 X-Forwarded-For；
//      否则客户端能直连应用端口并伪造整个头，所以直接忽略 XFF、用对端地址。
//   2. 即使是可信代理传来的 XFF，也从右往左跳过可信代理后的第一个地址才是客户端：
//      Nginx 的 $proxy_add_x_forwarded_for 会把真实对端追加到右侧，
//      客户端自己在左侧塞的条目不会被采信。
//   3. 默认只信任本机回环（Nginx/Caddy 与应用同机，反代到 127.0.0.1:8787）。
//      代理在其它机器/容器时用环境变量 TRUSTED_PROXIES 配置逗号分隔的代理地址。

export const DEFAULT_TRUSTED_PROXIES = Object.freeze(['127.0.0.1', '::1']);

/** 去掉 IPv4-mapped IPv6 前缀与空白，便于比较 */
export function normalizeIp(value) {
  let ip = String(value ?? '').trim();
  if (ip.toLowerCase().startsWith('::ffff:')) ip = ip.slice(7);
  return ip;
}

/** 解析 TRUSTED_PROXIES 环境变量；留空时用默认（仅回环） */
export function parseTrustedProxies(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') return [...DEFAULT_TRUSTED_PROXIES];
  return raw
    .split(',')
    .map(normalizeIp)
    .filter(Boolean);
}

/**
 * @param {{ socket?: { remoteAddress?: string }, headers?: Record<string, string | string[] | undefined> }} req
 * @param {string[]} trustedProxies
 */
export function clientIp(req, trustedProxies = DEFAULT_TRUSTED_PROXIES) {
  const remote = normalizeIp(req?.socket?.remoteAddress ?? '');
  const trusted = new Set(trustedProxies.map(normalizeIp).filter(Boolean));
  if (!remote || !trusted.has(remote)) return remote || 'unknown';

  const header = req?.headers?.['x-forwarded-for'];
  const raw = Array.isArray(header) ? header.join(',') : typeof header === 'string' ? header : '';
  const entries = raw
    .split(',')
    .map(normalizeIp)
    .filter(Boolean);

  // 从右往左（先看 TCP 对端，再看 XFF 最右项）跳过可信代理，第一个不可信地址即客户端
  const chain = [...entries, remote];
  let result = remote;
  for (let i = chain.length - 1; i >= 0; i -= 1) {
    result = chain[i];
    if (!trusted.has(result)) break;
  }
  return result || 'unknown';
}
