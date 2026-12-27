/** After pnpm build, with Playwright available: node scripts/verify-media.mjs [dist] [screenshot directory] */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, statSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const [, , directory = 'dist', shots] = process.argv;
const root = resolve(directory);
const site = 'https://media.test';
const home = readFileSync(join(root, 'index.html'), 'utf8');
const posts = [...home.matchAll(/<a\b[^>]*\bid="post-([^"]+)"/g)].map(match => match[1]);
const images = [
  ['springcamp-2026', [2048]],
  ['f67aa01c-218b-4ada-8dcd-82ab9cce4b9c', [1426, 1962]],
];

const browser = await chromium.launch();
try {
  await Promise.all([[1280, 900], [390, 844], [320, 740]].map(async ([width, height]) => {
    const mobile = width < 600;
    const page = await browser.newPage({
      viewport: { width, height }, isMobile: mobile, hasTouch: mobile,
      reducedMotion: width === 320 ? 'reduce' : 'no-preference', serviceWorkers: 'block',
    });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== site) return route.abort();
      let path = resolve(root, '.' + decodeURIComponent(url.pathname));
      if (path !== root && !path.startsWith(root + sep)) return route.abort();
      if (statSync(path, { throwIfNoEntry: false })?.isDirectory()) path = join(path, 'index.html');
      return statSync(path, { throwIfNoEntry: false })?.isFile()
        ? route.fulfill({ path }) : route.fulfill({ status: 404, body: 'Not found' });
    });
    const settle = () => page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
    });
    const go = async path => {
      await page.goto(site + path);
      await settle();
    };
    const activate = el => mobile ? el.tap() : el.press('Enter');
    const position = () => page.evaluate(() => window.scrollY);
    const center = async trigger => {
      await trigger.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await trigger.locator('img').evaluate(e => e.decode());
      await settle();
      return position();
    };
    const shot = async name => {
      if (shots) await page.screenshot({ path: join(shots, name + '-' + width + '.png') });
    };
    const dialog = page.getByRole('dialog');
    const closedAt = async (trigger, y) => {
      await dialog.waitFor({ state: 'hidden' });
      await settle();
      assert.ok(await trigger.evaluate(e => e === document.activeElement), 'focus on source');
      assert.ok(Math.abs(await position() - y) <= 1, 'return to reading position');
    };
    for (const [slug, widths] of images) {
      await go('/posts/' + slug + '/');
      const triggers = page.locator('.image-zoom');
      assert.equal(await triggers.count(), widths.length);
      for (const [i, pixels] of widths.entries()) {
        const trigger = triggers.nth(i);
        const y = await center(trigger);
        await shot('source-' + pixels);
        await activate(trigger);
        const original = dialog.locator('img');
        await original.evaluate(e => e.decode());
        assert.equal(await original.evaluate(e => e.clientWidth), pixels);
        assert.equal(await original.getAttribute('src'), await trigger.locator('img').evaluate(e => e.currentSrc));
        await shot('original-' + pixels);
        if (mobile) await dialog.getByRole('button', { name: '닫기' }).tap();
        else await page.keyboard.press('Escape');
        await closedAt(trigger, y);
      }
    }

    let sources = 0;
    let zoom = 0;
    for (const slug of posts) {
      const path = '/posts/' + slug + '/';
      const html = readFileSync(join(root, path, 'index.html'), 'utf8');
      zoom += (html.match(/<img\b[^>]*\bdata-zoom\b/g) || []).length;
      if (!html.includes('class="figure-source"')) continue;
      await go(path);
      const labels = await page.locator('.figure-source > summary').allTextContents();
      assert.equal(new Set(labels).size, labels.length, slug);
      assert.ok(labels.every(label => !['원본 도해', '원본 자료'].includes(label)), slug);
      for (const source of await page.locator('.figure-source:has(img)').all()) {
        const toggle = source.locator('summary');
        await toggle.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await activate(toggle);
        const img = source.locator('img').first();
        await img.evaluate(e => e.decode());
        assert.ok(await img.isVisible(), slug);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), slug);
        await activate(toggle);
        assert.equal(await img.isVisible(), false);
        sources++;
      }
    }
    assert.ok(sources >= 37 && zoom >= 55);
    assert.deepEqual(errors, []);
    console.log(width, { sources, zoom });
    await page.close();
  }));
} finally {
  await browser.close();
}
