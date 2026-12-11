import { CATEGORIES } from './categories';
import type { PostSummary } from './posts';

export type Catalog = 'archive' | 'journal' | 'tech';

interface CatalogRecord {
  slug: string;
  category: string;
  year: string;
  index: string;
}

const routes = {
  archive: { path: '/posts/', label: '전체 글', anchor: 'post-' },
  journal: { path: '/journal/', label: '일상 글', anchor: 'post-' },
  tech: { path: '/tech/', label: '기술 글', anchor: 'post-' },
  home: { path: '/', label: '최근 글', anchor: 'post-' },
  blossom: { path: '/', label: '선택한 꽃', anchor: 'flower-' },
  mission: { path: '/tech/', label: '인프라공방', anchor: 'mission-' },
} as const;

const filterKeys = ['q', 'category', 'year', 'page'] as const;
export const pageSize = 12;

export function forCatalog(section: Catalog, category: string) {
  if (!CATEGORIES.some(item => item.slug === category) || category === 'life') return false;
  if (section === 'journal') return category === 'retrospect';
  if (section === 'tech') return category === 'guide' || category === 'infra';
  return true;
}

type ListEntry = Pick<PostSummary, 'category' | 'lang' | 'pubDate' | 'slug'>;

export function listedByPublication<T extends ListEntry>(posts: readonly T[]): T[] {
  return posts.filter(post => forCatalog('archive', post.category)).sort((a, b) => {
    const byDate = b.pubDate.getTime() - a.pubDate.getTime();
    if (byDate) return byDate;
    if (a.lang !== b.lang) return a.lang < b.lang ? -1 : 1;
    return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
  });
}

function searchWords(query: string) {
  return query.normalize('NFC').trim().toLowerCase().split(/\s+/u).filter(Boolean);
}

export function catalogPage<T extends CatalogRecord>(records: readonly T[], params: URLSearchParams) {
  const category = params.get('category') || '';
  const requestedYear = params.get('year') || '';
  const year = records.some(row => row.year === requestedYear) ? requestedYear : '';
  const words = searchWords(params.get('q') || '');
  const filtered = records.filter(row => {
    if (category && row.category !== category || year && row.year !== year) return false;
    const index = row.index.normalize('NFC').toLowerCase();
    return words.every(word => index.includes(word));
  });
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const requested = Number(params.get('page'));
  const page = Number.isSafeInteger(requested) && requested > 0 ? Math.min(requested, pages) : 1;
  const offset = (page - 1) * pageSize;
  return { total: filtered.length, pages, page, year, rows: filtered.slice(offset, offset + pageSize) };
}

function copyFilters(source: URLSearchParams, target: URLSearchParams) {
  for (const key of filterKeys) {
    const value = source.get(key);
    if (value) target.set(key, value);
  }
}

/** URL paths are encoded; collection slugs and rendered element ids are plain text. */
export function articleSlug(url: URL) {
  const path = url.pathname.match(/^\/posts\/(.+?)\/?$/u)?.[1];
  if (!path) return;
  try { return decodeURIComponent(path); } catch { return; }
}

export function postFromCatalog(href: string, section: Catalog, filters: URLSearchParams) {
  const params = new URLSearchParams({ from: section });
  copyFilters(filters, params);
  return href + '?' + params;
}

export function catalogReturn(params: URLSearchParams, slug: string) {
  const from = params.get('from');
  if (!from || !Object.hasOwn(routes, from)) {
    return { href: routes.archive.path, label: routes.archive.label };
  }
  const route = routes[from as keyof typeof routes];
  const filters = new URLSearchParams();
  if (from === 'archive' || from === 'tech' || from === 'journal') copyFilters(params, filters);
  const query = filters.toString();
  const anchor = route.anchor + encodeURIComponent(slug);
  return { href: route.path + (query ? '?' + query : '') + '#' + anchor, label: route.label };
}
