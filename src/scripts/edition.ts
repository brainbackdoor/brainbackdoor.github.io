import { editionFigures, figureForm, formatCount } from '../lib/edition';

// In two columns a short window can still fit the entire guide. Leave mobile
// and the script-free fallback to CSS, including the collapsing date poster.
function fitCatalogMargin() {
  const margin = document.querySelector<HTMLElement>(
    ':is([data-edition="home"], [data-edition="journal"], [data-edition="tech"], [data-edition="curricula"]) .index-margin',
  );
  if (!margin || !('ResizeObserver' in window)) return;
  const desktop = matchMedia('(min-width: 761px)');
  const measure = () => {
    if (!desktop.matches) {
      margin.style.removeProperty('position');
      return;
    }
    const inset = parseFloat(getComputedStyle(margin).top);
    const fits = margin.getBoundingClientRect().height + 2 * inset <= innerHeight;
    margin.style.position = fits ? 'sticky' : 'static';
  };
  new ResizeObserver(measure).observe(margin, { box: 'border-box' });
  window.addEventListener('resize', measure);
  measure();
}

/** The links own the date. Only changed paths in the decorative print move. */
export function installEdition() {
  installDateTransition();
  fitCatalogMargin();
  const target = document.querySelector<HTMLElement>('[data-poster]');
  if (!target) return;
  const poster = target;
  const years = document.querySelectorAll<HTMLAnchorElement>('[data-years] a');
  const rows = Array.from(
    document.querySelectorAll<HTMLAnchorElement>('.post-index a[data-number-date]'),
  );
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const passage = poster.querySelector<HTMLQuoteElement>('#passage');
  const toggle = poster.querySelector<HTMLButtonElement>('[aria-controls="passage"]');
  let expanded = true;
  function showPassage(row: HTMLAnchorElement) {
    if (!passage || !toggle) return;
    const text = row.dataset.passage?.trim();
    passage.textContent = text || '';
    passage.cite = row.pathname;
    passage.hidden = !expanded || !text;
    toggle.hidden = !text;
    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.textContent = expanded ? '발췌 숨기기' : '발췌 보이기';
  }
  toggle?.addEventListener('click', () => {
    expanded = !expanded;
    if (selected) showPassage(selected);
  });
  let selected: HTMLAnchorElement | undefined;
  let frame = 0;

  function select(row: HTMLAnchorElement) {
    if (selected === row) return;
    const initial = !selected;
    selected?.removeAttribute('data-selected');
    selected = row;
    selected.setAttribute('data-selected', '');
    showPassage(row);
    const code = poster.dataset.poster === 'date' ? row.dataset.numberDate : row.dataset.numberYear;
    if (!code) return;
    for (const link of years) {
      if (link.hash === '#year-' + code) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    for (const printed of poster.querySelectorAll('svg[data-number]')) {
      printed.querySelectorAll<SVGPathElement>('[data-digit]').forEach((path, i) => {
        const digit = code[i];
        if (path.dataset.digit === digit) return;
        path.dataset.digit = digit;
        path.setAttribute('d', editionFigures[Number(digit)]);
        path.getAnimations?.().forEach((animation) => animation.cancel());
        if (!initial && !media.matches && printed.getClientRects().length) {
          path.animate?.(
            [
              {
                transform: 'translateY(' + (i % 2 ? -9 : 9) + 'px) skewX(-10deg)',
                opacity: 0.55,
              },
              { transform: 'none', opacity: 1 },
            ],
            { duration: 220, easing: 'cubic-bezier(.15,.71,.22,1)' },
          );
        }
      });
    }
  }

  const margin = poster.closest<HTMLElement>('.index-margin');
  const mobile = matchMedia('(max-width: 760px) and (min-height: 656px)');
  const digits = poster.querySelector<HTMLElement>('.number-poster') ?? poster;
  const shrink = 0.45;
  const column = margin?.parentElement?.querySelector<HTMLElement>('.index-column');
  if (years.length && margin && column) {
    const tail = column.querySelectorAll<HTMLElement>('[data-filter-pages], .plain-footer');
    // Size the last year for the settled menu, independent of the current scroll position.
    const alignYear = () => {
      const compact = media.matches ? 0 : shrink * digits.offsetHeight;
      const menu = mobile.matches ? Math.ceil(margin.offsetHeight - compact) : 0;
      const after = Array.from(tail).reduce((height, el) => height + el.offsetHeight, 0);
      column.style.setProperty('--year-start', menu + 12 + 'px');
      column.style.setProperty('--year-tail', after + 'px');
    };
    const observer = new ResizeObserver(alignYear);
    observer.observe(margin);
    for (const element of tail) observer.observe(element);
    media.addEventListener('change', alignYear);
    mobile.addEventListener('change', alignYear);
    alignYear();
  }
  // Pin the lower edge of the digits. Their document box and the year links
  // keep the same height, so scroll anchoring never feeds back into the scale.
  function updateCover(top: number) {
    if (!margin) return 0;
    if (!mobile.matches) {
      margin.style.removeProperty('--poster-offset');
      margin.style.removeProperty('--poster-scale');
      return 0;
    }
    const height = digits.offsetHeight;
    const progress = media.matches ? 0 : Math.min(1, Math.max(0, (top - 62) / 146));
    const reduction = shrink * progress * progress * (3 - 2 * progress);
    const offset = height * reduction;
    margin.style.setProperty('--poster-offset', -offset + 'px');
    margin.style.setProperty('--poster-scale', String(1 - reduction));
    return margin.offsetHeight - offset;
  }

  function dateLine(firstCenter: number, top: number, covered: number, maxTop: number) {
    const line = Math.max(covered + 25, Math.min(firstCenter + top, innerHeight * 0.3));
    const range = Math.min(innerHeight, maxTop);
    const remaining = Math.max(0, maxTop - top);
    if (remaining >= range) return line;
    // Only the last viewport needs a moving line. End on the last row's actual
    // centre, so wrapped titles, year gaps and the footer need no special cases.
    const last = rows[rows.length - 1].getBoundingClientRect();
    const finalCenter = last.top + last.height / 2 - remaining;
    return line + (finalCenter - line) * (1 - remaining / range);
  }

  let manualTop: number | undefined;
  function follow() {
    frame = 0;
    const top = window.scrollY;
    const covered = updateCover(top);
    // A pointer, click or restored bookmark wins over tiny scroll movements.
    if (manualTop !== undefined && Math.abs(top - manualTop) <= 10) return;
    manualTop = undefined;
    const maxTop = document.documentElement.scrollHeight - innerHeight;
    const end = top > 1 && top >= maxTop - 2;
    let nearest: HTMLAnchorElement | undefined;
    let distance = Infinity;
    let currentDistance = Infinity;
    let target: number | undefined;
    for (const row of rows) {
      const box = row.getBoundingClientRect();
      if (!box.height) continue;
      if (
        document.activeElement === row &&
        row.matches(':focus-visible') &&
        box.top >= covered &&
        box.bottom <= innerHeight
      ) {
        select(row);
        return;
      }
      const center = box.top + box.height / 2;
      target ??= years.length
        ? Math.max(80, covered + 72)
        : dateLine(center, top, covered, maxTop);
      const delta = Math.abs(center - target);
      if (selected === row) currentDistance = delta;
      if ((end && years.length) || delta < distance) {
        nearest = row;
        distance = delta;
      }
    }
    if (nearest && (end || top <= 1 || currentDistance > distance + 12)) select(nearest);
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(follow);
  };
  for (const row of rows) {
    const choose = () => {
      manualTop = window.scrollY;
      select(row);
    };
    row.addEventListener('reading-restored', choose);
    row.addEventListener('focus', choose);
    row.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'mouse') choose();
    });
    row.addEventListener('click', choose);
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('pageshow', schedule);
  window.addEventListener('resize', schedule);
  media.addEventListener('change', schedule);
  follow();
}

