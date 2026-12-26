import { articleSlug, catalogReturn } from '../lib/catalog-navigation';

interface ReadingVisit {
  rowId: string;
  top: number;
  stickyScroll?: number;
  keyboard: boolean;
  source: string;
  article: string;
}

const departure = 'journal:departing';
const arrival = 'journal:returning';
let installed = false;

function readVisit(key: string): ReadingVisit | undefined {
  try {
    const value = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    return value ? JSON.parse(value) : undefined;
  } catch {
    return undefined;
  }
}

function recordVisit(key: string, visit: ReadingVisit) {
  try { sessionStorage.setItem(key, JSON.stringify(visit)); } catch { /* Hash links still work. */ }
}

function pathAndQuery(url: URL) {
  url.searchParams.sort();
  return url.pathname.replace(/\/$/u, '') + url.search;
}

function focusedRow(rowId: string) {
  const row = document.getElementById(rowId);
  if (!row) return null;
  // The selected flower may live in the SVG; use its anchor or accessible button.
  return row.matches('a, button, [tabindex]') ? row : row.querySelector<HTMLElement>('a, button, [tabindex]') ?? row;
}

function pinnedGuide(row: Element) {
  const margin = row.closest('.index-margin');
  return margin && getComputedStyle(margin).position === 'sticky';
}

function restoreVisit(visit: ReadingVisit) {
  const row = focusedRow(visit.rowId);
  if (!row || row.getClientRects().length === 0) return;
  if (visit.keyboard) row.focus({ preventScroll: true });
  // A pinned guide has the same viewport position along the entire course.
  const top = visit.stickyScroll !== undefined && pinnedGuide(row)
    ? visit.stickyScroll
    : window.scrollY + row.getBoundingClientRect().top - visit.top;
  window.scrollTo({ top, behavior: 'instant' });
  row.dispatchEvent(new Event('reading-restored'));
}

/** Called once after the source page has laid out its list or selected flower. */
export function installReadingVisits() {
  if (installed) return;
  installed = true;
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href]');
    if (!link || link.target === '_blank') return;
    const target = new URL(link.getAttribute('href')!, location.href);
    const slug = articleSlug(target);
    if (target.origin !== location.origin || !slug || !target.searchParams.has('from')) return;
    const back = new URL(catalogReturn(target.searchParams, slug).href, location.href);
    const rowId = decodeURIComponent(back.hash.slice(1));
    const row = focusedRow(rowId);
    if (!row) return;
    const visit: ReadingVisit = {
      rowId, keyboard: event.detail === 0, top: row.getBoundingClientRect().top,
      stickyScroll: pinnedGuide(row) ? window.scrollY : undefined,
      source: pathAndQuery(back), article: pathAndQuery(target),
    };
    // Only this entry has a row bookmark; let all other navigations use the native policy.
    history.scrollRestoration = 'manual';
    history.replaceState({ ...history.state, readingVisit: visit }, '');
    recordVisit(departure, visit);
  });
  function restore(persisted: boolean) {
    if (document.querySelector('[data-search-pending]')) {
      document.addEventListener('search-ready', () => restore(persisted), { once: true });
      return;
    }
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const visit = readVisit(arrival) ?? ((persisted || navigation?.type === 'back_forward') && history.state?.readingVisit);
    // Consume the bookmark once. A later Back should restore the new scroll position.
    if (history.state?.readingVisit) {
      const state = { ...history.state };
      delete state.readingVisit;
      history.replaceState(state, '');
      history.scrollRestoration = 'auto';
    }
    if (!visit || visit.source !== pathAndQuery(new URL(location.href))) return;
    // Wait for the restored page's type and SVG geometry before measuring the row.
    document.fonts.ready.then(() => requestAnimationFrame(() => requestAnimationFrame(() => restoreVisit(visit))));
  }
  window.addEventListener('pageshow', event => restore(event.persisted));
  if (document.readyState === 'complete') restore(false);
}

export function installArticleReturn(link: HTMLAnchorElement, slug: string) {
  const url = new URL(location.href);
  const previous = readVisit(departure);
  if (previous && previous.article === pathAndQuery(new URL(location.href))) {
    history.replaceState({ ...history.state, articleVisit: previous }, '');
  }
  const destination = catalogReturn(url.searchParams, slug);
  link.href = destination.href;
  const particle = ['인프라공방', '선택한 꽃', '교육'].includes(destination.label) ? '으로' : '로';
  link.textContent = '← ' + destination.label + particle + ' 돌아가기';
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const visit = history.state?.articleVisit as ReadingVisit | undefined;
    if (visit && visit.source === pathAndQuery(new URL(link.href))) recordVisit(arrival, visit);
  });
}
