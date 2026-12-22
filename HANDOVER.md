# 边际 Marginalia · 项目交接说明

> 生成时间：2026-12-06 00:35（GMT+8）；更新：2026-12-06 09:30
> 基线提交：《feat: 首篇文章、全文搜索与可访问性收尾》（按提交信息查，历史重写后 SHA 会变）
> Cloudflare Pages 迁移改动已在本地提交（待推送；GitHub TLS 暂时不可达）。
> 用途：接手这个项目时，先读这一份即可掌握全貌。

---

## 1. 项目概览

| 项 | 内容 |
| --- | --- |
| 名称 | 边际 · Marginalia（个人博客） |
| 目标 | 一个长期运营、可在线阅读与写作的个人站点：设计克制、内容以 Markdown 为唯一真源、零后端零月费 |
| 作者 | Jin（高中生，广东） |
| 线上地址 | https://marginalia-jin.pages.dev（Cloudflare Pages，Direct Upload）；旧 Netlify 保留回滚 |
| 仓库 | https://github.com/LuoJynx/My_Blog（**public**，默认分支 `main`；2026-12-06 由 private 转为 public，转换前已重写历史清除个人邮箱并脱敏本机路径） |
| 当前状态 | **1 篇文章**（开站文 `hello-marginalia`）；Cloudflare Pages 已上线 |
| 构建产物 | 11 个页面（1 篇文章 + 3 个标签页 + 基础页），文章增加时自动扩展 |

设计基准：`apple-design-skill`（HIG）。Web 应用只采用其 principles 与 foundations（accessibility / color / typography / layout / writing），Apple 平台约定（tab bar、toolbar、sheet、safe area、SF Symbols）显式豁免。逐项审计见 `docs/design-audit.md`。

---

## 2. 技术栈与依赖

```json
"dependencies": {
  "@astrojs/rss": "^4.0.12",
  "@astrojs/sitemap": "^3.6.0",
  "astro": "^5.14.1"
},
"devDependencies": {
  "@astrojs/check": "^0.9.4",
  "typescript": "^5.8.3"
}
```

- 无前端框架、无 CSS 框架、无运行时依赖；JS 仅少量原生模块脚本。
- 代码高亮用 Astro 内置 Shiki，双主题（浅色 **`github-light-high-contrast`** / 深色 `github-dark-dimmed`）。浅色不用普通 `github-light`：它的注释 `#6a737d` 在 `--surface-2`（#f5f5f7）上只有 4.42:1，字符串 / 关键字 / 数字也都低于 4.5:1；高对比版全部 token ≥ 4.63:1。深色 `github-dark-dimmed` 的正文 token 在 #141416 上均 ≥ 4.75:1。
- 内容后台为 Sveltia CMS **5.13.0，自托管**在 `public/admin/vendor/`（入口 + chunk + Service Worker + 中文语言包 + emoji/Shiki 按需包 + 4 个界面字体，约 15.1MB；启动只加载入口），核心、写作增强与字体均从本站加载，不依赖 unpkg / jsDelivr 是否可达；见 5.3。
- Node 18+（开发使用 Node 22）。

### 常用命令

| 命令 | 作用 |
| --- | --- |
| `npm install` | 安装依赖 |
| `npm run dev` | 开发服务器，http://localhost:4321（先跑 `predev` 压封面） |
| `npm run build` | 构建到 `dist/`（先跑 `prebuild` 压封面） |
| `npm run preview` | 预览构建产物 |
| `npm run check` | 类型与模板检查 |
| `npm run write` | 本机写作台，http://localhost:4400 |
| `npm run quota` | 查 GitHub Actions 与 Cloudflare Pages 用量（凭据见 10.12） |
| `npm run privacy` | 隐私与凭据扫描（工作区 + 全历史）；提交与推送前由钩子自动运行，见第 12 节 |

---

## 3. 目录结构与文件职责

```
Blog/
├── astro.config.mjs          # site 优先读 SITE_URL、sitemap、Shiki 双主题、构建格式
├── netlify.toml              # 保留作最后回滚位；Cloudflare 与 Nginx 都忽略它
├── .node-version             # 22，Cloudflare Pages 构建版本
├── package.json
├── README.md                 # 面向使用者的说明（安装、写作、部署、后台）
├── HANDOVER.md               # 本文件
├── docs/cloudflare-pages.md  # Netlify → Cloudflare Pages → 自建服务器迁移手册
├── deploy/                   # ★ 腾讯云搬迁包：Nginx / Caddy / systemd / 推送脚本 + 总纲
├── functions/api/            # Pages Functions（动态端点，目前只有 daylight）
├── server/index.mjs          # 搬迁后的 Node 版端点骨架（零依赖，接口契约与 Functions 一致）
├── server/client-ip.mjs      # 骨架的客户端 IP 解析（只信任 TRUSTED_PROXIES，从右往左取 XFF，单测见 .cache）
├── push-to-github.bat        # 本机一键推送（未入库，见 .gitignore）
├── public/
│   ├── _headers              # Cloudflare Pages 缓存与安全头
│   ├── admin/config.yml      # 后台字段定义（posts + settings 两个集合）
│   ├── favicon.svg
│   ├── images/               # 后台上传图片的落点；_opt/ 是构建前生成的封面变体（不入库）
│   └── audio/                # 音乐播放器音频（自托管 MP3，授权记录见 5.8）
├── scripts/
│   ├── write-server.mjs      # 本机写作台服务（零依赖，仅 127.0.0.1:4400）
│   ├── optimize-covers.mjs   # 构建前把 images/ 下的封面压成 240/480/800/1600 四档（jpg+webp）+ manifest
│   ├── build-csp.mjs         # 构建后扫描内联脚本算哈希，把 CSP 写进 dist/_headers
│   └── writer/               # 写作台前端（index.html / style.css / app.js）
└── src/
    ├── consts.ts             # 把 src/data/*.json 拼成 SITE，另含导航兜底、Giscus、端点
    ├── content.config.ts     # 内容集合 Zod schema（文章字段校验）
    ├── data/*.json           # ★ 对外信息真源，拆成 11 个文件，后台每个板块一个入口
    ├── content/posts/        # Markdown 文章目录（当前 1 篇：hello-marginalia.md）
    ├── layouts/BaseLayout.astro      # HTML 骨架、主题初始化、进场脚本、SEO
    ├── components/
    │   ├── Header.astro            # 吸顶导航、滚动状态、移动菜单、主题按钮挂载
    │   ├── Footer.astro            # 三栏页脚、联系按钮、版权与运行时长
    │   ├── ThemeToggle.astro       # 昼夜切换（天空/太阳/月亮/星星场景）
    │   ├── PostRow.astro           # 文章行（日期/标题/摘要/标签/箭头）
    │   ├── TableOfContents.astro   # 文章目录（滚动高亮）
    │   ├── ReadingProgress.astro   # 顶部阅读进度条
    │   ├── Engagement.astro        # 点赞与阅读量（localStorage 或远端端点）
    │   ├── Comments.astro          # Giscus 评论（生产未配置时显示读者提示）
    │   ├── SearchDialog.astro      # 全文搜索浮层（读取 /search.json）
    │   ├── MusicPlayer.astro       # 音乐播放器（浮动唱片 + 面板，音频自托管，见 5.8）
    │   └── RuntimeCounter.astro    # 运行时长（服务器时间校准，精确到秒）
    ├── pages/
    │   ├── index.astro             # 首页：Hero / 精选 / 最新 / 话题 / 订阅
    │   ├── posts/index.astro       # 文章列表 + 标签筛选（客户端）
    │   ├── posts/[...slug].astro   # 文章详情（TOC/上下篇/点赞/评论）
    │   ├── tags/index.astro        # 标签索引
    │   ├── tags/[tag].astro        # 单标签列表
    │   ├── about.astro             # 关于
    │   ├── contact.astro           # 联系（渠道由 settings 驱动 + 留言表单；渠道行为图标+平台名+副标题，社交链接从 URL 提取 @用户名；表单 novalidate，自管内联校验：HIG 红描边+红晕、提示平滑展开、微抖、聚焦首个错误、输入即清除）
    │   ├── admin/index.astro       # 后台入口（真路由，非 public 静态文件）
    │   ├── 404.astro
    │   ├── robots.txt.ts           # 构建期生成，sitemap 跟随 Astro.site
    │   ├── rss.xml.ts              # RSS
    │   └── search.json.ts          # 搜索索引（含正文）
    ├── styles/global.css           # ★ 全套设计令牌与组件样式（唯一 CSS 文件）
    ├── utils/posts.ts              # 文章读取、slug、日期、阅读时长、标签汇总
    └── utils/covers.ts             # 封面解析：读 manifest，产出 src / srcset / 尺寸
```

---

## 4. 设计系统（与 HIG 的对应关系）

全部令牌集中在 `src/styles/global.css` 顶部 `:root`，组件不写字面值。

### 4.1 字阶与字距

| 语义 | 字号 | 字距 | 依据 |
| --- | --- | --- | --- |
| Large Title | 34px | +0.012em | `typography.md › Specifications / Tracking values` |
| Title 1 | 28px | +0.014em | 同上 |
| Title 2 | 22px | −0.012em | 同上 |
| Title 3 | 20px | −0.023em | 同上 |
| Headline / Body | 17px | −0.026em | 同上 |
| Callout | 16px | −0.020em | 同上 |
| Subhead | 15px | −0.016em | 同上 |
| Footnote | 13px | −0.006em | 同上 |
| Caption | 12px | 0 | 同上 |

正文行高 1.7（长段落用 loose leading）；标题 1.2。

### 4.2 颜色（实测对比度）

| 语义 | 浅色 | 深色 | 对比度 |
| --- | --- | --- | --- |
| 正文 | `#1c1c1e` | `#f5f5f7` | 16.46 : 1 / 19.29 : 1 |
| 次级 | `#48484a` | `#a1a1a6` | 8.83 : 1 / 8.16 : 1 |
| 三级 | `#636366` | `#8e8e93` | 5.79 : 1 / 6.44 : 1 |
| 强调（焦点/装饰） | `#007AFF` systemBlue | `#0A84FF` | — |
| 主按钮填充 | `#0066CC` | `#0A6FDB` | 5.57:1 / 4.87:1 |
| 链接文字 | `#0066CC` | `#0A84FF` | 5.57 : 1 / 5.76 : 1 |

