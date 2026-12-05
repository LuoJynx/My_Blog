import type { APIRoute } from 'astro';
import { getPosts, slugOf, formatDate } from '../utils/posts';

/** 构建期生成搜索索引，客户端一次性加载并在内存中过滤。 */
export const GET: APIRoute = async () => {
  const posts = await getPosts();

  const items = posts.map((post) => ({
    title: post.data.title,
    description: post.data.description,
    tags: post.data.tags,
    slug: slugOf(post),
    date: formatDate(post.data.date),
  }));

  return new Response(JSON.stringify(items), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
