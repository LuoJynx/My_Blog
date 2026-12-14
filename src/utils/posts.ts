import { getCollection, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'posts'>;
export type PostData = Post['data'];

/** 优先使用 frontmatter 的 slug，否则退回文件名 */
export const slugOf = (post: Post) => post.data.slug?.trim() || post.id.replace(/\.mdx?$/, '');

/**
 * 互动数据的稳定键：frontmatter 的 id 优先，否则用 slug。
 * 后台改 slug 会把文件名一起改掉，所以「改地址不丢点赞/评论」要靠显式 id。
 */
export const postKeyOf = (post: Post) =>
  post.data.id?.trim() || post.data.slug?.trim() || post.id.replace(/\.mdx?$/, '');

/** 生产环境过滤草稿，开发环境保留以便预览 */
export const isPublished = (post: Post) =>
  import.meta.env.DEV ? true : post.data.draft !== true;

export async function getPosts(): Promise<Post[]> {
  const posts = await getCollection('posts', isPublished);
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

const CJK = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g;

/** 以中文阅读速度约 400 字/分钟、英文 220 词/分钟估算 */
export function readingTime(body = ''): number {
  const cjkCount = (body.match(CJK) || []).length;
  const latinWords = body
    .replace(CJK, ' ')
    .split(/\s+/)
    .filter((word) => /[a-zA-Z0-9]/.test(word)).length;
  const minutes = cjkCount / 400 + latinWords / 220;
  return Math.max(1, Math.round(minutes));
}

export function wordCount(body = ''): number {
  const cjkCount = (body.match(CJK) || []).length;
  const latinWords = body
    .replace(CJK, ' ')
    .split(/\s+/)
    .filter((word) => /[a-zA-Z0-9]/.test(word)).length;
  return cjkCount + latinWords;
}

const dateFormatter = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});

const shortFormatter = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit',
  day: '2-digit',
});

export const formatDate = (date: Date) => dateFormatter.format(date);
export const formatShortDate = (date: Date) => shortFormatter.format(date);

const monthDayFormatter = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric' });
export const formatMonthDay = (date: Date) => monthDayFormatter.format(date);

export function isoDate(date: Date) {
  return date.toISOString();
}

/** 汇总所有标签及其文章数，按数量降序 */
export function collectTags(posts: Post[]) {
  const map = new Map<string, number>();
  for (const post of posts) {
    for (const tag of post.data.tags) {
      map.set(tag, (map.get(tag) ?? 0) + 1);
    }
  }
  return [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN'));
}

export async function getAdjacent(posts: Post[], slug: string) {
  const index = posts.findIndex((post) => slugOf(post) === slug);
  return {
    prev: index > 0 ? posts[index - 1] : undefined,
    next: index >= 0 && index < posts.length - 1 ? posts[index + 1] : undefined,
  };
}
