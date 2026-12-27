import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const article = readFileSync('src/content/posts/ko/d6132043-4fd1-4960-974c-26946e0224ce.mdx', 'utf8');

it('DR 발췌와 선언문은 출처가 있는 인용으로, LINE의 다섯 단계는 저자의 순서 목록으로 읽는다', () => {
  const materials = [...article.matchAll(/<figure className="media-excerpt">(.*?)<\/figure>/gs)].map(([, body]) => body);
  expect(materials).toHaveLength(3);
  const [dr, funnel, manifesto] = materials;
  expect(dr).toMatch(/<blockquote[^>]*>.*양방향이어야 합니다.*<\/blockquote>.*<figcaption>.*woowahan\.com\/2594\//s);
  expect(funnel).not.toContain('<blockquote');
  expect(funnel).toMatch(/<ol>.*<\/ol>.*<figcaption>.*introducing-developer-relations-team/s);
  expect([...funnel.matchAll(/<li>.*?\((\w+)\)<\/li>/g)].map(([, stage]) => stage))
    .toEqual(['Awareness', 'Consideration', 'Conversion', 'Loyalty', 'Advocacy']);
  expect(manifesto).toMatch(/<blockquote[^>]*>.*Agile Manifesto.*<\/blockquote>.*<figcaption>.*agilemanifesto\.org\/iso\/ko/s);
  expect(manifesto.match(/보다\s*<strong>/g)).toHaveLength(4);
  expect(article).not.toContain('```text');
});

it('범위 도해를 기존 주소에서 원본과 함께 제공하고, 네 겹의 경계를 구분한다', () => {
  const scope = article.match(/<figure id="dd56aad6-f6c7-417f-9719-6df483dc8ebd"[^>]*>(.*?)<\/figure>/s)?.[1] ?? '';
  expect(scope).toContain('<DevelopmentCultureScope');
  expect(scope).toMatch(/<details[^>]*>.*<img [^>]*dd56aad6-f6c7-417f-9719-6df483dc8ebd\.png.*<\/details>/s);
  const diagram = readFileSync('src/components/figures/DevelopmentCultureScope.astro', 'utf8').split('<style>')[0];
  const layers = [...diagram.matchAll(/<div class="boundary (\w+)"/g)];
  expect(layers.map(([, layer]) => layer)).toEqual(['outer', 'program', 'core', 'backend']);
  const pairs = [...diagram.matchAll(/<div class="pair">(.*?)<\/div>/gs)];
  expect(pairs.map(([, pair]) => [...pair.matchAll(/<span>(.*?)<\/span>/g)].map(([, label]) => label))).toEqual([
    ['Performance', 'Reliability'],
    ['Architecture', 'Security'],
    ['Failure resilient &amp; High availability', 'Defense in the Depth'],
  ]);
});
