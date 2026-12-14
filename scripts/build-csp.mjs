// 构建后把 CSP 写进 dist/_headers（postbuild 钩子）。
//
// 为什么不用静态 CSP：
//   Astro 会把每个组件的小脚本内联成 <script type="module">…</script>，哈希随内容与页面变化；
//   写死哈希一改代码就失效。这里在构建结束后扫描 dist/**/*.html 里所有「可执行的内联脚本」
//   算 SHA-256，把哈希清单拼进站级 Content-Security-Policy，再插进 Cloudflare Pages 的
//   `_headers` 的 `/*` 段。云端的 `public/_headers` 源文件只放静态头，CSP 只存在于构建产物。
//
// 策略要点：
//   - script-src：'self' + 所有内联脚本哈希 + https://giscus.app（评论脚本是运行时动态插入的）
//     不使用 'unsafe-inline'、'unsafe-eval'；script-src-attr 'none' 禁掉内联事件处理器。
//   - style-src：'self' 'unsafe-inline'。Astro 组件里有大量 style 属性（如进度条 CSS 变量），
//     CSP 的哈希管不到 style 属性，只能放行内联样式；样式注入的危害远小于脚本。
//   - 其余：default-src 'self'、object-src 'none'、base-uri 'self'、frame-ancestors 'self'
//     （配合 X-Frame-Options: SAMEORIGIN）、form-action 'self' mailto:（联系表单的 mailto 兜底）。
//   - connect/img：给同源 API、Giscus、Sveltia 后台（GitHub API / unpkg 的语言包与可选引擎）留口。
//
// Cloudflare Pages 的 `_headers` 规则里，`/*` 段对全站生效；CSP 只有一个站级策略，不改路由。
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const DIST = path.join(process.cwd(), 'dist');
const HEADERS_FILE = path.join(DIST, '_headers');

const NON_EXECUTABLE_TYPES = new Set([
  'application/json',
  'application/ld+json',
  'importmap',
  'speculationrules',
]);

/** 内联脚本是 HTML 文本节点，浏览器解码实体后再执行/算哈希；Astro 目前输出裸 JS，这里兜底解码常见实体 */
function decodeHtmlEntities(text) {
  if (!text.includes('&')) return text;
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&(amp|lt|gt|quot|apos);/g, (_, name) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" })[name]);
}

function listHtmlFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listHtmlFiles(full));
    else if (entry.isFile() && entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

function collectInlineScriptHashes() {
  const hashes = new Set();
  const perFile = [];
  const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;

  for (const file of listHtmlFiles(DIST)) {
    const html = readFileSync(file, 'utf8');
    let count = 0;
    let match;
    scriptRe.lastIndex = 0;
    while ((match = scriptRe.exec(html))) {
      const attrs = match[1] ?? '';
      if (/\bsrc\s*=/i.test(attrs)) continue; // 外链脚本由 script-src 的 'self'/主机白名单管
      const typeMatch = attrs.match(/\btype\s*=\s*["']([^"']+)["']/i);
      const type = (typeMatch?.[1] ?? '').trim().toLowerCase();
      if (type && NON_EXECUTABLE_TYPES.has(type)) continue; // JSON-LD / 数据块不执行
      const body = decodeHtmlEntities(match[2] ?? '');
      if (!body.trim()) continue;
      const digest = createHash('sha256').update(body, 'utf8').digest('base64');
      hashes.add(`'sha256-${digest}'`);
      count += 1;
    }
    perFile.push({ file: path.relative(DIST, file), count });
  }
  return { hashes: [...hashes].sort(), perFile };
}

function buildPolicy(hashes) {
  const directives = [
    "default-src 'self'",
    ["script-src", "'self'", 'https://giscus.app', ...hashes].join(' '),
    "script-src-attr 'none'",
    // giscus/app.js 还会往父页面注入默认样式表；受控第三方样式放行
    "style-src 'self' 'unsafe-inline' https://giscus.app",
    "img-src 'self' data: blob: https://avatars.githubusercontent.com https://raw.githubusercontent.com https://user-images.githubusercontent.com https://private-user-images.githubusercontent.com",
    // Sveltia 后台界面字体从 jsDelivr 的 fontsource 包按需拉取
    "font-src 'self' https://cdn.jsdelivr.net",
    "media-src 'self'",
    "connect-src 'self' data: blob: https://giscus.app https://api.github.com https://raw.githubusercontent.com https://unpkg.com https://www.githubstatus.com",
    'frame-src https://giscus.app',
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' mailto:",
    "frame-ancestors 'self'",
    "manifest-src 'self' blob:",
    "worker-src 'self' blob:",
  ];
  return directives.join('; ');
}

function injectIntoSiteHeaders(csp) {
  if (!existsSync(HEADERS_FILE)) throw new Error('dist/_headers 不存在');
  const original = readFileSync(HEADERS_FILE, 'utf8').replace(/\r\n/g, '\n');
  const lines = original
    .split('\n')
    .filter((line) => !/^\s*Content-Security-Policy:/i.test(line));
  const siteRule = lines.findIndex((line) => line.trim() === '/*');
  if (siteRule === -1) throw new Error('dist/_headers 里找不到 /* 规则');

  // 放在同一段规则下；值里不含换行，Cloudflare Pages 要求一个头一行
  lines.splice(siteRule + 1, 0, `  Content-Security-Policy: ${csp}`);
  writeFileSync(HEADERS_FILE, lines.join('\n'), 'utf8');
}

function main() {
  const { hashes, perFile } = collectInlineScriptHashes();
  const policy = buildPolicy(hashes);
  injectIntoSiteHeaders(policy);
  const total = perFile.reduce((sum, item) => sum + item.count, 0);
  console.log(
    `[csp] ${perFile.length} 个页面，${total} 个内联脚本 → ${hashes.length} 个唯一哈希，` +
      `CSP 头 ${policy.length} 字节，已写入 dist/_headers`
  );
}

main();
