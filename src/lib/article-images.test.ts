import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// 제목이나 다음 문단이 아닌, 해당 원본에서 읽을 수 있는 정보인지 확인한다.
function altOf(post: string, image: string) {
  const article = readFileSync(new URL(`../content/posts/ko/${post}.mdx`, import.meta.url), 'utf8');
  const tag = article.match(/<img\b[^>]*>/g)?.find(img => img.includes(`/${image}"`));
  expect(tag, image).toBeDefined();
  return tag?.match(/\balt="([^"]*)"/)?.[1];
}

describe('본문 자료의 대체 문구', () => {
  it('JVM 표와 워커 복구 도해에서 비교하는 조건을 구분한다', () => {
    const table = altOf('springcamp-2026', '38190d37-083f-800e-8665-d1ebab240326.webp');
    expect(table).toMatch(/싱글.*멀티/);
    expect(table).toContain('JIT');
    const flow = altOf('springcamp-2026', '38190d37-083f-80d4-8e21-c2bc984cf496.webp');
    expect(flow).toContain('Event History');
    expect(flow).toMatch(/재생|이어/);
  });

  it('인덱스 열 순서에 따른 탐색 범위 차이를 설명한다', () => {
    const alt = altOf('7b4ef2a7-32e3-4b8e-b243-ec88a5e38708', '842a3914-5191-4916-9ab9-2502141b1dc2.png');
    expect(alt).toMatch(/사원번호.*2행.*입출입시간.*5행/);
  });

  it('회고 사진에 적힌 실제 문구를 읽을 수 있다', () => {
    const alt = altOf('11690d37-083f-80a9-b30b-c5def37b8e4f', '11690d37-083f-8040-8756-c758f8922b45.webp');
    expect(alt).toContain('미래와 경쟁하라');
  });

  it('색이 소제목에 있는 빈 메모와 바로 다음 문단에 소개한 표지는 중복 낭독하지 않는다', () => {
    expect(altOf('c78ba22a-b64d-4016-9f09-c9de5f94e612', '1bf179cf-5db8-4ec3-bda3-b29b4d4b00c6.png')).toBe('');
    expect(altOf('02773af9-5c93-43b5-89b4-bbab94536195', '44aeb8f2-e9bd-400b-b804-b419a520c5f0.jpg')).toBe('');
  });
});
