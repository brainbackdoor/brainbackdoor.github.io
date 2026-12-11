import { expect, it } from 'vitest';
import { articleSlug, catalogPage, catalogReturn, forCatalog, listedByPublication, postFromCatalog } from './catalog-navigation';

const rows = Array.from({ length: 25 }, (_, index) => ({
  slug: 'row-' + index,
  category: index === 0 ? 'retrospect' : 'infra',
  year: index > 20 ? '2023' : '2024',
  index: index === 0 ? '동료 문화' : '네트워크 TCP rto',
}));

it('검색·주제·연도의 교집합을 12편씩 나눈다', () => {
  const query = new URLSearchParams({
    category: 'infra', q: '네트워크'.normalize('NFD') + ' tcp', year: '2024', page: '9',
  });
  const result = catalogPage(rows, query);

  expect(result.total).toBe(20);
  expect(result.page).toBe(2);
  expect(result.rows).toEqual(rows.slice(13, 21));
  expect(catalogPage(rows, new URLSearchParams('q=nothing')).rows).toEqual([]);
});

it('기술에는 인프라와 실습, 일상에는 회고·문화가 담기고 라이프는 목록에 싣지 않는다', () => {
  const categories = ['infra', 'guide', 'retrospect', 'life'];
  expect(categories.filter(category => forCatalog('tech', category))).toEqual(['infra', 'guide']);
  expect(categories.filter(category => forCatalog('journal', category))).toEqual(['retrospect']);
  expect(forCatalog('archive', 'life')).toBe(false);
});

it('본문에서 원래 목록의 검색·연도·페이지와 그 글의 앵커로 돌아간다', () => {
  const filters = new URLSearchParams('q=TCP&page=2&year=2023&category=infra&extra=x');
  const href = postFromCatalog('/posts/row-1', 'archive', filters);
  expect(href).toBe('/posts/row-1?from=archive&q=TCP&category=infra&year=2023&page=2');
  const article = new URL(href, 'https://example.com');
  expect(catalogReturn(article.searchParams, 'row-1').href).toBe('/posts/?q=TCP&category=infra&year=2023&page=2#post-row-1');
});

it('꽃과 홈은 각각 고른 꽃과 최근 글 행으로, 낯선 출처는 전체 글로 돌아간다', () => {
  expect(catalogReturn(new URLSearchParams('from=blossom'), 'work').href).toBe('/#flower-work');
  expect(catalogReturn(new URLSearchParams('from=home'), 'work').href).toBe('/#post-work');
  expect(catalogReturn(new URLSearchParams('from=https://elsewhere.example/'), 'work').href).toBe('/posts/');
});

it('공방 실습에서 들어간 글은 같은 실습 단계로 돌아간다', () => {
  expect(catalogReturn(new URLSearchParams('from=mission'), 'server')).toEqual({
    href: '/tech/#mission-server', label: '인프라공방',
  });
});

it('중첩된 글 주소와 URI를 한 번만 디코딩해 SSR에서 발행한 앵커로 돌아간다', () => {
  const origin = 'https://example.com';
  const slug = '개발/무엇을 배웠나';
  const path = '/posts/개발/' + encodeURIComponent('무엇을 배웠나') + '/';
  expect(articleSlug(new URL(path, origin))).toBe(slug);
  const target = new URL(catalogReturn(new URLSearchParams('from=blossom'), slug).href, origin);
  expect(decodeURIComponent(target.hash.slice(1))).toBe('flower-' + slug);
  expect(articleSlug(new URL('/posts/percent%2520text', origin))).toBe('percent%20text');
  expect(articleSlug(new URL('/posts/', origin))).toBeUndefined();
  expect(articleSlug(new URL('/posts/%XX', origin))).toBeUndefined();
});

it('공개 목록에서 라이프를 숨기고 날짜가 같은 글도 입력 순서와 무관하게 정렬한다', () => {
  const older = { lang: 'ko', slug: 'older', category: 'guide' as const, pubDate: new Date('2023-01-01') };
  const newer = { ...older, slug: 'a', pubDate: new Date('2024-01-01') };
  const hidden = { ...newer, slug: 'private', category: 'life' as const };
  const posts = [older, { ...newer, slug: 'z' }, hidden, newer];
  const expected = ['a', 'z', 'older'];
  expect(listedByPublication(posts).map(post => post.slug)).toEqual(expected);
  expect(listedByPublication([...posts].reverse()).map(post => post.slug)).toEqual(expected);
});
