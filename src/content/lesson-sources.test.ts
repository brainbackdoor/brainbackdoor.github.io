import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const sources = [
  ['7b4ef2a7-32e3-4b8e-b243-ec88a5e38708', 'D03', '인덱스 열 순서 비교'],
  ['7b4ef2a7-32e3-4b8e-b243-ec88a5e38708', 'D06', '인덱스를 통한 조인'],
  ['80dbc9d7-ba32-4220-9b39-b536172264f2', 'W01', '브라우저 성능 측정 화면'],
  ['80dbc9d7-ba32-4220-9b39-b536172264f2', 'W03', '캐시 응답 헤더'],
  ['dfe2e77f-066e-46e9-a575-ed1e65157321', 'A07', '모듈과 데이터베이스 연결'],
  ['dfe2e77f-066e-46e9-a575-ed1e65157321', 'O06', 'Smoke·Load·Stress 부하 패턴'],
  ['1824fb4e-415b-4a61-8ec4-76e5102ee32f', 'A01', 'VPC와 서브넷 배치'],
];

it.each(sources)('%s의 %s 원본은 주제와 해당 도해의 이미지로 연결된다', (slug, id, title) => {
  const mdx = readFileSync('src/content/posts/ko/' + slug + '.mdx', 'utf8');
  const block = mdx.split('figureId="' + id + '"')[1].split('</details>')[0];
  const source = block.match(/sourceBlockId="([^"]+)"/)?.[1];
  expect(block).toContain('<details className="figure-source">');
  expect(block).toContain('<summary data-pagefind-ignore="">' + title + ' 원본</summary>');
  expect(block).toContain('/content/' + slug + '/' + source + '.');
});
