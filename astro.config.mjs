// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// 域名只有一个来源：优先读平台环境变量 SITE_URL，失败时退回旧 Netlify 域名。
// Cloudflare Pages / Netlify 都能在构建环境里设置 SITE_URL；
// 它影响 sitemap、RSS、canonical 与 robots.txt 里的绝对地址。
const site = process.env.SITE_URL?.trim() || 'https://my-blog-z1e9.netlify.app';

export default defineConfig({
  site,
  trailingSlash: 'ignore',
  build: {
    format: 'directory',
  },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/admin'),
    }),
  ],
  markdown: {
    shikiConfig: {
      // 双主题：由 CSS 依据 html[data-theme] 切换，避免深色模式下代码块刺眼
      themes: { light: 'github-light', dark: 'github-dark-dimmed' },
      defaultColor: false,
      wrap: true,
    },
  },
  devToolbar: {
    enabled: false,
  },
});
