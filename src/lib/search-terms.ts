import type { SearchHit } from './search-excerpt';

// Each group is an explicit vocabulary entry, never a global whitespace rewrite.
const terms = [
  ['spring boot', 'springboot', '스프링 부트', '스프링부트'],
  ['tomcat', '톰캣'],
];

export function searchForms(input: string) {
  const query = input.normalize('NFC').trim().replace(/\s+/gu, ' ');
  const key = query.toLowerCase();
  const group = terms.find(forms => forms.includes(key));
  if (!group) return [query];
  const priority = (form: string) => form === key ? 0
    : form.replaceAll(' ', '') === key.replaceAll(' ', '') ? 1 : 2;
  return [...group].sort((a, b) => priority(a) - priority(b));
}

/** Check indexed positions, not isolated tokens elsewhere in the same document.
 * Hangul particles can follow a term, but a longer identifier isn't a phrase. */
function phraseLocations(hit: SearchHit, phrase: string) {
  const words = hit.content.trim().toLowerCase().split(/\s+/u);
  const size = phrase.split(' ').length;
  const positions = new Set<number>();
  for (const start of hit.locations) {
    const text = words.slice(start, start + size).join(' ');
    const at = text.indexOf(phrase);
    if (at < 0 || /[\p{L}\d_]/u.test(text.charAt(at - 1))
      || /[a-z\d_]/u.test(text.charAt(at + phrase.length))) continue;
    for (let i = 0; i < size; i++) positions.add(start + i);
  }
  return [...positions];
}

/** Input groups are ordered by spelling preference. Within each keep Pagefind rank.
 * Only the submitted search may contribute partial matches. */
export function rankHits(groups: { query: string; hits: SearchHit[] }[]): SearchHit[] {
  if (groups.length === 1 && !groups[0].query.includes(' ')) return groups[0].hits;
  const ordered = new Map<string, SearchHit>();
  for (const { query, hits } of groups) {
    for (const hit of hits) {
      if (ordered.has(hit.url)) continue;
      const locations = phraseLocations(hit, query.toLowerCase());
      if (locations.length) {
        ordered.set(hit.url, groups.length === 1 ? hit : { ...hit, locations, matchedQuery: query });
      }
    }
  }
  for (const hit of groups[0]?.hits ?? []) {
    if (!ordered.has(hit.url)) ordered.set(hit.url, hit);
  }
  return [...ordered.values()];
}
