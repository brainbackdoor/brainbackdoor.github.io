/** After pnpm build and pnpm preview, run with Playwright and Chromium available:
 * node scripts/verify-search-ux.mjs [local origin] [screenshot directory]
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const [base = 'http://localhost:4321', shots] = process.argv.slice(2);
const search = new URL('/search/', base);
const browser = await chromium.launch();
try {
  for (const [width, height] of [[1280, 900], [390, 844], [320, 740]]) {
    const mobile = width < 600;
    const page = await browser.newPage({
      viewport: { width, height }, isMobile: mobile, hasTouch: mobile, locale: 'ko-KR',
    });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const field = page.locator('#query');
    const rows = page.locator('#search-results li a[id^=post-]');
    const snippets = page.locator('#search-results li small');
    const status = page.locator('#search-status');
    const clear = page.locator('#clear-search');
    const click = (el) => mobile ? el.tap() : el.click();
    async function ready() {
      await page.locator('#search-results:not([data-search-pending])').waitFor({ state: 'attached' });
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    async function shot(label) {
      if (shots) await page.screenshot({ path: join(shots, label + '-' + width + '.png') });
    }
    async function submit(q) {
      await field.fill(q);
      if (mobile) await click(page.locator('#post-search button'));
      else await field.press('Enter');
      await page.waitForURL((url) => url.searchParams.get('q') === q);
      await ready();
      assert.equal(await page.evaluate(() => document.activeElement.id), 'search-status');
    }

    await page.goto(search.href);
    await ready();
    const links = () => rows.evaluateAll((els) => els.map((e) => e.href));
    const original = await links();
    async function expectReset() {
      await ready();
      assert.equal(page.url(), search.href);
      assert.equal(await field.inputValue(), '');
      assert.equal(await status.innerText(), '전체 글');
      assert.ok(await clear.isHidden());
      assert.ok(await page.locator('#result-count').isHidden());
      assert.ok(await page.locator('#search-alternative').isHidden());
      assert.equal(await snippets.count(), 0);
      assert.deepEqual(await links(), original);
    }

    await page.goto(search.href + '?q=TCP');
    await ready();
    await field.press('Escape');
    await expectReset();

    await submit('TCP');
    const applied = 'TCP 검색 결과 ' + await rows.count() + '편';
    assert.equal(await status.innerText(), applied);
    await shot('results');
    await submit('도커');
    async function expectHistory(q, size) {
      await ready();
      assert.equal(new URL(page.url()).searchParams.get('q'), q);
      assert.equal(await field.inputValue(), q);
      assert.equal(await status.innerText(), q + ' 검색 결과 ' + size + '편');
      assert.equal(await rows.count(), size);
    }
    await page.goBack();
    await expectHistory('TCP', 7);
    await page.goForward();
    await expectHistory('도커', 5);
    await page.goBack();
    await expectHistory('TCP', 7);
    await shot('history');
    await submit('TCP');
    await page.keyboard.press('Tab');
    assert.ok(await rows.first().evaluate((a) => document.activeElement === a));
    const chosen = rows.nth(3);
    await chosen.focus();
    await chosen.press('Enter');
    await page.locator('[data-reading-return]').first().press('Enter');
    await ready();
    await page.waitForFunction(() => document.activeElement === document.querySelectorAll('#search-results li a[id^=post-]')[3]);
    assert.equal(await field.inputValue(), 'TCP');
    await field.fill('교육');
    assert.equal(await status.innerText(), applied);
    await click(field);
    const box = await field.boundingBox();
    const x = box.x + box.width - 13, y = box.y + box.height / 2;
    if (mobile) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    await expectReset();
    await shot('cleared');

    await submit('zxqwryiizpq');
    assert.ok(await page.locator('#search-alternative').isVisible());
    await click(clear);
    await expectReset();

    await submit('TCP 성능');
    const excerpts = (await snippets.allTextContents()).slice(0, 3);
    assert.equal(new Set(excerpts).size, 3);
    assert.ok(excerpts.every(text => text.includes('TCP') && !text.includes('완벽가이드')));
    await shot('distinct');

    const variable = 'innodb_buffer_pool_size';
    await submit(variable);
    const passage = page.locator('#search-results li a[id^=excerpt-]');
    assert.equal(await rows.count(), 1);
    assert.equal(await passage.count(), 1);
    const activate = (el) => mobile ? el.tap() : el.press('Enter');
    await activate(rows.first());
    await page.locator('.article-head').waitFor();
    assert.equal(await page.evaluate(() => scrollY), 0);
    await page.goBack();
    await ready();
    const destination = await passage.getAttribute('href');
    await activate(passage);
    await page.locator('.post-content').waitFor();
    await page.waitForFunction(() => CSS.highlights.has('search-passage'));
    const hit = page.locator('.post-content p').filter({ hasText: variable });
    const top = (await hit.boundingBox()).y;
    assert.ok(top > 0 && top < height * .75, 'excerpt visible in article');
    assert.ok(await page.evaluate((q) => [...CSS.highlights.get('search-passage')][0].toString().includes(q), variable));
    await shot('passage');
    await page.goBack();
    await ready();
    if (!mobile) await page.waitForFunction(() => document.activeElement.id.startsWith('excerpt-'));
    assert.equal(await field.inputValue(), variable);
    await activate(passage);
    await page.waitForFunction(() => CSS.highlights.has('search-passage'));
    await activate(page.locator('[data-reading-return]').first());
    await ready();
    assert.equal(await field.inputValue(), variable);
    if (!mobile) await page.waitForFunction(() => document.activeElement.id.startsWith('excerpt-'));
    const stale = new URL(destination, search);
    stale.searchParams.set('passage', 'missing-passage-example');
    await page.goto(stale.href);
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.evaluate(() => scrollY), 0);
    await page.goto(search.href);
    await ready();
    for (const q of ['스프링 부트', '스프링부트', 'Spring Boot']) {
      await submit(q);
      const titles = await rows.locator('span').allTextContents();
      assert.equal(new Set(titles).size, titles.length);
      const relevant = ['학습 목표', '미션 진행방법', '서비스 운영하기 미션 가이드'];
      assert.deepEqual(titles.slice(0, 3).sort(), [...relevant].sort());
      assert.equal(titles[0], q === 'Spring Boot' ? '미션 진행방법' : '학습 목표');
      if (q === '스프링 부트') assert.equal(titles.at(-1), '2024년 회고');
      const selected = page.locator('#search-results li').filter({ hasText: '미션 진행방법' });
      assert.deepEqual(await selected.locator('mark').allTextContents(), ['Spring', 'Boot']);
      await shot('terms-' + q.replace(' ', '-'));
      await activate(selected.locator('.search-passage'));
      await page.waitForFunction(() => CSS.highlights.has('search-passage'));
      await activate(page.locator('[data-reading-return]').first());
      await ready();
      assert.equal(await field.inputValue(), q);
    }
    for (const [slug, duplicate] of [
      ['623ea5b7-3623-4843-9926-8b29e76b9b71', true],
      ['7b4ef2a7-32e3-4b8e-b243-ec88a5e38708', true],
      ['tcp-error-recovery', true],
      ['9178ac06-ae33-4a96-a4cd-49c96ea28351', false],
    ]) {
      await page.goto(new URL('/posts/' + slug + '/', search).href);
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.locator('.post-description').count(), duplicate ? 0 : 1);
      assert.ok(await page.locator('meta[name=description]').getAttribute('content'));
      assert.ok(await page.locator('.post-content').innerText());
      await shot(slug.slice(0, 5));
    }

    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    await page.route('**/pagefind/pagefind.js', async (route) => {
      await gate;
      await route.abort();
    }, { times: 1 });
    const failed = page.waitForEvent('requestfailed', (req) => req.url().endsWith('/pagefind/pagefind.js'));
    await page.goto(search.href + '?q=TCP', { waitUntil: 'domcontentloaded' });
    await clear.waitFor();
    await field.fill('');
    await expectReset();
    release();
    await failed;
    await page.waitForLoadState('load');
    await expectReset();
    assert.deepEqual(errors, []);
    console.log(width, 'search reset, submit, keyboard return and pending clear OK');
    await page.close();
  }
} finally {
  await browser.close();
}
