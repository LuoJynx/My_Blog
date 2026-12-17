import type { APIRoute } from 'astro';
import { getPosts, slugOf, formatDate, localeOf } from '../utils/posts';

/** 把 Markdown 压成可供全文检索的纯文本，保留中文与英文单词。 */
const toPlainText = (markdown: string) =>
  markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/~~~[\s\S]*?~~~/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-+*]\s+/gm, ' ')
    .replace(/^\s*\d+\.\s+/gm, ' ')
    .replace(/^>\s?/gm, '')
    .replace(/\|/g, ' ')
    .replace(/[*_~]/g, '')
    .replace(/-{3,}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** 构建期生成搜索索引，客户端一次性加载并在内存中过滤。 */
export const GET: APIRoute = async () => {
  const posts = await getPosts();

  const items = posts.map((post) => {
    const lang = localeOf(post);
    return {
      title: post.data.title,
      description: post.data.description,
      tags: post.data.tags,
      series: post.data.series?.trim() ?? '',
      lang,
      slug: slugOf(post),
      date: formatDate(post.data.date, lang),
      /**
       * 全文检索字段。单篇截断到 2 万字，避免异常长文把索引撑大；
       * 对个人博客来说，这个体积仍然只是一次很小的静态请求。
       */
      text: toPlainText(post.body ?? '').slice(0, 20000),
    };
  });

  return new Response(JSON.stringify(items), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
