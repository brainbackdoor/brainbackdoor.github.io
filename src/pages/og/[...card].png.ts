import type { APIRoute, GetStaticPaths } from 'astro';
import { loadPosts } from '../../lib/collection';
import { collectTags } from '../../lib/posts';
import { cardArt, cardKey, generateCard } from '../../lib/og';

export const getStaticPaths = (async () => {
  const korean = await loadPosts('ko');
  const english = await loadPosts('en');
  const sections: Record<string, string> = {
    '/': '글 목록', '/posts/': '전체 글', '/tech/': '기술', '/journal/': '일상',
    '/curricula/': '교육', '/tech/infra/': '인프라공방', '/about/': '소개',
    '/search/': '검색', '/tags/': '태그', '/en/posts/': 'Posts',
  };
  const route = (path: string, title: string, date?: Date) => ({
    params: { card: cardKey(path) },
    props: cardArt(title, date),
  });
  return [
    ...Object.entries(sections).map(([path, title]) => route(path, title)),
    ...collectTags(korean).map(({ tag }) => route('/tags/' + tag, '#' + tag)),
    ...[...korean, ...english].filter(post => !post.image)
      .map(post => route(post.href, post.title, post.pubDate)),
  ];
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const image = await generateCard(props as ReturnType<typeof cardArt>);
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/png' } });
};
