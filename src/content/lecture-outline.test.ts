import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const article = readFileSync('src/content/posts/ko/5d9c4e59-60bf-41d0-9d2a-b8125636a9c3.mdx', 'utf8');
const outline = article.match(/<figure id="f629bc4e-541b-43fa-8ca2-04ae0ef228e4"[^>]*>(.*?)<\/figure>/s)?.[1] ?? '';

it('강의 목차는 원본을 열기 전에도 네 과정과 15개 수업을 순서대로 읽을 수 있다', () => {
  const visible = outline.split('<details')[0];
  const groups = [...visible.matchAll(/<dt>(.*?)<\/dt>\s*<dd>(.*?)<\/dd>/gs)];
  const lessons = groups.map(([, course, items]) => [
    course, ...[...items.matchAll(/<li>(.*?)<\/li>/gs)].map(([, item]) => item),
  ]);
  expect(lessons).toEqual([
    ['과정 소개', '서비스를 바라보는 관점', '미션 진행방법', '과정에 도움이 되는 자료'],
    ['그럴듯한 서비스 만들기', '일단 배포하기', '네트워크 구성하기', '보안 세팅하기', '배포 자동화', '서비스 운영하기'],
    ['안정적인 서비스 만들기', '배포 파이프라인 만들기', '무중단 서비스 만들기', '고가용성 서비스 만들기', '서비스 운영하기'],
    ['확장하는 서비스 만들기', '아키텍처로 풀어내기', '보다 작게, 보다 빠르게', '서비스 운영하기'],
  ]);
  expect(visible).not.toContain('+ Lesson');
});

it('강의 목차의 기존 블록 안에서 원본 캡처를 다시 열 수 있다', () => {
  const source = outline.match(/<details[^>]*>(.*?)<\/details>/s)?.[1] ?? '';
  expect(source).toContain('<summary data-pagefind-ignore="">강의 목차 원본</summary>');
  expect(source).toMatch(/<img [^>]*f629bc4e-541b-43fa-8ca2-04ae0ef228e4\.png/);
});
