// 文章阅读量与点赞计数端点（Cloudflare Pages Functions + D1）。
//
// 契约：
//   GET  /api/stats?slug=<slug>             → { likes, views }
//   POST /api/stats { slug, kind, delta }   → { likes, views }
//
// ⚠️ 平台绑定：env.DB 是 Cloudflare D1 绑定（项目配置 DB -> marginalia-stats）。
//    搬到腾讯云时只需替换 createStatsStore(db) 的实现（如 SQLite / PostgreSQL），
//    HTTP 契约与前端 Engagement.astro 保持不变。绑定清单见 HANDOVER.md 第 13.1 节。
//
// 加固：每个 IP 每分钟 GET 最多 120 次、POST 最多 30 次（D1 固定窗口计数，见 _lib/rate-limit.js）。

import { enforceRateLimit } from './_lib/rate-limit.js';

const RATE_LIMITS = {
  get: { scope: 'stats:get', limit: 120, windowMs: 60 * 1000 },
  post: { scope: 'stats:post', limit: 30, windowMs: 60 * 1000, message: '操作太频繁，请稍后再试' },
};

const HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-robots-tag': 'noindex',
};

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: HEADERS });

const normalizeSlug = (value) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 200 || /[\u0000-\u001f\u007f]/.test(trimmed)) return null;
  return trimmed;
};

/**
 * 收口存储访问：所有 D1 SQL 读写集中在这里，方便未来迁移到自建数据库。
 */
function createStatsStore(db) {
  return {
    async get(slug) {
      const row = await db
        .prepare('SELECT views, likes FROM post_stats WHERE slug = ?1')
        .bind(slug)
        .first();
      return {
        views: Number(row?.views) || 0,
        likes: Number(row?.likes) || 0,
      };
    },

    async bump(slug, kind, delta) {
      const sql =
        kind === 'views'
          ? `INSERT INTO post_stats (slug, views, likes, updated_at)
             VALUES (?1, 1, 0, datetime('now'))
             ON CONFLICT(slug) DO UPDATE SET
               views = post_stats.views + 1,
               updated_at = datetime('now')
             RETURNING views, likes`
          : `INSERT INTO post_stats (slug, views, likes, updated_at)
             VALUES (?1, 0, MAX(0, ?2), datetime('now'))
             ON CONFLICT(slug) DO UPDATE SET
               likes = MAX(0, post_stats.likes + ?2),
               updated_at = datetime('now')
             RETURNING views, likes`;

      const stmt = kind === 'views' ? db.prepare(sql).bind(slug) : db.prepare(sql).bind(slug, delta);
      const row = await stmt.first();
      return {
        views: Number(row?.views) || 0,
        likes: Number(row?.likes) || 0,
      };
    },
  };
}

export async function onRequestGet({ request, env }) {
  if (!env?.DB) return json(503, { error: 'stats storage not configured' });

  const limited = await enforceRateLimit(request, env.DB, RATE_LIMITS.get);
  if (limited) return limited;

  const slug = normalizeSlug(new URL(request.url).searchParams.get('slug'));
  if (!slug) return json(400, { error: 'invalid slug' });

  try {
    const store = createStatsStore(env.DB);
    return json(200, await store.get(slug));
  } catch (error) {
    console.error('[stats:get]', error);
    return json(500, { error: 'failed to load stats' });
  }
}

export async function onRequestPost({ request, env }) {
  if (!env?.DB) return json(503, { error: 'stats storage not configured' });

  const limited = await enforceRateLimit(request, env.DB, RATE_LIMITS.post);
  if (limited) return limited;

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json(400, { error: 'invalid json' });
  }

  const slug = normalizeSlug(payload?.slug);
  const kind = payload?.kind;
  if (!slug) return json(400, { error: 'invalid slug' });
  if (kind !== 'likes' && kind !== 'views') return json(400, { error: 'invalid kind' });

  const rawDelta = Number(payload?.delta ?? 1);
  const delta = kind === 'views' ? 1 : rawDelta < 0 ? -1 : 1;

  try {
    const store = createStatsStore(env.DB);
    return json(200, await store.bump(slug, kind, delta));
  } catch (error) {
    console.error('[stats:post]', error);
    return json(500, { error: 'failed to update stats' });
  }
}
