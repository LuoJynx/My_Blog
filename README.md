# 边际 Marginalia

一个可直接运行、纯静态产物的个人博客。视觉语言取自 Apple Human Interface Guidelines：
克制的色彩、以排版建立层级、大留白、材质化的半透明层、短促自然的过渡。

- **线上地址**：https://marginalia-jin.pages.dev （Cloudflare Pages）
- **内容真源**：Markdown 文件（`src/content/posts/`），随时可迁移
- **写入通道**：本机写作台 + 浏览器在线后台（Git-based CMS），两者写同一批文件
- **部署目标**：任意静态托管（Cloudflare Pages / Netlify / Vercel / GitHub Pages），零后端、零月成本
- **当前产出**：11 个页面（1 篇文章 + 3 个标签页），最重的脚本约 5.6KB，无框架运行时

---

## 一、快速开始

```bash
npm install
npm run dev        # http://localhost:4321
```

其他命令：

| 命令 | 作用 |
| --- | --- |
| `npm run build` | 生成静态产物到 `dist/` |
| `npm run preview` | 本地预览构建结果 |
| `npm run check` | 类型与模板检查 |
| `npm run write` | 启动本机写作台（http://localhost:4400） |
| `npm run deploy:cf` | 构建并部署到 Cloudflare Pages `marginalia-jin` |

需要 Node 18+（开发时使用 Node 22 验证）。

---

## 二、页面结构

| 路由 | 文件 | 说明 |
| --- | --- | --- |
| `/` | `src/pages/index.astro` | 首页：Hero、精选、最新文章、话题、订阅入口 |
| `/posts` | `src/pages/posts/index.astro` | 文章列表，支持标签筛选（客户端过滤，无需刷新） |
| `/posts/[slug]` | `src/pages/posts/[...slug].astro` | 文章详情：正文、目录、上下篇、点赞/阅读量、评论 |
| `/tags` | `src/pages/tags/index.astro` | 全部标签与篇数 |
| `/tags/[tag]` | `src/pages/tags/[tag].astro` | 单标签下的文章 |
| `/about` | `src/pages/about.astro` | 关于我：简介、现状、时间线、工具 |
| `/contact` | `src/pages/contact.astro` | 联系方式与留言表单 |
| `/rss.xml` | `src/pages/rss.xml.ts` | RSS 订阅 |
| `/search.json` | `src/pages/search.json.ts` | 搜索索引（构建期生成，含标题、摘要、正文与标签） |
| `/404` | `src/pages/404.astro` | 404 页 |
| `/admin` | `src/pages/admin/index.astro` | 在线后台：文章 + 站点信息（Git-based CMS） |

站点对外信息在 `src/data/settings.json`（后台「站点信息」可改），含导航与首页首屏文案；Giscus、计数与表单端点等技术配置在 `src/consts.ts`。搜索框支持标题、摘要、正文与标签的全文检索，按 `⌘K` / `Ctrl+K` 或 `/` 打开。

---

## 三、写文章

在 `src/content/posts/` 新建 `.md` 文件，frontmatter 字段：

```yaml
---
title: 标题（必填）
slug: english-url-segment        # 可选，决定 URL；省略则用文件名
description: 一句话摘要（必填）
date: 2026-12-05                 # 必填，YYYY-MM-DD
updated: 2026-12-08              # 可选
tags: [设计, 工程]                # 可选
cover: /images/cover.jpg         # 可选，文章详情页头图（16:9，与正文同宽）
featured: true                   # 可选，首页精选
quote: 一句话作为精选卡引文       # 可选，仅首页精选卡右侧使用
draft: true                      # 可选，生产构建会跳过
---
```

字段由 `src/content.config.ts` 的 Zod schema 校验：写错类型或漏字段会在构建时报错，而不是在页面上显示 `undefined`。

排序规则：按 `date` 倒序；`featured: true` 的文章会出现在首页精选位（取第一篇）。`quote` 只影响精选卡右侧的引文，留空时使用站点的默认句。

