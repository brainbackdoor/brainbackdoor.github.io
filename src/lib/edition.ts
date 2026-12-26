import { formatShortDate } from './date';

export const publicationCode = (day: Date) => formatShortDate(day).replace('.', '');

// B 원안의 100 × 108 숫자 원도. 각 획의 구멍은 evenodd 규칙으로 비운다.
export const editionFigures = [
  'M51 1C81 1 100 23 100 54S80 107 50 107S0 85 0 54S21 1 51 1Z M64 22Q56 19 44 48T36 86Q44 89 56 59T64 22Z',
  'M4 38L59 2H82V83H99V105H4V83H33V38Z',
  'M0 45C0 12 24 1 53 1C83 1 99 15 99 38C99 56 90 64 57 75H99V105H1V81L41 47C56 34 54 21 45 21C38 21 34 30 34 45Z',
  'M3 2H95V19L65 40C89 41 100 51 100 71C100 94 78 107 49 107C19 107 1 93 1 70H38C38 79 43 84 50 84C58 84 63 78 63 71Q63 58 32 59V47L57 31H3Z',
  'M1 65L52 2H86V61H100V86H86V105H48V86H1Z M22 61H48V27Z',
  'M8 2H96V29H33V43C42 38 50 36 60 36C82 36 99 46 99 70C99 95 78 107 51 107C23 107 1 96 1 72H37Q38 84 49 84C57 84 62 79 62 71Q62 57 47 57Q40 57 35 63H3Z',
  'M36 2H91L55 37C80 30 100 45 100 69C100 93 78 107 49 107C19 107 0 92 0 68Q0 52 14 33Z M49 54A13 14 0 1 0 49.1 54Z',
  'M0 2H99V20L58 105H12L59 34H0Z',
  'M50 1C80 1 95 12 95 29C95 39 90 47 76 50C94 53 100 62 100 76C100 95 81 107 50 107S0 95 0 76C0 62 6 53 24 50C10 47 5 39 5 29C5 12 20 1 50 1Z M50 18A10 11 0 1 0 50.1 18Z M50 61A12 12 0 1 0 50.1 61Z',
  'M64 106H9L45 71C20 78 0 63 0 39C0 15 22 1 51 1C81 1 100 16 100 40Q100 56 86 75Z M51 26A13 14 0 1 0 51.1 26Z',
];

export type FigureShape = 'square' | 'year' | 'date' | 'count' | 'step';

export function figureForm(code: string, shape: FigureShape) {
  const fixed = shape === 'square' || shape === 'date' || shape === 'year';
  const valid = (fixed ? /^[0-9]{4}$/ : /^[0-9]+$/).test(code);
  const figures = [...(valid ? code : '')].map((c, i) => {
    const x = shape === 'square' ? (i % 2) * 107 : shape === 'date' ? [0, 102, 244, 346][i] : i * 104;
    const y = shape === 'square' && i >= 2 ? 116 : 0;
    const blue = shape === 'step' ? i % 2 === 1 : fixed ? i === 0 || i === 3 : i % 2 === 0;
    return { digit: Number(c), x, y, blue };
  });
  const box =
    shape === 'square'
      ? '208 226'
      : shape === 'date'
        ? '448 111'
        : Math.max(1, figures.length) * 104 +
          (shape === 'count' ? 8 : 0) +
          ' ' +
          (shape === 'count' ? 116 : 110);
  return { figures, box };
}

export function formatCount(count: number) {
  return String(count).padStart(2, '0');
}
