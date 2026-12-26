/**
 * 날짜 표기의 단일 출처.
 *
 * 프런트매터의 `2024-01-01`은 UTC 자정 Date가 된다. 로컬 게터로 읽으면 빌드하는
 * 기계의 타임존에 따라 하루가 밀리고, 1월 1일 글은 연도까지 밀려 아카이브의
 * 연도 묶음이 달라진다. UTC를 기준으로 고정해 어디서 빌드하든 같은 값이 나오게 한다.
 */
const pad = (n: number) => String(n).padStart(2, '0');

export function getYear(d: Date): string {
  return String(d.getUTCFullYear());
}

export function formatShortDate(d: Date): string {
  return `${pad(d.getUTCMonth() + 1)}.${pad(d.getUTCDate())}`;
}

export function formatDate(d: Date): string {
  return `${getYear(d)}.${formatShortDate(d)}`;
}

export type DateSource = 'published' | 'created';

/**
 * 원문에 발행일이 없어 생성일을 쓴 글도 그 날짜를 발행일로 보여준다(2026-11-26 결정).
 * `dateSource`는 날짜의 근거 기록으로만 남고 지면에는 따로 표시하지 않는다.
 * 호출부를 바꾸지 않도록 인자와 반환 모양은 그대로 둔다.
 */
export function postDate(d: Date, _source?: DateSource, _lang = 'ko', short = false) {
  return {
    dateTime: d.toISOString(),
    text: short ? formatShortDate(d) : formatDate(d),
    title: undefined as string | undefined,
    ariaLabel: undefined as string | undefined,
  };
}