主按钮已改用独立填充色 `--accent-fill`：浅色 `#0066CC`（5.57:1）、深色 `#0A6FDB`（4.87:1），无条件满足小字 4.5:1。systemBlue 保留给焦点环、装饰和状态，不再承担白字填充。

### 4.3 控件与材质

- 指针设备控件 ≥ 32×32；触屏 44×44，间距 12（`accessibility.md › Mobility`）。
- chip 视觉 28–32px，触屏用 `::after` 把热区扩到 44。
- 材质仅用于吸顶导航与浮层（`saturate(180%) blur(20px)`），内容层禁止使用。
- `prefers-reduced-transparency` 下材质变实色。

### 4.4 动效分层

| 层 | 实现 | 参数 |
| --- | --- | --- |
| 页面切换 | 跨文档 View Transition（`@view-transition { navigation: auto }`） | 旧页 140ms 纯淡出；新页 200ms 纯淡入；手机端关闭标题共享元素 |
| 文章标题 | 共享元素 `view-transition-name: post-<slug>` | 240ms，从列表行移动到详情标题 |
| 首次进场 | `.entrance` + IntersectionObserver | 0.4s 纯淡入 / 每项递进 40ms，仅会话首次加载 |
| 导航滚动 | `.is-scrolled` | 160ms 出现分隔线与轻投影 |
| 卡片悬浮 | 标签卡 / 精选卡 / 上下篇 | 上浮 2px + 阴影，160ms |
| 移动菜单 | `.sheet` + 链接递进 | 280ms，−12px + scale .98 |

`prefers-reduced-motion: reduce` 下全部关闭。

### 4.5 文案规则

- 动作标签用动词短语（"阅读文章""写信给我""查看全部"），不用装饰性措辞。
- 错误信息说明如何修复，不使用道歉或感叹。
- 空状态给出下一步入口（指向后台）。
- 中英混排时只用中文句子式小标，不使用全大写 + 宽字距。

---

## 5. 功能实现

### 5.1 内容管线

```
后台编辑 / 本机写作台 / 手改 Markdown
      ↓
src/content/posts/*.md  与  src/data/*.json
      ↓  git commit → push
Netlify 拉取 → npm run build → dist/
      ↓
静态站点更新（1–3 分钟）
```

### 5.2 文章 frontmatter

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `title` | 是 | 标题 |
| `slug` | 否 | 决定 URL；省略则用文件名 |
| `id` | 否 | 稳定的文章标识，点赞/阅读量与评论串挂在它上面；要改 URL 时先填旧 slug。留空退回 `slug` |
| `aliases` | 否 | 旧地址数组；构建时为每个旧片段生成跳转页（meta refresh + canonical），旧链接不 404 |
| `description` | 是 | 摘要 |
| `date` | 是 | `YYYY-MM-DD` |
| `updated` | 否 | 更新时间 |
| `tags` | 否 | 数组 |
| `lang` | 否 | 文章语言（`zh-CN` 默认 / `en`），控制页面 `lang`、日期格式与文章页辅助文案 |
| `translationKey` | 否 | 同文译本关联键，中英文版本填相同键值时自动生成互链与 `hreflang` |
| `series` | 否 | 系列文集名称；同系列文章自动归入 `/series/<名称>/` 与文内连载导航 |
| `seriesOrder` | 否 | 系列内的章节序号（从 1 开始），留空按发布时间升序 |
| `cover` | 否 | 封面图路径，如 `/images/xxx.jpg`；渲染为文章详情页头图，为空不渲染 |
| `featured` | 否 | 首页精选（取第一篇） |
| `quote` | 否 | 首页精选卡右侧引文；留空用站点默认句 |
| `draft` | 否 | 生产构建跳过 |

Schema 在 `src/content.config.ts`，类型错误会让构建失败而不是渲染 `undefined`。

### 5.3 内容后台

- 入口：`/admin`（`src/pages/admin/index.astro` 真路由，开发与生产行为一致）。
- 引擎：Sveltia CMS 5.13.0，GitHub 后端，直接向仓库提交。
- **上传自动压缩**：`public/admin/config.yml` 的 `media_library.config.transformations.raster_image` 让 Sveltia 在浏览器里把上传的图片缩到 ≤2000px 宽并转 WebP（`quality: 85`），文件名后缀同步改为 `.webp`（动图与 SVG 跳过）。不经过服务器，也不影响仓库原有图片；替换旧 `.jpg` 资源时若后缀变化，Sveltia 会提示不匹配，删掉旧图再传即可。
- **可选字段空值兼容**：Sveltia 保存文章时会把未填的可选日期/数字写成 `updated: ''`、`seriesOrder: null`。`src/content.config.ts` 用 `blankToUndefined` 预处理成 `undefined` 再校验，避免「只改标题也构建失败」。这两个 `z.preprocess` 不要删。
- **脚本与写作增强自托管**：`public/admin/vendor/` 下包含 `@sveltia/cms@5.13.0/`（入口 + SW + chunks + zh-CN 语言包）、`@sveltia/ui@0.106.0/`（仅 emoji 数据 `generated.js` 与 `shiki-engine.js`）、`@shikijs/langs@4.6.1/dist/`（361 个语言包）、`@shikijs/themes@4.6.1/dist/`（66 个主题）、`fontsource/`（Source Sans 3 5.3.2 normal/italic、Noto Mono 5.3.1 400、Material Symbols Outlined 5.3.13 四个 latin WOFF2 + 对应 OFL LICENSE，约 878KB），合计约 15.1MB；语言与主题只在编辑器按需 import，首页不加载。CMS 目录名必须保留 `@sveltia/cms@<版本>` 的形状，否则它的 chunk 解析会回落到 `unpkg.com`。入口 `sveltia-cms.js` 内四处上游基址已改写为同源路径：`https://unpkg.com/@sveltia/ui@0.106.0/` → `/admin/vendor/@sveltia/ui@0.106.0/`，`https://unpkg.com/@shikijs` → `/admin/vendor/@shikijs`，中文语言包基址 `https://unpkg.com/@sveltia/cms@5.13.0/locales` → `/admin/vendor/@sveltia/cms@5.13.0/locales`，版本更新检查的 `package.json` 也改读 `/admin/vendor/@sveltia/cms@5.13.0/package.json`。不改写的话，生产 CSP 的 `script-src` 只允许同源，emoji 与代码高亮会被浏览器静默拦截；语言包与版本检查则会继续出站 unpkg。入口内嵌 CSS 的 4 条 fontsource URL 也改为 `/admin/vendor/fontsource/<包名>@<版本>/<文件名>`（格式为 Source Sans 3 / Noto Mono / Material Symbols Outlined 的 latin WOFF2），CSP `font-src` 随之收为 `'self'`。
- 升级步骤：从 npm 取 `@sveltia/cms@<新版本>` 的 tgz → 解包 → 换掉上述 CMS 目录（跳过 `*.map`，保留 `dist/sveltia-cms-sw.js`）、只留 `locales/zh-CN.json` → 同步改 `src/pages/admin/index.astro` 的 `CMS_VERSION`。若入口内 `@sveltia/ui` 或 `@shikijs/*` 的版本号变了，从对应 npm 包替换 `@sveltia/ui@<版本>/dist/components/emoji/generated.js`、`dist/shiki-engine.js` 以及 `@shikijs/{langs,themes}@<版本>/dist/*.mjs`，再把入口里四处 unpkg 基址改写为 `/admin/vendor/...`（其中语言包与更新检查路径里的 `@5.13.0` 要随新版本替换），若入口内嵌 CSS 的字体版本变了，从对应 `@fontsource*` npm 包替换 `vendor/fontsource/` 下 4 个 WOFF2 与 LICENSE，并把 3 个上游基址（`source-sans-3:vf`、`noto-mono`、`material-symbols-outlined:vf`）改为新的本地版本目录。确认入口中不再含 `unpkg.com/@sveltia/ui`、`unpkg.com/@shikijs`、`unpkg.com/@sveltia/cms@`、`cdn.jsdelivr.net/fontsource/fonts/` 或更新检查的 `fetch` 模板，再跑 `npm run check && npm run build`。入口脚本带内容哈希，换文件即换 URL；`/admin/vendor/*` 一年 immutable。入口里仍能搜到少量 unpkg 字符串（Schema 提示、未启用的可选地图/PDF 资源），不在启动与写作链路内，CSP 也不再放行其连接。
- **后台外观切换**：`/admin` 与 `/admin/inbox/` 右下角都有「自动 / 浅色 / 深色」三段控制（`src/components/AdminThemeControl.astro`，3×44px 热区，z-index 10000，低于 Sveltia 对话框与 toast）。与主站共享 `localStorage`：`marginalia-theme` 只存 `light` / `dark`，删除即自动；`marginalia-daylight` 为 `/api/daylight` 的 6 小时日出日落缓存。自动模式优先级同主站：手动选择 > 当地日出/日落 > 系统偏好。`src/components/AdminThemeInit.astro` 在首屏写 `<html data-theme>` 防闪烁；`sunTimes()` 抽到 `src/utils/sun-times.ts`，主站 `DaylightTheme.astro` 与后台共用。
- **Sveltia 主题桥接**：`public/admin/vendor/@sveltia/cms@5.13.0/dist/sveltia-cms.js` 除 4 处 CDN 基址外还有 3 处主题补丁——① 读取 `sveltia-cms.prefs` 后用共享 `marginalia-theme` 初始化 `uI.theme`，并监听 `marginalia-theme-change`；② 写入 `<html data-theme>` 时取 `globalThis.__adminThemeResolved` 并设 `autoTheming:false`，防止 Sveltia 自带的系统偏好逻辑覆盖日出日落结果；③ 设置面板的 Theme 下拉变更时写共享 key 并派发 `marginalia-theme-change` 事件，让后台右下的三段控件与 Sveltia 偏好保持同步。**升级 CMS 时这 3 处补丁要一并重新应用**，否则 Sveltia 启动会用自己的 auto 逻辑覆盖后台控件；升级后跑 `node .cache/verify-admin-theme.mjs`（需要本地带 `_headers` 的静态服务器）回归 21/21。
- `tsconfig.json` 的 `exclude` 里有 `public/admin/vendor`：那个目录是第三方压缩代码，别让类型检查去读它。
- **留言箱**：`/admin/inbox/`（`src/pages/admin/inbox.astro`）查看/删除联系表单留言。复用 `/admin` 的 GitHub 登录态（`localStorage['sveltia-cms.user'].token`），也可手动粘贴令牌；服务端 `GET/DELETE /api/contact` 会先调 GitHub API 校验令牌对仓库有 `admin` 权限。页面 `noindex`、不进 sitemap。
- 两个集合（`public/admin/config.yml`）：
  - `posts`：文章，字段与 frontmatter 一一对应；使用 Simple Workflow，Save 直接提交 `main`，用 `draft` 控制是否上线。
  - `settings`：**11 个独立文件、11 个独立入口**——站点 / 导航 / 首页 / 作者 / 联系方式 / 关于页 / 页面文案 / 页脚 / 社交链接 / 界面文案 / 音乐，分别对应 `src/data/*.json`。每个板块单独一页表单，不必在长表单里翻找。字段见第 6 节。
