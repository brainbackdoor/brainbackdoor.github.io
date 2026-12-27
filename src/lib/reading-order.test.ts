import { it, expect } from 'vitest';
import { missionReading, nextReadings } from './reading-order';
import type { PostSummary } from './posts';
import { missions } from '../data/infra';

function article(slug: string, tags: string[] = []): PostSummary {
  return {
    slug,
    lang: 'ko',
    title: slug,
    description: '',
    category: 'infra',
    tags,
    pubDate: new Date(0),
    minutes: 1,
    href: '/posts/' + slug,
  };
}
const empty = { prev: null, next: null };
it('only takes distinct listed destinations outside chronological navigation', () => {
  const a = article('a'),
    b = article('b'),
    c = article('c'),
    d = article('d'),
    e = article('e');
  const pool: PostSummary[] = [
    a,
    b,
    c,
    d,
    e,
    { ...article('x'), lang: 'en' },
    { ...article('y'), category: 'life' },
  ];
  expect(
    nextReadings(a, pool, { prev: b, next: c }, [
      'x',
      'y',
      'a',
      'b',
      'c',
      'unknown',
      'e',
      'e',
      'd',
    ]),
  ).toEqual([e, d]);
});
it('fills gaps from the next step and shared tags, without unrelated filler', () => {
  const [a, b] = missions[0].steps.map((s) => article(s.href.slice(7), ['topic']));
  const c = article('c', ['topic']),
    d = article('d');
  expect(nextReadings(a, [a, c, b, d], empty, [])).toEqual([b, c]);
  expect(nextReadings(a, [a, b, c], { prev: b, next: null }, [])).toEqual([c]);
  expect(nextReadings(d, [a, b, c, d], empty, [])).toEqual([]);
});
it('leaves other languages and unlisted pages on their existing policy', () => {
  expect(nextReadings({ ...article('a'), lang: 'en' }, [], empty)).toBeUndefined();
  expect(nextReadings({ ...article('a'), category: 'life' }, [], empty)).toBeUndefined();
});

it('uses mission order regardless of publication date and returns to the same mission at the end', () => {
  for (const mission of missions) {
    const path = [mission.requirement, ...mission.steps.map((step) => step.href)];
    const posts = path.map((href) => article(href.slice(7)));
    const pool = [...posts].reverse();
    posts.forEach((post, index) => {
      const step = missionReading(post, pool);
      expect(step?.mission).toBe(mission);
      const next = mission.steps[index];
      expect(step?.next).toEqual(next && { ...next, number: index + 1 });
    });
  }
});

it('does not skip unpublished steps or expose other editions as the next lesson', () => {
  const { requirement, steps } = missions[1];
  const a = article(requirement.slice(7));
  const [b, c] = steps.map((step) => article(step.href.slice(7)));
  expect(missionReading(a, [a, c])).toBeUndefined();
  expect(missionReading(a, [a, { ...b, category: 'life' }])).toBeUndefined();
  expect(missionReading(a, [a, { ...b, lang: 'en' }])).toBeUndefined();
  expect(missionReading({ ...a, lang: 'en' }, [a, b])).toBeUndefined();
  expect(missionReading({ ...a, category: 'life' }, [a, b])).toBeUndefined();
  expect(missionReading(article('elsewhere'), [a, b])).toBeUndefined();
});
