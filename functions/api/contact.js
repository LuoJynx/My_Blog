// 联系表单收件端点（Cloudflare Pages Functions + D1）。
//
// 契约：
//   POST   /api/contact { name, email, message, _gotcha? } → { ok: true }
//   GET    /api/contact（需 GitHub 管理员令牌）→ { messages: [...] }
//   DELETE /api/contact?id=<n>（需 GitHub 管理员令牌）→ { ok: true }
//
// ⚠️ 平台绑定：env.DB 是 Cloudflare D1 绑定（项目配置 DB -> marginalia-stats）。
//    搬到腾讯云时只需替换 createContactStore(db) 的实现（如 SQLite / PostgreSQL / SMTP），
//    HTTP 契约与前端 contact.astro 保持不变。绑定清单见 HANDOVER.md 第 13.1 节。
//
// 加固：每个 IP 每 10 分钟最多提交 10 次；读取/删除每 IP 每分钟最多 30 次，
//       且必须携带对仓库有 admin 权限的 GitHub 令牌（D1 固定窗口计数，见 _lib/rate-limit.js）。

import { enforceRateLimit } from './_lib/rate-limit.js';

const RATE_LIMITS = {
  post: {
    scope: 'contact:post',
    limit: 10,
    windowMs: 10 * 60 * 1000,
    message: '提交太频繁，请稍后再试或直接发邮件给我',
  },
  read: { scope: 'contact:read', limit: 30, windowMs: 60 * 1000 },
};

const REPO = 'LuoJynx/My_Blog';

const HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-robots-tag': 'noindex',
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: HEADERS });

/**
 * 收口存储访问：所有留言读写集中在这里，方便未来接入邮件转发或迁移自建库。
 */
function createContactStore(db) {
  return {
    async save({ name, email, message }) {
      await db
        .prepare('INSERT INTO contact_messages (name, email, message) VALUES (?1, ?2, ?3)')
        .bind(name, email, message)
        .run();
    },
    async list() {
      const { results } = await db
        .prepare('SELECT id, name, email, message, created_at FROM contact_messages ORDER BY created_at DESC, id DESC LIMIT 100')
        .all();
      return results ?? [];
    },
    async remove(id) {
      const result = await db.prepare('DELETE FROM contact_messages WHERE id = ?1').bind(id).run();
      return (result?.meta?.changes ?? 0) > 0;
    },
  };
}

/** 只放行对仓库有 admin 权限的 GitHub 令牌；不记录令牌本身。 */
async function isAdmin(request) {
  const header = request.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!match) return false;
  const token = match[1].trim();
  if (!token) return false;

  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'marginalia-inbox',
      },
    });
    if (!res.ok) return false;
    const repo = await res.json();
    return repo?.permissions?.admin === true;
  } catch {
    return false;
  }
}

export async function onRequestPost({ request, env }) {
  if (!env?.DB) return json(503, { error: 'contact storage not configured' });

  const limited = await enforceRateLimit(request, env.DB, RATE_LIMITS.post);
  if (limited) return limited;

  let payload;
  try {
    const type = request.headers.get('content-type') ?? '';
    if (type.includes('application/json')) {
      payload = await request.json();
    } else {
      const form = await request.formData();
      payload = Object.fromEntries(form.entries());
    }
  } catch {
    return json(400, { error: 'invalid request body' });
  }

  // 蜜罐字段命中时静默返回成功，不落库
  if (typeof payload?._gotcha === 'string' && payload._gotcha.trim().length > 0) {
    return json(200, { ok: true });
  }

  const name = typeof payload?.name === 'string' ? payload.name.trim() : '';
  const email = typeof payload?.email === 'string' ? payload.email.trim() : '';
  const message = typeof payload?.message === 'string' ? payload.message.trim() : '';

  if (!name || name.length > 80) return json(400, { error: '请填写称呼（80 字以内）' });
  if (!EMAIL_RE.test(email) || email.length > 160) return json(400, { error: '请填写有效的邮箱地址' });
  if (!message || message.length > 5000) return json(400, { error: '请填写留言内容（5000 字以内）' });

  try {
    const store = createContactStore(env.DB);
    await store.save({ name, email, message });
    return json(200, { ok: true });
  } catch (error) {
    console.error('[contact:post]', error);
    return json(500, { error: '提交失败，请稍后重试或直接发邮件给我' });
  }
}

export async function onRequestGet({ request, env }) {
  if (!env?.DB) return json(503, { error: 'contact storage not configured' });

  const limited = await enforceRateLimit(request, env.DB, RATE_LIMITS.read);
  if (limited) return limited;
  if (!(await isAdmin(request))) return json(401, { error: 'unauthorized' });

  try {
    const store = createContactStore(env.DB);
    return json(200, { messages: await store.list() });
  } catch (error) {
    console.error('[contact:get]', error);
    return json(500, { error: 'failed to load messages' });
  }
}

export async function onRequestDelete({ request, env }) {
  if (!env?.DB) return json(503, { error: 'contact storage not configured' });

  const limited = await enforceRateLimit(request, env.DB, RATE_LIMITS.read);
  if (limited) return limited;
  if (!(await isAdmin(request))) return json(401, { error: 'unauthorized' });

  const id = Number(new URL(request.url).searchParams.get('id'));
  if (!Number.isInteger(id) || id <= 0) return json(400, { error: 'invalid id' });

  try {
    const store = createContactStore(env.DB);
    const removed = await store.remove(id);
    return json(removed ? 200 : 404, removed ? { ok: true } : { error: 'not found' });
  } catch (error) {
    console.error('[contact:delete]', error);
    return json(500, { error: 'failed to delete message' });
  }
}