- 鉴权：`auth_methods: [token]`，登录页点「使用访问令牌登录」粘贴 GitHub PAT。建议用**仅限 `My_Blog` 仓库 Contents 读写**的 fine-grained token；留言箱另需仓库 admin 权限。令牌只存在浏览器 localStorage，不入库。
- 未填 `repo` 时页面显示配置引导，而不是无法登录的界面。

### 5.4 本机写作台

`npm run write` → http://localhost:4400

- 左侧文章列表、中间元数据表单、右侧 Markdown 实时预览，`Cmd/Ctrl+S` 保存。
- 直接写 `src/content/posts/*.md`，与在线后台共用同一套 frontmatter。
- 仅监听 127.0.0.1，无鉴权，**不可部署到公网**。

### 5.5 页面功能

| 功能 | 位置 | 说明 |
| --- | --- | --- |
| 首页 | `index.astro` | Hero、精选（深色引文面板为全站唯一高对比块）、最新文章、话题、订阅 CTA |
| 列表筛选 | `posts/index.astro` | 客户端按标签过滤，URL `?tag=` 可分享；空态引导后台 |
| 文章详情 | `posts/[...slug].astro` | TOC 滚动高亮、阅读进度、上下篇、点赞、Giscus |
| 标签 | `tags/*` | 索引与单标签页 |
| 搜索 | `SearchDialog.astro` | 构建期 `search.json` 含标题/摘要/**正文**/标签；`⌘K`、`Ctrl+K` 或 `/` 打开，Esc 关闭；ARIA combobox + 焦点陷阱 + 结果高亮 |
| 主题 | `ThemeToggle.astro` | 场景化昼夜按钮，默认跟随系统，手动选择写 `localStorage['marginalia-theme']` |
| 运行时长 | `RuntimeCounter.astro` | 见 5.6 |
| 评论 | `Comments.astro` | Giscus **接近视口才挂脚本**（`IntersectionObserver`，`rootMargin: 400px`）；未配置时：生产环境只显示「评论暂未开启」，开发环境显示配置引导 |
| 计数 | `Engagement.astro` | 默认 localStorage；填 `statsEndpoint` 切云端；首次阅读只发一次 `POST`（不再 GET→POST 串行） |
| 封面 | `posts/[...slug].astro` | 详情页头图；16:9、与正文列同宽、`srcset` 两档、`og:image`；为空不渲染。见 5.7 |

### 5.6 运行时长与时间校准

- 起点：`src/data/site.json` → `launchedAt`（当前 `2026-12-05T21:00:00+08:00`）。
- 显示：页脚 `已运行 N 天 HH:MM:SS`，每秒跳变，对齐整秒。
- 校准：默认 `HEAD /` 读响应头 `Date`（Netlify 边缘节点 NTP 同步），取该秒中点修正本机时钟；失败则回退本地时钟。
- **校准结果缓存在 `sessionStorage['marginalia:clock-offset']`（12 小时有效）**：同一标签页内的站内跳转不再重复发 HEAD；手动主题与刷新都不影响它。
- **腾讯云（ntp.tencent.com）与国家授时中心（ntsc.ac.cn）只有 NTP/UDP 123，浏览器不可达，也无公开 CORS 接口**。如需指定来源，在 `site.timeSourceUrl` 填一个支持 HEAD 的地址。

### 5.7 封面图

```
后台传图（Sveltia 自动缩到 ≤2000px 宽并转 WebP）→ public/images/xxx.webp
   ↓  npm run build 的 prebuild / npm run dev 的 predev
scripts/optimize-covers.mjs：sharp 压成 240/480/800/1600 四档，每档 jpg + webp，
                             清单写到 .cache/covers-manifest.json
   ↓
src/utils/covers.ts：按文件名查 manifest，产出 src / srcset / webpSrcset / width / height，
                     每个 URL 都带内容哈希 ?v=xxxxxxxx
   ↓
posts/[...slug].astro：<figure class="article-cover"><picture><source webp><img jpg> 渲染头图
```

- **为什么不用 `astro:assets`**：后台上传落在 `public/`，Astro 不处理 `public` 里的图片；把 `media_folder` 挪进 `src/` 会让 Sveltia 后台的图片预览失效。这里改成构建前统一压缩，后台零感知。
- **只给封面生成变体**：脚本会先扫 `src/content/posts/*.md` 的 frontmatter `cover` 字段，只处理这些图；正文配图直接引用原图，不生成变体（否则每张图白多 8 个文件，很快撞上 Pages 每站 20000 文件的上限）。`_opt/` 里不再需要的变体会被自动清掉。封面在清单里找不到时 `coverOf` 退回原图，页面不会报错。
- 变体只压不放大（原图窄于 1600 就不出 1600 档）；`sharp` 已显式列入 devDependencies，避免依赖 Astro 的可选依赖。
- 档位用途：240/480 给列表缩略图与窄屏，800/1600 给文章头图与 `og:image`；WebP 由 `<source type="image/webp">` 优先命中，不支持的浏览器回落 jpg。
- 渲染约束：与正文同宽（`--content` 700px）、16:9 不裁切、显式 `width`/`height` 防 CLS、`loading="eager"` + `fetchpriority="high"`（头图是 LCP 元素）、装饰图 `alt=""`。
- 顺手产出 `og:image` / `twitter:image`（绝对地址，取最大档）。
- **降级**：manifest 缺失或文件名对不上时，`covers.ts` 直接返回原图 `src`，页面不报错；只有真没图才不渲染。
- 后台换封面时，`public/images/` 里的旧图不会自动删，需要手动清理。

### 5.8 音乐播放器

```
public/audio/*.mp3（自托管，零外部依赖）
   ↓
src/data/music.json（enabled + tracks[]）→ consts.ts 拼成 SITE.music
   ↓
src/components/MusicPlayer.astro：右下角浮动唱片按钮 + 上滑面板
   ↓
BaseLayout.astro 全站渲染（enabled=false 或曲目为空时不渲染；/admin 不走此布局）
```

- **交互**：点唱片开面板（200ms，自下方 8px 归位，不从上方飞入）；播放时唱片匀速旋转 + 均衡器跳动；播放/暂停、上一首/下一首、进度拖动、音量、曲目列表切歌；播完自动下一首（循环）。
- **不自动播放**：加载只恢复上次曲目与音量（localStorage `marginalia:music`），播放必须点击触发。
- **带宽**：`audio.preload="none"`，且 **src 赋值也延迟到 `play()`**——初始化时赋 src + `load()` 即使 preload=none 也会触发约 727KB 的媒体预下载（实测）；想改这里的加载策略先重测网络请求。
- **无障碍**：按钮全部带 aria-label（文案在 `ui.json → music`）；打开时焦点移到播放键——**必须双 rAF 延后两帧**，visibility 切换同帧 focus 会静默失败；Esc 关闭并把焦点还给唱片按钮；非模态，不锁页面滚动。
- **无障碍（进度与音量）**：`aria-valuetext` 报时间读数（`1:23 / 3:14`）而不是百分比，音量报百分比；切歌时先用曲目声明时长占位，等 `loadedmetadata` 再校正。
- **触屏**：热区 ≥44px（进度条视觉仍是 4px 细线，仅热区撑到 44）；音量条隐藏（用系统音量）。
- **动效**：`prefers-reduced-motion` 下旋转、均衡器、面板过渡全部关闭。
- **层级**：z-index 90，低于吸顶导航（100）、移动菜单（110）、搜索浮层（120）。
- **CMS**：后台「站点信息 → 音乐」管开关、曲名、作者、顺序、时长；音频文件本身由编辑器放 `public/audio/`（MP3 数 MB，不适合走后台上传）。
- **迁移**：纯静态资源 + 标准 Web Audio，无平台绑定，搬腾讯云随站整体走，零改动。

**音源与授权记录**（2026-12-12 下载，均为 Pixabay Content License：可商用、免署名、不得把音乐本身当素材转卖；博客内播放属正常用途）：

| 文件 | 曲目 | 作者 | 时长 | 来源页 |
| --- | --- | --- | --- | --- |
| `from-silence.mp3` | From Silence (Ambient Piano) | leberch | 1:46 | https://pixabay.com/music/modern-classical-from-silence-ambient-piano-615080/ |
| `piano-ambient.mp3` | Piano Ambient | VelarioMusic | 3:14 | https://pixabay.com/music/ambient-piano-ambient-606202/ |
| `calm-piano.mp3` | Calm Piano | alex-morgan | 1:58 | https://pixabay.com/music/modern-classical-calm-piano-541028/ |

均为 256kbps MP3，合计约 12.8MB。**新增曲目时同步更新此表**，保留来源与授权凭证。

**文章配图与封面来源**（同为 Pixabay Content License）：

| 文件 | 用途 | 作者 | 来源页 |
| --- | --- | --- | --- |
| `study-reflection-cover.jpg` | 《十大周·学习感悟》封面 | AV_Photographer | https://pixabay.com/photos/darkness-studies-pen-notebook-3273480/ |
| `exam-report-2026-12.webp` | 同文配图（用户提供的成绩报告，已涂去姓名与准考证号，无损 WebP） | 用户自制 | — |

### 5.9 分享卡片（Open Graph）

