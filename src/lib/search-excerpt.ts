export interface SearchHit {
  url: string;
  content: string;
  locations: number[];
  meta?: { title?: string };
}

const endsSentence = (word: string) => /[.!?。！？]["'”’)]?$/u.test(word);

/** Pagefind offsets count whitespace-delimited words, including the heading.
 * Return plain text only. A title-only hit already has its title in the list. */
export function searchExcerpt(content: string, title: string, locations: number[], query: string) {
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
  const matches = new Map<number, { index: number; length: number }>();
  for (const i of locations) {
    if (!Number.isInteger(i) || i < start || i >= words.length) continue;
    const lower = words[i].toLowerCase();
    const term = terms.find((t) => lower.includes(t));
    if (term) matches.set(i, { index: lower.indexOf(term), length: term.length });
  }
  const hit = words.findIndex((_, i) => matches.has(i));
  if (hit < 0) return [];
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
