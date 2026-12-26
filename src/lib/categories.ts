/**
 * 카테고리는 이 파일이 단일 출처다.
 * 디자인(블로그목차.dc.html)의 필터 칩 순서를 그대로 따른다.
 */
export const CATEGORIES = [
  { slug: 'retrospect', label: '회고·문화' },
  { slug: 'infra', label: '인프라' },
  { slug: 'guide', label: '실습 가이드' },
  { slug: 'life', label: '라이프' },
] as const;

export type Category = (typeof CATEGORIES)[number];
export type CategorySlug = Category['slug'];

/** 라이프 글은 주소로 열 수 있지만 일반 탐색에는 노출하지 않는다. */
export function isListedCategory(slug: string): slug is Exclude<CategorySlug, 'life'> {
  return slug !== 'life' && CATEGORIES.some(category => category.slug === slug);
}

export const LISTED_CATEGORIES = CATEGORIES.filter((category) => isListedCategory(category.slug));

export type Catalog = 'archive' | 'journal' | 'tech';

export function forCatalog(section: Catalog, category: string) {
  if (!isListedCategory(category)) return false;
  if (section === 'journal') return category === 'retrospect';
  if (section === 'tech') return category === 'guide' || category === 'infra';
  return true;
}

const BY_SLUG = new Map<string, string>(CATEGORIES.map((c) => [c.slug, c.label]));

export function categoryLabel(slug: CategorySlug): string {
  return BY_SLUG.get(slug) ?? slug;
}

const EMOJI_BY_SLUG: Record<CategorySlug, string> = {
  retrospect: '📝',
  infra: '⚙️',
  guide: '🧪',
  life: '🌱',
};

/** 글에 icon이 없을 때 쓰는 카테고리 기본 이모지(MediaTile fallback). */
export function categoryEmoji(slug: CategorySlug): string {
  return EMOJI_BY_SLUG[slug] ?? '📝';
}