- **`og:type` 按页面类型给**：`BaseLayout` 的 `type` 属性默认 `website`，只有文章详情页传 `article`。之前是「非首页一律 article」，关于页、标签页、列表页都被标成了文章。
- **默认分享图**：`public/og-default.png`（1200×630，仓库内静态资源，深色/浅色无关的中性浅底）。没有封面的页面回落到它，并附带 `og:image:width` / `og:image:height`；有封面时用封面最大档，两个尺寸标签不输出（避免与实际尺寸不符）。
- 同时输出 `og:image:alt`、`twitter:image`、`twitter:image:alt`；文章页额外输出 `article:published_time` / `article:modified_time`，JSON-LD 的 `BlogPosting` 补 `image`。
- 换分享图只替换这个 PNG（1200×630、PNG/JPG 均可，文件名保持 `og-default.png`）；文案改了不需要重做图，除非要把新文案画上去。

### 5.10 静态资源缓存与版本号

- `public/_headers`：`/_astro/*`、`/images/*`、`/audio/*`、`/admin/vendor/*` 都是一年 + `immutable`；`/og-default.png` 一天；`/admin/config.yml` 是 `no-store`（后台改配置立刻生效）。
- **长缓存靠内容哈希失效**：`src/utils/asset-hash.mjs` 的 `assetUrl()` 读文件算 sha1 前 8 位，输出 `/audio/x.mp3?v=1be503e4` 这种地址。内容不变就命中缓存，换文件即换 URL，不需要改文件名。
- 用到的位置：`covers.ts`（src / srcset / webpSrcset）、`MusicPlayer.astro`（音频）、`rehype-content.mjs`（正文里的 `/images/...` 图片）、后台 CMS 入口脚本。
- 直接引用 `public/` 下文件的新代码**都要过一遍 `assetUrl()`**，否则换了文件浏览器可能还拿旧的。
- 安全头（同文件 `/*` 段）：`X-Content-Type-Options: nosniff`、`Referrer-Policy: strict-origin-when-cross-origin`、`X-Frame-Options: SAMEORIGIN`、`Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`、`Strict-Transport-Security: max-age=31536000; includeSubDomains`；`/admin/*` 另有 `X-Robots-Tag: noindex, nofollow`。
- **后台写作增强与字体不走 CDN**：emoji、Shiki 引擎、361 个语言包、66 个主题、中文语言包、版本检查与 4 个界面字体都在 `/admin/vendor/`；`script-src 'self'` 放行按需脚本，`font-src 'self'` 放行同源 WOFF2，`connect-src` 已去掉 unpkg；后台启动、写作增强与字体加载零 unpkg / jsDelivr 请求（登录、提交与状态检查仍需访问 GitHub）。
- **CSP 由构建生成，不写在源文件里**：`npm run build` 的 `postbuild` 调 `scripts/build-csp.mjs`，扫描 `dist/**/*.html` 里所有可执行内联脚本（Astro 会把小组件脚本内联成 `<script type="module">`）算 SHA-256 哈希，拼成站级 `Content-Security-Policy` 插进 `dist/_headers` 的 `/*` 段。策略为 `default-src 'self'`、`script-src 'self' https://giscus.app <全部内联脚本哈希>`（无 `unsafe-inline`/`unsafe-eval`，`script-src-attr 'none'`）、`style-src 'self' 'unsafe-inline' https://giscus.app`（内联 style 属性只能放行 `'unsafe-inline'`，Giscus 会往父页注入样式表）、`font-src 'self'`（Sveltia 界面字体已自托管）、`connect-src 'self' data: blob: https://giscus.app https://api.github.com https://raw.githubusercontent.com https://www.githubstatus.com`、`frame-src https://giscus.app`、`media-src 'self'`、`img-src` 同源 + data/blob + GitHub 图片域、`object-src 'none'`、`base-uri 'self'`、`form-action 'self' mailto:`、`frame-ancestors 'self'`。**改任何前端内联脚本后必须重新 `npm run build`，CSP 哈希才会更新**；`astro dev` 和 `astro preview` 不读 `_headers`，验证 CSP 要用 `npm run build` 后用带 `_headers` 的静态服务器或直接线上。后台 logo 已改为相对路径 `/favicon.svg`，CSP 哈希构建脚本在 CI 上自动生成，提交时不要手改 `dist/`。

### 5.11 文章地址迁移（slug / 标题改名）

三个问题一起解决：旧链接 404、点赞与阅读量清零、评论串失联。

- **旧链接**：frontmatter 加 `aliases: [旧片段]`，`posts/[...slug].astro` 的 `getStaticPaths` 会为每个旧片段生成一个静态跳转页（`<meta http-equiv="refresh">` + `canonical` + `noindex`）。不用 301、不依赖平台，搬去哪都能用。
- **点赞 / 阅读量**：键从 slug 改成 `postKeyOf()`（frontmatter `id` 优先，缺省退回 slug），`Engagement.astro` 收 `postKey`。
- **评论**：Giscus 由 `data-mapping: og:title` 改成 `specific` + `data-term=<postKey>`，改标题或地址都不会丢掉讨论串。
- 正确操作顺序（后台即可，不用开终端）：改 URL 片段前，先把当前片段抄进「文章 ID」；改完把旧片段填进「旧地址」；保存。
- **一次性代价**：从 `og:title` 切到 `specific` 之后，之前按标题建的讨论串不再显示。切换时仓库里只有一篇文章、没有评论，所以没有内容损失；以后再切换映射要按同样思路评估。
- **删除文章**：除了删 Markdown，还要①删 `post_stats` 里对应 slug 的统计行；②在 `public/_redirects` 补一条旧地址 → `/posts/` 的 301（Cloudflare Pages 静态资产缓存最长一周，删文件后旧 URL 可能仍被边缘缓存吐出来，redirect 可立刻接管；pages.dev 无 zone 不能按 URL purge）。

### 5.12 `/api` 限流

- 实现在 `functions/api/_lib/rate-limit.js`（下划线目录不会成为路由），三个端点全部接入：

| 端点 | 作用域 | 额度（每 IP） |
| --- | --- | --- |
| `GET /api/stats` | `stats:get` | 120 次 / 分钟 |
| `POST /api/stats` | `stats:post` | 30 次 / 分钟（点赞 ±1、阅读量 +1，防止脚本刷量） |
| `POST /api/contact` | `contact:post` | 10 次 / 10 分钟（防表单灌水；蜜罐与长度校验仍在） |
| `GET /api/contact` | `contact:read` | 30 次 / 分钟（需仓库 admin 令牌） |
| `DELETE /api/contact` | `contact:read` | 30 次 / 分钟（需仓库 admin 令牌） |
| `GET /api/daylight` | `daylight:get` | 60 次 / 分钟（`env.DB` 未绑定时跳过限流，主题回退不受影响） |

- 存储：D1 表 `api_rate_limits(bucket TEXT, window_start INTEGER, hits INTEGER, PRIMARY KEY(bucket, window_start))`，首次调用自动 `CREATE TABLE IF NOT EXISTS`；UPSERT `RETURNING hits` 单语句原子计数，固定窗口。bucket = SHA-256(`scope:客户端IP`) 前 32 位十六进制，**不存原始 IP**。客户端 IP 取 Cloudflare 注入的 `cf-connecting-ip`，本地/其它环境退回 `x-forwarded-for` 第一段。
- **建表脚本**：`scripts/db/schema.sql` 汇总 `post_stats`、`contact_messages`、`api_rate_limits` 三张表；初始化/重建时执行 `wrangler d1 execute marginalia-stats --remote --file=scripts/db/schema.sql`。生产与预览已分别绑定 `marginalia-stats` / `marginalia-stats-preview`，避免预览部署写生产库。
- 超限响应：`429` JSON `{ error: '…', retryAfter: 秒 }`，带 `Retry-After`、`X-RateLimit-Limit`、`X-RateLimit-Remaining: 0`、`X-RateLimit-Reset`（Unix 秒），`cache-control: no-store`。`Engagement.astro` 收到非 2xx 会退回本地计数；`contact.astro` 直接展示 JSON 里的 `error` 文案（已写成中文提示）。
- 限流器自身异常（表损坏/DDL 失败/D1 不可用）时**放行并 `console.error('[rate-limit]', …)`**；约 2% 的请求顺手清理超过 1 天的旧窗口行，不需要定时任务。
- 迁移：表是标准 SQL；搬到腾讯云时把 `enforceRateLimit()` 换成对应后端（Redis/SQLite）的实现，端点调用处不改。
- 改动/调试注意：`astro preview` 不跑 Functions，本地行为测试用内存 FakeD1 驱动三个 handler（`.cache/test-rate-limit.mjs`，不入库）；线上改动后用 `curl -i` 打 429 边界或看 `X-RateLimit-*` 验证。

---

## 6. 关键配置

### 6.1 `src/data/*.json`（后台可编辑，11 个板块 11 个入口）

后台「站点信息」下每个板块是一个独立页面，对应一个独立 JSON 文件。改文案不用碰代码。

| 文件 | 后台入口 | 管什么 | 常用键 |
| --- | --- | --- | --- |
| `site.json` | 站点 | 站名、浏览器标题、简介、运行起点、时间源 | `name` `nameEn` `title` `description` `launchedAt` `timeSourceUrl` |
| `nav.json` | 导航 | 页头 / 移动菜单 / 页脚的导航项 | `items[]`：`label` `href` |
| `home.json` | 首页 | 首屏、小节标题、精选默认引文、空态、订阅区 | `eyebrow` `title` `accent` `lede` `buttons[]` `sections` `fallbackQuote` `empty` `subscribe` |
| `author.json` | 作者 | 名字、身份、所在地 | `name` `role` `location` |
| `contact.json` | 联系方式 | 邮箱、电话、微信、状态、表单说明 | `email` `phone` `wechat` `availability` `formNote` |
| `about.json` | 关于页 | 关于页全部文案 | `title` `description` `statement` `paragraphs` `facts` `sections` `now[]` `timeline[]` `stack[]` `closing` `cta` |
| `pages.json` | 页面文案 | 列表页 / 标签页 / 联系页 / 404 | `posts` `tags` `contact` `notFound` 四个子对象 |
| `footer.json` | 页脚 | 联系栏标题与按钮、版权行 | `contactHeading` `contactLabel` `contactHref` `note` `copyright` |
| `social.json` | 社交链接 | 页脚与联系页共用 | `items[]`：`label` `href` `handle` |
| `music.json` | 音乐 | 播放器开关与曲目 | `enabled` `tracks[]`：`title` `artist` `src` `duration` |
| `ui.json` | 界面文案 | 文章页、搜索、评论、点赞、运行时长、页脚栏目标题、音乐播放器、404 数字 | 组件里所有非正文文案 |