**建议**：`slug` 用英文短横线。中文文件名可用，但会被百分号编码成较长的 URL。

---

## 四、启用在线后台（浏览器写稿）

后台是纯静态页面，不存储任何数据：登录后直接调用 GitHub API 提交 Markdown 到仓库，提交触发重新构建。因此不需要服务器，但需要三步绑定。

### 1. 修改配置

编辑 `public/admin/config.yml`：

```yaml
backend:
  name: github
  repo: your-github-name/your-repo      # ← 改成你的仓库
  branch: main
  auth_methods: [token]                 # 默认用 Personal Access Token 登录
```

同时把 `site_url`、`display_url`、`logo_url` 改成正式域名。

### 2. 登录授权

当前配置默认使用 **GitHub Personal Access Token**，不依赖 Netlify 的 OAuth 网关，迁移到 Cloudflare Pages 或自建服务器都能直接用：

```yaml
backend:
  name: github
  repo: LuoJynx/My_Blog
  branch: main
  auth_methods: [token]
```

在 `/admin/` 点 **Sign In with Token**，按提示创建 fine-grained token：

- Repository access：只选 `LuoJynx/My_Blog`
- Contents：Read and write

当前用 Simple Workflow：在后台按 **Save** 会直接提交到 `main`，触发 GitHub Action 自动部署。想先写后发，把文章字段「草稿」打开。

