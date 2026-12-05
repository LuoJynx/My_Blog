#!/usr/bin/env node
/**
 * 本机写作台：零依赖的本地 Node 服务。
 *
 * - 只监听 127.0.0.1，不对外暴露，不做鉴权（因此不要部署到公网）。
 * - 直接读写 src/content/posts/*.md，与在线后台共用同一套 frontmatter。
 * - 需要同时运行 `npm run dev` 才能点击「在站点中预览」。
 */
import { createServer } from 'node:http';
import { readFile, writeFile, readdir, unlink, rename, mkdir, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const POSTS_DIR = path.join(ROOT, 'src', 'content', 'posts');
const WRITER_DIR = path.join(__dirname, 'writer');

const PORT = Number(process.env.WRITER_PORT || 4400);
const HOST = '127.0.0.1';
const SITE_PREVIEW = process.env.SITE_PREVIEW || 'http://localhost:4321';

const FILE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
};

/* ------------------------------ frontmatter ------------------------------ */

const unquote = (value) => {
  const trimmed = String(value).trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    if (trimmed.startsWith('"')) {
      try {
        return JSON.parse(trimmed);
      } catch {
        return trimmed.slice(1, -1);
      }
    }
    return trimmed.slice(1, -1);
  }
  return trimmed;
};

/** 只解析本站 frontmatter 使用的子集：标量、行内数组、块数组 */
function parseFrontmatter(text) {
  const data = {};
  let currentKey = null;

  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;

    const dash = line.match(/^\s+-\s+(.*)$/);
    if (dash && currentKey) {
      if (!Array.isArray(data[currentKey])) data[currentKey] = [];
      data[currentKey].push(unquote(dash[1]));
      continue;
    }

    const pair = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!pair) continue;

    const [, key, rawValue] = pair;
    const value = rawValue.trim();
    currentKey = key;

    if (value === '') {
      data[key] = '';
    } else if (value.startsWith('[') && value.endsWith(']')) {
      data[key] = value
        .slice(1, -1)
        .split(',')
        .map((item) => unquote(item))
        .filter(Boolean);
    } else {
      data[key] = unquote(value);
    }
  }

  return data;
}

function splitDocument(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { data: {}, body: raw };
  return { data: parseFrontmatter(match[1]), body: match[2] ?? '' };
}

function buildDocument({ title, slug, description, date, tags, quote, featured, draft, body }) {
  const lines = ['---'];
  lines.push(`title: ${JSON.stringify(title)}`);
  if (slug) lines.push(`slug: ${JSON.stringify(slug)}`);
  lines.push(`description: ${JSON.stringify(description)}`);
  lines.push(`date: ${date}`);
  if (tags.length) {
    lines.push('tags:');
    for (const tag of tags) lines.push(`  - ${JSON.stringify(tag)}`);
  } else {
    lines.push('tags: []');
  }
  if (quote) lines.push(`quote: ${JSON.stringify(quote)}`);
  if (featured) lines.push('featured: true');
  if (draft) lines.push('draft: true');
  lines.push('---', '', String(body).replace(/\s+$/, ''), '');
  return lines.join('\n');
}

/* --------------------------------- helpers -------------------------------- */

const sendJson = (res, status, payload) => {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
};

const readBody = (req, limit = 2 * 1024 * 1024) =>
  new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('请求体过大'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });

const exists = async (target) => {
  try {
    await access(target);
    return true;
  } catch {
    return false;
  }
};