几个约定：

- `nav.items` 与 `social.items` 是数组，包一层对象是为了让 CMS 的 file 入口统一成对象结构。清空后导航回退到 `consts.ts` 的默认五项，社交链接直接不显示。
- `pages.*` 支持占位符 `{count}`（篇数）、`{admin}`（内容后台链接）、`{author}`（作者名）。
- `home.lede` 支持 `{author}` `{role}` `{site}` 三个占位符。
- 空值行为：`about` 的 `now` / `timeline` / `stack` 清空则整段隐藏；`closing.quote`、`cta.text` 留空同样隐藏。
- `home.blocks` 是四个开关（精选 / 最新文章 / 常写的话题 / 订阅区），关掉的区块整段消失，不影响其他部分；`home.limits` 控制「最新文章」条数（默认 6）与首页话题个数（默认 8）。
- `music.enabled=false` 或 `tracks` 清空时，播放器整站不渲染；`tracks[].src` 指向 `public/audio/` 里的文件，`duration` 单位秒（列表页显示用，播放时以实际元数据为准）。
- `ui.json` 管组件级文案：文章页的「所有文章 / 上一篇 / 下一篇 / 更新于 / 分钟阅读 / 字 / 本文目录」、搜索面板的提示与快捷键说明、评论区的标题与未启用提示、点赞与阅读量的无障碍文案、运行时长前缀、页脚「浏览」栏标题、404 装饰数字。

### 6.2 `src/consts.ts`（技术配置，不在后台）

- `url`：兜底域名，**实际以 `astro.config.mjs` 的 `site` 为准**（`Astro.site ?? SITE.url`）。
- `FALLBACK_NAV`：导航兜底，只在后台把 `nav` 清空时生效。
- `giscus`：**已配置**，四个值都填好了，讨论串按**文章稳定 id** 建（`data-mapping: specific` + `data-term=<id>`，见 5.11）。仓库已转 public、Discussions 已启用、App 已授权。
- `statsEndpoint`：点赞与阅读量端点，当前为 `/api/stats`（Cloudflare Pages Function + D1）。
- `formEndpoint`：联系表单端点，当前为 `/api/contact`（Cloudflare Pages Function + D1）；留言在 `/admin/inbox/` 查看/删除。

### 6.3 其他

| 文件 | 关键内容 |
| --- | --- |
| `astro.config.mjs` | Astro 7；`site: process.env.SITE_URL ?? 兜底域名`；`trailingSlash: 'ignore'`；`build.format: 'directory'`；sitemap 过滤 `/admin`；Markdown 用 `@astrojs/markdown-remark` 的 `unified()` 处理器挂 rehype 插件（表格横滚、正文图片懒加载/内容哈希） |
| `netlify.toml` | **保留作最后回滚位**（Netlify 免费额度耗尽，约 2027-01 恢复）。Cloudflare 与 Nginx 都忽略它，不构成搬迁障碍；已补 `/*` 的静态安全头（nosniff / Referrer-Policy / X-Frame-Options / Permissions-Policy），CSP 依赖 postbuild 写进 `dist/_headers` 的站级策略（Netlify 读发布目录的 `_headers`，与 Pages 同语法） |
| `public/_headers` | Cloudflare Pages 缓存/安全头；`/_astro/*` 长缓存，`/admin/*` noindex |
| `public/admin/config.yml` | 两个集合；**YAML 只能用 `#` 注释**；`auth_methods: [token]`，不再依赖 Netlify OAuth |
| `src/pages/robots.txt.ts` | sitemap 地址跟随 `Astro.site`，换域名不用手改 |

---

## 7. 已遇到的问题与解决

| # | 问题 | 根因 | 解决 |
| --- | --- | --- | --- |
| 1 | 后台 `/admin` 在开发环境 404 | `public/` 静态文件不做目录索引，只有 `/admin/index.html` 可访问 | 改为 `src/pages/admin/index.astro` 真路由，删掉 `public/admin/index.html`；三种写法均 200 |
| 2 | 后台配置完全不生效（白屏） | `config.yml` 里用了 `/** */` JS 块注释，YAML 解析直接失败 | 改为 `#` 注释 |
| 3 | 后台配置第二次解析失败 | 流式映射里 `hint: ... mailto: 地址` 的冒号被当成键分隔 | 全部改为块格式，含冒号的 hint 加单引号；用 `yaml` 包校验 |
| 4 | 用户终端 `git push` 连不上 127.0.0.1 代理 | 早前为沙箱排障写入仓库级 `http.proxy`，用户终端无法访问该代理 | `git config --local --unset http.proxy`；推送脚本清空 `HTTP(S)_PROXY` 并加 `-c http.proxy=` |
| 5 | 用户 PowerShell 提示找不到 git | 系统 PATH 未包含 git（当时只有编辑器自带的 PortableGit） | `push-to-github.bat` 先找 PATH 里的 git，找不到再用便携版 `Toolchain\PortableGit\cmd\git.exe` |
| 6 | 线上 canonical / og:url 仍是 example.com | 域名有两个来源：`astro.config.site` 与 `SITE.url` | 统一为 `Astro.site ?? SITE.url`，三处（布局、首页、文章页 JSON-LD）同步 |
| 7 | GitHub 连接器无法建仓库 | App 令牌缺 `administration` 权限，返回 403 `Resource not accessible by integration` | 由用户手动建仓库，连接器只做读取/校验 |
| 8 | 首次接入时连接器工具全部报 `Unknown MCP connectionId` | 会话级 MCP 连接未建立，非授权问题 | 重启客户端后恢复 |
| 9 | 入场动画若默认 `opacity:0`，脚本失败会导致正文不可见 | 隐藏依赖 JS | 改为 `.entrance` 渐进增强 + 1.6–1.8s 兜底；减少动效时不加该类 |
| 10 | 同一标签页刷新看不到入场动画 | 设计为 `sessionStorage` 会话首个页面播放一次 | 属预期行为；测试请用新标签页或无痕窗口 |
| 11 | 早期批量截图/浏览器校验中途失效 | Edge 静默退出，无法启动 | 当时改为构建产物静态校验；后续用 headless Edge + CDP 恢复截图与交互验证 |
| 12 | `/posts` 只有 1 篇文章时误显示「这个标签下还没有文章」 | `hidden={posts.length === 0 \|\| undefined}` 恒为 `undefined`，初始不隐藏 | 初始固定 `hidden`，由筛选脚本在无匹配时显示 |
| 13 | 首页只有 1 篇精选时仍出现「最新文章 / 这里还没有文章」 | `others.length === 0` 进入了空状态分支 | 无其他文章时整段「最新文章」不渲染；0 篇时仍保留空状态引导 |
| 14 | 移动端容器内边距规则失效 | `@media (max-width:560px)` 中误插入了整段 `.site-header.is-scrolled`，把 `.container` 选择器列表截断 | 恢复选择器列表，并把 `.site-footer__inner` 一并纳入 20px 内边距 |
| 15 | `global.css` 第 19 节重复两份 | 合并时整块复制 | 删除重复块，章节编号恢复为 19/20 |
| 16 | 移动菜单打开后焦点落在 `body`，Tab 从页头乱跳 | `data-open` 刚写入时 `visibility` 尚未生效，`focus()` 落空 | 双 `requestAnimationFrame` 后再聚焦；菜单/搜索都加了焦点陷阱、背景 `inert` 与 Esc 归位 |
| 17 | 搜索摘要从半个词开始（「…好」。」） | 固定向前截 32 字符 | 回退到最近的句读后再截取 |
| 18 | 评论区未配置时，生产页面暴露 `src/consts.ts` 配置说明 | 开发引导与线上占位共用一套模板 | 生产环境改为一句读者提示，开发环境保留配置引导 |
| 19 | 新提交 push 后 Netlify 不发布，线上仍是旧版 | Netlify Free 300 credits/月耗尽，生产部署被暂停；部署构建完成但停在「准备发布」 | 准备迁移 Cloudflare Pages；迁移期间 Netlify 保留回滚 |

---

## 8. 当前进度

### 已完成

- 设计系统落地：字阶、字距、对比度、控件尺寸、材质、动效、文案规则。
- 全部页面：首页、列表、详情、标签、关于、联系、404、RSS、search.json、后台入口。
- 内容管线：Markdown → 构建 → Netlify 自动部署；后台与本地写作台双通道。
- 深浅色：默认跟随系统、手动覆盖、`prefers-contrast` / `prefers-reduced-transparency` / `prefers-reduced-motion` 均有响应。
- 动效：页面转场、文章标题共享元素、首次进场、导航滚动、卡片悬浮、移动菜单。
- 站点信息后台化：页脚文案、联系方式、社交链接、运行时长起点均可在线修改。
- 关于页后台化：标题、描述、开头陈述、正文段落、资料卡、现在、时间线、常用工具、结尾引用、底部行动区全部走 `settings.json → about`，后台「站点信息 → 关于页」可改，空值或空列表整段隐藏。
- 运行时长：服务器时间校准，精确到秒。
- 首篇文章 `hello-marginalia`：首屏精选、文章详情、TOC、标签页、RSS、搜索索引全链路已跑通。
- 全文搜索：索引含标题/摘要/正文/标签，结果按标题→标签→摘要→正文排序，命中词高亮，支持 ↑↓/Home/End/Enter/Esc 与焦点陷阱。
- 可访问性：移动菜单与搜索均为对话框语义 + 背景 `inert` + 焦点循环 + 关闭归位；`main` 可被跳转链接聚焦。
- 生产评论占位改为读者提示，开发环境保留配置引导。

### 已验证

