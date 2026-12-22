import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

/** 后台清空可选字段时会写出 `''` 或 `null`；统一转成 `undefined`，避免日期/数字校验失败 */
const blankToUndefined = (value: unknown) =>
  value === '' || value === null || value === undefined ? undefined : value;

/**
 * 文章集合：Markdown 是唯一内容真源。
 * 在线后台（/admin）与本地写作台写入的都是这里的文件，因此两条写入通道不会分叉。
 */
const posts = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    /** 可选：显式指定 URL 片段，便于中文标题也能得到英文地址 */
    slug: z.string().optional(),
    /**
     * 稳定的文章标识：点赞/阅读量与评论都挂在它上面。
     * 后台改 slug 会连文件名一起改，所以「改地址但保留互动数据」时先把旧 slug 填进这里。
     * 留空时退回 slug（新文章不填也没问题，等真要改地址时再填）。
     */
    id: z.string().optional(),
    /** 旧地址：构建时为每个旧片段生成跳转页，旧链接不会 404 */
    aliases: z.array(z.string()).default([]),
    description: z.string(),
    date: z.coerce.date(),
    updated: z.preprocess(blankToUndefined, z.coerce.date().optional()),
    tags: z.array(z.string()).default([]),
    /** 可选：文章语言（默认中文 zh-CN，可选 en） */
    lang: z.enum(['zh-CN', 'en']).default('zh-CN'),
    /** 可选：同文译本关联键，中英文版本填相同键值即可自动双向互链 */
    translationKey: z.string().optional(),
    /** 可选：所属系列文集名称，同系列文章会在文章页与 /series/ 聚合展示 */
    series: z.string().optional(),
    /** 可选：在系列内的章节序号（从 1 开始），未填时按发布时间升序 */
    seriesOrder: z.preprocess(blankToUndefined, z.number().int().positive().optional()),
    cover: z.string().optional(),
    draft: z.boolean().default(false),
    featured: z.boolean().default(false),
    /** 首页精选卡右侧的引文；不填时使用站点默认引文 */
    quote: z.string().optional(),
  }),
});

export const collections = { posts };
