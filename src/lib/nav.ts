import { isListedCategory } from './categories';

export const NAV_ITEMS = [
  { key: 'home', label: '글', href: '/' },
  { key: 'tech', label: '기술', href: '/tech/' },
  { key: 'journal', label: '일상', href: '/journal/' },
  { key: 'curricula', label: '교육', href: '/curricula/' },
  { key: 'about', label: '소개', href: '/about/' },
  { key: 'search', label: '검색', href: '/search/' },
] as const;

export type NavKey = (typeof NAV_ITEMS)[number]['key'] | 'archive';
export const EN_NAV_ITEMS = [{ key: 'home', label: 'Posts', href: '/en/posts/' }] as const;

type MenuEntry = { category: string; tags: readonly string[] };

/** Only public material can open a new destination in the shared menu. */
export function menuAvailability(ko: MenuEntry[], en: MenuEntry[]) {
  return {
    tags: ko.some(post => isListedCategory(post.category) && post.tags.length > 0),
    english: en.some(post => isListedCategory(post.category)),
  };
}
