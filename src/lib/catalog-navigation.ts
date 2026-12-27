import type { Catalog } from './categories';
export { forCatalog, type Catalog } from './categories';

interface CatalogRecord {
  slug: string;
  category: string;
  year: string;
  index: string;
}

export type CourseSource = 'curricula' | 'infra';

export function courseArticle(path: string, source: CourseSource) {
  const slug = path.slice('/posts/'.length);
  return { id: 'post-' + slug, href: path + '/?from=' + source };
}

const routes = {
  search: { section: 'search', path: '/search/', label: '검색 결과', anchor: 'post-' },
  curricula: { section: 'curricula', path: '/curricula/', label: '교육', anchor: 'post-' },
  infra: { section: 'curricula', path: '/tech/infra/', label: '인프라공방', anchor: 'post-' },
  archive: { section: 'home', path: '/posts/', label: '전체 글', anchor: 'post-' },
  journal: { section: 'journal', path: '/journal/', label: '일상 글', anchor: 'post-' },
  tech: { section: 'tech', path: '/tech/', label: '기술 글', anchor: 'post-' },
  home: { section: 'home', path: '/', label: '최근 글', anchor: 'post-' },
  blossom: { section: 'home', path: '/', label: '글 목록', anchor: 'flower-' },
  mission: { section: 'tech', path: '/tech/', label: '기술 글', anchor: 'mission-' },
} as const;

export function courseMission(source: CourseSource, id: string) {
  return routes[source].path + '#mission-' + encodeURIComponent(id);
}

export function returnText(label: string) {
  const particle = ['글 목록', '인프라공방', '교육'].includes(label) ? '으로' : '로';
  return '← ' + label + particle + ' 돌아가기';
}

export function readingSection(from: string | null) {
  return from && Object.hasOwn(routes, from) ? routes[from as keyof typeof routes].section : 'home';
}

const filterKeys = ['q', 'category', 'year', 'page'] as const;
export const pageSize = 12;

function searchWords(query: string) {
  return query.normalize('NFC').trim().toLowerCase().split(/\s+/u).filter(Boolean);
}

export function catalogPage<T extends CatalogRecord>(
  records: readonly T[],
  params: URLSearchParams,
) {
  const category = params.get('category') || '';
  const requestedYear = params.get('year') || '';
  const year = records.some((row) => row.year === requestedYear) ? requestedYear : '';
  const words = searchWords(params.get('q') || '');
  const filtered = records.filter((row) => {
    if ((category && row.category !== category) || (year && row.year !== year)) return false;
    const index = row.index.normalize('NFC').toLowerCase();
    return words.every((word) => index.includes(word));
  });
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const requested = Number(params.get('page'));
  const page = Number.isSafeInteger(requested) && requested > 0 ? Math.min(requested, pages) : 1;
  const offset = (page - 1) * pageSize;
  return {
    total: filtered.length,
    pages,
    page,
    year,
    rows: filtered.slice(offset, offset + pageSize),
  };
}

export function catalogSelection<T extends CatalogRecord>(
  records: readonly T[],
  source: Catalog,
  params: URLSearchParams,
) {
  // Previously shared URLs keep pagination. A new shelf always shows its entire topic.
  if (filterKeys.some((key) => params.get(key))) {
    return { ...catalogPage(records, params), topic: '', legacy: true };
  }
  const value = params.get('topic');
  const topic = source === 'tech' && (value === 'infra' || value === 'guide') ? value : '';
  const rows = topic ? records.filter((row) => row.category === topic) : records;
  return {
    rows,
    total: rows.length,
    topic,
    page: 1,
    pages: 1,
    year: '',
    legacy: false,
  };
}

function copyFilters(source: URLSearchParams, target: URLSearchParams) {
  const topic = source.get('topic');
  if ((topic === 'infra' || topic === 'guide') && !filterKeys.some((key) => source.get(key)))
    target.set('topic', topic);
  for (const key of filterKeys) {
    const value = source.get(key);
    if (value) target.set(key, value);
  }
}

/** URL paths are encoded; collection slugs and rendered element ids are plain text. */
export function articleSlug(url: URL) {
  const path = url.pathname.match(/^\/posts\/(.+?)\/?$/u)?.[1];
  if (!path) return;
  try {
    return decodeURIComponent(path);
  } catch {
    return;
  }
}

export function postFromCatalog(href: string, section: Catalog, filters: URLSearchParams) {
  const params = new URLSearchParams({ from: section });
  copyFilters(filters, params);
  return href + '?' + params;
}

export function catalogReturn(params: URLSearchParams, slug: string) {
  const from = params.get('from');
  if (from === 'tag') {
    const tag = params.get('tag');
    const path =
      tag && !['.', '..'].includes(tag) && !tag.includes('/') && !tag.includes('\\')
        ? '/tags/' + encodeURIComponent(tag) + '/#post-' + encodeURIComponent(slug)
        : '/tags/';
    return { href: path, label: '태그' };
  }
  if (!from || !Object.hasOwn(routes, from)) {
    return { href: routes.archive.path, label: routes.archive.label };
  }
  const route = routes[from as keyof typeof routes];
  const filters = new URLSearchParams();
  if (from === 'archive' || from === 'tech' || from === 'journal') copyFilters(params, filters);
  const q = params.get('q');
  if (from === 'search' && q) filters.set('q', q);
  const query = filters.toString();
  const prefix = from === 'search' && q && params.get('passage') ? 'excerpt-' : route.anchor;
  const anchor = prefix + encodeURIComponent(slug);
  return {
    href: route.path + (query ? '?' + query : '') + '#' + anchor,
    label: route.label,
  };
}
