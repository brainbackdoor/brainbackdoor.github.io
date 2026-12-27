const compact = (text: string) => text.replace(/\s+/gu, '');

/** Carry a bounded plain-text cue and its matched position, never a selector. */
export function passageHint(parts: { text: string; match: boolean }[]) {
  const first = parts.findIndex(part => part.match);
  if (first < 0) return;
  const before = parts.slice(0, first).map(p => p.text).join('').replace(/^…\s*/, '');
  const after = parts.slice(first).map(p => p.text).join('').replace(/\s*…$/, '');
  const prefix = Array.from(before).slice(-32).join('');
  return {
    text: (prefix + Array.from(after).slice(0, 64).join('')).trim(),
    at: compact(prefix).length,
  };
}

export function locatePassage(blocks: string[], hint: string, at = 0) {
  if (hint.length > 192 || !Number.isSafeInteger(at) || at < 0) return;
  const compactBlocks = blocks.map(compact);
  const article = compactBlocks.join('');
  let needle = compact(hint);
  // Pagefind joins neighbouring blocks and adds punctuation to headings.
  if (!article.includes(needle)) needle = needle.replace(/\.$/u, '');
  const index = article.indexOf(needle);
  if (at >= needle.length || index < 0 || article.lastIndexOf(needle) !== index) return;

  let offset = 0;
  for (const [block, text] of compactBlocks.entries()) {
    const local = index - offset;
    offset += text.length;
    if (local + at >= text.length) continue;
    // DOM Range offsets count UTF-16 positions in the unmodified source.
    const offsets = Array.from(blocks[block].matchAll(/\S/g), match => match.index);
    const focus = offsets[local + at];
    if ('Segmenter' in Intl) {
      const sentences = new Intl.Segmenter('ko', { granularity: 'sentence' });
      const sentence = sentences.segment(blocks[block]).containing(focus);
      if (sentence && sentence.segment.length <= 240) {
        return { block, focus, start: sentence.index, end: sentence.index + sentence.segment.trimEnd().length };
      }
    }
    const start = offsets[Math.max(0, local)];
    const end = offsets[Math.min(local + needle.length, text.length) - 1] + 1;
    return { block, focus, start, end };
  }
}
