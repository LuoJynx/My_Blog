/**
 * 站点级配置。
 *
 * 可编辑的对外信息拆成 11 个文件放在 src/data/，后台「站点信息」下每个板块
 * 对应一个独立入口（站点 / 导航 / 首页 / 作者 / 联系方式 / 关于页 / 页面文案 /
 * 页脚 / 社交链接 / 界面文案 / 音乐）。这里只负责把它们拼成统一的 SITE 对象，
 * 组件仍然读 SITE.xxx，不关心底层拆成了几个文件。
 *
 * 技术配置（Giscus、计数与表单端点、域名兜底）留在代码里，不交给内容编辑。
 */
import site from './data/site.json';
import navData from './data/nav.json';
import homeData from './data/home.json';
import author from './data/author.json';
import contact from './data/contact.json';
import about from './data/about.json';
import pages from './data/pages.json';
import footer from './data/footer.json';
import socialData from './data/social.json';
import ui from './data/ui.json';
import musicData from './data/music.json';

/** 导航兜底：后台把导航项清空时仍能渲染出可用菜单 */
const FALLBACK_NAV: { label: string; href: string }[] = [
  { label: '首页', href: '/' },
  { label: '文章', href: '/posts' },
  { label: '标签', href: '/tags' },
  { label: '关于', href: '/about' },
  { label: '联系', href: '/contact' },
];

/** 首页文案：{author} / {role} / {site} 会被替换成对应值，其余按原样输出 */
const homeCopy = {
  ...homeData,
  eyebrow: homeData.eyebrow ?? '',
  title: homeData.title ?? '',
  accent: homeData.accent ?? '',
  lede: (homeData.lede ?? '')
    .replace(/\{author\}/g, author.name)
    .replace(/\{role\}/g, author.role)
    .replace(/\{site\}/g, site.name),
  buttons: homeData.buttons ?? [],
};

const navItems = navData.items ?? [];
const socialItems = socialData.items ?? [];

export const SITE = {
  name: site.name,
  nameEn: site.nameEn,
  title: site.title,
  description: site.description,

  /** 站点开始运行时间（ISO 8601，带时区）与可选的 HTTP 时间源 */
  launchedAt: site.launchedAt,
  timeSourceUrl: site.timeSourceUrl,

  author: author.name,
  role: author.role,
  location: author.location,

  email: contact.email,
  phone: contact.phone,
  wechat: contact.wechat,
  availability: contact.availability,
  formNote: contact.formNote,

  /** 页脚文案：标题、按钮文案与链接、版权与授权说明 */
  footer,

  /** 关于页全部文案（后台「站点信息 → 关于页」编辑） */
  about,

  /** 各页面骨架文案：列表页、标签页、联系页、404 */
  pages,

  /** 社交链接，页脚与联系页共用 */
  social: socialItems,

  url: 'https://marginalia-jin.pages.dev',
  locale: 'zh-CN',
  startYear: 2024,

  /** 导航项（后台「站点信息 → 导航」编辑）；清空时回退到默认五项 */
  nav: navItems.length > 0 ? navItems : FALLBACK_NAV,

  /** 首页：首屏、小节标题、订阅区、空态 */
  home: homeCopy,

  /** 组件级界面文案：文章页、搜索、评论、点赞、运行时长、页脚栏目标题 */
  ui,

  /** 音乐播放器（后台「站点信息 → 音乐」编辑）；关闭或曲目为空时不渲染 */
  music: {
    enabled: musicData.enabled !== false,
    tracks: musicData.tracks ?? [],
  },

  /**
   * Giscus 评论（基于 GitHub Discussions，免费且无服务端）。
   * 在 https://giscus.app 填入仓库后即可拿到这四个值。
   */
  giscus: {
    repo: 'LuoJynx/My_Blog',
    repoId: 'R_kgDOWH-K_w',
    category: 'Announcements',
    categoryId: 'DIC_kwDOWH-K_84DMzfg',
  },

  /**
   * 点赞 / 阅读量服务端点（Cloudflare Pages Function + D1）。
   * 请求失败时前端自动回退到浏览器 localStorage。
   */
  statsEndpoint: '/api/stats',

  /**
   * 联系表单端点（Cloudflare Pages Function + D1）。
   * 留空时表单退化为本地校验 + mailto 草稿。
   */
  formEndpoint: '/api/contact',
};

export type NavItem = (typeof SITE.nav)[number];
