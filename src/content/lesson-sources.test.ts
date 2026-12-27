import { readFileSync, readdirSync } from 'node:fs';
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

it('펼치기 전에 원본의 주제를 구분할 수 있고 도해의 기준 이미지가 유지된다', () => {
  const base = 'src/content/posts/ko/';
  const connected = new Set<string>();
  for (const file of readdirSync(base).filter(name => name.endsWith('.mdx'))) {
    const mdx = readFileSync(base + file, 'utf8');
    const labels = new Set<string>();
    for (const [, id, source, contents] of mdx.matchAll(/<LessonFigure figureId="([^"]+)" sourceBlockId="([^"]+)"[^>]*>\s*<details className="figure-source">([\s\S]*?)<\/details>/g)) {
      const label = contents.match(/<summary data-pagefind-ignore="">([^<]+)<\/summary>/)?.[1];
      expect(label, file + ' ' + id).toMatch(/^.+ 원본$/);
      expect(labels.has(label!), file + ' ' + label).toBe(false);
      expect(contents, file + ' ' + id).toContain('/' + source + '.');
      labels.add(label!);
      connected.add(id);
    }
  }
  expect([...connected]).toEqual(expect.arrayContaining([
    'W06', 'T07', 'C08', 'C01', 'C02', 'C03', 'C05', 'S01', 'E01', 'N01',
    'C10', 'N10', 'E04', 'E03', 'S02', 'S04', 'S05', 'S03', 'T02', 'T06',
    'E05', 'N04', 'N03', 'N07', 'N05', 'N06', 'N08',
  ]));
});

it.each([
  ['springcamp-2026', ['38190d37-083f-800e-8665-d1ebab240326.webp']],
  ['f67aa01c-218b-4ada-8dcd-82ab9cce4b9c', [
    'd2dd25e5-3f94-4e63-af30-4f4741f5236c.png',
    '01f88f94-f07f-4443-8711-498b6de58873.png',
  ]],
] as const)('%s에서 JVM 표와 IntelliJ 설정만 원본 크기로 연다', (slug, images) => {
  const mdx = readFileSync('src/content/posts/ko/' + slug + '.mdx', 'utf8');
  const zoom = [...mdx.matchAll(/<img [^>]*src="[^"]+\/([^/"]+)"[^>]*data-zoom/g)];
  expect(zoom.map(match => match[1])).toEqual(images);
});

it('TCP 오류복구의 패킷 캡처와 도해를 열기 전에 구분한다', () => {
  const mdx = readFileSync('src/content/posts/ko/tcp-error-recovery.mdx', 'utf8');
  const labels = [...mdx.matchAll(/<summary data-pagefind-ignore="">([^<]+)<\/summary>/g)].map(m => m[1]);
  expect(new Set(labels).size).toBe(9);
  expect(labels).toEqual(expect.arrayContaining([
    expect.stringMatching(/윈도우 갱신/), expect.stringMatching(/재전송 간격/), expect.stringMatching(/혼잡 윈도우 증가/),
  ]));
});
