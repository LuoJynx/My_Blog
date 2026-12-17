import { getCollection, type CollectionEntry } from 'astro:content';
import { SITE } from '../consts';

export type Post = CollectionEntry<'posts'>;
export type PostData = Post['data'];
export type PostLocale = 'zh-CN' | 'en';

export const POST_LOCALE_LABELS: Record<PostLocale, string> = {
  'zh-CN': '中文',
  en: 'English',
};

export const localeOf = (post: Post): PostLocale => post.data.lang ?? 'zh-CN';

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

const dateFormatters: Record<PostLocale, Intl.DateTimeFormat> = {
  'zh-CN': new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' }),
  en: new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
};

const shortFormatter = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit',
  day: '2-digit',
});

export const formatDate = (date: Date, locale: PostLocale = 'zh-CN') =>
  dateFormatters[locale].format(date);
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

export interface SeriesGroup {
  name: string;
  count: number;
  latestDate: Date;
  posts: Post[];
}

export interface SeriesContext {
  name: string;
  index: number;
  total: number;
  posts: Post[];
  prev?: Post;
  next?: Post;
}

/** 汇总所有系列文集，系列内按 seriesOrder 升序（未填按发布时间升序） */
export function collectSeries(posts: Post[]): SeriesGroup[] {
  const map = new Map<string, Post[]>();
  for (const post of posts) {
    const name = post.data.series?.trim();
    if (!name) continue;
    const list = map.get(name) ?? [];
    list.push(post);
    map.set(name, list);
  }
  return [...map.entries()]
    .map(([name, list]) => {
      const ordered = [...list].sort(
        (a, b) =>
          (a.data.seriesOrder ?? Number.POSITIVE_INFINITY) -
            (b.data.seriesOrder ?? Number.POSITIVE_INFINITY) ||
          a.data.date.getTime() - b.data.date.getTime()
      );
      const latestDate = ordered.reduce(
        (max, item) => (item.data.date > max ? item.data.date : max),
        ordered[0].data.date
      );
      return { name, count: ordered.length, latestDate, posts: ordered };
    })
    .sort(
      (a, b) =>
        b.latestDate.getTime() - a.latestDate.getTime() || a.name.localeCompare(b.name, 'zh-CN')
    );
}

export interface TranslationLink {
  lang: PostLocale;
  label: string;
  href: string;
  title: string;
}

/** 收集文章集合中实际出现的语言（用于按需展示语言筛选） */
export function collectLocales(posts: Post[]): PostLocale[] {
  const seen = new Set<PostLocale>();
  for (const post of posts) seen.add(localeOf(post));
  return (['zh-CN', 'en'] as PostLocale[]).filter((l) => seen.has(l));
}

/** 查找同文译本（同一 translationKey 下除当前文章外的其他语言版本） */
export function getTranslations(posts: Post[], post: Post): TranslationLink[] {
  const key = post.data.translationKey?.trim();
  if (!key) return [];
  const currentSlug = slugOf(post);
  return posts
    .filter((item) => item.data.translationKey?.trim() === key && slugOf(item) !== currentSlug)
    .map((item) => {
      const lang = localeOf(item);
      return {
        lang,
        label: POST_LOCALE_LABELS[lang],
        href: `/posts/${slugOf(item)}`,
        title: item.data.title,
      };
    });
}

/** 文章页多语言界面文案：中文直读 SITE.ui，英文使用对应本地化文案 */
export function articleCopyOf(locale: PostLocale) {
  if (locale === 'en') {
    return {
      backLink: 'All posts',
      prev: 'Previous',
      next: 'Next',
      updatedPrefix: 'Updated',
      readingUnit: 'min read',
      wordUnit: 'words',
      tocTitle: 'On this page',
      seriesLabel: 'Series',
      seriesProgress: 'Part {current} of {total}',
      seriesListTitle: 'In this series',
      adjacentAria: 'Adjacent posts',
      translationPrefix: 'Also available in',
      commentsAria: 'Comments',
      commentsTitle: 'Comments',
      commentsPoweredBy: 'Powered by GitHub Discussions',
      commentsDisabled: 'Comments are currently disabled.',
      commentsPrompt: 'Want to discuss this post? ',
      commentsContactLink: 'Send me a note',
      likeLabel: 'Like this post',
      likedLabel: 'Unlike this post',
      viewsUnit: 'views',
      giscusLang: 'en',
      ogLocale: 'en_US',
      numberLocale: 'en-US',
    };
  }
  const { article, comments, engagement } = SITE.ui;
  return {
    backLink: article.backLink,
    prev: article.prev,
    next: article.next,
    updatedPrefix: article.updatedPrefix,
    readingUnit: article.readingUnit,
    wordUnit: article.wordUnit,
    tocTitle: article.tocTitle,
    seriesLabel: article.seriesLabel,
    seriesProgress: article.seriesProgress,
    seriesListTitle: article.seriesListTitle,
    adjacentAria: '相邻文章',
    translationPrefix: '其他语言版本',
    commentsAria: '评论',
    commentsTitle: comments.title,
    commentsPoweredBy: comments.poweredBy,
    commentsDisabled: comments.disabled,
    commentsPrompt: comments.prompt,
    commentsContactLink: comments.contactLink,
    likeLabel: engagement.likeLabel,
    likedLabel: engagement.likedLabel,
    viewsUnit: engagement.viewsUnit,
    giscusLang: 'zh-CN',
    ogLocale: 'zh_CN',
    numberLocale: 'zh-CN',
  };
}

/** 获取当前文章在所属系列中的位置与前后章 */
export function getSeriesContext(posts: Post[], post: Post): SeriesContext | null {
  const name = post.data.series?.trim();
  if (!name) return null;
  const group = collectSeries(posts).find((item) => item.name === name);
  if (!group) return null;
  const slug = slugOf(post);
  const index = group.posts.findIndex((item) => slugOf(item) === slug);
  if (index < 0) return null;
  return {
    name,
    index: index + 1,
    total: group.posts.length,
    posts: group.posts,
    prev: index > 0 ? group.posts[index - 1] : undefined,
    next: index < group.posts.length - 1 ? group.posts[index + 1] : undefined,
  };
}
