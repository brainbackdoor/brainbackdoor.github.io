const letters = (s: string) => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** Compare only the opening prose of migrated MDX. Components may render their
 * own introduction, so never look through them to suppress a description. */
export function repeatsOpening(description: string, body: string): boolean {
  const intro = letters(description);
  if (!intro) return false;
  const opening = body
    .replace(/^import\s+.*?;?\s*$/gm, '')
    .split(/<[A-Z]|^#{1,6}\s|^`{3}/m, 1)[0]
    .replace(/<\/?[a-z][^>]*>/g, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/&(?:#[0-9]+|#x[0-9a-f]+|[a-z]+);/gi, '');
  return letters(opening).startsWith(intro);
}
