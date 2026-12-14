/**
 * 静态资源版本号：给 public/ 下的文件加 `?v=<内容哈希>`。
 *
 * 为什么需要：`public/_headers` 给 /images/* 与 /audio/* 设了一年的长缓存，
 * 文件名又要保持人类可读（后台上传、Markdown 直接引用），所以靠查询串做缓存失效。
 * 内容不变 → 哈希不变 → 命中缓存；内容变了 → 新的 URL → 立刻拿到新文件。
 *
 * 读不到的路径（远程图片、内联数据）原样返回。
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const cache = new Map();

export function assetUrl(src) {
  if (typeof src !== 'string' || src.length === 0) return src;
  if (/^(https?:)?\/\//.test(src) || src.startsWith('data:')) return src;

  const [clean] = src.split(/[?#]/);
  if (!clean.startsWith('/')) return src;

  let hash = cache.get(clean);
  if (hash === undefined) {
    try {
      const file = path.join(process.cwd(), 'public', clean);
      hash = createHash('sha1').update(readFileSync(file)).digest('hex').slice(0, 8);
    } catch {
      hash = null; // 文件不存在：不加版本号，交给浏览器按默认策略处理
    }
    cache.set(clean, hash);
  }

  return hash ? `${clean}?v=${hash}` : clean;
}
