---
title: Markdown 作为唯一真源：一个静态优先的内容管线
description: 后台可以换、框架可以换、部署平台可以换。只要 Markdown 文件还在，你的内容就不会被锁死。
date: 2026-10-21
tags:
  - 工程
  - 架构
  - Astro
---

我见过太多博客死在"换框架"这一步：文章存在数据库里，导出要写脚本，字段名还对不上，最后干脆重新开始，旧内容全部丢失。

静态优先的核心不是"不用数据库"，而是**把内容的所有权从运行时拿回到文件系统**。这一层决定之后，上面换什么都不会伤到内容。

## 一、内容层的三个约束

一个可靠的内容层只需要满足三条：

1. **纯文本**：能进 Git，能 diff，能搜索，能在任何编辑器打开。
2. **结构可校验**：字段有类型，缺字段应该在构建时报错，而不是在页面上显示 `undefined`。
3. **与展示解耦**：Markdown 里不应该出现 `class`、布局容器或组件引用（除非是刻意的 MDX）。

我的 `src/content/posts/` 目录里，每篇文章就是一个文件：

```text
src/content/posts/
├── designing-with-apples-rules.md
├── typography-for-reading.md
└── static-first-content-pipeline.md
```

文件名即 URL 的一部分，不额外维护 `slug` 字段——少一个字段就少一处不一致。

## 二、用 schema 把契约钉死

Astro 的 content collections 允许给集合定义 Zod schema。这是我认为它比"裸 Markdown + 插件"更值得用的唯一理由：**契约是代码，不是文档**。

```ts
const posts = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
    featured: z.boolean().default(false),
  }),
});
```

带来的直接好处：

- 写错日期格式，`npm run build` 直接失败，不会静默产出错误排序。
- `tags` 忘记写时默认为空数组，列表页不用到处判空。
- 草稿通过 `draft: true` 控制，生产构建自动过滤，不需要记得手动删。

## 三、构建期做重活，运行期什么都不做

静态站的价值在于把计算前移。渲染 Markdown、算阅读时长、生成目录、生成 RSS、生成 sitemap——全部在构建时完成，产出的就是 HTML。

结果是：

| 指标 | 静态产物 | 典型动态站 |
| --- | --- | --- |
| 首字节 | CDN 边缘直接返回 | 需查询数据库 |
| 冷启动 | 无 | 免费层常有 |
| 攻击面 | 几乎为零 | 登录、上传、SQL |
| 月成本 | 0 | 0 起，随额度上升 |

对个人博客这种"写得多、读得少、更新低频"的场景，静态是压倒性的正确选择。

## 四、两个写入通道如何不分叉

这是静态博客最容易被质疑的地方：既然要在线写，不就得有后端？

不必。只要两条写入通道最终都落到同一个目录、同一套 frontmatter，它们就不存在分叉：

- **本机写作台**：本地 Node 脚本读写 `src/content/posts/*.md`，保存即所见。
- **在线后台**：Git-based CMS（Sveltia / Decap）在浏览器里编辑，通过 GitHub API 提交同样的 `.md` 文件。

两条路都结束于一次提交，构建由提交触发。**没有第二份数据副本，也就没有同步问题**。这是我认为它比"静态站 + 无头 CMS API"更干净的地方——后者你依然在维护一个远端数据库。

## 五、迁移成本决定了架构寿命

评估一个内容架构，我会问一个问题：**如果明天换掉整个前端，迁移需要多久？**

Markdown + frontmatter 的答案是：几乎为零。换成 Hugo、Next.js、Eleventy，甚至导入 Notion，内容本体都不需要动。

反之，如果内容只存在于某个 CMS 的数据库里，迁移就变成一次数据工程项目：导出、清洗、映射字段、补图片、修链接。多数人做到一半就放弃了。

## 写在最后

这套管线的代价是：你不能在手机上随手发一篇带图的长文（除非配置好在线 CMS 的移动端体验）。它换来的是十年后这套内容依然可以被任何工具打开。

对一个打算长期写的博客，我认为这个交换是值得的。工具会过时，纯文本不会。