如果想恢复「Sign In with GitHub」按钮，再部署 [`sveltia-cms-auth`](https://github.com/sveltia/sveltia-cms-auth) Worker，把 `base_url` 填进 `config.yml`，并把 `auth_methods` 改成 `[oauth, token]`。

### 3. 访问后台

部署完成后访问 `https://你的域名/admin/`，用 token 登录。

> 后台地址：本地 `http://localhost:4321/admin`，线上 `https://你的域名/admin`。带不带末尾斜杠都可以；开发服务器与静态托管的行为一致（因为它是一个路由页面，不是 `public/` 下的静态文件）。
> 未填写 `repo` 时，页面会直接显示配置指引而不是一个无法登录的界面。

后台能力：新建/编辑/删除文章、`draft` 草稿、图片上传（落到 `public/images/`）、按标题或日期排序；「站点信息」里可改站点基本信息、导航、首页全部文案、联系方式、关于页、文章列表页/标签页/联系页/404 的标题与导语、页脚文案、社交链接。保存即提交 `main`，由 GitHub Action 自动部署。字段定义在 `config.yml`，改字段不需要动代码。

---

## 五、本机写作台

```bash
npm run write      # http://localhost:4400
```

零依赖的本地 Node 服务：左侧文章列表、中间元数据表单、右侧 Markdown 实时预览，`Cmd/Ctrl + S` 保存。

- 直接写入 `src/content/posts/*.md`，与在线后台共用同一套 frontmatter，因此两条通道不会产生数据副本
- 只监听 `127.0.0.1`、不做鉴权，**不要部署到公网**
- 写完刷新浏览器即可看到 Astro 开发服务器的更新；点「在站点中打开」跳到 `localhost:4321` 上对应的文章

---

## 六、评论、计数与表单

### 评论（Giscus）

基于 GitHub Discussions，免费、无服务端、数据在你自己仓库。在 <https://giscus.app> 填仓库后拿到四个值，填入 `src/consts.ts`：

```ts
giscus: { repo: '...', repoId: '...', category: 'Announcements', categoryId: '...' }
```

未配置时生产环境只显示一句「评论暂未开启」，开发环境则显示配置引导；不会渲染空 iframe。站点切换深浅色时，评论区会同步主题。

### 点赞 / 阅读量

默认使用浏览器 `localStorage` 计数：**跨设备不同步**，仅用于让界面完整可运行。

需要真实统计时，在 `src/consts.ts` 填 `statsEndpoint`，指向一个支持 `GET ?slug=` 与 `POST {slug, kind, delta}` 的地址（如 Supabase Edge Function）。组件会自动切换到云端并保留失败回退。

### 联系表单

静态站没有后端。`src/consts.ts` 的 `formEndpoint` 留空时，提交会打开邮件客户端并预填内容；填入 Formspree / Getform 等服务的 action 地址即可直接收集。表单下方的说明文字在 `src/data/settings.json` 的 `contact.formNote`。

---

## 七、部署

```bash
npm run build      # 产出 dist/
```

| 平台 | 构建命令 | 发布目录 |
| --- | --- | --- |
| Netlify | `npm run build` | `dist` |
| Vercel | `npm run build` | `dist` |
| Cloudflare Pages | `npm run build` | `dist` |
| GitHub Pages | `npm run build` | `dist` |

仓库里的 `netlify.toml` 是历史遗留（Netlify 免费额度已耗尽），Cloudflare 与 Nginx 都忽略它，可安全删除。真正的迁移资产在 `deploy/` 目录。

**当前线上是 Cloudflare Pages**：`marginalia-jin`（Direct Upload），地址 https://marginalia-jin.pages.dev。改完内容后运行：

```bash
npm run deploy:cf
```

**在线后台自动发布**：仓库已带 `.github/workflows/deploy-cloudflare.yml`。在 GitHub 仓库加好 `CLOUDFLARE_API_TOKEN` 与 `CLOUDFLARE_ACCOUNT_ID` 两个 secret 后，`/admin` 里保存文章会提交到 `main`，GitHub Action 自动构建并部署到 `marginalia-jin`，不用再跑本地命令。

创建 token 可以直接用预填权限的模板链接：

<https://dash.cloudflare.com/profile/api-tokens?permissionGroupKeys=%5B%7B%22key%22%3A%22page%22%2C%22type%22%3A%22edit%22%7D%5D&accountId=16603d2eb681ba29bbc1692562a2dde9&zoneId=all&name=marginalia-pages-deploy>

完整步骤、自动部署与自定义域名见 [`docs/cloudflare-pages.md`](docs/cloudflare-pages.md)。Git 集成构建时设置：

- `NODE_VERSION=22`
- `SITE_URL=https://你的域名`（影响 sitemap、RSS、canonical 与 `robots.txt`）

域名只有一个来源：优先读构建环境变量 `SITE_URL`，未设置时退回 `https://marginalia-jin.pages.dev`。`robots.txt` 已改为构建期生成，不需要再手改静态文件。

---

## 八、设计系统

按 [apple-design-skill](https://github.com/dickwu/apple-design-skill) 的 HIG 条款逐条对齐。Web 应用只适用其 principles 与 foundations（accessibility / color / typography / layout / writing），Apple 平台约定（tab bar、toolbar、sheet、safe area、SF Symbols）不适用，已显式豁免。

逐项审计与剩余偏离见 [`docs/design-audit.md`](docs/design-audit.md)。

| 类别 | 取值 | 依据 |
| --- | --- | --- |
| 字体 | 系统字体优先（SF Pro / PingFang SC） | `typography.md › Using system fonts` |
| 字阶 | Large Title 34 / Title1 28 / Title2 22 / Title3 20 / Headline 17 / Body 17 / Callout 16 / Subhead 15 / Footnote 13 / Caption 12（rem） | `typography.md › Specifications` |
| 字距 | Large Title +0.012em，Body −0.026em，Footnote −0.006em | `typography.md › Tracking values` |
| 行高 | 标题 1.2；正文 1.7（长段落用 loose leading） | `typography.md › Conveying hierarchy` |
| 前景色 | `#1c1c1e` / `#48484a` / `#636366`，实测 16.46 / 8.83 / 5.79 : 1 | `accessibility.md › Vision` |
| 强调色 | systemBlue `#007AFF`（深色 `#0A84FF`）用于焦点/装饰；小号链接 `#0066CC`；主按钮填充 `#0066CC` / `#0A6FDB`（5.57 / 4.87:1） | `color.md › Best practices` |
| 控件尺寸 | 指针设备 ≥32×32；触屏 44×44，间距 12 | `accessibility.md › Mobility` |
| 材质 | 仅吸顶导航与浮层；`saturate(180%) blur(20px)` | `materials.md › Liquid Glass`（内容层禁用） |
| 动效 | 状态反馈 120–200ms；页面转场 140/200ms 纯淡入淡出（View Transition）；首次进场 0.4s 纯淡入 / 40ms 递进 | `motion.md › Best practices` |
| 外观 | 默认跟随系统，可手动切换（覆盖值存 localStorage） | 用户需求优先；`dark-mode.md` 的原规则见「已知边界」 |

无障碍开关全部有响应：`prefers-reduced-motion`、`prefers-reduced-transparency`、`prefers-contrast: more`（后者同时把强调色压到 `#0066CC`，以满足 4.5:1）。

**主按钮填充**：白字压 `systemBlue` 只有 4.02:1，低于小号文字 4.5:1，因此填充按钮使用独立的 `--accent-fill`：浅色 `#0066CC`（5.57:1）、深色 `#0A6FDB`（4.87:1）。`systemBlue` 保留给焦点环、装饰和状态。

**动效分层**：页面切换用跨文档 View Transition（同一套 CSS，全站生效，含文章详情），只做 140/200ms 的纯淡出淡入，不做位移；手机端关闭文章标题共享元素，避免文字“从上方飞入”。桌面端保留标题从列表到详情标题位的共享元素。首次进场只在每个会话的首个页面播放一次，0.4s 纯淡入、每项 40ms 递进。全部动效在 `prefers-reduced-motion` 下关闭。

**关于授时**：腾讯云与国家授时中心只提供 NTP（UDP 123）与 ICMP 时间服务，浏览器无法直接访问，也没有公开的 CORS 接口。运行时长默认以**本站服务器响应头 `Date`** 校准（Netlify 边缘节点由 NTP 同步），如需指定来源，在 `site.timeSourceUrl` 填一个支持 HEAD 请求的地址即可。

## 九、站点信息与后台维护

站点的对外信息集中在 **一个文件**：`src/data/settings.json`。它有三个修改入口，改的是同一份数据，不存在同步问题。

### 入口对照

| 入口 | 适合谁 | 操作方式 | 生效方式 |
| --- | --- | --- | --- |
| 在线后台 `/admin` → 「站点信息」 | 不碰代码的人 | 表单填写，保存后自动提交到仓库 | 提交触发重新构建，1–3 分钟后全站生效 |
| 本地文件 `src/data/settings.json` | 用编辑器或脚本的人 | 直接改 JSON | `npm run dev` 即时热更新；生产需重新部署 |
| 代码 `src/consts.ts` | 技术结构配置 | Giscus、计数与表单端点、导航兜底 | 同上 |

> 在线后台的字段定义为 `public/admin/config.yml` 中的 `settings` 集合。改字段名要同时改三处：`config.yml`、`settings.json`、`consts.ts`。只改文案不需要动代码。

### 字段对应表

| 字段路径 | 界面位置 | 说明 |
| --- | --- | --- |
| `footer.contactHeading` | 页脚第三栏标题 | 默认「保持联系」 |
| `footer.contactLabel` | 页脚联系按钮文案 | 默认「写信给我」 |
| `footer.contactHref` | 页脚联系按钮链接 | 站内写 `/contact`，也可写 `mailto:` |
| `footer.note` | 页脚版权行右侧 | 可留空；留空时不渲染 |
| `footer.copyright` | 页脚版权行左侧 | 留空自动生成「© 起始年–当前年 作者」 |
| `contact.email` | 联系页大号邮箱、页脚邮箱、表单收件人 | 留空会隐藏页脚邮箱项 |
| `contact.phone` | 联系页渠道列表 | 可留空；填写后出现，点击可拨号 |
| `contact.wechat` | 联系页渠道列表 | 可留空；不可点击，仅展示 |
| `contact.availability` | 联系页绿色圆点提示 | 留空则整条隐藏 |
| `contact.formNote` | 留言框下方说明 | 未接表单服务时显示 |
| `social[]` | 页脚链接、联系页渠道、移动端菜单底部 | `label` / `href` / `handle`；`href` 以 `/` 开头视为站内 |
| `nav[]` | 页头、移动菜单、页脚导航 | `label` / `href`；可增删排序，清空则回退默认五项 |
| `home.*` | 首页 | 首屏（眉标/标题/强调词/导语/按钮）、小节标题、精选卡默认引文、无文章提示、订阅区 |
| `pages.*` | 文章列表页 / 标签页 / 联系页 / 404 | 标题、SEO 描述、导语、空态、底部链接、表单标签；占位符 `{count}` `{admin}` `{author}` |
| `site.name` `site.nameEn` | 页脚品牌、页头、标题后缀 | 站名改动会同步到所有页面标题 |
| `site.title` `site.description` | 浏览器标题、SEO、页脚简介 | — |
| `site.launchedAt` | 页脚运行时长起点 | ISO 8601 带时区，例如 `2026-12-05T21:00:00+08:00` |
| `site.timeSourceUrl` | 运行时长的时间校准来源 | 留空则读本站响应头 `Date`；填写后请求该地址取 `Date` 头 |
| `author.name` `author.role` `author.location` | 关于页、首页问候语、版权行 | — |
| `about.*` | 关于页全部文案 | 标题、描述、开头陈述、正文段落、资料卡「在写」、现在、时间线、常用工具、结尾引用、底部行动区；`now` / `timeline` / `stack` 清空则整段隐藏，`closing.quote` / `cta.text` 留空也隐藏 |

### 生效链路

```text
编辑（后台表单 / 本地 JSON）
   → 写入 src/data/settings.json
   → 提交到仓库（后台自动 commit）
   → 托管平台自动 build（npm run build）
   → 静态产物更新，全站生效
```

本地验证：`npm run dev` 保存后立即刷新即可看到；`npm run build && npm run preview` 可验证生产产物。

## 十、扩展指引

| 需求 | 做法 |
| --- | --- |
| 系列文集 | frontmatter 加 `series` 字段，新增 `src/pages/series/[name].astro` |
| 多语言 | 拆分 `src/content/posts/zh`、`/en`，路由加语言前缀 |
| 全文搜索 | 把 `search.json` 换成倒排索引，前端接口形状不变 |
| 深色代码高亮 | 已用 Shiki 双主题，由 `html[data-theme]` 切换 |
| 新页面 | 在 `src/pages/` 加 `.astro`，导航项加到 `src/consts.ts` 的 `nav` |

---

## 十一、已知边界

1. **中文标签 URL**：`/tags/设计` 会被编码。功能正常，但分享链接较长；若要纯净 ASCII 路径，需为标签增加 slug 映射。
2. **在线后台依赖联网**（加载 unpkg 上的 CMS 脚本）与 GitHub 授权，离线时后台不可用，但站点本身完全离线可用。
3. **默认计数是本地存储**，换设备会归零，属于设计选择而非缺陷。
4. **评论需自行配置 Giscus**，未配置时生产环境只显示一句提示，开发环境显示配置引导。
5. **站内深浅色切换与 HIG 的冲突**：`dark-mode.md › Best practices` 建议不要提供 app-specific appearance setting。按你的要求保留手动切换，并做了折中——默认值来自 `prefers-color-scheme`，系统切换会实时同步，只有用户手动点过之后才写入覆盖值。清除站点数据即可回到「跟随系统」状态。
6. **搜索索引包含正文**，体积会随文章总字数增长；个人博客规模无需引入倒排索引，若文章量很大再考虑分片。

---

## 许可证

站点代码 MIT。文章内容默认由作者保留权利；如需声明授权协议，可写入「站点信息 → 版权行右侧说明」（`footer.note`）。
