import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'zod';

/**
 * 글은 언어별 디렉터리로 나눈다: src/content/posts/{ko,en}/<slug>.mdx
 * id 가 "ko/tcp-recovery" 형태로 잡히므로 언어와 slug를 id에서 분해할 수 있다.
 * 번역이 없는 글은 해당 언어 목록에 그냥 나타나지 않는다 — 별도 처리 불필요.
 */
const posts = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    /** 도입 자료 뒤에 소개 문장이 다시 나오는지 원고에서 확인한 경우만 지정한다. */
    descriptionInBody: z.boolean().optional(),
    pubDate: z.coerce.date(),
    /** 원문 발행일이 없으면 생성일을 사용하되 지면에서 근거를 구분한다. */
    dateSource: z.enum(['published', 'created']).optional(),
    updatedDate: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    category: z.enum(['retrospect', 'infra', 'guide', 'life']),
    draft: z.boolean().default(false),
    /** 공개 원문 대조와 이전 주소 연결에 사용하는 출처 메타데이터. */
    sourceId: z.string().optional(),
    sourceUrl: z.url().optional(),
    /** 글 대표 이미지(public 기준 경로 또는 절대 URL). OG 이미지로 쓰인다. */
    image: z.string().optional(),
    /** 커버가 없을 때 홈에서 쓰는 이모지 fallback. 없으면 카테고리 기본값. */
    icon: z.string().optional(),
  }),
});

export const collections = { posts };
