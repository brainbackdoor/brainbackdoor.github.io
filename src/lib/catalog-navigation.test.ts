import { expect, it } from 'vitest';
import {
  articleSlug,
  catalogPage,
  catalogSelection,
  catalogReturn,
  returnText,
  forCatalog,
  postFromCatalog,
  readingSection,
} from './catalog-navigation';

const rows = Array.from({ length: 25 }, (_, index) => ({
  slug: 'row-' + index,
  category: index === 0 ? 'retrospect' : 'infra',
  year: index > 20 ? '2023' : '2024',
  index: index === 0 ? '동료 문화' : '네트워크 TCP rto',
}));

it('검색·주제·연도의 교집합을 12편씩 나눈다', () => {
  const query = new URLSearchParams({
    category: 'infra',
    q: '네트워크'.normalize('NFD') + ' tcp',
    year: '2024',
    page: '9',
  });
  const result = catalogPage(rows, query);

  expect(result.total).toBe(20);
  expect(result.page).toBe(2);
  expect(result.rows).toEqual(rows.slice(13, 21));
  expect(catalogPage(rows, new URLSearchParams('q=nothing')).rows).toEqual([]);
});

it('기술에는 인프라와 실습, 일상에는 회고·문화가 담기고 라이프는 목록에 싣지 않는다', () => {
  const categories = ['infra', 'guide', 'retrospect', 'life'];
  expect(categories.filter((category) => forCatalog('tech', category))).toEqual(['infra', 'guide']);
  expect(categories.filter((category) => forCatalog('journal', category))).toEqual(['retrospect']);
  expect(forCatalog('archive', 'life')).toBe(false);
});

it('본문에서 원래 목록의 검색·연도·페이지와 그 글의 앵커로 돌아간다', () => {
  const filters = new URLSearchParams('q=TCP&page=2&year=2023&category=infra&extra=x');
  const href = postFromCatalog('/posts/row-1', 'archive', filters);
  expect(href).toBe('/posts/row-1?from=archive&q=TCP&category=infra&year=2023&page=2');
  const article = new URL(href, 'https://example.com');
  expect(catalogReturn(article.searchParams, 'row-1').href).toBe(
    '/posts/?q=TCP&category=infra&year=2023&page=2#post-row-1',
  );
});

it('이전 주소와 홈은 각각 원래 글 행으로, 낯선 출처는 전체 글로 돌아간다', () => {
  expect(catalogReturn(new URLSearchParams('from=blossom'), 'work').href).toBe('/#flower-work');
  expect(catalogReturn(new URLSearchParams('from=home'), 'work').href).toBe('/#post-work');
  expect(catalogReturn(new URLSearchParams('from=https://elsewhere.example/'), 'work').href).toBe(
    '/posts/',
  );
});

it('이전 미션 주소는 현재 기술 목록의 같은 글로 돌아간다', () => {
  expect(catalogReturn(new URLSearchParams('from=mission'), 'server')).toEqual({
    href: '/tech/#mission-server',
    label: '기술 글',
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

it('새 기술 분류는 전체를 보여주며 옛 검색과 페이지의 의미를 바꾸지 않는다', () => {
  const filters = new URLSearchParams('topic=infra');
  const result = catalogSelection(rows, 'tech', filters);
  expect(result.rows).toHaveLength(24);
  expect(result.pages).toBe(1);
  expect(catalogSelection(rows, 'tech', new URLSearchParams('category=infra')).rows).toHaveLength(
    12,
  );
  expect(catalogSelection(rows, 'tech', new URLSearchParams('topic=life')).topic).toBe('');
  expect(catalogSelection(rows, 'journal', filters).topic).toBe('');
  expect(catalogSelection(rows, 'tech', new URLSearchParams('topic=guide&q=TCP')).topic).toBe('');
  expect(catalogSelection(rows, 'archive', new URLSearchParams()).rows).toHaveLength(25);
  const href = postFromCatalog('/posts/b', 'tech', filters);
  expect(href).toBe('/posts/b?from=tech&topic=infra');
  expect(catalogReturn(new URL(href, 'https://example.org').searchParams, 'b').href).toBe(
    '/tech/?topic=infra#post-b',
  );
});

it('returns to the actual lesson, preserving the old mission source', () => {
  for (const [from, path] of [
    ['curricula', '/curricula/'],
    ['infra', '/tech/infra/'],
  ]) {
    const back = catalogReturn(new URLSearchParams({ from, q: 'no' }), 'tcp-error-recovery');
    expect(back.href).toBe(path + '#post-tcp-error-recovery');
  }
});

it('keeps only search terms on a return from full text search', () => {
  const params = new URLSearchParams({
    from: 'search',
    q: '대역폭 & TCP',
    category: 'guide',
    page: '2',
  });
  expect(catalogReturn(params, 'a').href).toBe(
    '/search/?' + new URLSearchParams({ q: '대역폭 & TCP' }) + '#post-a',
  );
});
it('accepts a single tag segment and rejects path traversal', () => {
  const back = (tag: string) => catalogReturn(new URLSearchParams({ from: 'tag', tag }), 'a').href;
  expect(back('K C++')).toBe('/tags/K%20C%2B%2B/#post-a');
  for (const tag of ['..', '.', '', 'a/b']) expect(back(tag)).toBe('/tags/');
});

it('keeps article menu in the same section as its return destination', () => {
  expect(readingSection('mission')).toBe('tech');
  expect(readingSection('infra')).toBe('curricula');
  for (const key of ['curricula', 'tech', 'journal', 'search'])
    expect(readingSection(key)).toBe(key);
  for (const key of ['tag', 'blossom', 'about', '__proto__', null])
    expect(readingSection(key)).toBe('home');
});

it('이전 주소도 도착하는 지면에 맞춰 복귀 문구를 읽는다', () => {
  const text = (from: string) => returnText(catalogReturn(new URLSearchParams({ from }), 'a').label);
  expect(text('blossom')).toBe('← 글 목록으로 돌아가기');
  expect(text('mission')).toBe('← 기술 글로 돌아가기');
  expect(text('infra')).toBe('← 인프라공방으로 돌아가기');
  expect(text('archive')).toBe('← 전체 글로 돌아가기');
});

it('restores keyboard focus to the excerpt link without persisting its text as a filter', () => {
  const params = new URLSearchParams({ from: 'search', q: 'TCP', passage: 'TCP data' });
  expect(catalogReturn(params, 'a').href).toBe('/search/?q=TCP#excerpt-a');
  params.set('from', 'home');
  expect(catalogReturn(params, 'a').href).toBe('/#post-a');
});
