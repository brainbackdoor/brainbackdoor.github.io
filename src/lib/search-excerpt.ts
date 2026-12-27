export interface SearchHit {
  url: string;
  content: string;
  locations: number[];
  meta?: { title?: string };
  matchedQuery?: string;
}

const endsSentence = (word: string) => /[.!?。！？]["'”’)]?$/u.test(word);

/** Pagefind offsets count whitespace-delimited words, including the heading.
 * Return plain text only. A title-only hit already has its title in the list. */
function candidates(content: string, title: string, locations: number[], query: string) {
  const normalized = content.trim().replace(/\s+/gu, ' ');
  const words = normalized.split(' ');
  const heading = title.trim().replace(/\s+/gu, ' ');
  const start = heading && normalized.startsWith(heading) ? heading.split(' ').length : 0;
  const terms = query
    .trim()
    .toLowerCase()
    .split(/\s+/u)
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  const matches = new Map<number, Match>();
  for (const i of locations) {
    if (!Number.isInteger(i) || i < start || i >= words.length) continue;
    const lower = words[i].toLowerCase();
    const term = terms.find((t) => lower.includes(t));
    if (term) matches.set(i, { index: lower.indexOf(term), length: term.length, term });
  }
  const options = [...matches.keys()].sort((a, b) => a - b).map(hit => {
    const { left, right } = context(words, start, hit);
    const distinct = new Set<string>();
    let span = 0;
    for (let i = hit; i <= right; i++) {
      const term = matches.get(i)?.term;
      if (term && !distinct.has(term)) {
        distinct.add(term);
        span = i - hit;
      }
    }
    return {
      key: words.slice(left, right + 1).join(' ').toLowerCase(),
      coverage: distinct.size,
      span,
      render: () => highlight(words, matches, start, left, right),
    };
  });
  return options.sort((a, b) => b.coverage - a.coverage || a.span - b.span);
}

interface Match { index: number; length: number; term: string }

function context(words: string[], start: number, hit: number) {
  let left = hit,
    right = hit;
  let length = Math.min(words[hit].length, 72);
  while (
    left > start &&
    left > hit - 6 &&
    !endsSentence(words[left - 1]) &&
    length + words[left - 1].length < 90
  ) {
    length += words[--left].length + 1;
  }
  while (
    right < words.length - 1 &&
    right < hit + 13 &&
    !endsSentence(words[right]) &&
    length + Math.min(72, words[right + 1].length) < 145
  ) {
    length += Math.min(72, words[++right].length) + 1;
  }
  return { left, right };
}

function highlight(
  words: string[], matches: Map<number, Match>, start: number, left: number, right: number,
) {
  const result: { text: string; match: boolean }[] = [];
  function append(text: string, match = false) {
    if (text) result.push({ text, match });
  }
  if (left > start && !endsSentence(words[left - 1])) append('… ');
  for (let i = left; i <= right; i++) {
    if (i > left) append(' ');
    const word = words[i],
      match = matches.get(i);
    if (!match) {
      append(word.length > 72 ? Array.from(word).slice(0, 71).join('') + '…' : word);
      continue;
    }
    const before = Array.from(word.slice(0, match.index));
    const literal = Array.from(word.slice(match.index, match.index + match.length));
    const after = Array.from(word.slice(match.index + match.length));
    const pad = Math.max(0, Math.floor((72 - literal.length) / 2));
    append(
      (before.length > pad ? '…' : '') + before.slice(Math.max(0, before.length - pad)).join(''),
    );
    append(literal.slice(0, 72).join(''), true);
    append(after.slice(0, pad).join('') + (after.length > pad || literal.length > 72 ? '…' : ''));
  }
  if (right < words.length - 1 && !endsSentence(words[right])) append(' …');
  return result;
}

export function searchExcerpt(content: string, title: string, locations: number[], query: string) {
  return candidates(content, title, locations, query)[0]?.render() ?? [];
}

/** Prefer a passage particular to this article. Never reorder the results. */
export function searchExcerpts(hits: SearchHit[], query: string) {
  const groups = hits.map(hit => candidates(hit.content, hit.meta?.title ?? '', hit.locations, hit.matchedQuery ?? query));
  const seen = new Set<string>();
  const shared = new Set<string>();
  for (const group of groups) {
    for (const key of new Set(group.map(option => option.key))) {
      if (seen.has(key)) shared.add(key);
      seen.add(key);
    }
  }

  const used = new Set<string>();
  return groups.map(group => {
    const best = group.find(option => !shared.has(option.key))
      ?? group.find(option => !used.has(option.key));
    if (!best) return [];
    used.add(best.key);
    return best.render();
  });
}
