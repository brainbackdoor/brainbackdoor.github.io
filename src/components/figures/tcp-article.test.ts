import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const performanceArticle = readFileSync('src/content/posts/ko/02773af9-5c93-43b5-89b4-bbab94536195.mdx', 'utf8');

it('keeps the zoomable capture and transcribes only its four highlighted rows in order', () => {
  const block = performanceArticle.match(/<figure id="797687ae-[^"]+"[^>]*>(.*?)<\/figure>\s*<table[^>]*>(.*?)<\/table>/s);
  expect(block, 'packet capture immediately followed by the excerpt').toBeTruthy();
  const [, capture, table] = block!;
  expect(capture).toMatch(/<img [^>]*797687ae-[^>]*data-zoom/);
  expect(table).toMatch(/<caption>[^<]*캡처[^<]*<\/caption>/);
  expect([...table.matchAll(/<th scope="col">([^<]+)<\/th>/g)].map(m => m[1])).toEqual(['사례', 'No.', 'Time']);
  const rows = [...table.matchAll(/<tr>\s*<th scope="row">([^<]+)<\/th>\s*<td>([^<]+)<\/td>\s*<td>([^<]+)<\/td>\s*<\/tr>/g)];
  expect(rows.map(m => m.slice(1))).toEqual([
    ['유선 지연', '2', '0.878530'],
    ['유선 지연', '5', '1.155228'],
    ['클라 지연', '4', '1.345023'],
    ['서버 통신', '6', '0.982983'],
  ]);
});
