import type { APIRoute } from 'astro';

/**
 * robots.txt 在构建期生成，sitemap 地址跟随 Astro.site。
 * 这样换域名（Netlify → Cloudflare Pages → 自建服务器）时不用再手改静态文件。
 */
export const GET: APIRoute = ({ site }) => {
  const base = (site ?? new URL('https://my-blog-z1e9.netlify.app')).href.replace(/\/$/, '');

  const body = ['User-agent: *', 'Allow: /', 'Disallow: /admin', 'Disallow: /api/', '', `Sitemap: ${base}/sitemap-index.xml`, ''].join(
    '\n'
  );

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
