// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// 域名只有一个来源：优先读平台环境变量 SITE_URL，失败时退回当前 Cloudflare Pages 域名。
// Netlify 回滚时请在构建环境把 SITE_URL 设为 https://my-blog-z1e9.netlify.app。
// 它影响 sitemap、RSS、canonical 与 robots.txt 里的绝对地址。
const site = process.env.SITE_URL?.trim() || 'https://marginalia-jin.pages.dev';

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
