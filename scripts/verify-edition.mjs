/** Run on Astro's static output after pnpm build. No client or network required. */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = process.argv[2] || 'dist';
const page = (route) => readFileSync(join(root, route, 'index.html'), 'utf8');
const home = page('/');
const rows = (html) => [...html.matchAll(/<a\b[^>]*\bid="post-([^"]+)"[^>]*>/g)].map((m) => m[1]);
const publicSlugs = rows(home);
const codeColors = new Set();
function luminance(hex) {
  const channels = hex.match(/../g).map(pair => parseInt(pair, 16) / 255)
    .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}
assert.ok(home.includes('data-edition="home"'), 'home must present the journal');
assert.ok(publicSlugs.length, 'the current fixture must have posts');
assert.equal(new Set(publicSlugs).size, publicSlugs.length, 'home row IDs must be unique');
assert.equal((home.match(/<time\b/g) || []).length, publicSlugs.length);
assert.ok(home.includes('data-number="square"') && home.includes('data-number="date"'));
for (const slug of publicSlugs) {
  assert.ok(
    !page('/posts/' + slug).includes('name="robots" content="noindex"'),
    'unlisted post on home',
  );
}

const icon = readFileSync(join(root, 'favicon.svg'), 'utf8');
assert.ok(icon.includes('#203bc0') && icon.includes('#f44a25') && !icon.includes('#9a4b34'),
  'the journal icon must replace the robot');
for (const file of ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png']) {
  assert.ok(home.includes('href="/' + file + '?v=') && existsSync(join(root, file)));
}
function verifyShare(html) {
  const image = html.match(/property="og:image" content="([^"]+)"/)?.[1];
  assert.ok(image && html.includes('name="twitter:image" content="' + image + '"'));
  const path = decodeURIComponent(new URL(image).pathname);
  if (path.startsWith('/og/')) {
    const png = readFileSync(join(root, path));
    assert.equal(png.readUInt32BE(16), 1200);
    assert.equal(png.readUInt32BE(20), 630);
    return path;
  }
}
const sharePages = ['/', '/posts', '/tech', '/journal', '/curricula', '/tech/infra', '/about',
  '/search', '/tags', '/en/posts', ...publicSlugs.map(slug => '/posts/' + slug)];
const cards = sharePages.map(route => verifyShare(page(route))).filter(Boolean);
assert.equal(new Set(cards).size, cards.length, 'each public page has its own card');

