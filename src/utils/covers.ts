import { readFileSync } from 'node:fs';
import path from 'node:path';
import { assetUrl } from './asset-hash.mjs';

/**
 * 封面图解析：把 frontmatter 里的 /images/xxx.jpg 变成可直接渲染的 src / srcset / 尺寸。
 *
 * 变体由 `scripts/optimize-covers.mjs` 在构建前生成（npm run build 的 prebuild 钩子），
 * 清单由构建前的脚本写到 .cache/covers-manifest.json（不进 public/，不会部署上线）。
 * 清单缺失时退回原图，页面不会因为没跑脚本而报错。
 *
 * 每个 URL 都带内容哈希（?v=xxxxxxxx），配合 public/_headers 里 /images/* 的一年长缓存：
 * 内容不变就命中缓存，换图后 URL 自动变化。
 */
interface CoverVariant {
  w: number;
  jpg: string;
  webp: string;
}

interface CoverRecord {
  width: number;
  height: number;
  variants: CoverVariant[];
}

export interface CoverRender {
  src: string;
  srcset?: string;
  /** WebP 版本的 srcset，交给 <picture><source type="image/webp"> */
  webpSrcset?: string;
  width?: number;
  height?: number;
}

let cache: Record<string, CoverRecord> | null = null;

function loadManifest(): Record<string, CoverRecord> {
  if (cache) return cache;
  try {
    const file = path.join(process.cwd(), '.cache', 'covers-manifest.json');
    cache = JSON.parse(readFileSync(file, 'utf8')) as Record<string, CoverRecord>;
  } catch {
    cache = {};
  }
  return cache;
}

/** 传入 frontmatter 的 cover 路径，返回渲染所需属性；没有封面时返回 null */
export function coverOf(cover?: string): CoverRender | null {
  const raw = cover?.trim();
  if (!raw) return null;

  const name = path.basename(raw.split('?')[0]);
  const record = loadManifest()[name];

  if (!record || record.variants.length === 0) {
    return { src: assetUrl(raw) };
  }

  const variants = record.variants;
  const largest = variants[variants.length - 1];
  return {
    src: assetUrl(largest.jpg),
    srcset: variants.map((variant) => `${assetUrl(variant.jpg)} ${variant.w}w`).join(', '),
    webpSrcset: variants.map((variant) => `${assetUrl(variant.webp)} ${variant.w}w`).join(', '),
    width: largest.w,
    height: Math.round((largest.w * record.height) / record.width),
  };
}
