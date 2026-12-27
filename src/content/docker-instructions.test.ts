import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const article = readFileSync('src/content/posts/ko/9fcd92ce-d741-48a9-a0f5-4951c8400bd7.mdx', 'utf8');

it('도커의 네 지시어 설명에서 이미지 빌드와 컨테이너 시작을 구별한다', () => {
  const pairs = [...article.matchAll(/<dt><code>(\w+)<\/code><\/dt>\s*<dd>(.*?)<\/dd>/gs)];
  expect(pairs.map(([, name]) => name)).toEqual(['FROM', 'RUN', 'COPY', 'CMD']);
  const [, run, copy, cmd] = pairs.map(([, , detail]) => detail);
  expect(run).toContain('빌드');
  expect(copy).toContain('이미지');
  expect(cmd).toMatch(/컨테이너.*시작.*기본/);
  expect(article).not.toContain('떄');
});

it('설명에 붙은 C07 도해와 실습용 코드 블록을 유지한다', () => {
  const id = '33ac0f6b-9066-4f42-956d-472d48eb1fbf';
  expect(article).toContain(`id="${id}"`);
  expect(article).toContain(`figureId="C07" sourceBlockId="${id}"`);
  const snippets = [...article.matchAll(/^```\w+\n([\s\S]+?)^```/gm)].map(([, text]) => text);
  expect(snippets).toHaveLength(6);
  expect(snippets[1]).toContain('COPY index.html /usr/share/nginx/html');
  expect(snippets[3]).toContain('docker image build -t example/echo:latest .');
});
