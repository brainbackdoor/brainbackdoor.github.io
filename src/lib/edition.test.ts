import { menuAvailability } from './nav';
import { describe, expect, it } from 'vitest';
import { editionFigures, publicationCode, figureForm } from './edition';
import { listedPosts, type PostSummary } from './posts';

describe('공개 글 목록과 지면 숫자', () => {
  const sample = (category: PostSummary['category'], slug: string) =>
    ({
      category,
      slug,
      lang: 'ko',
      pubDate: new Date('2024-01-01T00:20:00+09:00'),
      title: slug,
      description: '',
      tags: [],
      href: '/posts/' + slug,
      minutes: 1,
    }) satisfies PostSummary;
  const input = [
    sample('guide', 'b'),
    sample('life', 'a'),
    sample('retrospect', 'd'),
    sample('infra', 'c'),
  ];
  it('공개 정책을 먼저 적용하며 같은 날에도 글을 구별한다', () => {
    expect(listedPosts(input, 'tech').map((p) => p.slug)).toEqual(['b', 'c']);
    expect(listedPosts(input, 'journal').map((p) => p.slug)).toEqual(['d']);
    expect(listedPosts(input).map((p) => p.slug)).toEqual(['b', 'c', 'd']);
    expect(input).toHaveLength(4);
  });
  it('공개 한국어 태그와 영어 글이 처음 생길 때에만 해당 메뉴를 연다', () => {
    const hidden = { ...sample('life', 'hidden'), tags: ['기록'] };
    expect(menuAvailability([], [])).toEqual({ tags: false, english: false });
    expect(menuAvailability([hidden], [hidden])).toEqual({ tags: false, english: false });
    expect(menuAvailability([sample('guide', 'a')], [sample('infra', 'b')]))
      .toEqual({ tags: false, english: true });
    expect(menuAvailability([{ ...sample('guide', 'a'), tags: ['실습'] }], []))
      .toEqual({ tags: true, english: false });
  });
  it('UTC로 정한 월일을 행과 같은 네 자리로 둔다', () => {
    expect(publicationCode(input[0].pubDate)).toBe('1231');
    expect(publicationCode(new Date('2024-02-09'))).toBe('0209');
    expect(publicationCode(new Date('2024-02-29'))).toBe('0229');
  });
  it('모든 숫자를 지원하고 편수가 백 단위를 넘어도 잘리지 않는다', () => {
    expect(new Set(editionFigures).size).toBe(10);
    const date = figureForm('0309', 'date');
    expect(date.figures.map((x) => x.digit)).toEqual([0, 3, 0, 9]);
    expect(date.figures.map((x) => x.x)).toEqual([0, 102, 244, 346]);
    expect(figureForm('0309', 'square').figures.map((x) => x.y)).toEqual([0, 0, 116, 116]);
    expect(figureForm('105', 'count').figures).toHaveLength(3);
    expect(figureForm('00', 'count').figures).toHaveLength(2);
    expect(figureForm('0.1', 'date').figures).toEqual([]);
  });
});
