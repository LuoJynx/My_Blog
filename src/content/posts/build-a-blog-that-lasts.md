---
title: 用 Astro 构建一个能活五年的博客
description: 选框架的标准不是现在有多爽，而是三年后它还愿不愿意构建。记录我的技术选型与放弃的东西。
date: 2026-08-18
tags:
  - 工程
  - Astro
  - 架构
---

这个博客的前一版是 Next.js。它没有任何问题，只是我每次想改点东西，都要先回忆一遍 App Router 的缓存语义。

换到 Astro 不是因为更快，而是因为**心智负担更小**：默认就是静态的，默认不发送 JavaScript，需要交互时才显式声明。

## 一、选型的四条标准

我给个人站定的标准，按优先级排序：

1. **构建必须确定性**：同一份源码，两次构建产出应该一致。
2. **零 JS 是默认**，而不是需要优化的目标。
3. **内容与页面分离**：加一篇文章不应该改任何代码。
4. **框架退场成本低**：产物是 HTML，不是某个运行时的私有格式。

Astro 在四条上都合格。它的产物就是静态 HTML + 少量 CSS，交互通过"岛屿"按需注入；内容通过 content collections 管理；即使哪天换掉 Astro，Markdown 文件也还在。

## 二、什么时候需要 JavaScript

这是我给自己定的硬规则：**只有浏览器独有状态才配 JavaScript**。

这个站里需要 JS 的地方只有五处：

| 功能 | 为什么需要 JS |
| --- | --- |
| 主题切换 | 需要读取并持久化用户偏好 |
| 移动端菜单 | 需要维护展开状态 |
| 搜索 | 需要客户端过滤 |
| 阅读进度 | 需要监听滚动位置 |
| 点赞计数 | 需要读写本地或远端 |

除此之外全部是 HTML + CSS。文章列表、标签页、目录、上下篇——它们在构建时就确定了，没有任何理由让浏览器再算一遍。

结果是最重的页面 JS 约 12KB（未压缩），首屏在慢网下也能在一秒内可读。

## 三、内容集合的实际用法

`getCollection` 是唯一的数据入口，所有页面都从它派生：

```ts
const posts = await getCollection('posts', ({ data }) => !data.draft);
const sorted = posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
```

需要提醒的是：**过滤草稿要放在构建期**。如果在模板里判断 `draft` 再 `return null`，草稿内容仍会进入产物（只是不渲染），对私密内容来说是泄漏。

生成详情页用 `getStaticPaths`，一篇文章一个路由，构建期全部预渲染：

```ts
export async function getStaticPaths() {
  const posts = await getPosts();
  return posts.map((post) => ({
    params: { slug: slugOf(post) },
    props: { post },
  }));
}
```

## 四、我放弃的东西

**放弃客户端路由。** Astro 的 View Transitions 很漂亮，但它会把整个站变成一个 SPA，脚本需要处理页面切换后的重新初始化。对一个以阅读为主的站点，浏览器原生的整页跳转已经足够快，而且绝不会出现"点了没反应"。

**放弃 CSS 框架。** 这不是反 Tailwind，而是这个站的设计令牌高度定制（半像素分隔线、双主题代码高亮、玻璃材质），用工具类反而要写一堆 `[...]` 任意值。手写 CSS 加上一层变量，总共不到 900 行。

**放弃评论系统自建。** Giscus 基于 GitHub Discussions，免费、无服务端、数据在你自己仓库里。自建评论需要数据库、反垃圾、邮件通知，投入产出比极低。

**放弃全文搜索服务。** 二十篇文章不需要 Algolia。构建时生成一个 JSON 索引，客户端 filter 一下，总共 3KB。

## 五、部署：静态产物 + CDN

```bash
npm run build   # 产出 dist/
```

`dist/` 里全是静态文件，扔到任何支持静态托管的平台都可以：Netlify、Vercel、Cloudflare Pages、GitHub Pages。构建命令 `npm run build`，发布目录 `dist`，不需要环境变量，不需要 Node 运行时。

这也是"能活五年"的关键：**部署目标是一个协议（HTTP + 静态文件），不是一家公司的产品**。平台倒了，换一个 `dist/` 照样能跑。

## 六、留好扩展位

结构上我预留了三个扩展点，都不需要改动现有代码：

- **系列文集**：frontmatter 加 `series` 字段，加一个 `[series].astro` 路由。
- **多语言**：把 `posts/` 拆成 `posts/zh/`、`posts/en/`，路由加语言前缀。
- **全文搜索**：把 `search.json` 换成预生成的倒排索引即可，接口形状不变。

真正决定项目寿命的不是功能多少，而是**新增功能时是否需要改动核心结构**。目前这三项都不需要。

如果三年后 Astro 不再维护，我大概率会把 Markdown 搬到 Hugo 或 Eleventy 上，一个下午的事。这就是把内容放在纯文本里的回报。
