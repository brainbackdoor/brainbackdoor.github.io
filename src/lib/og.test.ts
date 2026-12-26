import { expect, it } from 'vitest';
import { cardArt, cardPath } from './og';

it('같은 날의 두 글과 언어별 경로가 서로 겹치지 않는다', () => {
  const paths = ['/', '/posts/', '/posts/a/', '/posts/b', '/en/posts/a/'].map(path => cardPath(path));
  expect(new Set(paths).size).toBe(paths.length);
  expect(cardPath('/posts/a/')).toBe(cardPath('/posts/a'));
  expect(cardPath('/posts/a/', true)).toBe('/og/default.png');
});

it('저널 날짜를 그대로 쓰고 일반 지면에는 날짜와 닉네임을 만들지 않는다', () => {
  const art = cardArt('서버 구성하기', new Date('2024-01-01T00:20:00+09:00'));
  expect(art).toMatchObject({ title: '서버 구성하기', code: '1231', year: '2023' });
  expect(cardArt('교육')).toEqual({ title: '교육' });
});
