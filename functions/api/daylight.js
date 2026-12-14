// 返回访客的大致经纬度，供前端计算当地日出日落。
//
// 位置直接取自 Cloudflare 请求上下文 request.cf —— 不经过任何第三方 IP 定位服务，
// 访客 IP 不会因此交给别人。免费计划的精度是城市级，够判断昼夜。
//
// ⚠️ 平台绑定：request.cf 是 Cloudflare 专有能力。搬到腾讯云时这一行要换掉
//    （解析 X-Forwarded-For + IP 库，或直接删掉这个功能让主题退回系统偏好）。
//    契约不变：返回 { latitude, longitude, timezone }，前端不用改。
//    绑定清单见 HANDOVER.md 第 13.1 节。
//
// 只在 /api/daylight 上跑，静态资源不受影响。
//
// 加固：每个 IP 每分钟最多 60 次（复用 D1 限流表；env.DB 未绑定时跳过限流，不影响主题回退）。

import { enforceRateLimit } from './_lib/rate-limit.js';

const RATE_LIMIT = { scope: 'daylight:get', limit: 60, windowMs: 60 * 1000 };

export async function onRequestGet({ request, env }) {
  const limited = await enforceRateLimit(request, env?.DB, RATE_LIMIT);
  if (limited) return limited;

  const cf = request.cf ?? {};

  const toNumber = (value) => {
    const num = typeof value === 'string' ? Number(value) : value;
    return Number.isFinite(num) ? num : null;
  };

  const body = {
    latitude: toNumber(cf.latitude),
    longitude: toNumber(cf.longitude),
    timezone: typeof cf.timezone === 'string' ? cf.timezone : null,
  };

  return new Response(JSON.stringify(body), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      // 位置是访客私有的，不进 CDN 缓存
      'cache-control': 'private, no-store',
      'x-robots-tag': 'noindex',
    },
  });
}