- `astro check` 0 error；`astro build` 通过（11 页：基础页 7 + 文章 1 + 标签页 3；RSS / search.json 为端点，不计入页面数）。
- 构建产物内部链接 0 缺失；TOC 锚点与标题 id 全部匹配。
- 预览服务器 12 条路由全部 200（含中文标签 URL、RSS、search.json、sitemap、404）。
- headless Edge + CDP 截图：1440 浅/深色首页、文章页、搜索浮层；390 移动首页、移动菜单、移动文章、移动搜索均无横向溢出。
- 交互测试：搜索打开/输入/Esc 归位、移动菜单 Tab 循环与 Esc 归位、主题切换与刷新持久化全部通过。
- 旧结论保留：后台 OAuth 登录成功；改站点信息后 1–3 分钟线上生效。
- 主题：初始化、点击、刷新持久、清存储后跟随系统（dark→light→dark）全部通过。
- 封面（2026-12-06）：占位图 `public/images/cover-placeholder.jpg` 1600×900 → 变体 1600 档 11.4KB / 800 档 2.8KB；详情页 `srcset`、`og:image` 已核对；1440 浅/深色与 390 浅/深色 CDP 截图均正常，无横向溢出。首页精选卡未受影响。
- 关于页后台化（2026-12-06）：`about.astro` 里原本写死的文案全部迁到 `settings.json → about`，CMS 新增「关于页」10 个字段（含三个列表 + 两个嵌套对象）。`config.yml` 用 `yaml` 包解析校验通过；`astro check` 0 error、构建 11 页；1440 浅/深色截图与迁移前逐块一致。
- 请求瘦身（2026-12-14）：`astro check` 0 error、构建 11 页、`privacy` 0 命中；headless Edge + CDP 15/15 通过——冷首页只发 1 个 HEAD 且站内跳转零 HEAD、手动主题下不再请求 `/api/daylight`、文章页阅读量只发 1 个 POST（二次打开只发 1 个 GET）、Giscus 首屏零请求且滚到评论区才挂载、触屏进度条热区 44px、390 视口无横向溢出。
- P2 八项（2026-12-14）：`astro check` 0 error、构建 11 页、`privacy` 0 命中；CDP 15/15——
  表格在 390 视口只有自身横滚（页面 `scrollWidth == clientWidth`）、列表页标题层级 h1→h2、
  空邮箱时页脚与联系页都不渲染邮箱入口、部署工作流缺凭据改成 exit 1、
  封面四档且 WebP 命中（同时零 jpg 请求）、图片/音频 URL 带 `?v=`、
  后台全程本地加载（16 个 chunk）+ **阻断 unpkg/jsDelivr 后仍能打开**、
  评论注入 `data-mapping=specific` / `data-term=hello-marginalia`。
- 后台写作增强自托管（2026-12-21）：`astro check` 52 文件 0 error、构建 12 页（CSP 1556 字节）、`privacy` 0 命中；带 `_headers` 的本地静态服务器 + headless Edge 14/14 通过——429 个按需脚本均 200/JS MIME/immutable、后台挂载正常、0 CSP 违规、0 console 错误、emoji 数据集与 Shiki（JS/Vue/Astro，双主题）实际生成多色 token、中文语言包同源加载、启动与动态导入全程 0 个 unpkg 请求（字体仍从 jsDelivr 按需加载）。
- 后台外观三态（2026-12-22）：`astro check` 55 文件 0 error、构建 12 页（CSP 1531 字节）、`privacy` 0 命中；headless Edge 21/21 通过——自动跟随系统并可实时切换、手动浅/深持久化、`/admin` 与 `/admin/inbox/` 共享、自动优先 6 小时日出日落缓存（白天/夜间均覆盖系统）、手动优先于缓存、Sveltia 按钮配色随 `data-theme` 改变、Sveltia 设置面板事件可反向驱动三段控件、方向键切换、390px 三个 44×44 热区且在视口内、主站主题脚本无回归并与后台共享偏好、全程 0 CSP 违规；另 `verify-sveltia-selfhost.mjs` 保持 19/19。
- 后台空值兼容（2026-12-22）：Sveltia 保存文章写出 `updated: ''` 与 `seriesOrder: null` 曾让 `56a1c48` 的部署构建失败；`src/content.config.ts` 增加 `blankToUndefined` 后，现网文章构建通过（12 页，CSP 1531 字节），标题「十六周·学习感悟」正常进入首页、详情、RSS、search.json。
- 后台字体自托管（2026-12-21）：Source Sans 3 5.3.2 normal/italic、Noto Mono 5.3.1 400、Material Symbols Outlined 5.3.13 四个 latin WOFF2（约 878KB）+ 各自 OFL LICENSE 放入 `public/admin/vendor/fontsource/`；`astro check` 52 文件 0 error、构建 12 页（CSP 1531 字节，`font-src 'self'`）、`privacy` 0 命中；带 `_headers` 的本地静态服务器 + headless Edge 19/19 通过——4 个字体面均 status=loaded、4 个 WOFF2 均站内 200、0 个 jsDelivr 请求、0 CSP 违规、0 console 错误；后台启动仅剩 GitHub 状态检查这一条站外请求。

---

## 9. 待办与下一步建议

### P0（影响可用性）

1. ~~**写第一篇文章**~~ **已完成**：`src/content/posts/hello-marginalia.md` 已跑通精选、详情、TOC、标签、RSS 与搜索；后续按 `quote` 字段可替换精选卡引文。
2. **站点改名**（可选但建议）：`my-blog-z1e9` 是 Netlify 随机名。改名后需同步三处域名：`astro.config.mjs` 的 `site`、`public/admin/config.yml` 的 `site_url`/`display_url`/`logo_url`、`public/robots.txt`。
3. **删除弃用站点** `my-blog-dz2p.netlify.app`（仍开着密码保护，避免误分享）。

### P1（内容与互动）

4. **Giscus 评论**：在 giscus.app 取四个值填入 `src/consts.ts` 的 `giscus`。
5. ~~**点赞/阅读量**~~ **已完成**：`statsEndpoint` 指向 `/api/stats`（Pages Function + D1），失败时回退本地计数。
6. ~~**联系表单**~~ **已完成**：`formEndpoint` 指向 `/api/contact`（Pages Function + D1），留言在 `/admin/inbox/` 查看/删除；留空时退化为 mailto 草稿。

### P2（体验增强）

7. ~~**音乐播放器**~~ **已完成**（2026-12-12）：浮动唱片 + 上滑面板，三首 Pixabay 氛围钢琴自托管，不自动播放，后台「音乐」板块可管开关与曲目。实现与授权记录见 5.8。
8. **首屏 loader**：未做。静态站首屏 <1s，人为遮挡与 `launching.md` 冲突，建议不做。
9. ~~**搜索增强**~~ **已完成**：正文全文索引、相关性排序、摘要、命中高亮、ARIA combobox、↑↓/Home/End/Enter 键盘操作与焦点陷阱。
10. ~~**封面渲染**~~ **已完成**：详情页头图 + 多档 `srcset` + `og:image`，见 5.7。列表缩略图与精选卡封面仍未做（等文章多了再谈）。原文保留：图片处理接入 `astro:assets` 的路线已放弃，改用 `scripts/optimize-covers.mjs`。
11. ~~**可访问性复测**~~ **已完成（2026-12-17）**：CDP 实测屏幕阅读器朗读顺序/AXTree、`/admin` 键盘走查、200% 根字号与 640×500 缩放长文；已修目录 DOM 顺序与嵌套无名 `<nav>`、长文粘性目录 `max-height`、代码块复制按钮顶部间距。

### P3（长期）

12. ~~系列文集~~ **已完成（2026-12-17）**：frontmatter `series` + `seriesOrder`，文章页 `SeriesNav` 与 `/series/`、`/series/[series]/` 路由（仅在存在系列时在文章页/归档底部显示入口）。
13. ~~多语言~~ **已完成文章级方案（2026-12-17）**：frontmatter `lang`（`zh-CN`/`en`）+ `translationKey`（同文译本双向互链 + `hreflang`），英文文章自动切换日期/目录/互动/评论语言，`/posts/` 在存在多种语言时自动显示语言筛选（暂不拆全站 11 个 JSON 站点配置）。
14. 自定义域名 + 备案（如需国内访问，仍缓办）。

### 托管迁移（Netlify → Cloudflare Pages）

- **已上线**：https://marginalia-jin.pages.dev
- **Pages 项目**：`marginalia-jin`，生产分支 `main`，类型是 **Direct Upload**（不是 Git 自动构建）。
- **已改仓库**：`SITE_URL`、`public/_headers`、`.node-version`、构建期 `robots.txt`、CMS token 登录、迁移手册 `docs/cloudflare-pages.md`。
- **更新方式**：`npm run deploy:cf`（本地构建 + Wrangler 上传）；仓库已加 `.github/workflows/deploy-cloudflare.yml`。
- **自动发布**：在 GitHub 加 `CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID` 两个 secret 后，`/admin` 发布文章 → push `main` → Action 自动部署；没有 secret 时 Action 会跳过，不会弄坏站点。
- **未完成**：自定义域名、两个 GitHub secret。
- **旧 Netlify**：Free credits 耗尽，生产部署暂停；保留作回滚，稳定后再删。
- **以后迁服务器**：静态部分 Nginx/Caddy 指向 `dist/`；DNS A/AAAA 改到服务器 IP；`SITE_URL` 保持同一个正式域名。动态端点与平台绑定项的处理见 **13.4**。

---

## 10. 交接注意事项

