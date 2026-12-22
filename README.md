# 边际 Marginalia

一个纯静态的个人博客。视觉语言取自 Apple Human Interface Guidelines：克制的色彩、以排版建立层级、大留白、材质化的半透明层、短促自然的过渡。

- **线上地址**：https://marginalia-jin.pages.dev
- **内容真源**：Markdown 文件（`src/content/posts/`），随时可迁移
- **写入通道**：浏览器在线后台（`/admin`）+ 本机写作台，两者写同一批文件
- **部署目标**：Cloudflare Pages（当前）；`deploy/` 里备好了搬到自建服务器的完整资产
- **依赖**：零前端框架、零 CSS 框架、零运行时依赖

---

## 目录

- [一、快速开始](#一快速开始)
- [二、目录结构](#二目录结构)
- [三、页面与端点](#三页面与端点)
- [四、写文章](#四写文章)
- [五、在线后台](#五在线后台)
- [六、本机写作台](#六本机写作台)
- [七、主题与外观](#七主题与外观)
- [八、评论、计数与表单](#八评论计数与表单)
- [九、部署](#九部署)
- [十、安全与隐私](#十安全与隐私)
- [十一、设计系统](#十一设计系统)
- [十二、站点信息字段表](#十二站点信息字段表)
- [十三、扩展指引](#十三扩展指引)
- [十四、已知边界](#十四已知边界)

---

## 一、快速开始

```bash
npm install        # 同时会配好 Git 钩子（pre-commit / pre-push 隐私扫描）
npm run dev        # http://localhost:4321
```

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 开发服务器（先跑 `predev` 压封面） |
| `npm run build` | 生成静态产物到 `dist/`（先跑 `prebuild` 压封面） |
| `npm run preview` | 本地预览构建结果 |
| `npm run check` | 类型与模板检查 |
| `npm run write` | 本机写作台，http://localhost:4400 |
| `npm run privacy` | 隐私与凭据扫描（工作区 + 全历史），**提交前必跑** |
| `npm run quota` | 查 GitHub Actions 与 Cloudflare Pages 用量 |
| `npm run prepare` | 手动安装 Git 钩子（新克隆后若钩子失效执行一次） |
| `npm run deploy:cf` | 构建并部署到 Cloudflare Pages（手动兜底） |

需要 Node 18+（开发与 CI 使用 Node 22）。

---

## 二、目录结构

```
Blog/
├── astro.config.mjs          # site 优先读 SITE_URL；sitemap；Shiki 双主题
├── package.json              # 命令入口
├── public/
│   ├── _headers              # Cloudflare 缓存与安全头
│   ├── admin/config.yml      # 后台字段定义（posts + settings）
│   └── images/               # 上传图片落点；_opt/ 是构建期生成的封面变体
├── functions/api/            # Pages Functions（动态端点，目前只有 daylight）
├── server/index.mjs          # 搬迁后的 Node 版端点骨架（契约相同）
├── deploy/                   # ★ 自建服务器搬迁包：Nginx / Caddy / systemd / push.sh
├── scripts/
│   ├── check-privacy.mjs     # 隐私扫描
│   ├── check-quota.mjs       # 配额自查
│   ├── optimize-covers.mjs   # 封面多档压缩
│   ├── setup-hooks.mjs       # 安装 Git 钩子
│   └── write-server.mjs      # 本机写作台
├── src/
│   ├── consts.ts             # 把 src/data/*.json 拼成 SITE
│   ├── content.config.ts     # 文章 schema
│   ├── data/*.json           # ★ 对外信息真源（11 个文件 = 后台 11 个入口）
│   ├── content/posts/        # Markdown 文章
│   ├── components/           # Header / Footer / SearchDialog / ThemeToggle / Comments …
│   ├── layouts/BaseLayout.astro   # HTML 骨架、主题初始化、SEO
│   ├── pages/                # 路由
│   ├── styles/global.css     # ★ 唯一 CSS，设计令牌全在 :root
│   └── utils/                # posts / covers / copy
├── docs/
│   ├── design-audit.md       # HIG 逐项审计
│   └── cloudflare-pages.md   # Cloudflare 迁移手册
└── HANDOVER.md               # 完整交接文档（安全规则、可移植性、历史问题）
```

---

## 三、页面与端点

| 路由 | 文件 | 说明 |
| --- | --- | --- |
| `/` | `src/pages/index.astro` | 首页：首屏、精选、最新文章、话题、订阅区 |
| `/posts` | `src/pages/posts/index.astro` | 文章列表，客户端标签筛选，不刷新 |
| `/posts/[slug]` | `src/pages/posts/[...slug].astro` | 详情：封面头图、正文、目录、上下篇、点赞、评论 |
| `/tags` `/tags/[tag]` | `src/pages/tags/*` | 标签索引与单标签列表 |
| `/about` | `src/pages/about.astro` | 简介、现状、时间线、工具 |
| `/contact` | `src/pages/contact.astro` | 联系方式与留言表单 |
| `/404` | `src/pages/404.astro` | 站点自有 404 |
| `/admin` | `src/pages/admin/index.astro` | 在线后台（Git-based CMS） |
| `/rss.xml` | `src/pages/rss.xml.ts` | RSS |
| `/search.json` | `src/pages/search.json.ts` | 搜索索引（含正文） |
| `/api/daylight` | `functions/api/daylight.js` | **唯一的动态端点**：返回访客经纬度，供主题判断日出日落 |

静态站为主：除 `/api/*` 外全部是构建期生成的 HTML，不经过任何服务端逻辑。

---

## 四、写文章

在 `src/content/posts/` 新建 `.md`：

```yaml
---
title: 标题（必填）
slug: english-url-segment        # 可选，决定 URL；省略则用文件名
description: 一句话摘要（必填）
date: 2026-12-05                 # 必填，YYYY-MM-DD
updated: 2026-12-08              # 可选
tags: [设计, 工程]                # 可选
cover: /images/cover.jpg         # 可选，详情页头图（16:9，与正文同宽）
featured: true                   # 可选，首页精选
quote: 一句话作为精选卡引文       # 可选，仅首页精选卡使用
draft: true                      # 可选，生产构建会跳过
---
```

字段由 `src/content.config.ts` 的 Zod schema 校验：写错类型或漏字段会在构建时报错，不会渲染 `undefined`。

- 排序：按 `date` 倒序；`featured: true` 上首页精选（取第一篇）。
- **封面**：`cover` 填 `/images/xxx.jpg` 即可。构建前 `scripts/optimize-covers.mjs` 会自动压出 800 / 1600 两档并生成 `srcset`，同时产出 `og:image`。原图建议 1600×900。
- **建议**：`slug` 用英文短横线。中文文件名可用，但 URL 会被百分号编码。

---

## 五、在线后台

`/admin` 是纯静态页面，不存数据：登录后直接调 GitHub API 提交 Markdown，提交触发 GitHub Action 自动构建部署。

**登录**：点 **Sign In with Token**，粘贴 GitHub Personal Access Token。仓库地址、分支在 `public/admin/config.yml` 里配置，改文案不需要动代码。

**两个集合**：

| 集合 | 管什么 |
| --- | --- |
| 文章 | 新建/编辑/删除、`draft` 草稿、封面与图片上传、精选与引文 |
| 站点信息 | 站点、导航、首页、作者、联系方式、关于页、页面文案、页脚、社交链接——**全站骨架文案都在这里**，见[第十二节](#十二站点信息字段表) |

用的是 Simple Workflow：按 **Save** 直接提交 `main`，正常约 1 分钟内全站生效（实测从提交到部署成功约 55 秒）；不想立刻上线就把文章的「草稿」打开。若超过 2 分钟仍未上线，先看 GitHub Actions 的 **Deploy Cloudflare Pages** 是否失败——失败时线上会保持旧版。

联系表单的留言写入 D1，可在 **`/admin/inbox/`** 查看/删除（复用后台 GitHub 登录态，需仓库 admin 权限）。

上传的图片在浏览器里自动压缩：宽度超过 2000px 会等比缩小，统一转成 WebP（质量 85），文件后缀随之改为 `.webp`；动图与 SVG 不受影响。

> 带不带末尾斜杠都能访问——它是路由页面（`src/pages/admin/index.astro`），不是 `public/` 下的静态文件。

---

## 六、本机写作台

```bash
npm run write      # http://localhost:4400
```

零依赖本地 Node 服务：左列文章、中间元数据表单、右侧 Markdown 实时预览，`Cmd/Ctrl + S` 保存。直接写 `src/content/posts/*.md`，与在线后台共用同一套 frontmatter，两条通道不会产生分叉。

只监听 `127.0.0.1`、无鉴权，**不要部署到公网**。

---

## 七、主题与外观

深浅色按三级优先级决定：

```
1. 手动选择（localStorage）—— 永远优先
2. 访客所在地的日出日落 —— 日出后到日落前浅色，其余深色
3. 系统偏好 —— 拿不到位置时兜底
```

- 位置来自同源的 `/api/daylight`（Cloudflare 请求上下文），**不经过任何第三方 IP 定位服务**，访客 IP 不会被交给别人。
- 日出日落由内置算法计算（太阳高度角 −0.833°），无外部依赖；每分钟自查一次，跨过日出或日落会自动切换。
- 首屏在 `<head>` 的内联脚本里就定好主题，用缓存直接算，不会白闪。
- 页头的太阳/月亮按钮与自动切换始终同步；点一下即写入手动选择，之后不再被日出日落覆盖。

`prefers-reduced-motion`、`prefers-reduced-transparency`、`prefers-contrast: more` 全部有响应。

---

## 八、评论、计数与表单

### 评论（Giscus）

基于 GitHub Discussions，免费、无服务端、数据在你自己仓库。已配置在 `src/consts.ts`：

```ts
giscus: {
  repo: 'LuoJynx/My_Blog',
  repoId: '...',
  category: 'Announcements',
  categoryId: '...',
}
```

还需要在 [giscus App](https://github.com/apps/giscus) 上给该仓库授权一次，否则评论区会提示未安装。讨论串按页面标题命名。站点切换主题时评论区同步。

### 点赞 / 阅读量

默认用浏览器 `localStorage`：**跨设备不同步**，只为了让界面完整可运行。

需要真实计数时，在 `src/consts.ts` 填 `statsEndpoint`，指向支持 `GET ?slug=` 与 `POST {slug, kind, delta}` 的地址。组件会自动切到云端并保留失败回退。当前已指向 `/api/stats`（Cloudflare Pages Function + D1）。

### 联系表单

`src/consts.ts` 的 `formEndpoint` 当前指向 `/api/contact`（Cloudflare Pages Function + D1）：留言写入数据库，可在 `/admin/inbox/` 查看/删除（复用后台 GitHub 登录态，需仓库 admin 权限）。留空时退化为打开邮件客户端并预填内容。表单下方说明文字在「站点信息 → 联系方式 / 页面文案」。

> 如果只有零星来信，保持邮件客户端反而是最优解：零后端、零费用、零维护。

---

## 九、部署

### 当前：Cloudflare Pages

```bash
npm run build        # 产出 dist/
npm run deploy:cf    # 手动兜底上传
```

日常不需要手动跑：`/admin` 保存 → 提交 `main` → GitHub Action 自动构建并部署（`.github/workflows/deploy-cloudflare.yml`）。需要两个 secret：`CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`。

| 配置 | 位置 | 说明 |
| --- | --- | --- |
| 域名唯一来源 | `astro.config.mjs` | `SITE_URL` 环境变量优先，影响 sitemap / RSS / canonical / robots |
| 缓存与安全头 | `public/_headers` | `/_astro/*` 一年 immutable；`/admin/*` noindex |
| 动态端点 | `functions/api/` | Pages Functions；构建在 GitHub 跑，不占 Cloudflare 的 500 次/月构建额度 |
| 回滚保险 | `netlify.toml` | 历史遗留但**保留**：Netlify 侧额度恢复后可作最后回退，Cloudflare 与 Nginx 都忽略它 |

### 搬到自建服务器

`deploy/` 里是照单执行的资产，**代码一行不用改**：

| 文件 | 用途 |
| --- | --- |
| `deploy/README.md` | 九步总纲：服务器 → 部署 → Web 服务器 → 端点 → DNS → 验证 → 回滚 → 收尾 |
| `deploy/nginx/marginalia.conf` | 与 `public/_headers` 逐条对齐的 Nginx 配置 |
| `deploy/caddy/Caddyfile` | 自动 HTTPS 的等价配置 |
| `deploy/systemd/marginalia-api.service` | 跑 Node 端点时的服务单元 |
| `deploy/scripts/push.sh` | 一键：隐私扫描 → 构建 → rsync |
| `server/index.mjs` | Node 版 `/api/daylight` 骨架，契约与 Functions 相同 |

要点：

1. 静态产物是标准的 `posts/xxx/index.html`（`build.format: 'directory'`），`try_files` 配好即可。
2. 动态端点**可以整体删掉**——前端拿不到位置会自动退回系统偏好，不会报错。
3. 构建时务必传 `SITE_URL=https://正式域名`，否则 canonical / sitemap / RSS 还指着旧域名。
4. 中国大陆服务器需要域名已备案，这一步周期最长，提前办。

---

## 十、安全与隐私

**这是一个公开仓库**，推上去等于永久公开。三道闸门拦住手滑：

| 闸门 | 时机 | 行为 |
| --- | --- | --- |
| `.githooks/pre-commit` | `git commit` | 扫暂存区，命中即中止 |
| `.githooks/pre-push` | `git push` | 扫工作区 + 全历史，命中即中止 |
| `.github/workflows/privacy.yml` | push / PR | CI 兜底，拉全历史再扫 |

钩子通过 `core.hooksPath = .githooks` 生效，`npm install` 时自动配置；新克隆后若 `git config --get core.hooksPath` 为空，跑一次 `npm run prepare`。

`npm run privacy` 检查：GitHub / OpenAI / AWS / Google / Slack 令牌、私钥、白名单外的邮箱、盘符绝对路径、手机号、身份证号、**工具链名称**。输出做了掩码，扫描结果本身不会再泄露一次。

三条铁律：

1. **凭据永不入库**。令牌只放 `~/_creds/tokens.txt` 或环境变量；写进仓库会被 GitHub secret scanning 扫到并自动撤销。
2. **真实邮箱不入库**。提交身份统一用 noreply 地址；文档示例写占位符。
3. **本机绝对路径不入库**。用 `~/`、`<repo>` 或相对路径。

提交历史做过几轮重写以清除个人信息，细节与教训见 [`HANDOVER.md`](HANDOVER.md) 第 12 节。**不要用 `--no-verify` 绕过钩子**，除非百分百确认是误报。

---

## 十一、设计系统

按 [apple-design-skill](https://github.com/dickwu/apple-design-skill) 的 HIG 条款逐条对齐。Web 应用只适用 principles 与 foundations（accessibility / color / typography / layout / writing），Apple 平台约定（tab bar、toolbar、sheet、safe area、SF Symbols）不适用，已显式豁免。

逐项审计与剩余偏离见 [`docs/design-audit.md`](docs/design-audit.md)。

| 类别 | 取值 | 依据 |
| --- | --- | --- |
| 字体 | 系统字体优先（SF Pro / PingFang SC） | `typography.md › Using system fonts` |
| 字阶 | Large Title 34 / Title1 28 / Title2 22 / Title3 20 / Headline 17 / Body 17 / Callout 16 / Subhead 15 / Footnote 13 / Caption 12（rem） | `typography.md › Specifications` |
| 字距 | Large Title +0.012em，Body −0.026em，Footnote −0.006em | `typography.md › Tracking values` |
| 行高 | 标题 1.2；短 UI 1.5；正文 1.7（长段落 loose leading） | `typography.md › Conveying hierarchy` |
| 前景色 | `#1c1c1e` / `#48484a` / `#636366`，实测 16.46 / 8.83 / 5.79 : 1 | `accessibility.md › Vision` |
| 强调色 | systemBlue `#007AFF`（深色 `#0A84FF`）用于焦点/装饰；主按钮填充 `#0066CC` / `#0A6FDB`（5.57 / 4.87:1） | `color.md › Best practices` |
| 控件尺寸 | 指针设备 ≥32×32；触屏 44×44，间距 12 | `accessibility.md › Mobility` |
| 材质 | 仅吸顶导航与浮层；`saturate(180%) blur(20px)` | `materials.md › Liquid Glass`（内容层禁用） |
| 动效 | 状态反馈 120–200ms；页面转场 140/200ms 纯淡入淡出；首次进场 0.4s 纯淡入 / 40ms 递进 | `motion.md › Best practices` |
| 外观 | 手动 > 日出日落 > 系统偏好 | 用户需求优先；偏离说明见第十四节 |

**主按钮填充**：白字压 `systemBlue` 只有 4.02:1，低于小号文字 4.5:1，因此按钮用独立的 `--accent-fill`。`systemBlue` 只留给焦点环、装饰和状态。

**动效分层**：跨文档 View Transition，140ms 淡出 / 200ms 淡入，不做位移；手机端关闭标题共享元素，避免文字"从上方飞入"；桌面端保留标题从列表位移到详情。首次进场每会话只播一次，`prefers-reduced-motion` 下全部关闭。

**关于授时**：运行时长默认取本站响应头 `Date` 校准（边缘节点由 NTP 同步）。腾讯云与国家授时中心只提供 NTP（UDP 123），浏览器不可直接访问；如需指定来源，在「站点信息 → 时间校准接口」填一个支持 HEAD 的地址。

---

## 十二、站点信息字段表

全站骨架文案拆成 **11 个文件**放在 `src/data/`，后台「站点信息」下每个板块一个独立入口，不必在长表单里翻找。

| 文件 | 后台入口 | 管什么 |
| --- | --- | --- |
| `site.json` | 站点 | 站名、浏览器标题、简介、运行起点、时间源 |
| `nav.json` | 导航 | 页头 / 移动菜单 / 页脚的导航项，可增删排序 |
| `home.json` | 首页 | 首屏、小节标题、精选默认引文、空态、订阅区 |
| `author.json` | 作者 | 名字、身份、所在地 |
| `contact.json` | 联系方式 | 邮箱、电话、微信、状态文案、表单说明 |
| `about.json` | 关于页 | 标题、陈述、段落、资料卡、现在、时间线、工具、引用、底部按钮 |
| `pages.json` | 页面文案 | 列表页 / 标签页 / 联系页 / 404 的标题、导语、空态、表单标签 |
| `footer.json` | 页脚 | 联系栏标题与按钮、版权行 |
| `social.json` | 社交链接 | 页脚与联系页共用 |
| `ui.json` | 界面文案 | 文章页、搜索、评论、点赞、运行时长、页脚栏目标题 |

三个入口改的是同一批文件，不存在同步问题：

| 入口 | 适合谁 | 生效方式 |
| --- | --- | --- |
| `/admin` →「站点信息」 | 不碰代码 | 保存后自动提交，1–2 分钟全站生效 |
| `src/data/*.json` | 用编辑器 | `npm run dev` 热更新；生产需重新部署 |
| `src/consts.ts` | 技术结构配置 | Giscus、计数与表单端点、导航兜底 |

占位符：`{count}`（篇数）、`{admin}`（内容后台链接）、`{author}`（作者名）、`{role}`、`{site}`。

> 改字段名要同时改三处：`config.yml`、对应的 `src/data/*.json`、`consts.ts`。只改文案不需要动代码。

## 十三、扩展指引

| 需求 | 做法 |
| --- | --- |
| 系列文集 | frontmatter 加 `series`，新增 `src/pages/series/[name].astro` |
| 多语言 | 拆 `src/content/posts/zh`、`/en`，路由加语言前缀 |
| 全文搜索 | 把 `search.json` 换成倒排索引，前端接口形状不变 |
| 新页面 | `src/pages/` 加 `.astro`；导航项在「站点信息 → 导航」加 |
| 新动态端点 | 放 `functions/api/<名字>.js`；本地用 `wrangler pages dev` 调试；细节见 [`HANDOVER.md`](HANDOVER.md) 第 13 节 |
| 换平台托管 | 见 `deploy/README.md`；静态部分零改动 |

动态功能有约定：**按需才加**、只放 `functions/api/`、不要引入平台专属能力做核心功能（否则搬迁要重写）。详见 HANDOVER 第 13 节。

---

## 十四、已知边界

1. **中文标签 URL**：`/tags/设计` 会被百分号编码。功能正常，只是分享链接较长；要纯 ASCII 需给标签加 slug 映射。
2. **在线后台依赖联网**（CMS 脚本已自托管，但登录与提交仍需访问 GitHub）与 GitHub 授权；后台不可用时，站点本身完全离线可用。
3. **点赞/阅读量默认存在本机**，换设备归零，属设计选择。
4. **评论需要 Giscus App 对该仓库授权**，否则显示"未安装"。
5. **主题与 HIG 的偏离是有意的**：`dark-mode.md` 建议不要提供 app-specific 外观设置。这里保留手动切换，并叠加了按日出日落的自动判断——手动选择永远优先。清除站点数据即可回到自动判断。
6. **搜索索引包含正文**，体积随文章总字数增长；个人博客规模无需倒排索引。
7. **日出日落依赖 `/api/daylight`**。若搬到没有该端点的环境，主题会退回"跟随系统偏好"，不影响其他功能。
8. **部署历史只保留 30 天或最近 100 次**（Cloudflare Pages）。更早的不可回滚——Git 才是真正的备份。

---

## 许可证

站点代码 MIT。文章内容默认由作者保留权利；如需声明授权协议，可写入「站点信息 → 页脚 → 版权行右侧说明」。
