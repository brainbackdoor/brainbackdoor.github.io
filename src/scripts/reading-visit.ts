import { articleSlug, catalogReturn } from '../lib/catalog-navigation';

interface ReadingVisit {
  rowId: string;
  top: number;
  keyboard: boolean;
  source: string;
}

let installed = false;

function pathAndQuery(url: URL) {
  url.searchParams.sort();
  return url.pathname.replace(/\/$/u, '') + url.search;
}

function focusedRow(rowId: string) {
  const row = document.getElementById(rowId);
  if (!row) return null;
  return row.matches('a, button, [tabindex]') ? row : row.querySelector<HTMLElement>('a, button, [tabindex]') ?? row;
}

function restoreVisit(visit: ReadingVisit) {
  const row = focusedRow(visit.rowId);
  if (!row || row.getClientRects().length === 0) return;
  if (visit.keyboard) row.focus({ preventScroll: true });
  window.scrollTo({ top: window.scrollY + row.getBoundingClientRect().top - visit.top, behavior: 'instant' });
}

/** Keep the selected list entry in place on browser back. */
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
      source: pathAndQuery(back),
    };
    // Only this entry has a row bookmark; let all other navigations use the native policy.
    history.scrollRestoration = 'manual';
    history.replaceState({ ...history.state, readingVisit: visit }, '');
  });
  function restore(persisted: boolean) {
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const visit = (persisted || navigation?.type === 'back_forward') && history.state?.readingVisit;
    if (!visit || visit.source !== pathAndQuery(new URL(location.href))) return;
    // Measure once the restored list has its final type metrics.
    document.fonts.ready.then(() => requestAnimationFrame(() => requestAnimationFrame(() => restoreVisit(visit))));
  }
  window.addEventListener('pageshow', event => restore(event.persisted));
  if (document.readyState === 'complete') restore(false);
}
