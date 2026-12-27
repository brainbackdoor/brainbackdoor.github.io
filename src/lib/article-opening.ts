const letters = (s: string) => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

function plainText(prose: string) {
  return letters(prose
    .replace(/<\/?[a-z][^>]*>/g, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/&(?:#[0-9]+|#x[0-9a-f]+|[a-z]+);/gi, ''));
}

/** 자동 판정은 첫 절·코드·컴포넌트 전에 멈춘다. 도입 자료 뒤에 있는
 * 문단은 작성자가 별도로 확인한 글에서만 살피고, 원고가 바뀌면 다시 표시한다. */
export function repeatsOpening(
  description: string,
  body: string,
  { descriptionInBody = false }: { descriptionInBody?: boolean } = {},
): boolean {
  const intro = letters(description);
  if (!intro) return false;
  const prose = body.replace(/^import\s+.*?;?\s*$/gm, '');
  const opening = prose.split(/<[A-Z]|^#{1,6}\s|^```/m, 1)[0];
  if (plainText(opening).startsWith(intro)) return true;
  if (!descriptionInBody) return false;

  // 기존 자료의 링크나 캡션, 코드 예시를 산문으로 오인하지 않는다.
  const paragraphs = prose.replace(/^```[^\n]*\n[\s\S]*?^```\s*$/gm, '')
    .replace(/<(figure|details|pre)\b[^>]*>[\s\S]*?<\/\1>/g, '');
  return paragraphs.split(/\n\s*\n/).some(block => plainText(block).startsWith(intro));
}
