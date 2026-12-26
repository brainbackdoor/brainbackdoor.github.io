import { expect, it } from 'vitest';
import { repeatsOpening } from './article-opening';

it('ignores an opening photo, markup and decorative punctuation but keeps the prose', () => {
  const body = 'import Figure from "./Figure";\n' +
    '<figure><img src="/book.jpg" alt="교재" /></figure>\n' +
    '<blockquote>📌 <p>이 <a href="/tcp/">TCP</a>&nbsp;글입니다&#46; 다음 문장.</p></blockquote>';
  expect(repeatsOpening('이 TCP 글입니다.', body)).toBe(true);
  expect(repeatsOpening('이 TCP 글입니다. 다른 문장.', body)).toBe(false);
  expect(repeatsOpening('다음 문장.', body)).toBe(false);
  expect(repeatsOpening('…', body)).toBe(false);
});

it('does not erase an introduction on the far side of a heading, caption or component', () => {
  for (const lead of ['## 첫 장', '<figcaption>사진</figcaption>', '<Demo client:visible />']) {
    expect(repeatsOpening('봄이 온다.', lead + '\n<p>봄이 온다.</p>')).toBe(false);
  }
  expect(repeatsOpening('봄이 온다.', '봄이 [온다](/spring/).')).toBe(true);
});
