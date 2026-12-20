// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { unified } from '@astrojs/markdown-remark';
import rehypeContent from './src/utils/rehype-content.mjs';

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
    // 保留 remark/rehype 管线（Astro 7 默认改用 Sätteri，需显式指定 unified）
    processor: unified({
      // 表格统一包一层可横滚容器，窄屏只有表格滚、页面不溢出；正文图片补懒加载
      rehypePlugins: [rehypeContent],
    }),
    shikiConfig: {
      // 双主题：由 CSS 依据 html[data-theme] 切换，避免深色模式下代码块刺眼。
      // 浅色用 github-light-high-contrast：普通 github-light 的注释 #6a737d 在 #f5f5f7 上
      // 只有 4.42:1，字符串/关键字/数字也低于 4.5:1；高对比版全部 token ≥ 4.63:1。
      themes: { light: 'github-light-high-contrast', dark: 'github-dark-dimmed' },
      defaultColor: false,
      wrap: true,
    },
  },
  devToolbar: {
    enabled: false,
  },
});
