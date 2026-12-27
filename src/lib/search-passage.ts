/** A bounded, plain-text cue travels with an excerpt, never an HTML selector.
 * Pagefind may include words from neighbouring blocks. Prefer the sentence
 * containing the match and trim the ellipses added by the search view. */
export function passageHint(parts: { text: string; match: boolean }[]) {
  const first = parts.findIndex(part => part.match);
  if (first < 0) return '';
  const before = parts.slice(0, first).map(p => p.text).join('').replace(/^…\s*/, '');
  const after = parts.slice(first).map(p => p.text).join('').replace(/\s*…$/, '');
  return (Array.from(before).slice(-32).join('') + Array.from(after).slice(0, 64).join('')).trim();
}

export function locatePassage(blocks: string[], hint: string) {
  const needle = hint.replace(/\s+/gu, '');
  if (!needle || hint.length > 192) return;
  let location: { block: number; start: number; end: number } | undefined;
  for (const [block, text] of blocks.entries()) {
    const compact = text.replace(/\s+/gu, '');
    const start = compact.indexOf(needle);
    if (start < 0) continue;
    if (location || compact.lastIndexOf(needle) !== start) return;
    // DOM Range offsets are UTF-16 positions in the unmodified source.
    const offsets = Array.from(text.matchAll(/\S/g), match => match.index);
    location = { block, start: offsets[start], end: offsets[start + needle.length - 1] + 1 };
  }
  if (location && 'Segmenter' in Intl) {
    const sentences = new Intl.Segmenter('ko', { granularity: 'sentence' });
    const sentence = sentences.segment(blocks[location.block]).containing(location.start);
    if (sentence && sentence.segment.length <= 240) {
      const end = sentence.index + sentence.segment.trimEnd().length;
      if (end >= location.end) return { block: location.block, start: sentence.index, end };
    }
  }
  return location;
}
