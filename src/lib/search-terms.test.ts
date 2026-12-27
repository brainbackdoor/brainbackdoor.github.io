import { expect, it } from 'vitest';
import { rankHits, searchForms } from './search-terms';
import { searchExcerpts } from './search-excerpt';

function entry(url: string, content: string) {
  return { url, content, locations: content.split(' ').map((_, i) => i) };
}

it('only expands curated terms, with normalized whitespace and the submitted form first', () => {
  expect(searchForms(' Spring    BOOT ')).toEqual(['spring boot', 'springboot', '스프링 부트', '스프링부트']);
  expect(searchForms('스프링 부트').slice(0, 2)).toEqual(['스프링 부트', '스프링부트']);
  expect(searchForms('톰캣')).toEqual(['톰캣', 'tomcat']);
  expect(searchForms('TCP')).toEqual(['TCP']);
  expect(searchForms('Spring')).toEqual(['Spring']);
  expect(searchForms('한 글')).toEqual(['한 글']);
});

it('ranks exact phrases ahead of aliases and split words and highlights the literal written forms', () => {
  const prose = entry('en', 'Spring 글입니다. Spring Boot 기반입니다.');
  const compact = entry('ko', '스프링부트로 시작합니다.');
  const groups = [
    { query: '스프링 부트', hits: [
      entry('separate', '스프링캠프에 참여해 부트캠프에서 만났다.'),
      entry('exact', '스프링 부트 설정.'),
    ] },
    { query: '스프링부트', hits: [compact] },
    { query: 'spring boot', hits: [prose, entry('false', 'SpringCamp Bootcamp')] },
    { query: 'springboot', hits: [entry('identifier', '@SpringBootTest')] },
  ];
  const hits = rankHits(groups);
  expect(hits.map(h => h.url)).toEqual(['exact', 'ko', 'en', 'separate']);
  const snippets = searchExcerpts(hits, groups[0].query).map(parts =>
    parts.filter(p => p.match).map(p => p.text));
  expect(snippets.slice(0, 3)).toEqual([['스프링', '부트'], ['스프링부트'], ['Spring', 'Boot']]);
});

it('deduplicates the same result by best spelling and keeps original ties in index order', () => {
  const first = entry('both', '톰캣으로 Tomcat');
  const ranked = rankHits([
    { query: '톰캣', hits: [first, entry('second', '톰캣과 서버')] },
    { query: 'tomcat', hits: [first, entry('third', 'Tomcat')] },
  ]);
  expect(ranked.map(h => h.url)).toEqual(['both', 'second', 'third']);
  expect(ranked[0].locations).toEqual([0]);
  const tcp = [entry('third', 'tcp_dump'), entry('first', 'TCP 성능')];
  expect(rankHits([{ query: 'TCP', hits: tcp }])).toEqual(tcp);
});

it('puts nearby literal phrases before scattered words even outside the term list', () => {
  const hits = [entry('a', '가상 환경, 스레드'), entry('b', '가상 스레드 적용')];
  expect(rankHits([{ query: '가상 스레드', hits }]).map(h => h.url)).toEqual(['b', 'a']);
});
