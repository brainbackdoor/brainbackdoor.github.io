import { forCatalog, type Catalog, type CategorySlug } from './categories';
import type { DateSource } from './date';

/**
 * 페이지가 렌더링에만 집중할 수 있도록, 글 목록을 가공하는 로직은 전부
 * 여기 순수 함수로 둔다. Astro 런타임에 의존하지 않아 Vitest로 검증된다.
 */
export interface PostSummary {
  slug: string;
  lang: string;
  title: string;
  description: string;
  pubDate: Date;
  dateSource?: DateSource;
  category: CategorySlug;
  tags: string[];
  minutes: number;
  href: string;
  image?: string;
  icon?: string;
  sourceId?: string;
  sourceUrl?: string;
}

/**
 * Content Collection의 id는 "ko/tcp-recovery" 형태다.
 *
 * 언어 디렉터리 없이 둔 글은 기본 로케일(ko)로 본다. 목록·라우트·RSS가 모두
 * 이 함수 하나로 언어를 판단하므로, 그렇게 둔 글도 목록에 뜨고 페이지도 생긴다.
 */
export function parseEntryId(id: string): { lang: string; slug: string } {
  const at = id.indexOf('/');
  if (at === -1) return { lang: 'ko', slug: id };
  return { lang: id.slice(0, at), slug: id.slice(at + 1) };
}

/** 같은 발행 시각에는 (lang, slug) 순으로 정렬해 입력 순서와 로케일에 의존하지 않는다. */
export function sortByDateDesc(posts: PostSummary[]): PostSummary[] {
  return [...posts].sort((a, b) => {
    const byDate = b.pubDate.getTime() - a.pubDate.getTime();
    if (byDate !== 0) return byDate;
    if (a.lang !== b.lang) return a.lang < b.lang ? -1 : 1;
    if (a.slug !== b.slug) return a.slug < b.slug ? -1 : 1;
    return 0;
  });
}

/** 홈·목록·태그·추천·RSS에서 사용하는 최신순 목록. 글과 직접 주소는 보존한다. */
export function listedPosts(posts: PostSummary[], catalog: Catalog = 'archive'): PostSummary[] {
  return sortByDateDesc(posts.filter((post) => forCatalog(catalog, post.category)));
}

/**
 * 키별로 묶되 첫 등장 순서를 유지한다(Map의 삽입 순서).
 * 입력이 이미 정렬돼 있으면 그룹 순서도 그 정렬을 따른다.
 *
 * 아카이브 페이지의 클라이언트 필터도 이 함수를 쓴다. 그룹핑을 서버와
 * 클라이언트에 각각 두면 언젠가 서로 어긋난다.
 */
export function groupByKey<T>(
  items: T[],
  key: (item: T) => string,
): { key: string; items: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    const bucket = groups.get(k);
    if (bucket) bucket.push(item);
    else groups.set(k, [item]);
  }
  return [...groups.entries()].map(([k, v]) => ({ key: k, items: v }));
}

/** 글은 (slug, lang) 쌍으로 식별한다. 번역본은 slug가 같아도 다른 글이다. */
function isSame(a: PostSummary, b: PostSummary): boolean {
  return a.slug === b.slug && a.lang === b.lang;
}

/**
 * 태그가 겹치는 글을 우선하고, 모자라면 같은 카테고리의 최신 글로 채운다.
 * 겹침 수가 같으면 최신 글이 앞선다.
 */
export function relatedPosts(
  target: PostSummary,
  pool: PostSummary[],
  limit = 2,
): PostSummary[] {
  const others = pool.filter((p) => !isSame(p, target));
  const targetTags = new Set(target.tags);

  const scored = others
    .map((p) => ({ post: p, overlap: p.tags.filter((t) => targetTags.has(t)).length }))
    .filter((s) => s.overlap > 0)
    .sort(
      (a, b) =>
        b.overlap - a.overlap || b.post.pubDate.getTime() - a.post.pubDate.getTime(),
    )
    .map((s) => s.post);

  if (scored.length >= limit) return scored.slice(0, limit);

  const filler = sortByDateDesc(
    others.filter(
      (p) => p.category === target.category && !scored.some((q) => isSame(q, p)),
    ),
  );

  return [...scored, ...filler].slice(0, limit);
}