1. **域名只有一个来源**：构建环境变量 `SITE_URL` → `astro.config.mjs` 的 `site`；未设置时才退回旧 Netlify 域名。`SITE.url` 仅作最后 fallback，不要再在组件里硬编码域名。
2. **改 CMS 字段要同步三处**：`public/admin/config.yml`、对应的 `src/data/*.json`、`src/consts.ts`（仅当该字段被代码消费）。
3. **`config.yml` 是 YAML**：只能用 `#` 注释；含冒号的字符串必须加引号。
4. **首篇文章已加入**；此前的示例文章在提交《feat: 首次进场动效…》里，可用 `git show <该提交>:src/content/posts/<file>.md` 取回任意一篇作参考。
5. **后台私密性**：`/admin` 现在用 GitHub Personal Access Token 登录（`auth_methods: [token]`）；token 只存在浏览器 localStorage，不要提交到仓库。以后要 OAuth 按钮，再部署 `sveltia-cms-auth` Worker。
6. **密钥不入库**：OAuth Client Secret 只存在于 Netlify 设置里；仓库内没有任何 token。
7. **本机写作台不可公网部署**：`scripts/write-server.mjs` 无鉴权，仅监听 127.0.0.1。
8. **动效改动集中在 `global.css` 第 19、20 节**；参数调整不影响其他样式。
9. **`quote` 字段要同步三处**：`src/content.config.ts`（schema）、`public/admin/config.yml`（后台表单）、`src/pages/index.astro`（精选卡渲染）。
10. **搜索索引含正文**：`src/pages/search.json.ts` 会把 Markdown 压成纯文本，单篇截断 2 万字；文章很多时注意 `search.json` 体积。
11. **评论的生产/开发差异**：`Comments.astro` 用 `import.meta.env.DEV` 区分；生产只显示读者提示，开发才显示配置引导。
12. **配额自查的凭据不在仓库里**：`npm run quota`（`scripts/check-quota.mjs`）从环境变量 `GITHUB_QUOTA_TOKEN` / `CLOUDFLARE_QUOTA_TOKEN`，或本地文件 `~/_creds/tokens.txt`（Windows 上是 `%USERPROFILE%\_creds\tokens.txt`，可用 `QUOTA_CREDS_DIR` 覆盖目录）读令牌——该文件每行一个，按前缀自动识别（`ghp_`/`github_pat_` 归 GitHub，其余归 Cloudflare），`#` 开头的行忽略。**令牌绝不写进仓库或聊天**：GitHub 有 secret scanning，扫到会直接撤销令牌，部署链路就断了。令牌内容一旦泄露就作废重建。
   - GitHub 侧需要 classic PAT 的 `user` 权限（fine-grained 不支持账单接口，`read:user` 也不够）。
   - Cloudflare 侧需要 `Cloudflare Pages:Read` + `Account Analytics:Read`，且 Account Resources 必须包含目标账号，否则账号级接口返回 403。
   - 已知上限：GitHub Actions 公开仓库**不限分钟**（私有仓库才是 2000 分钟/月，按分钟向上取整，一次部署计 1 分钟）；Cloudflare Pages 20000 文件/站、单文件 25 MiB、静态带宽不限量；500 次/月的构建限额只对 Pages 自建 Git 集成计数，本项目构建在 GitHub 跑，不占。部署历史保留 30 天或最近 100 次，更早的不可回滚（Git 才是真备份）。

---

## 11. 新环境接手后的 10 分钟自检

```bash
npm install
npm run check          # 期望 0 error
npm run build          # 期望 11 页（1 篇文章 + 3 个标签页）
SITE_URL=https://example.com npm run build   # 验证域名切换：canonical / robots / sitemap 应变成 example.com
npm run dev            # 打开 http://localhost:4321
```

Cloudflare Pages 构建环境记得设 `NODE_VERSION=22` 与 `SITE_URL=https://你的域名`；完整步骤见 `docs/cloudflare-pages.md`。

逐项确认：

- [ ] 首页出现精选文章、话题与订阅入口，页脚显示「已运行 N 天 HH:MM:SS」并每秒跳动
- [ ] 首页右上角昼夜按钮可切换，刷新后保持；清 localStorage 后跟随系统
- [ ] 点击导航有 140/200ms 纯淡入淡出，页头不跟着闪；手机端文字不位移
- [ ] 按 `⌘K` / `Ctrl+K` 打开搜索，输入正文里的词能命中；↑↓ 选择、Enter 打开、Esc 关闭并回到搜索按钮
- [ ] 390px 打开移动菜单，焦点在「首页」；Tab 循环不跑出菜单，Esc 关闭并回到菜单按钮
- [ ] `/admin` 能打开；用 GitHub token 登录后能看到「文章」「站点信息」两个集合
- [ ] 后台新建一篇测试文章 → 发布 → 1–2 分钟后首页出现，点击进入详情有标题位移转场
- [ ] 删除测试文章后，列表与标签页恢复；首页回到「1 篇精选」或空状态

---

## 12. 安全与隐私规则（公开仓库，必读）

仓库自 2026-12-06 起是 **public**。推上去的内容等于永久公开——即使事后删除，也已经进了别人的缓存、镜像与爬虫。以下不是建议，是硬约束。

### 12.1 四条铁律

| # | 铁律 | 为什么 | 怎么做 |
| --- | --- | --- | --- |
| 1 | **凭据永不入库** | GitHub secret scanning 扫到会自动撤销令牌，部署链路断掉 | 令牌只放 `~/_creds/tokens.txt`（`%USERPROFILE%\_creds\tokens.txt`）或环境变量 |
| 2 | **真实邮箱不入库** | 提交历史会被爬虫长期收集 | 提交身份统一用 noreply 地址；文档举例一律占位符 |
| 3 | **本机绝对路径不入库** | 暴露目录结构与用户名 | 写 `~/`、`<repo>` 或相对路径 |
| 4 | **工作端名称不入库** | 泄露的是工作方式与工具链，比"用了某个软件"更敏感 | 需要指代就说「编辑器」「本地环境」「构建脚本」 |

第 4 条的覆盖范围比想象中广：**文件内容、提交信息、文件名、分支名**都算。具体词表以 `scripts/check-privacy.mjs` 的 `TOOL_WORDS` 为唯一真源（本文不列举，避免文档自己触发扫描）；要加词只改那个常量。

### 12.2 提交前 30 秒自检

```bash
npm run privacy              # ① 扫工作区 + 全历史，必须 0 命中
git log -1 --format='%s%n%b' # ② 看一眼提交信息（钩子管不到这里）
git status --short           # ③ 看文件名（钩子也不管）
git branch --show-current    # ④ 看分支名
```

第 ② 步最容易漏：`pre-commit` 跑在提交信息定稿**之前**，钩子永远看不到你写的 message。

四道闸门：

| 闸门 | 时机 | 扫什么 | 拦不住的 |
| --- | --- | --- | --- |
| `.githooks/pre-commit` | `git commit` | 暂存区内容 | 提交信息、文件名 |
| `.githooks/pre-push` | `git push` | 工作区 + 全历史 | 文件名、分支名 |
| `deploy-cloudflare.yml` | push 到 main | 全历史，**失败则不构建不部署** | 同上 |
| `privacy.yml` | push / PR | 全历史 | 同上 |

钩子靠 `core.hooksPath = .githooks` 生效，`npm install` 时由 `prepare` 自动配置。**新克隆后若 `git config --get core.hooksPath` 为空，跑一次 `npm run prepare`。**

**关于 `--no-verify`**：只用于确认过的误报，且必须写清理由。默认态度是"宁可修，不绕过"——绕过一次，闸门就等于不存在。

### 12.3 扫描器

`npm run privacy` → `scripts/check-privacy.mjs`，零依赖，命中即退出码 1。

| 类别 | 覆盖 |
| --- | --- |
| 令牌 | `ghp_` / `github_pat_` / `sk-` / `AKIA` / `AIza` / `xox[baprs]-` / 私钥头 |
| 邮箱 | 白名单外全部；提交作者与提交者身份单独查 |
| 路径 | 盘符绝对路径（URL 里的 `https://` 已排除） |
| 个人信息 | 中国大陆手机号、18 位身份证号 |
| 工作端名称 | `TOOL_WORDS`；文件内容 + 全部提交信息 |

**白名单（唯一出处）**：站点公开的联系邮箱、`noreply@github.com`、`*.users.noreply.github.com`、`example.com`。改白名单只改脚本里的 `EMAIL_ALLOW`。

输出做掩码（邮箱留前 2 位、路径留盘符与末段、品牌名留前 6 字符），避免扫描结果本身又泄露一次。

**扫描器管不到、只能靠人守**：文件名 / 目录名、分支名、`--no-verify` 的绕过记录。

### 12.4 已经泄露了怎么办

按"影响面"分三档，处理方式完全不同：

| 情况 | 例子 | 处理 |
| --- | --- | --- |
| 还没提交 | 编辑器里刚写下 | 直接改掉 |
| 已提交未推送 | `git log` 里有，远端没有 | `git commit --amend` 或 `git rebase -i` 改掉 |
| **已推送** | 公开仓库里能搜到 | **必须重写历史**，删当前版本没用——历史里留着等于没删 |

已推送时的完整流程：

```bash
# 1. 先备份（改坏了能整体还原）
git bundle create ~/_creds/backup-$(date +%H%M%S).bundle --all

# 2. 写替换规则（一律写文件，不写在命令行里，避免编码问题）
#    格式：原文==>替换词
#    规则文件与服务路径都用 shell 变量表示，不写死盘符

# 3. 重写（文件内容 + 提交信息，两个都要）
CREDS="$(cygpath -m "$HOME")/_creds"   # 正斜杠形式，Windows 下的 python 才认
python -m git_filter_repo \
  --replace-text    "$CREDS/replacements.txt" \
  --replace-message "$CREDS/messages.txt" \
  --force

# 4. filter-repo 会删掉 origin，重新加回来
git remote add origin https://github.com/LuoJynx/My_Blog.git

# 5. 确认干净再强推
npm run privacy
git push -f origin main
```

**如果是令牌泄露**：先撤销令牌，再清历史——顺序不能反，撤销永远优先于清理。清完历史后，GitHub 上旧的不可达对象仍可能在，但知道 SHA 才能访问，实际风险取决于这些 SHA 是否公开过。

### 12.5 历史清理记录

做过四轮重写，**不要再"优化"回去**。每轮都会改变全部 commit SHA：

| 轮次 | 清掉什么 | 工具 |
| --- | --- | --- |
| 一 | 5 个提交的 gmail 作者邮箱 | 脚本重建提交链 |
| 二 | 账号名、脚本与文档里的盘符路径 | `git filter-repo` |
| 三 | 补漏：早期文档里的编辑器便携版路径 | `git filter-repo` |
| 四 | 工作端名称：26 处内容 + 1 条提交信息 | `--replace-text` + `--replace-message` |

三条教训：

1. **`--replace-text` 不改 commit message。** 第四轮就栽在这：文件清了，`git log` 里还留着一条带品牌名的标题。查漏：`git log --format='%s%n%b' | grep -iE '关键词'`。
2. **replacements 里的反斜杠按字面写一个**，写成两个就静默不匹配。
3. **`filter-repo` 会删掉 origin remote**，推之前要重新 `git remote add`。

文档里已不再引用具体 SHA（改成按提交信息查找），所以重写历史不会让文档失效。

备份：`~/_creds/backup-*.bundle`，`git clone <bundle>` 可还原任意一轮之前的状态。

### 12.6 已知残留风险