async function listPosts() {
  await mkdir(POSTS_DIR, { recursive: true });
  const files = (await readdir(POSTS_DIR)).filter((file) => file.endsWith('.md'));

  const posts = await Promise.all(
    files.map(async (file) => {
      const raw = await readFile(path.join(POSTS_DIR, file), 'utf8');
      const { data, body } = splitDocument(raw);
      return {
        file,
        title: data.title || file.replace(/\.md$/, ''),
        description: data.description || '',
        date: data.date || '',
        tags: Array.isArray(data.tags) ? data.tags : [],
        draft: data.draft === 'true' || data.draft === true,
        featured: data.featured === 'true' || data.featured === true,
        words: body.replace(/\s/g, '').length,
      };
    })
  );

  return posts.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

/* ---------------------------------- server -------------------------------- */

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${HOST}:${PORT}`);

  try {
    /* 静态资源 */
    if (req.method === 'GET') {
      const staticMap = {
        '/': 'index.html',
        '/index.html': 'index.html',
        '/app.js': 'app.js',
        '/style.css': 'style.css',
      };

      const file = staticMap[url.pathname];
      if (file) {
        const content = await readFile(path.join(WRITER_DIR, file));
        res.writeHead(200, {
          'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream',
          'Cache-Control': 'no-store',
        });
        res.end(content);
        return;
      }
    }

    /* 文章列表 */
    if (req.method === 'GET' && url.pathname === '/api/posts') {
      sendJson(res, 200, { posts: await listPosts(), site: SITE_PREVIEW });
      return;
    }

    /* 单篇读取 */
    if (req.method === 'GET' && url.pathname === '/api/post') {
      const file = url.searchParams.get('file') ?? '';
      if (!FILE_PATTERN.test(file)) {
        sendJson(res, 400, { error: '文件名不合法' });
        return;
      }
      const raw = await readFile(path.join(POSTS_DIR, file), 'utf8');
      const { data, body } = splitDocument(raw);
      sendJson(res, 200, {
        file,
        data: {
          title: data.title ?? '',
          slug: data.slug ?? file.replace(/\.md$/, ''),
          description: data.description ?? '',
          date: data.date ?? new Date().toISOString().slice(0, 10),
          tags: Array.isArray(data.tags) ? data.tags : [],
          quote: data.quote ?? '',
          featured: data.featured === 'true' || data.featured === true,
          draft: data.draft === 'true' || data.draft === true,
        },
        body,
      });
      return;
    }

    /* 保存 */
    if (req.method === 'POST' && url.pathname === '/api/save') {
      const payload = JSON.parse(await readBody(req));

      const title = String(payload.title ?? '').trim();
      const slug = String(payload.slug ?? '').trim();
      const description = String(payload.description ?? '').trim();
      const date = String(payload.date ?? '').trim() || new Date().toISOString().slice(0, 10);
      const tags = Array.isArray(payload.tags)
        ? payload.tags.map((tag) => String(tag).trim()).filter(Boolean)
        : [];
      const quote = String(payload.quote ?? '').trim();
      const body = String(payload.body ?? '');
      const previousFile = String(payload.file ?? '').trim();

      if (!title) {
        sendJson(res, 400, { error: '标题不能为空' });
        return;
      }
      if (!SLUG_PATTERN.test(slug)) {
        sendJson(res, 400, { error: 'URL 片段只能包含小写字母、数字与短横线，例如 my-first-post' });
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        sendJson(res, 400, { error: '日期格式应为 YYYY-MM-DD' });
        return;
      }

      const targetFile = `${slug}.md`;
      const targetPath = path.join(POSTS_DIR, targetFile);

      await mkdir(POSTS_DIR, { recursive: true });

      const document = buildDocument({
        title,
        slug,
        description,
        date,
        tags,
        quote,
        featured: Boolean(payload.featured),
        draft: Boolean(payload.draft),
        body,
      });

      // 先写临时文件再原子替换，避免写入中断导致文件损坏
      const tempPath = `${targetPath}.tmp`;
      await writeFile(tempPath, document, 'utf8');
      await rename(tempPath, targetPath);

      // slug 变更时清理旧文件
      if (previousFile && FILE_PATTERN.test(previousFile) && previousFile !== targetFile) {
        const oldPath = path.join(POSTS_DIR, previousFile);
        if (await exists(oldPath)) await unlink(oldPath);
      }

      sendJson(res, 200, { ok: true, file: targetFile, savedAt: new Date().toISOString() });
      return;
    }

    sendJson(res, 404, { error: '未找到该接口' });
  } catch (error) {
    console.error('[writer]', error);
    sendJson(res, 500, { error: error instanceof Error ? error.message : '未知错误' });
  }
});

server.listen(PORT, HOST, () => {
  console.log('');
  console.log('  写作台已启动  →  http://localhost:' + PORT);
  console.log('  文章目录      →  src/content/posts');
  console.log('  站点预览需另开一个终端运行  npm run dev');
  console.log('');
});
