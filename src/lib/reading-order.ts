import { missions } from '../data/infra';
import choices from '../data/reading-order.json';
import { isListedCategory } from './categories';
import { relatedPosts, type PostSummary } from './posts';

const editorial = new Map(Object.entries(choices));
const following = new Map<string, string>();
for (const mission of missions) {
  const order = [mission.requirement, ...mission.steps.map((step) => step.href)];
  order.slice(1).forEach((href, i) => following.set(order[i], href));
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
  const next = following.get(post.href);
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
