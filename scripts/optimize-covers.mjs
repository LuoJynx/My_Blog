// 封面图构建期优化：把后台传到 public/images/ 的原图压成多档宽度，供 <img srcset> 使用。
// 为什么不用 astro:assets：后台上传落在 public/，Astro 不处理 public 里的图片；
// 而把 media_folder 挪进 src/ 会让 Sveltia 后台的图片预览失效。这里在构建前统一压缩，后台零感知。
import { readdir, stat, mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const SRC_DIR = path.join(process.cwd(), 'public', 'images');
const OUT_DIR = path.join(SRC_DIR, '_opt');
// 清单只给构建期读，不放进 public/，避免被部署到线上
const MANIFEST = path.join(process.cwd(), '.cache', 'covers-manifest.json');
const WIDTHS = [800, 1600];
const SOURCE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);

/** 源图 mtime 是否比所有产物都旧，旧则跳过，保证幂等且构建开销接近 0 */
async function isFresh(outFile, srcMtime) {
  try {
    const s = await stat(outFile);
    return s.mtimeMs >= srcMtime;
  } catch {
    return false;
  }
}

function relPath(file) {
  return '/' + path.relative(path.join(process.cwd(), 'public'), file).split(path.sep).join('/');
}

async function main() {
  let entries;
  try {
    entries = await readdir(SRC_DIR, { withFileTypes: true });
  } catch {
    console.log('[covers] public/images 不存在，跳过');
    return;
  }

  await mkdir(OUT_DIR, { recursive: true });
  await mkdir(path.dirname(MANIFEST), { recursive: true });

  const manifest = {};
  let made = 0;

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!SOURCE_EXT.has(ext)) continue;

    const srcPath = path.join(SRC_DIR, entry.name);
    const srcStat = await stat(srcPath);
    const base = path.basename(entry.name, path.extname(entry.name));

    const image = sharp(srcPath);
    const meta = await image.metadata();
    if (!meta.width || !meta.height) continue;

    const variants = [];
    for (const w of WIDTHS) {
      if (w > meta.width) continue; // 不放大
      const outName = `${base}-${w}.jpg`;
      const outPath = path.join(OUT_DIR, outName);

      if (!(await isFresh(outPath, srcStat.mtimeMs))) {
        await sharp(srcPath)
          .resize({ width: w, withoutEnlargement: true })
          .flatten({ background: '#ffffff' })
          .jpeg({ quality: 82, mozjpeg: true, progressive: true })
          .toFile(outPath);
        made += 1;
      }
      variants.push({ w, file: relPath(outPath) });
    }

    if (variants.length > 0) {
      manifest[entry.name] = {
        width: meta.width,
        height: meta.height,
        variants,
      };
    }
  }

  let previous = '';
  try {
    previous = await readFile(MANIFEST, 'utf8');
  } catch {}
  const next = JSON.stringify(manifest, null, 2);
  if (next !== previous) {
    await writeFile(MANIFEST, next + '\n', 'utf8');
  }

  const count = Object.keys(manifest).length;
  console.log(`[covers] ${count} 张源图，新生成 ${made} 个变体`);
}

main().catch((error) => {
  console.error('[covers] 失败', error);
  process.exitCode = 1;
});
