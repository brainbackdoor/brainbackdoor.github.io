import { it, expect } from 'vitest';
import { searchExcerpt } from './search-excerpt';

it('uses the first body location and stops at the sentence boundary', () => {
  const content = 'TCP 성능. 책을 읽었다. TCP 동작과 TCP의 특성이다. 다른 문장.';
  const words = searchExcerpt(content, 'TCP 성능', [0, 4, 6], 'tcp');
  expect(words.map((w) => w.text).join('')).toBe('TCP 동작과 TCP의 특성이다.');
  expect(words.filter((w) => w.match).map((w) => w.text)).toEqual(['TCP', 'TCP']);
});
it('drops a title-only match or unavailable index offsets', () => {
  expect(searchExcerpt('봄날 후기. 본문', '봄날 후기', [0, 1, 9, -1], '봄날')).toEqual([]);
  expect(searchExcerpt('봄날 후기', '봄날 후기', [], '봄날')).toEqual([]);
});
it('keeps offsets, inert text and bounded context even for a long token', () => {
  const content = ['<img>', '&', 'before', 't'.repeat(400), 'after'].join(' ');
  const words = searchExcerpt(content, '다른 글', [0, 3], '<img> ttt');
  expect(words[0]).toEqual({ text: '<img>', match: true });
  expect(words.map((w) => w.text).join('').length).toBeLessThan(170);
  expect(words.some((w) => w.match && w.text.startsWith('ttt'))).toBe(true);
});

it('never highlights fuzzy tokens or concatenates text into markup', () => {
  expect(searchExcerpt('docker -q', 'docker', [1], 'qzwtivl')).toEqual([]);
  expect(searchExcerpt('기록 HTTP/TCP의', '기록', [1], 'TCP').map((x) => x.text)).toEqual([
    'HTTP/',
    'TCP',
    '의',
  ]);
});