/** sorted는 sortByDateDesc를 거친 최신순 목록이어야 한다. */
export function adjacentPosts(
  target: PostSummary,
  sorted: PostSummary[],
): { prev: PostSummary | null; next: PostSummary | null } {
  const i = sorted.findIndex((p) => isSame(p, target));
  if (i === -1) return { prev: null, next: null };
  return {
    next: i > 0 ? sorted[i - 1] : null,
    prev: i < sorted.length - 1 ? sorted[i + 1] : null,
  };
}

export interface TagCount {
  tag: string;
  count: number;
}

/** 태그를 빈도 내림차순으로 집계한다. 동률이면 사전순으로 안정 정렬한다. */
export function collectTags(posts: PostSummary[]): TagCount[] {
  const counts = new Map<string, number>();
  for (const p of posts) {
    for (const tag of p.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function postsWithTag(posts: PostSummary[], tag: string): PostSummary[] {
  return sortByDateDesc(posts.filter((p) => p.tags.includes(tag)));
}

/** The old source becomes a self-link after the custom domain is transferred. */
export function shouldShowOriginalLink(sourceUrl: string | undefined, site: URL | undefined): boolean {
  if (!sourceUrl) return false;
  try {
    const source = new URL(sourceUrl);
    if (!['https:', 'http:'].includes(source.protocol)) return false;
    const hostname = (url: URL) => url.hostname.replace(/^www\./, '');
    return !site || hostname(source) !== hostname(site);
  } catch {
    return false;
  }
}

/** Public source paths from the migration inventory; original-host operations are separate. */
export interface LegacySourcePage {
  sourceId: string;
  sourceUrl: string;
  aliases: string[];
  targetPath: string | null;
  collectionStatus: string;
  contentRole?: string;
  referenceUrl?: string;
}

const OWNED_ROUTE_ROOTS = new Set([
  'about', 'posts', 'curricula', 'tech', 'tags', 'search', 'rss', 'rss.xml',
  'en', 'og', '_astro', 'pagefind', '_pagefind', '404',
]);

function legacyPath(value: string): string | null {
  try {
    const url = new URL(value, 'https://www.brainbackdoor.com');
    if (!['brainbackdoor.com', 'www.brainbackdoor.com'].includes(url.hostname)) return null;
    const path = decodeURIComponent(url.pathname).replace(/\/+$/, '') || '/';
    if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return null;
    const segments = path.slice(1).split('/');
    if (segments.some(segment => !segment || segment === '.' || segment === '..')) return null;
    return path;
  } catch {
    return null;
  }
}

function projectReferenceUrl(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.hostname !== 'brainbackdoor.notion.site'
      || url.username || url.password || url.port) return null;
    return url.href;
  } catch {
    return null;
  }
}

/**
 * Create aliases for collected content with a generated route or a verified public project reference.
 * Existing app route namespaces always win; conflicting source aliases fail the build.
 */
export function legacyRedirects(
  pages: LegacySourcePage[],
  availableTargets: ReadonlySet<string>,
): { path: string; targetPath: string }[] {
  const redirects = new Map<string, string>();
  for (const page of pages) {
    if (page.collectionStatus !== 'collected') continue;
    const reference = page.contentRole === 'project-reference' ? projectReferenceUrl(page.referenceUrl) : null;
    const target = reference ?? page.targetPath;
    if (!target) continue;
    if (!reference) {
      if (!target.startsWith('/') || target.startsWith('//')) continue;
      const targetPage = target.split(/[?#]/, 1)[0];
      if (!availableTargets.has(targetPage)) continue;
    }
    for (const alias of [page.sourceUrl, `/${page.sourceId}`, ...page.aliases]) {
      const path = legacyPath(alias);
      if (!path || OWNED_ROUTE_ROOTS.has(path.split('/')[1]) || path === target) continue;
      const previous = redirects.get(path);
      if (previous && previous !== target) throw new Error(`Conflicting legacy path ${path}: ${previous} / ${target}`);
      redirects.set(path, target);
    }
  }
  return [...redirects].map(([path, targetPath]) => ({ path, targetPath })).sort((a, b) => a.path.localeCompare(b.path));
}