const about = page('/about');
assert.ok(about.includes('data-edition="about"'), 'about must use the journal layout');
assert.doesNotMatch(about, /씨유|class="site-brand/);
assert.match(about, /data-section="about" aria-current="page"/);
assert.equal((about.match(/<h1\b/g) || []).length, 1);
assert.ok(about.includes('src="/me.webp"') && about.includes('href="mailto:'));
const menu = (html) => [...html.matchAll(/data-section="([^"]+)"/g)].map((m) => m[1]);
assert.deepEqual(menu(about), menu(home), 'about uses the same main navigation');
const contents = [...about.matchAll(/<a\b[^>]*\bdata-toc\b[^>]*href="#([^"]+)"/g)].map((m) => m[1]);
assert.deepEqual(contents, [
  'intro',
  'career',
  'projects',
  'culture',
  'activity',
  'credentials',
  'contact',
]);
for (const id of contents) {
  assert.equal(about.split(' id="' + id + '"').length - 1, 1, 'unique about target ' + id);
}

const tech = page('/tech');
const journal = page('/journal');
assert.ok(tech.includes('data-topics') && tech.includes('href="/tech/infra/"'));
assert.ok(journal.includes('data-poster="year"'));
assert.deepEqual([...rows(tech), ...rows(journal)].sort(), [...publicSlugs].sort());
const archive = page('/posts');
assert.deepEqual(rows(archive), publicSlugs);
for (const html of [home, archive]) {
  assert.doesNotMatch(html, /간단히 보기|날짜 크게 보기|view-switch/, 'no list presentation switch');
}
assert.match(archive, /<title>전체 글<\/title>/);
const english = page('/en/posts');
assert.deepEqual(menu(english), ['home']);
assert.match(english, /hreflang="ko"[^>]*>한국어</);
const hasEnglish = rows(english).length > 0;
const hasTags = page('/tags').includes('class="plain-links"');
for (const html of [home, about, journal, tech, page('/posts'), ...publicSlugs.map(s => page('/posts/' + s))]) {
  const footer = html.match(/<footer class="plain-footer"[^>]*>(.*?)<\/footer>/s)?.[1];
  assert.ok(footer);
  assert.equal(footer.includes('hreflang="en"'), hasEnglish);
  assert.equal(footer.includes('href="/tags/"'), hasTags);
}
const years = [...journal.matchAll(/id="year-(\d+)"/g)].map((m) => m[1]);
for (const y of years) assert.ok(journal.includes('href="#year-' + y + '"'));

for (const [route, source] of [
  ['/curricula', 'curricula'],
  ['/tech/infra', 'infra'],
]) {
  const course = page(route);
  if (source === 'curricula' && course.includes('class="course-index"')) continue;
  assert.ok(course.includes('id="mission"') && course.includes('id="resources"'), route);
  for (const title of ['학습 목표', '미션 진행방법']) {
    assert.equal(course.split('>' + title + '</a>').length - 1, 1, route + ' ' + title);
  }
  assert.ok(!course.includes('>과정 안내</a>'));
  const lessons = rows(course);
  assert.ok(lessons.length && lessons.every((slug) => publicSlugs.includes(slug)));
  assert.equal(new Set(lessons).size, lessons.length);
  assert.equal(course.split('?from=' + source + '"').length - 1, lessons.length);
  for (const mission of course.matchAll(/<section id="mission-[^>]+>(.*?)<\/section>/gs)) {
    const steps = [...mission[1].matchAll(/data-step="(\d+)"/g)].map((m) => Number(m[1]));
    assert.ok(steps.length && steps.every((v, i) => v === i + 1));
    assert.ok(mission[1].includes('요구사항') && mission[1].includes('https://github.com/'));
  }
}

const search = page('/search');
assert.ok(search.includes('data-search-pending') && search.includes('data-count-text'));
assert.deepEqual(rows(search), publicSlugs);
assert.ok(!search.includes('class="post-year"'));
assert.ok(
  page('/tags').includes('href="/posts/"') || page('/tags').includes('class="plain-links"'),
);

for (const slug of publicSlugs) {
  const detail = page('/posts/' + slug);
  assert.ok(detail.includes('data-edition="read"'), slug + ' missing reading layout');
  assert.equal(detail.split('data-number="date"').length - 1, 1, slug);
  assert.ok(detail.includes('data-pagefind-body') && detail.includes('data-reading-return='));
  assert.ok(!detail.includes('class="post-author"') && detail.includes('href="/about/"'));
  assert.match(detail, /href="mailto:[^"]+\?subject=[^"]+"/);
  assert.ok(detail.includes('id="reading-progress"') && detail.includes('id="post-top"'));
  // MDX can autolink a URL inside an explicit link. Browsers split it into two tab stops.
  const content = detail.split('class="prose post-content"')[1].split('</article>')[0];
  for (const [block] of content.matchAll(/<pre\b[^>]*>.*?<\/pre>/gs)) {
    for (const [, color] of block.matchAll(/\bcolor:\s*#([0-9a-f]{6})\b/gi)) codeColors.add(color);
  }
  for (const match of content.matchAll(/<a\b[^>]*href="[^"]*"[^>]*>(.*?)<\/a>/gs)) {
    const label = match[1].replace(/<[^>]+>/g, '').trim();
    assert.ok(!/<a\b/.test(match[1]), slug + ' nested anchor');
    assert.ok(label || /<img\b[^>]*alt="[^"]+"/.test(match[1]), slug + ' empty link');
    assert.ok(!/^(?:https?:\/\/|[\da-f-]{36}\.mp4$)/i.test(label), slug + ' needs a resource name');
  }
}

assert.ok(codeColors.size > 0, 'missing syntax highlighting');
for (const color of codeColors) {
  const ratio = (luminance('f7f4ec') + 0.05) / (luminance(color) + 0.05);
  assert.ok(ratio >= 4.5, 'low code contrast #' + color + ' ' + ratio.toFixed(2));
}

// Visibility controls discovery, never the reading surface.
for (const folder of ['posts', 'en/posts']) {
  for (const dir of readdirSync(join(root, folder), { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    const detail = page(folder + '/' + dir.name);
    if (detail.includes('data-target=') && !detail.includes('<article')) continue;
    const outside = detail.replace(/<div class="prose post-content"[^>]*>.*?<\/article>/s, '');
    assert.ok(detail.includes('data-edition="read"'), 'every article uses the same layout');
    assert.doesNotMatch(outside, /씨유|class="site-brand|class="post-author/);
    assert.equal(detail.split('data-number="date"').length - 1, 1);
    if (folder === 'posts') assert.deepEqual(menu(detail), menu(home));
    if (folder === 'posts' && !publicSlugs.includes(dir.name)) {
      const fallback = verifyShare(detail);
      if (fallback) assert.equal(fallback, '/og/default.png');
      assert.match(detail, /name="robots" content="noindex"/);
      assert.match(detail, /data-pagefind-ignore="all"/);
      assert.doesNotMatch(outside, /class="(?:related-post|adjacent-nav)|<a[^>]*>라이프<\/a>/);
    }
  }
}

// A direct article may be unlisted, but its existing aliases must still work.
const inventory = JSON.parse(
  readFileSync(new URL('../docs/migration-inventory.json', import.meta.url), 'utf8'),
);
const publicPaths = publicSlugs.map((slug) => '/posts/' + slug);
const sitemap = readFileSync(join(root, 'sitemap-0.xml'), 'utf8');
const missing = readFileSync(join(root, '404.html'), 'utf8');
assert.deepEqual(menu(missing), menu(home));
assert.ok(!missing.includes('aria-current='));
assert.match(missing, /<h1\b[^>]*>[^]*?404[^]*?페이지를 찾을 수 없습니다[^]*?<\/h1>/);
assert.match(missing, /name="robots" content="noindex"/);
assert.match(missing, /data-pagefind-ignore="all"/);
assert.doesNotMatch(missing, /data-pagefind-body/);
assert.ok(!missing.includes('rel="canonical"') && !missing.includes('property="og:url"'),
  'a missing page has no canonical address');
assert.match(home, /rel="canonical"/);
assert.doesNotMatch(sitemap, /<loc>https?:\/\/[^/]+\/404(?:\.html)?\/?<\/loc>/);
const recovery = missing.match(/<main\b[^>]*>(.*?)<\/main>/s)?.[1];
assert.ok(recovery?.includes('href="/"') && recovery.includes('href="/search/"'));
assert.equal(verifyShare(missing), '/og/default.png');
const rss = readFileSync(join(root, 'rss.xml'), 'utf8');
const pathOf = (value) => decodeURIComponent(new URL(value).pathname).replace(/\/$/, '');
const indexed = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)]
  .map((m) => pathOf(m[1]))
  .filter((p) => p.startsWith('/posts/'));
assert.deepEqual(
  indexed.sort(),
  [...publicPaths].sort(),
  'sitemap only includes public Korean articles',
);
assert.deepEqual(
  [...rss.matchAll(/<item>.*?<link>(.*?)<\/link>/gs)].map((m) => pathOf(m[1])),
  publicPaths,
);
for (const record of inventory.pages) {
  if (record.collectionStatus !== 'collected' || !record.targetPath?.startsWith('/posts/'))
    continue;
  const path = record.targetPath.split(/[?#]/)[0];
  if (!existsSync(join(root, path, 'index.html'))) continue;
  const direct = page(path);
  if (!publicPaths.includes(path)) {
    assert.ok(
      direct.includes('name="robots" content="noindex"') &&
        direct.includes('data-pagefind-ignore="all"'),
    );
  }
  assert.ok(
    page(record.sourceId).includes('data-target="' + record.targetPath + '"'),
    record.sourceId,
  );
}
assert.ok(
  page('/en/posts').includes('lang="en"') && page('/en/posts').includes('data-edition="archive"'),
);
for (const route of ['/', '/tech', '/journal', '/curricula', '/tech/infra', '/about', '/search']) {
  const html = page(route);
  assert.ok(
    html.includes('href="#edition-start"') && html.includes('id="edition-start"'),
    route + ' must skip to all content controls',
  );
}
assert.ok(
  /<main\b[^>]*>\s*<h1\b[^>]*>Posts<\/h1>/.test(page('/en/posts')),
  'English list title inside the main landmark',
);
console.log(
  'Verified',
  publicSlugs.length,
  'public posts, catalog, course, about, reading, search, sitemap, RSS and legacy entries',
);
