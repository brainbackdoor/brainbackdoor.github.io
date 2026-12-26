import { describe, expect, it } from 'vitest';
import { translationHref } from './i18n';

const entries = [
  { id: 'ko/tcp-error-recovery', data: { category: 'infra' } },
  { id: 'en/tcp-error-recovery', data: { category: 'infra' } },
  { id: 'ko/load-balancer', data: { category: 'infra' } },
];

describe('translationHref', () => {
  it('번역이 있으면 그 글의 URL을 낸다', () => {
    expect(translationHref('tcp-error-recovery', 'en', entries)).toBe('/en/posts/tcp-error-recovery');
    expect(translationHref('tcp-error-recovery', 'ko', entries)).toBe('/posts/tcp-error-recovery');
  });

  it('목록 제외 번역은 같은 주소가 있어도 자동으로 연결하지 않는다', () => {
    const unlisted = [{ id: 'en/private', data: { category: 'life' } }];
    expect(translationHref('private', 'en', unlisted)).toBe('/en/posts');
  });

  it('번역이 없으면 그 언어의 아카이브로 보낸다', () => {
    // load-balancer는 en 번역이 없다. 404 대신 영어 아카이브로.
    expect(translationHref('load-balancer', 'en', entries)).toBe('/en/posts');
  });

  it('한국어 아카이브 fallback은 prefix가 없다', () => {
    expect(translationHref('nonexistent', 'ko', entries)).toBe('/posts');
  });
});
