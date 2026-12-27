import { it, expect } from 'vitest';
import { passageHint, locatePassage } from './search-passage';
import { searchExcerpt, searchExcerpts } from './search-excerpt';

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

it('prefers nearby distinct terms in the same sentence over isolated initial matches', () => {
  const content = 'TCP 기본. TCP 연결과 전송 속도 성능. TCP 성능을 살핀다.';
  const result = searchExcerpt(content, '', [0, 2, 6, 7, 8], 'TCP 성능');
  expect(result.map(w => w.text).join('')).toBe('TCP 성능을 살핀다.');
  expect(result.filter(w => w.match).map(w => w.text)).toEqual(['TCP', '성능']);
});

it('distinguishes articles with the same preamble, preserving order and avoiding repeats', () => {
  const hits = ['TCP 성능 설명.', 'TCP 복구.', 'TCP 연결.', '', ''].map((text, i) => ({
    url: '/posts/' + i, content: '웹 성능 책입니다. ' + text, locations: [1, 3, 4],
  }));
  const snippets = searchExcerpts(hits, 'TCP 성능').map(parts => parts.map(p => p.text).join(''));
  expect(snippets).toEqual(['TCP 성능 설명.', 'TCP 복구.', 'TCP 연결.', '웹 성능 책입니다.', '']);
});


it('uses the excerpt text near the highlighted word without the truncation marks', () => {
  const hint = passageHint([
    { text: '… 앞 문장 ', match: false }, { text: 'TCP', match: true },
    { text: ' 성능을 살핀다. …', match: false },
  ]);
  expect(hint).toEqual({ text: '앞 문장 TCP 성능을 살핀다.', at: 3 });
  expect(locatePassage(['TCP', '앞 문장\nTCP 성능을 살핀다. 다른 글'], hint!.text, hint!.at))
    .toEqual({ block: 1, focus: 5, start: 5, end: '앞 문장\nTCP 성능을 살핀다.'.length });
  expect(passageHint([{ text: '제목', match: false }])).toBeUndefined();
});

it('does not guess a destination for repeated or missing text', () => {
  expect(locatePassage(['TCP TCP'], 'TCP')).toBeUndefined();
  expect(locatePassage(['TCP의', 'TCP는'], 'TCP')).toBeUndefined();
  expect(locatePassage(['다른 말'], 'TCP')).toBeUndefined();
  expect(locatePassage(['TCP'], '')).toBeUndefined();
});
it('keeps the whole Korean sentence on arrival even when a snippet ends mid-word', () => {
  const sentence = '변수 innodb_buffer_pool_size의 설정을 확인합니다.';
  const block = '첫 문장. ' + sentence + ' 다음 문장.';
  const hit = locatePassage([block], 'innodb_buffer_pool_size의 설정을 확');
  expect(block.slice(hit?.start, hit?.end)).toBe(sentence);
});

it('finds a term in a heading when Pagefind added the final punctuation', () => {
  expect(locatePassage(['3. Tomcat 개선하기'], 'Tomcat 개선하기.'))
    .toEqual({ block: 0, start: 3, end: 14, focus: 3 });
});

it('uses the exact matched token when the excerpt runs across code and prose', () => {
  const blocks = ['-jar [app] &', 'tomcat 구동 시 블로킹 이슈'];
  const hint = '[app] & tomcat 구동 시 블로킹 이슈.';
  const hit = locatePassage(blocks, hint, 6);
  expect(hit).toEqual({ block: 1, start: 0, end: blocks[1].length, focus: 0 });
  expect(locatePassage(blocks, hint, -1)).toBeUndefined();
  expect(locatePassage(blocks, hint, 80)).toBeUndefined();
});