// Only an ordinary navigation to the chosen article may share its date.
// Time on a year or count page belongs to the row, never to the large number.
function installDateTransition() {
  if (!('onpageswap' in window)) return;
  let pending: HTMLAnchorElement | null = null;
  document.addEventListener('click', (event) => {
    pending = null;
    if (
      event.defaultPrevented ||
      event.button ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey ||
      !(event.target instanceof Element)
    )
      return;
    pending = event.target.closest<HTMLAnchorElement>('.post-index a[data-number-date]');
  });
  window.addEventListener('pageswap', ({ viewTransition, activation }) => {
    const row = pending;
    pending = null;
    if (!viewTransition) return;
    // Cancellation rejects ready (also when a second navigation interrupts the first).
    // There is no animation to start when the browser stays on the native path.
    void viewTransition.ready.catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === 'AbortError')) throw error;
    });
    if (
      !row ||
      activation?.navigationType !== 'push' ||
      activation.entry.url !== row.href ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      viewTransition.skipTransition();
      return;
    }
    const visible = (element: Element) => {
      const r = element.getBoundingClientRect();
      return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight;
    };
    const cover = document.querySelectorAll<SVGSVGElement>('[data-poster="date"] svg[data-number]');
    const poster = row.hasAttribute('data-selected') && Array.from(cover).find(visible);
    const source = poster || row.querySelector('time');
    if (!source || !visible(source)) {
      viewTransition.skipTransition();
      return;
    }
    source.style.viewTransitionName = 'reading-date';
    const clear = () => source.style.removeProperty('view-transition-name');
    viewTransition.finished.then(clear, clear);
  });
}

/** Counts may grow past two places. Never use a fixed-size lookup table. */
export function displayCount(container: HTMLElement, value: number) {
  const svg = container.querySelector('svg')!;
  const code = formatCount(value);
  const { figures, box } = figureForm(code, 'count');
  svg.setAttribute('viewBox', '0 0 ' + box);
  svg.querySelectorAll('g').forEach((group) => group.remove());
  const ns = 'http://www.w3.org/2000/svg';
  for (const { digit, x, blue } of figures) {
    const group = document.createElementNS(ns, 'g');
    group.setAttribute('transform', 'translate(' + x + ' 0)');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', editionFigures[digit]);
    path.setAttribute('fill-rule', 'evenodd');
    path.setAttribute('fill', blue ? '#203bc0' : '#1b1a20');
    path.dataset.digit = String(digit);
    group.append(path);
    svg.insertBefore(group, svg.lastElementChild);
  }
  container.querySelector('[data-count-text]')!.textContent = String(value);
}
