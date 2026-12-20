import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { SITE } from '../consts';
import { getPosts, slugOf } from '../utils/posts';

export async function GET(context: APIContext) {
  const posts = await getPosts();
  const site = (context.site ?? new URL(SITE.url)).href.replace(/\/$/, '');
  const latest = posts[0]?.data.updated ?? posts[0]?.data.date;

  return rss({
    title: `${SITE.name} · ${SITE.nameEn}`,
    description: SITE.description,
    site: context.site ?? SITE.url,
    xmlns: { atom: 'http://www.w3.org/2005/Atom' },
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.date,
      link: `/posts/${slugOf(post)}/`,
      categories: post.data.tags,
    })),
    customData: [
      `<language>${SITE.locale}</language>`,
      `<atom:link href="${site}/rss.xml" rel="self" type="application/rss+xml" />`,
      latest ? `<lastBuildDate>${latest.toUTCString()}</lastBuildDate>` : '',
    ]
      .filter(Boolean)
      .join(''),
  });
}
