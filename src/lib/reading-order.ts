import { missions, type Mission } from '../data/infra';
import choices from '../data/reading-order.json';
import { isListedCategory } from './categories';
import { relatedPosts, type PostSummary } from './posts';

const editorial = new Map(Object.entries(choices));
const lessons = new Map<string, { mission: Mission; index: number }>();
for (const mission of missions) {
  const order = [mission.requirement, ...mission.steps.map((step) => step.href)];
  order.forEach((href, index) => lessons.set(href, { mission, index }));
}

/** Requirement is at index 0. The step at that same array index follows it. */
export function missionReading(post: PostSummary, published: PostSummary[]) {
  const lesson = lessons.get(post.href);
  if (!lesson || post.lang !== 'ko' || !isListedCategory(post.category)) return;
  const { mission, index } = lesson;
  const members = published.filter((p) =>
    p.lang === 'ko' && isListedCategory(p.category) && lessons.get(p.href)?.mission === mission,
  ).map((p) => p.href);
  const next = mission.steps[index];
  if (!members.includes(post.href) || (next && !members.includes(next.href))) return;
  return { mission, members, next: next && { ...next, number: index + 1 } };
}

/** Undefined preserves the original navigation outside the Korean edition.
 * The published collection alone supplies destinations, never the editorial list. */
export function nextReadings(
  post: PostSummary,
  published: PostSummary[],
  adjacent: ReturnType<typeof import('./posts').adjacentPosts>,
  preferred: readonly string[] = editorial.get(post.slug) ?? [],
): PostSummary[] | undefined {
  if (post.lang !== 'ko' || !isListedCategory(post.category)) return undefined;
  const skip = new Set([post.slug, adjacent.prev?.slug, adjacent.next?.slug]);
  const available = new Map(
    published
      .filter((p) => p.lang === post.lang && isListedCategory(p.category) && !skip.has(p.slug))
      .map((p) => [p.slug, p]),
  );
  const result: PostSummary[] = [];
  function take(slug: string) {
    const candidate = available.get(slug);
    if (!candidate) return;
    result.push(candidate);
    available.delete(slug);
  }
  for (const slug of preferred) {
    take(slug);
    if (result.length === 2) return result;
  }
  const next = missionReading(post, published)?.next?.href;
  if (next) {
    const step = Array.from(available.values()).find((p) => p.href === next);
    if (step) take(step.slug);
  }
  if (result.length === 2) return result;
  const tagged = Array.from(available.values()).filter((p) =>
    p.tags.some((tag) => post.tags.includes(tag)),
  );
  return [...result, ...relatedPosts(post, tagged, 2 - result.length)];
}
