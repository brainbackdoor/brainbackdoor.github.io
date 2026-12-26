import { editionFigures, figureForm, formatCount } from "../lib/edition";

/** The links own the date. Only changed paths in the decorative print move. */
export function installEdition() {
  const target = document.querySelector<HTMLElement>("[data-poster]");
  if (!target) return;
  const poster = target;
  const years = document.querySelectorAll<HTMLAnchorElement>("[data-years] a");
  const rows = Array.from(
    document.querySelectorAll<HTMLAnchorElement>(
      ".post-index a[data-number-date]",
    ),
  );
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  let selected: HTMLAnchorElement | undefined;
  let frame = 0;

  function select(row: HTMLAnchorElement) {
    if (selected === row) return;
    const initial = !selected;
    selected?.removeAttribute("data-selected");
    selected = row;
    selected.setAttribute("data-selected", "");
    const code =
      poster.dataset.poster === "date"
        ? row.dataset.numberDate
        : row.dataset.numberYear;
    if (!code) return;
    for (const link of years) {
      if (link.hash === "#year-" + code)
        link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
    for (const printed of poster.querySelectorAll("svg[data-number]")) {
      printed
        .querySelectorAll<SVGPathElement>("[data-digit]")
        .forEach((path, i) => {
          const digit = code[i];
          if (path.dataset.digit === digit) return;
          path.dataset.digit = digit;
          path.setAttribute("d", editionFigures[Number(digit)]);
          path.getAnimations?.().forEach((animation) => animation.cancel());
          if (!initial && !media.matches && printed.getClientRects().length) {
            path.animate?.(
              [
                {
                  transform:
                    "translateY(" + (i % 2 ? -9 : 9) + "px) skewX(-10deg)",
                  opacity: 0.55,
                },
                { transform: "none", opacity: 1 },
              ],
              { duration: 220, easing: "cubic-bezier(.15,.71,.22,1)" },
            );
          }
        });
    }
  }

  function follow() {
    frame = 0;
    const top = window.scrollY;
    const pinned = poster.closest<HTMLElement>(".index-margin");
    const covered =
      pinned &&
      getComputedStyle(pinned).position === "sticky" &&
      innerWidth <= 760
        ? pinned.offsetHeight
        : 0;
    const target =
      top <= 1
        ? 0
        : years.length
          ? Math.max(80, covered + 60)
          : Math.max(covered + 25, innerHeight * 0.3);
    const end =
      top > 1 && top + innerHeight >= document.documentElement.scrollHeight - 2;
    let nearest: HTMLAnchorElement | undefined;
    let distance = Infinity;
    for (const row of rows) {
      const box = row.getBoundingClientRect();
      if (box.height === 0) continue;
      const delta = Math.abs(box.top + box.height / 2 - target);
      if (
        document.activeElement === row &&
        row.matches(":focus-visible") &&
        box.top >= covered &&
        box.bottom <= innerHeight
      ) {
        nearest = row;
        break;
      }
      if (end || delta < distance) {
        nearest = row;
        distance = delta;
      }
    }
    if (nearest) select(nearest);
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(follow);
  };
  for (const row of rows) {
    const choose = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      select(row);
    };
    row.addEventListener("focus", choose);
    row.addEventListener("pointermove", (event) => {
      if (event.pointerType === "mouse") choose();
    });
    row.addEventListener("click", choose);
  }
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("pageshow", schedule);
  window.addEventListener("resize", schedule);
  follow();
}

/** Counts may grow past two places. Never use a fixed-size lookup table. */
export function displayCount(container: HTMLElement, value: number) {
  const svg = container.querySelector("svg")!;
  const code = formatCount(value);
  const { figures, box } = figureForm(code, "count");
  svg.setAttribute("viewBox", "0 0 " + box);
  svg.querySelectorAll("g").forEach((group) => group.remove());
  const ns = "http://www.w3.org/2000/svg";
  for (const { digit, x, blue } of figures) {
    const group = document.createElementNS(ns, "g");
    group.setAttribute("transform", "translate(" + x + " 0)");
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", editionFigures[digit]);
    path.setAttribute("fill-rule", "evenodd");
    path.setAttribute("fill", blue ? "#203bc0" : "#1b1a20");
    path.dataset.digit = String(digit);
    group.append(path);
    svg.insertBefore(group, svg.lastElementChild);
  }
  container.querySelector("[data-count-text]")!.textContent = String(value);
}
