// /api 共享的固定窗口限流器（Cloudflare Pages Functions + D1，零第三方依赖）。
//
// 设计取舍：
//   - 计数存 D1 的 api_rate_limits 表，按 (bucket, window_start) 唯一；UPSERT ... RETURNING
//     是单条原子语句，并发请求不会少算。表在首次使用时 CREATE TABLE IF NOT EXISTS。
//   - bucket = SHA-256(scope + 客户端 IP) 的前 32 位十六进制：只存哈希，不存原始 IP；
//     不同端点用不同 scope，互相不串额度。
//   - 只做固定窗口（够挡住脚本刷量与表单灌水）；超限返回 429 + Retry-After。
//   - 限流器自身出错时「放行」并记日志：统计/留言接口本来就有各自的 D1 错误处理，
//     不能因为限流表故障把正常访客也挡在门外。搬自建服务器时把本文件换成
//     对应后端的实现即可，路由代码只依赖 enforceRateLimit() 的签名。
//
// 表结构（迁移到 SQLite / PostgreSQL 时照抄）：
//   CREATE TABLE IF NOT EXISTS api_rate_limits (
//     bucket TEXT NOT NULL,
//     window_start INTEGER NOT NULL,
//     hits INTEGER NOT NULL,
//     PRIMARY KEY (bucket, window_start)
//   );
//   CREATE INDEX IF NOT EXISTS idx_api_rate_limits_window ON api_rate_limits(window_start);

const DDL = [
  `CREATE TABLE IF NOT EXISTS api_rate_limits (
     bucket TEXT NOT NULL,
     window_start INTEGER NOT NULL,
     hits INTEGER NOT NULL,
     PRIMARY KEY (bucket, window_start)
   )`,
  `CREATE INDEX IF NOT EXISTS idx_api_rate_limits_window ON api_rate_limits(window_start)`,
];

const UPSERT = `INSERT INTO api_rate_limits (bucket, window_start, hits)
  VALUES (?1, ?2, 1)
  ON CONFLICT(bucket, window_start) DO UPDATE SET hits = api_rate_limits.hits + 1
  RETURNING hits`;

const CLEANUP = `DELETE FROM api_rate_limits WHERE window_start < ?1`;

/** 每个 db 绑定只建一次表；失败时清掉缓存，下次请求重试 */
const schemaReady = new WeakMap();

function ensureSchema(db) {
  let pending = schemaReady.get(db);
  if (!pending) {
    pending = (async () => {
      for (const sql of DDL) await db.prepare(sql).run();
    })().catch((error) => {
      schemaReady.delete(db);
      throw error;
    });
    schemaReady.set(db, pending);
  }
  return pending;
}

async function sha256Hex(input) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  let out = '';
  for (const byte of new Uint8Array(digest)) out += byte.toString(16).padStart(2, '0');
  return out;
}

/** Cloudflare 会在边缘写入 cf-connecting-ip，客户端改不了；本地/其它环境退回 x-forwarded-for 第一段 */
function clientAddress(request) {
  const cf = request.headers.get('cf-connecting-ip');
  if (cf && cf.trim()) return cf.trim();
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded && forwarded.trim()) return forwarded.split(',')[0].trim();
  return 'unknown';
}

/**
 * @param {Request} request
 * @param {D1Database | undefined} db
 * @param {{ scope: string, limit: number, windowMs: number, message?: string }} options
 * @returns {Promise<Response | null>} 超限时返回 429 Response；允许或限流器故障时返回 null
 */
export async function enforceRateLimit(request, db, { scope, limit, windowMs, message }) {
  if (!db || typeof db.prepare !== 'function') return null;

  const now = Date.now();
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const bucket = (await sha256Hex(`${scope}:${clientAddress(request)}`)).slice(0, 32);

  try {
    await ensureSchema(db);
    const row = await db.prepare(UPSERT).bind(bucket, windowStart).first();
    const hits = Number(row?.hits) || 0;

    if (hits > limit) {
      const resetMs = windowStart + windowMs;
      const retryAfter = Math.max(1, Math.ceil((resetMs - now) / 1000));
      return new Response(
        JSON.stringify({
          error: message ?? '请求过于频繁，请稍后再试',
          retryAfter,
        }),
        {
          status: 429,
          headers: {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store',
            'x-robots-tag': 'noindex',
            'retry-after': String(retryAfter),
            'x-ratelimit-limit': String(limit),
            'x-ratelimit-remaining': '0',
            'x-ratelimit-reset': String(Math.ceil(resetMs / 1000)),
          },
        }
      );
    }

    // 约 2% 的请求顺手清掉过期窗口（超过 1 天的行），不需要定时任务
    if (Math.random() < 0.02) {
      const threshold = now - 24 * 60 * 60 * 1000;
      void db
        .prepare(CLEANUP)
        .bind(threshold)
        .run()
        .catch((error) => console.error('[rate-limit:cleanup]', error));
    }
    return null;
  } catch (error) {
    // 限流存储故障 → 放行；真正的业务存储错误由各端点自己处理
    console.error('[rate-limit]', error);
    return null;
  }
}
