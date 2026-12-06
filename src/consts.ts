/**
 * 站点级配置。
 *
 * 可编辑的对外信息（站名、作者、联系方式、页脚文案、社交链接）
 * 统一放在 src/data/settings.json —— 在线后台「站点信息」与本地编辑
 * 修改的是同一个文件。
 *
 * 这里的其余字段（导航、Giscus、计数与表单端点）属于技术与结构配置，
 * 不适合交给内容编辑，因此保留在代码里。
 */
import settings from './data/settings.json';

/** 导航兜底：settings.json 里的 nav 被清空时仍能渲染出可用菜单 */
const FALLBACK_NAV: { label: string; href: string }[] = [
  { label: '首页', href: '/' },
  { label: '文章', href: '/posts' },
  { label: '标签', href: '/tags' },
  { label: '关于', href: '/about' },
  { label: '联系', href: '/contact' },
];

/** 首页文案：{author} / {role} / {site} 会被替换成对应值，其余按原样输出 */
const homeCopy = {
  ...settings.home,
  eyebrow: settings.home?.eyebrow ?? '',
  title: settings.home?.title ?? '',
  accent: settings.home?.accent ?? '',
  lede: (settings.home?.lede ?? '')
    .replace(/\{author\}/g, settings.author.name)
    .replace(/\{role\}/g, settings.author.role)
    .replace(/\{site\}/g, settings.site.name),
  buttons: settings.home?.buttons ?? [],
};

export const SITE = {
  name: settings.site.name,
  nameEn: settings.site.nameEn,
  title: settings.site.title,
  description: settings.site.description,

  /** 站点开始运行时间（ISO 8601，带时区）与可选的 HTTP 时间源 */
  launchedAt: settings.site.launchedAt,
  timeSourceUrl: settings.site.timeSourceUrl,

  author: settings.author.name,
  role: settings.author.role,
  location: settings.author.location,

  email: settings.contact.email,
  phone: settings.contact.phone,
  wechat: settings.contact.wechat,
  availability: settings.contact.availability,
  formNote: settings.contact.formNote,

  /** 页脚文案：标题、按钮文案与链接、版权与授权说明 */
  footer: settings.footer,

  /** 关于页全部文案（后台「站点信息 → 关于页」编辑） */
  about: settings.about,

  /** 社交链接，页脚与联系页共用 */
  social: settings.social,

  url: 'https://marginalia-jin.pages.dev',
  locale: 'zh-CN',
  startYear: 2024,

  /** 导航项（后台「站点信息 → 导航」编辑）；清空时回退到默认五项 */
  nav: settings.nav && settings.nav.length > 0 ? settings.nav : FALLBACK_NAV,

  /** 首页首屏：眉标、标题、强调词、导语、两个按钮 */
  home: homeCopy,

  /** 各页面骨架文案：列表页、标签页、联系页、404（后台「站点信息 → 页面文案」编辑） */
  pages: settings.pages,

  /**
   * Giscus 评论（基于 GitHub Discussions，免费且无服务端）。
   * 在 https://giscus.app 填入仓库后即可拿到这四个值；留空则显示配置引导。
   */
  giscus: {
    repo: 'LuoJynx/My_Blog',
    repoId: 'R_kgDOWH-K_w',
    category: 'Announcements',
    categoryId: 'DIC_kwDOWH-K_84DMzfg',
  },

  /**
   * 点赞 / 阅读量服务端点（可选）。
   * 留空时使用浏览器 localStorage 计数，跨设备不同步；
   * 填入一个支持 JSON 的免费 BaaS 端点即可云端计数。
   */
  statsEndpoint: '',

  /**
   * 联系表单端点（可选）。留空时表单退化为本地校验 + mailto 草稿。
   */
  formEndpoint: '',
};

export type NavItem = (typeof SITE.nav)[number];