| 项 | 风险 | 判断 |
| --- | --- | --- |
| force push 后的旧提交 | 不可达但知道 SHA 仍能访问 | 可接受：SHA 从未公开、无 fork、GitHub 最终回收 |
| `Cloudflare Account ID` | README、迁移文档、脚本里可见 | 可接受：不是密钥，无 Token 无法利用，脚本运行需要 |
| 站点联系邮箱 | 页面上本来就公开 | 可接受：不算新增泄露，已入白名单 |
| 部署历史 | 只留 30 天或最近 100 次 | 与隐私无关，但同样"删了就没"——Git 才是真备份 |

### 12.7 接手须知

开工前置，五条：

1. 提交前跑 `npm run privacy`；有命中先修，别用 `--no-verify`。
2. 令牌从 `~/_creds/tokens.txt` 读，**不打印、不写文件、不在对话里复述**。
3. 新增文档的示例一律占位符：`<repo>`、`<本地凭据目录>`、`user@example.com`。
4. **写进仓库的任何文字都不提工作端名称**——文档、注释、提交信息、文件名、分支名。这条最容易犯：写文档时顺手带上工具的署名或口吻，就等于交代了工作方式。
5. 发现已经写进去了：按 12.4 处理，**只删当前版本等于没删**。

---

## 13. 动态功能与可移植性

现状：站点仍是**静态优先**，`dist/` 可以直接丢给任何 Web 服务器。唯一的动态端点是 `functions/api/daylight.js`（取访客经纬度算日出日落）。这个站以后会长更多需要服务端的功能，而**最终目标是搬到腾讯云**——所以下面这套约定既是"怎么加"，也是"怎么搬"。

### 13.1 平台绑定清单

搬迁到腾讯云时，**只有下面这些是 Cloudflare 专属**，其余全是标准 Web 技术：

| 绑定项 | 位置 | 搬迁处理 |
| --- | --- | --- |
| `functions/api/*.js`（Pages Functions） | 仓库 `functions/` | 逐个改写成 Node/Deno 的普通 HTTP 处理函数；代码里用的是标准 `Request`/`Response`，业务逻辑基本不用动 |
| `request.cf`（位置、时区、国家） | `functions/api/daylight.js` | Cloudflare 专有。腾讯云换成自建 IP 库（或腾讯位置服务），或干脆去掉这个功能、退回系统偏好；取客户端 IP 用 `server/client-ip.mjs`（只信任 `TRUSTED_PROXIES`，默认回环 127.0.0.1/::1，从右往左跳过可信代理取 XFF，忽略客户端伪造的左侧条目） |
| `env.DB`（Cloudflare D1：生产 `marginalia-stats` / 预览 `marginalia-stats-preview`） | `functions/api/stats.js`、`functions/api/contact.js`；`daylight.js` 与全部端点的限流共用 `api_rate_limits` 表 | Cloudflare 专有绑定。表结构见 `scripts/db/schema.sql`（`post_stats`、`contact_messages`、`api_rate_limits`），腾讯云换成 SQLite / PostgreSQL，替换 `createStatsStore()` / `createContactStore()` 与 `_lib/rate-limit.js` 的实现 |
| `_headers` / `_redirects` | `public/` | 换成 Nginx 的 `add_header` / `location`，或 Caddyfile |
| Pages 部署与回滚 | CI workflow | 改成 `rsync` 到服务器 + `systemctl reload nginx` |
| `wrangler pages deploy` | `package.json`、CI | 换成你自己的部署脚本 |
| CMS 的 GitHub 后端 | `public/admin/config.yml` | **不受影响**，它直接打 GitHub API，与托管平台无关 |

**不绑定的部分**：Astro 构建、Markdown 内容、`src/data/*.json`、设计令牌、客户端脚本、`scripts/*.mjs`、音乐播放器（`public/audio/` 自托管 MP3 + 标准 Web Audio）。这些搬到哪都一样跑。

### 13.2 新增动态端点的完整流程

```bash
# 1. 写文件：必须是 functions/api/<名字>.js，导出 onRequestGet / onRequestPost
#    路由 = 文件名。/api/stats.js → GET /api/stats

# 2. 本地调试：Astro 的 preview 不跑 Functions，要用 wrangler 的本地运行时
npm run build
npx --yes wrangler@latest pages dev dist --port 8788
#   然后在 http://localhost:8788/api/<名字> 测

# 3. 类型与构建自检
npm run check && npm run build

# 4. 隐私扫描（钩子也会拦，但先自己跑一次）
npm run privacy

# 5. 提交推送，CI 自动部署
git add -A && git commit -m "feat: ..." && git push

# 6. 上线后实测端点
curl -s https://marginalia-jin.pages.dev/api/<名字>
```

**硬性约定：**

1. **只放 `functions/api/`，不要放到根 `functions/`**。放在根目录会接管所有路径，静态站直接失效。
2. **端点必须无状态或显式声明存储**。静态资源不经过 Functions，端点是独立附加层。
3. **错误不能拖垮静态站**。Functions 运行时抛错只影响该路由（返回 500），静态页面照常。若 Functions 文件本身语法错误，wrangler 会拒绝部署，线上保持旧版——**这两种情况都不会让站点白屏**。
4. **响应头必须带 `cache-control: private` 或明确的 `s-maxage`**，否则可能把个人化数据缓存到 CDN。
5. **不要引入 Cloudflare 专属能力做核心功能**（KV / D1 / Durable Objects / R2）。真要存储，先看 13.3 的取舍。
6. **新端点或新方法必须调用 `enforceRateLimit(request, env.DB, { scope, limit, windowMs, message })`**，超限时直接 `return limited`；scope 用 `<端点>:<方法>` 区分，别复用别人的 bucket。限流表由 helper 自动建，不需要手工 SQL。
7. **CSP 只从构建产物 `dist/_headers` 生效**：不要往 `public/_headers` 手写 CSP，也不要在 `astro dev`/`astro preview` 里判断 CSP 是否生效；验证要走构建产物或线上。

### 13.3 两个半成品的补法（都是"以后要补"）

现状：点赞与阅读量已接 D1（`/api/stats`），联系表单已接 D1（`/api/contact`）并在 `/admin/inbox/` 提供查看/删除。下表保留当初的方案对比，供搬迁时参考。

| 功能 | 方案 A（留在 Cloudflare） | 方案 B（可迁移） | 搬迁成本 |
| --- | --- | --- | --- |
| 点赞 / 阅读量 | Pages Function + **KV**（键值对，一个 key 存一个数字） | Pages Function + **D1**（SQLite，标准 SQL） | KV：导出成 JSON 容易，但 KV API 要重写；D1：导出 `.sql`，换 MySQL/PG 只改连接层 |
| 联系表单 | Pages Function 转发到邮件服务（Resend / SMTP） | 直接用 Formspree 之类，前端换 `action` 即可 | 转发逻辑 20 行，搬迁时改收件配置；第三方方案则完全不动 |

**推荐：点赞用 D1。** 理由不是性能，是**可迁移**——SQL 是标准，`mysqldump` 那套你搬到腾讯云也认得；KV 的 API 是 Cloudflare 自定义形状，换平台等于重写。

**无论选哪个，都要做一层薄封装**：页面只调 `/api/stats`，不关心后端是 KV 还是 D1。这样搬迁只改函数内部，前端零改动。

表单现已落地为「D1 存储 + 后台留言箱」：零第三方费用、读者无需打开邮件客户端；若以后想要邮件提醒，可在 `functions/api/contact.js` 的 `save()` 后追加 Resend/SMTP 转发，前端与表结构不用动。

### 13.4 搬到腾讯云那天要做什么

**现成资产在 `deploy/` 目录**，不用从零写配置：

| 文件 | 用途 |
| --- | --- |
| `deploy/README.md` | 九步总纲：服务器准备 → 部署 → Web 服务器 → 动态端点 → DNS → 验证 → 回滚 → 收尾 |
| `deploy/nginx/marginalia.conf` | 与 `public/_headers` 逐条对齐的 Nginx 配置（缓存、安全头、noindex、404） |
| `deploy/caddy/Caddyfile` | 自动 HTTPS 的等价配置 |
| `deploy/systemd/marginalia-api.service` | 需要用 Node 跑端点时的服务单元 |
| `deploy/scripts/push.sh` | 一键：隐私扫描 → 构建 → rsync |
| `server/index.mjs` | Node 版 `/api/daylight` 骨架，契约与 Functions 完全相同；`/api/health` 只回 `{ok:true}`（不再暴露 uptime）；客户端 IP 用 `server/client-ip.mjs`（`TRUSTED_PROXIES` 可配代理地址，默认只信回环）。注意骨架自身还没有接入限流与真实 IP 库定位，启用前按需补 |

命令模板见 `deploy/README.md`；下面是手动流程，用于理解每一步在做什么。

```bash
# 1. 构建产物照搬
npm ci && npm run build        # 得到 dist/

# 2. 静态部分：Nginx 指向 dist（与现在完全一致）
#    root /var/www/marginalia/dist;
#    try_files $uri $uri/ $uri.html =404;

# 3. 动态部分：把 functions/api/*.js 改写成独立的 Node 服务
#    或在腾讯云函数 SCF / 轻量应用服务器上跑一个小 Express/Hono
#    路由保持 /api/*，前端不用改

# 4. 域名与 DNS
#    A/AAAA 指向服务器；把 astro.config.mjs 的 SITE_URL 保持同一个正式域名，canonical / sitemap / RSS 不会变

# 5. CMS 不用动（它直接打 GitHub API）

# 6. 部署方式换成 git pull + build + reload，或 rsync
```

**证伪检查**：搬完后访问 `/`、`/posts/xxx/`、`/tags/工程/`、`/rss.xml`、`/search.json`、`/admin/`，以及每一个 `/api/*`。静态站只要 `dist/` 完整就不会错，出问题一定在服务器配置或动态端点。

### 13.5 接手须知

- 加动态端点前先问：**这个功能真的需要服务器吗**？能用 localStorage、静态 JSON、纯前端算出来的，一律不加。
- 加之前把 13.2 的六步走完；不要跳过 `wrangler pages dev` 的本地验证。
- 涉及存储时，默认选 **D1 而不是 KV**，并在函数内部把存储访问收成一个函数，方便整体替换。
- 任何新端点都要在本文档 13.1 的绑定清单里登记——否则搬迁时会被忘掉。
