import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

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
    description: z.string(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    cover: z.string().optional(),
    draft: z.boolean().default(false),
    featured: z.boolean().default(false),
    /** 首页精选卡右侧的引文；不填时使用站点默认引文 */
    quote: z.string().optional(),
  }),
});

export const collections = { posts };
