// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// 部署前把 site 改成你的正式域名：它用于生成 sitemap、RSS 与绝对链接。
export default defineConfig({
  site: 'https://marginalia-jin.netlify.app',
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
