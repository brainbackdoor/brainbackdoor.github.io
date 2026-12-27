/** After pnpm build, with playwright and Chromium available:
 * node scripts/verify-reader.mjs [all|step] [dist] [optional screenshot directory]
 * The static site is served to a real browser with all outside requests blocked.
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join, resolve, sep } from 'node:path';
import { statSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [step = 'all', directory = 'dist', shots] = process.argv.slice(2);
const root = resolve(directory);
const site = 'https://edition.test';
const browser = await chromium.launch({ headless: true });
const errors = [];
try {
  await Promise.all(
    [
      [1280, 900],
      [768, 1024],
      [390, 844],
      [320, 740],
    ].map(async ([width, height]) => {
      const reduced = width === 320,
        touch = width === 390;
      const page = await browser.newPage({
        viewport: { width, height },
        hasTouch: touch,
        reducedMotion: reduced ? 'reduce' : 'no-preference',
        serviceWorkers: 'block',
      });
      page.setDefaultTimeout(4500);
      page.on('pageerror', (error) =>
        errors.push([width, page.url().slice(0, 100), error.name, error.message]),
      );
      await page.route('**/*', (route) => {
        const u = new URL(route.request().url());
        if (u.origin !== site) return route.abort();
        let path = resolve(root, '.' + decodeURIComponent(u.pathname));
        if (path !== root && !path.startsWith(root + sep)) return route.abort();
        if (statSync(path, { throwIfNoEntry: false })?.isDirectory())
          path = join(path, 'index.html');
        return statSync(path, { throwIfNoEntry: false })?.isFile()
          ? route.fulfill({ path })
          : route.fulfill({ status: 404, body: 'Not found' });
      });
      const run = (n) => step === 'all' || step === String(n);
      const one = (s) => page.locator(s).first();
      const settle = () =>
        page.evaluate(async () => {
          await document.fonts.ready;
          await new Promise((ok) =>
            requestAnimationFrame(() =>
              requestAnimationFrame(() => requestAnimationFrame(() => ok())),
            ),
          );
        });
      const go = async (path) => {
        let response = await page.goto(site + path);
        assert.equal(response.status(), 200);
        await settle();
      };
      const scroll = async (y) => {
        await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
        await settle();
      };
      const shot = async (name) => {
        await settle();
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          'overflow ' + name,
        );
        if (shots)
          await page.screenshot({
            path: join(shots, name + width + '.png'),
            animations: 'disabled',
          });
      };
      const selected = () => one('[data-selected]').getAttribute('id');
      try {
        if (run('playback')) {
          await go('/posts/tcp-error-recovery/');
          const activate = target => touch ? target.tap() : target.press('Enter');
          for (const [selector, name] of [['.animated-figure', 'tcp'], ['[data-figure-id]', 'lesson']]) {
            const figure = one(selector);
            const canvas = figure.locator('canvas').first();
            const toggle = figure.locator('button');
            const reveal = () => figure.evaluate(e => e.scrollIntoView({ block: 'end', behavior: 'instant' }));
            const time = () => canvas.getAttribute('data-elapsed');
            await reveal();
            await page.waitForFunction(s => !document.querySelector(s).closest('astro-island')?.hasAttribute('ssr'), selector);
            if (reduced) {
              assert.equal(await toggle.count(), 0);
              assert.equal(await figure.getAttribute('data-playing'), 'false');
              continue;
            }
            await page.waitForFunction(s => document.querySelector(s).dataset.playing === 'true', selector);
            assert.equal(await toggle.count(), 1, name + ' has one pause control');
            assert.equal(await toggle.innerText(), '멈춤');
            await page.waitForFunction(s => Number(document.querySelector(s + ' canvas').dataset.elapsed) > 1350, selector);
            await activate(toggle);
            await settle();
            assert.equal(await toggle.innerText(), '계속');
            assert.equal(await figure.getAttribute('data-playing'), 'false');
            const paused = await time();
            await shot(name + '-paused');
            await page.setViewportSize({width: width - 30, height});
            await settle();
            await page.setViewportSize({width, height});
            await scroll(1e6);
            await reveal();
            await settle();
            assert.equal(await time(), paused);
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await toggle.waitFor({state: 'hidden'});
            await page.emulateMedia({ reducedMotion: 'no-preference' });
            await toggle.waitFor();
            assert.equal(await time(), paused);
            assert.equal(await toggle.innerText(), '계속');
            await activate(toggle);
            await page.waitForFunction(([s, t]) => document.querySelector(s).dataset.playing === 'true'
              && Number(document.querySelector(s + ' canvas').dataset.elapsed) > Number(t), [selector, paused]);
            await scroll(1e6);
            await page.waitForFunction(s => document.querySelector(s).dataset.playing === 'false', selector);
          }
        }
        if (run('link-names')) {
          await go('/posts/f67aa01c-218b-4ada-8dcd-82ab9cce4b9c/');
          const kotlin = one('.post-content a[href$="#function-formatting"]');
          assert.equal(await page.locator('.post-content a[href$="#function-formatting"]').count(), 1);
          await kotlin.focus();
          await page.keyboard.press('Shift+Tab');
          await page.keyboard.press('Tab');
          assert.ok(await kotlin.evaluate(e => e === document.activeElement && e.offsetWidth > 0));
          await shot('named-code-link');
          await go('/posts/a1094dc5-8f5c-4725-be7c-8247fc273c44/');
          const sheet = one('.post-content figcaption a');
          assert.ok((await sheet.innerText()).includes('팀 회고'));
          assert.ok((await sheet.getAttribute('href')).startsWith('https://docs.google.com/spreadsheets/'));
          await shot('named-sheet');
        }
        if (run('contents')) {
          if (width <= 1050) {
            await go('/posts/7b4ef2a7-32e3-4b8e-b243-ec88a5e38708/');
            const summary = one('.post-mobile-toc summary');
            if (touch) await summary.tap();
            else await summary.press('Enter');
            const entries = page.locator('.post-mobile-toc li');
            assert.equal(await entries.count(), 5);
            assert.ok(await entries.evaluateAll(items => items.every(item => {
              const link = item.querySelector('a');
              const heading = document.getElementById(link.dataset.postToc);
              return getComputedStyle(item).listStyleType === 'none'
                && link.offsetHeight >= 40 && getComputedStyle(link).fontSize === '14px'
                && heading.textContent === link.textContent;
            })), 'single original heading and a readable tap target');
            await shot('contents-open');
          } else {
            await page.setViewportSize({ width: 1060, height: 640 });
            await go('/posts/623ea5b7-3623-4843-9926-8b29e76b9b71/');
            const last = page.locator('.post-content h2').last();
            await last.evaluate(e => e.scrollIntoView({ behavior: 'instant' }));
            await settle();
            const panel = one('.post-toc');
            assert.ok(await panel.evaluate(e => {
              const active = e.querySelector('[aria-current]');
              return active?.textContent.startsWith('10.')
                && active.getBoundingClientRect().bottom <= e.getBoundingClientRect().bottom + 1;
            }), 'current section visible inside the short sidebar');
            await shot('contents-end');
            await panel.evaluate(e => { e.scrollTop = 0; });
            await page.evaluate(() => window.scrollBy({top: 8, behavior: 'instant'}));
            await settle();
            assert.equal(await panel.evaluate(e => e.scrollTop), 0, 'respect manual navigation');
            await page.setViewportSize({ width, height });
          }
        }
        if (run('excerpts')) {
          const show = async (selector, name) => {
            const part = one(selector);
            await part.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
            await shot(name);
            assert.ok(await part.evaluate(e => e.scrollWidth <= e.clientWidth + 1), name);
          };
          const toggle = async (detail, child) => {
            const summary = detail.locator(':scope > summary');
            const activate = () => touch ? summary.tap() : summary.press('Enter');
            await activate();
            const content = detail.locator(child).first();
            await content.waitFor({ state: 'visible' });
            if (child === 'img') {
              await content.scrollIntoViewIfNeeded();
              await content.evaluate(e => e.decode());
            }
            await activate();
            assert.ok(!await content.isVisible());
          };
          await go('/posts/02773af9-5c93-43b5-89b4-bbab94536195/');
          await show('.numeric-table', 'packets');
          assert.equal(await page.locator('.numeric-table tbody tr').count(), 4);
          assert.ok(await one('.numeric-table').evaluate(e =>
            e.getBoundingClientRect().width <= e.parentElement.clientWidth + 1));
          for (const id of ['N09', 'N11']) {
            const selector = '.lesson-plot.lesson-layout--' + id;
            await show(selector, id);
            if (width < 400) {
              const limit = id === 'N09' ? 844 : 500;
              assert.ok((await one(selector).boundingBox()).height <= limit, id);
            }
            await toggle(one('.lesson-steps.lesson-layout--' + id), '.lesson-step');
          }
          await go('/posts/tcp-error-recovery/');
          const recovery = page.locator('.lesson-steps');
          assert.equal(await recovery.count(), 6);
          for (const detail of await recovery.all()) await toggle(detail, '.lesson-step');

          await go('/posts/9fcd92ce-d741-48a9-a0f5-4951c8400bd7/');
          await show('.media-definitions', 'docker');
          assert.equal(await page.locator('.media-definitions dt').count(), 4);
          assert.equal(await page.locator('.media-definitions .code-toolbar').count(), 0);
          await go('/posts/5d9c4e59-60bf-41d0-9d2a-b8125636a9c3/');
          await show('.media-outline', 'outline');
          assert.equal(await page.locator('.media-outline li').count(), 15);
          await toggle(one('.media-outline + details'), 'img');
          await go('/posts/d6132043-4fd1-4960-974c-26946e0224ce/');
          await show('.media-excerpt-lines', 'quote');
          assert.equal(await one('.media-excerpt-lines > span').evaluate(e => getComputedStyle(e).display), 'block');
          await show('figure[aria-label="개발 문화의 범위"]', 'scope');
          await toggle(one('figure[aria-label="개발 문화의 범위"] details'), 'img');

          for (const [slug, count] of [
            ['7b4ef2a7-32e3-4b8e-b243-ec88a5e38708', 2],
            ['80dbc9d7-ba32-4220-9b39-b536172264f2', 2],
            ['dfe2e77f-066e-46e9-a575-ed1e65157321', 2],
            ['1824fb4e-415b-4a61-8ec4-76e5102ee32f', 1],
          ]) {
            await go('/posts/' + slug + '/');
            const items = page.locator('details.figure-source');
            const labels = await items.locator('summary').allTextContents();
            assert.equal(new Set(labels).size, count);
            assert.ok(labels.every(name => name.endsWith(' 원본')));
            for (const detail of await items.all()) await toggle(detail, 'img');
          }
        }
        if (run('reading')) {
          await go('/posts/tcp-error-recovery/');
          // The same palette must reach the static SVG and its hydrated Canvas.
          const colors = await one('.post-content').evaluate((node) => {
            const style = getComputedStyle(node);
            return ['plot', 'blue', 'green', 'red'].map(key =>
              style.getPropertyValue('--color-figure-' + key).trim().toLowerCase());
          });
          assert.deepEqual(colors, ['#f8f9fa', '#228be6', '#12b886', '#fa5252']);
          await shot('reading');
        }
        if (run('materials')) {
          await go('/posts/ad9d2017-f854-4a97-bddb-6a8981dc14c1/');
          const smoke = page.locator('.code-block pre').filter({ hasText: '# smoke.js' }).first();
          await smoke.evaluate(e => window.scrollTo({ top: scrollY + e.getBoundingClientRect().top - 93, behavior: 'instant' }));
          await shot('code-contrast');
          assert.equal(await smoke.evaluate(e => getComputedStyle(e.querySelector('code')).fontSize),
            width <= 600 ? '12.5px' : '12px');
          assert.equal(await smoke.evaluate(e => getComputedStyle(e).backgroundColor), 'rgb(247, 244, 236)');
          await go('/posts/a1094dc5-8f5c-4725-be7c-8247fc273c44/');
          const surface = (selector) => one(selector).evaluate(e => getComputedStyle(e).backgroundColor);
          const tableColor = await surface('.post-content th');
          assert.equal(await page.locator('.post-content pre').count(), 0, 'speech is prose');
          const speech = page.locator('.post-content blockquote');
          assert.deepEqual(await speech.allTextContents(), Array(2).fill(
            '나는 3점이야. 아침에 지하철에 사람들이 너무 많아서 콩나물이 되어버린것 같아',
          ));
          assert.ok(await speech.evaluateAll(nodes => nodes.every(e =>
            e.scrollWidth <= e.clientWidth && e.previousElementSibling.previousElementSibling.textContent === '씨유')));
          await speech.first().evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await shot('dialogue');
          await go('/posts/7b4ef2a7-32e3-4b8e-b243-ec88a5e38708/');
          assert.equal(await surface('.code-toolbar'), tableColor);
          assert.equal(await surface('.code-block pre'), 'rgb(247, 244, 236)');
          assert.equal(await surface('.code-block'), await surface('.code-block pre'));
          assert.equal(await surface('.code-copy'), await surface('body'));
          assert.equal(await one('.code-copy').evaluate(e => getComputedStyle(e).borderColor),
            await one('.code-block').evaluate(e => getComputedStyle(e).borderColor));
          const blocks = page.locator('.code-block');
          const controlsMatch = () => blocks.evaluateAll(nodes => nodes.every(block => {
            const pre = block.querySelector('pre');
            return block.querySelector('.code-wrap').hidden === (pre.scrollWidth <= pre.clientWidth);
          }));
          const index = await blocks.evaluateAll(nodes => nodes.findIndex(block => {
            const e = block.querySelector('pre');
            return e.clientWidth && e.scrollWidth > e.clientWidth + 2;
          }));
          assert.ok(index >= 0);
          const block = blocks.nth(index);
          const directions = () => block.locator('.code-direction').textContent();
          const toggle = block.locator('.code-wrap');
          const copy = block.locator('.code-copy');
          const pre = block.locator('pre');
          const text = await pre.textContent();
          assert.equal(await page.locator('.code-wrap').count(), await blocks.count());
          assert.ok(await controlsMatch());
          await pre.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await shot('code-scroll');
          assert.equal(await directions(), '→');
          await pre.evaluate(e => { e.scrollLeft = (e.scrollWidth - e.clientWidth) / 2; });
          await settle();
          assert.equal(await directions(), '↔');
          await pre.evaluate(e => { e.scrollLeft = e.scrollWidth; });
          await settle();
          assert.equal(await directions(), '←');
          assert.equal(await page.evaluate(() => window.scrollX), 0);
          if (touch) await toggle.tap();
          else await toggle.press('Enter');
          await settle();
          assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
          assert.equal(await directions(), '');
          assert.ok(await pre.evaluate(e => e.clientWidth === e.scrollWidth));
          assert.equal(await pre.textContent(), text);
          await shot('code-wrap');
          // Keep real clipboard contents intact while checking both outcomes.
          await page.evaluate(() => {
            Object.defineProperty(navigator, 'clipboard', { value: {
              writeText: async text => { window.copied = text; },
            } });
          });
          await copy.click();
          assert.equal(await page.evaluate(() => window.copied), text);
          await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw Error(); }; });
          await copy.click();
          assert.equal(await page.evaluate(() => getSelection().toString()), text);
          assert.equal(await copy.innerText(), '선택됨');
          await toggle.click();
          await settle();
          assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
          assert.equal(await directions(), '→');
          await shot('materials');
          await page.setViewportSize({ width: width > 600 ? 390 : 1280, height });
          await settle();
          assert.ok(await controlsMatch());
          await page.setViewportSize({ width, height });
        }
        if (run('zoom')) {
          page.setDefaultTimeout(15000);
          for (const [slug, id] of [
            ['b065c018-114e-4897-9a53-98115cd9b382', 'fa757519-282a-4adf-b013-2620ebb11c20'],
            ['6c414539-eeb5-402c-a18e-3eb02209e487', '0999e034-1688-44fe-8155-616b2e1ec3e7'],
          ]) {
            await go('/posts/' + slug + '/');
            const trigger = page.locator('[id="' + id + '"] button');
            assert.equal(await trigger.count(), 1, 'technical image needs an original-size control');
            assert.equal(await page.locator('.post-content details .image-zoom').count(), 0);
            const image = trigger.locator('img');
            await trigger.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
            await image.evaluate(e => e.decode());
            await settle();
            const y = await page.evaluate(() => scrollY);
            const name = slug.startsWith('b065') ? 'settings' : 'docker';
            await shot(name);
            if (touch) {
              const box = await image.boundingBox();
              await image.tap({ position: { x: box.width * 0.65, y: box.height / 2 } });
            } else await trigger.press('Enter');
            const viewer = page.getByRole('dialog');
            const original = viewer.locator('img');
            await original.evaluate(e => e.decode());
            assert.equal(await original.evaluate(e => e.currentSrc), await image.evaluate(e => e.currentSrc));
            assert.ok(await original.getAttribute('alt'));
            assert.ok(await original.evaluate(e =>
              e.clientWidth === e.naturalWidth && e.clientHeight === e.naturalHeight));
            assert.ok(await viewer.evaluate(e => e.matches(':modal')));
            const area = viewer.locator('[tabindex="0"]');
            await settle();
            assert.ok(await area.evaluate((e, ratio) => {
              const max = e.scrollWidth - e.clientWidth;
              const target = Math.min(max, e.scrollWidth * ratio - e.clientWidth / 2);
              return Math.abs(e.scrollLeft - target) < 12;
            }, touch ? 0.65 : 0.5), 'center the selected detail');
            await shot(name + '-original');
            assert.ok(await area.evaluate(e => {
              e.scrollLeft = e.scrollWidth;
              return e.scrollLeft > 0;
            }));

            if (touch) await viewer.getByRole('button', { name: '닫기' }).tap();
            else await page.keyboard.press('Escape');
            await settle();
            assert.equal(await viewer.count(), 0);
            assert.equal(await page.evaluate(() => scrollY), y);
            assert.ok(await trigger.evaluate(e => e === document.activeElement));
            await trigger.click();
            await viewer.getByRole('button', { name: '닫기' }).click();
            assert.equal(await page.evaluate(() => scrollY), y);
            await settle();
            const reopened = await trigger.evaluate(async button => {
              const dialog = document.querySelector('#image-viewer');
              button.click();
              const closed = new Promise(resolve =>
                dialog.addEventListener('close', resolve, { once: true }));
              dialog.close();
              button.click();
              await closed;
              const stillVisible = dialog.open && !!dialog.querySelector('img');
              dialog.close();
              return stillVisible;
            });
            assert.ok(reopened, 'closing a previous preview should not clear the new image');
            // dialog.close() queues the close event. Observe its return before navigating away.
            await page.waitForFunction(() => !history.state?.imagePreview);
            await settle();
            assert.ok(await trigger.evaluate(e => e === document.activeElement));
          }
          for (const route of ['2024-retrospect', 'tcp-error-recovery']) {
            await go('/posts/' + route + '/');
            assert.equal(await page.locator('.image-zoom').count(), 0, route);
          }
          page.setDefaultTimeout(4500);
        }
        if (run(1)) {
          await go('/');
          const first = await selected(),
            date = one('[data-poster] svg:visible');
          const size = async () => (await date.boundingBox()).width;
          const full = await size();
          for (const y of [2, 8]) {
            await scroll(y);
            assert.equal(await selected(), first, 'small scroll jumps to another post');
          }
          await scroll(115);
          const mid = await size();
          await scroll(265);
          const end = await size();
          if (touch)
            assert.ok(
              full > mid && mid > end && end > full * 0.4,
              'sticky date should shrink progressively',
            );
          else assert.equal(end, full);
          await shot('scroll');
          await scroll(0);
          assert.equal(await size(), full);
          if (width === 1280) {
            const second = page.locator('.post-index a').nth(1);
            const y = await second.evaluate((e) => {
              const r = e.getBoundingClientRect(),
                a = document.querySelector('.post-index a').getBoundingClientRect();
              return Math.round((r.top + r.bottom - a.top - a.bottom) / 4);
            });
            await scroll(y - 4);
            const before = await selected();
            await scroll(y + 2);
            assert.equal(await selected(), before, 'boundary oscillation');
            await scroll(y + 18);
            assert.notEqual(await selected(), before);
          }
          const link = page.locator('.post-index a').nth(6);
          const id = await link.getAttribute('id');
          await link.click();
          await page.waitForSelector('.article-head');
          await one('[data-reading-return]').click();
          await page.waitForSelector('.post-index');
          await page.waitForFunction(
            (key) => document.querySelector('[data-selected]')?.id === key,
            id,
          );
          await go('/journal/');
          await shot('journal');
          assert.ok(
            await page.evaluate(
              () =>
                parseFloat(getComputedStyle(document.querySelector('.post-year-label')).fontSize) <=
                17,
            ),
            'year label too strong',
          );
          for (const year of ['2020', '2018', '2025']) {
            await one('[data-years] a[href="#year-' + year + '"]').click();
            await settle();
            assert.equal(
              await one('[data-years] [aria-current]').getAttribute('href'),
              '#year-' + year,
            );
            assert.ok(
              await one('#year-' + year + ' a').evaluate((e) => {
                const r = e.getBoundingClientRect();
                return r.top >= 0 && r.bottom <= innerHeight;
              }),
            );
          }
        }
        if (run('journal-end')) {
          for (const mode of ['reduce', 'no-preference']) {
            await page.emulateMedia({ reducedMotion: mode });
            await go('/journal/');
            const lastYear = page.locator('[data-years] a:visible').last();
            const href = await lastYear.getAttribute('href');
            const last = page.locator(href + ' .post-index a').last();
            if (touch) await lastYear.tap();
            else await lastYear.click();
            await settle();
            for (const state of ['anchor', 'end']) {
              if (state === 'end') await scroll(1e6);
              assert.equal(await one('[data-years] [aria-current]').getAttribute('href'), href);
              const visible = await last.evaluate((link) => {
                const menu = document.querySelector('.index-margin').getBoundingClientRect();
                const box = link.getBoundingClientRect();
                // Hit-test the unadjusted viewport. Locator clicks can scroll a clipped row into view.
                return (menu.right <= box.left || menu.bottom <= box.top) &&
                  box.bottom <= innerHeight && [box.left + 12, box.right - 12].every((x) =>
                    [box.top + 2, (box.top + box.bottom) / 2, box.bottom - 2].every((y) =>
                      document.elementFromPoint(x, y)?.closest('a') === link));
              });
              assert.ok(visible, mode + ' ' + state + ' last article is obscured');
            }
            await shot('journal-end-' + mode);
            if (touch) {
              const box = await last.boundingBox();
              const url = await last.evaluate((e) => e.href);
              await page.touchscreen.tap(box.x + 20, box.y + 5);
              await page.waitForURL(url);
              await one('[data-reading-return]').click();
              await page.waitForSelector('[data-years]');
              await settle();
              assert.ok(Math.abs((await last.boundingBox()).y - box.y) < 2);
            }
          }
          await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
        }
        if (run('home-end')) {
          for (const mode of ['no-preference', 'reduce']) {
            await page.emulateMedia({ reducedMotion: mode });
            await go('/');
            const { down, up, expected } = await page.evaluate(async () => {
              const rows = [...document.querySelectorAll('.post-index a')];
              const max = document.documentElement.scrollHeight - innerHeight;
              const start = Math.max(0, max - innerHeight);
              const walk = async (from, to) => {
                const seen = [];
                const steps = Math.max(1, Math.ceil(Math.abs(to - from) / 20));
                for (let i = 0; i <= steps; i++) {
                  scrollTo({ top: from + (to - from) * i / steps, behavior: 'instant' });
                  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
                  const row = document.querySelector('[data-selected]');
                  const code = [...document.querySelectorAll('svg[data-number]')]
                    .find((el) => el.getClientRects().length);
                  const date = [...code.querySelectorAll('[data-digit]')]
                    .map((digit) => digit.dataset.digit).join('');
                  if (date !== row.dataset.numberDate) throw Error('date does not match row');
                  const index = rows.indexOf(row);
                  if (index !== seen.at(-1)) seen.push(index);
                }
                return seen;
              };
              return {
                down: await walk(start, max),
                up: await walk(max, start),
                expected: rows.map((_, i) => i),
              };
            });
            // The six rows just before the last article must all be reached in both directions.
            assert.deepEqual(down.slice(-7), expected.slice(-7), mode + ' scroll down');
            assert.deepEqual(up.slice(0, 7), expected.slice(-7).reverse(), mode + ' scroll up');
            assert.deepEqual(down, expected.slice(down[0]));
            assert.deepEqual(up, expected.slice(up.at(-1)).reverse());
            await scroll(1e6);
            await shot('home-end-' + mode);
            const links = page.locator('.post-index a');
            const previous = links.nth(-2);
            if (width > 760) {
              await previous.hover();
              assert.equal(await selected(), await previous.getAttribute('id'));
            }
            await links.last().focus();
            await page.keyboard.press('Shift+Tab');
            await settle();
            assert.equal(await selected(), await previous.getAttribute('id'));
          }
          await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
        }
        if (run(2)) {
          await go('/');
          const quote = one('#passage'),
            toggle = one('[aria-controls="passage"]');
          assert.equal(await quote.count(), 1);
          assert.equal(await quote.isVisible(), width > 760);
          await shot('home');
          if (width > 760) {
            await one('#post-springcamp-2026').focus();
            assert.match(await quote.innerText(), /톰캣/);
            const same = page.locator('[data-number-year="2023"][data-number-date="1109"]');
            assert.equal(await same.count(), 7);
            const samples = new Set();
            for (const row of await same.all()) {
              await row.focus();
              await settle();
              assert.equal(
                await quote.getAttribute('cite'),
                await row.evaluate((e) => new URL(e.href).pathname),
              );
              samples.add(await quote.innerText());
            }
            assert.equal(samples.size, 7);
            await same.first().hover();
            await settle();
            assert.equal(await quote.innerText(), Array.from(samples)[0]);
            await shot('same-day');
            await toggle.click();
            assert.equal(await quote.isVisible(), false);
            await same.last().focus();
            assert.equal(await quote.isVisible(), false);
            await toggle.click();
            assert.ok(await quote.isVisible());
            if (width === 1280) {
              const missing = await page.evaluate(async () => {
                const normalize = (s) => s.replace(/\s+/g, ' ').trim();
                const bad = [];
                for (const row of document.querySelectorAll('.post-index a[data-passage]')) {
                  const doc = new DOMParser().parseFromString(
                    await (await fetch(row.href)).text(),
                    'text/html',
                  );
                  if (
                    !normalize(doc.querySelector('.post-content')?.textContent || '').includes(
                      normalize(row.dataset.passage),
                    )
                  )
                    bad.push(row.id);
                }
                return bad;
              });
              assert.deepEqual(missing, []);
            }
            await same.first().evaluate((e) => {
              delete e.dataset.passage;
              e.focus();
            });
            assert.equal(await quote.isVisible(), false);
            assert.equal(await toggle.isVisible(), false);
          }
        }
        if (run(3)) {
          await go('/posts/tcp-error-recovery/');
          const section = one('.related-posts');
          assert.deepEqual(await section.locator('a strong').allTextContents(), [
            'TCP keep-alive',
            'bufferbloat과 buffer overflow',
          ]);
          await section.scrollIntoViewIfNeeded();
          await shot('related');
          if (width === 1280) {
            await go('/');
            const pairs = await page.evaluate(async () => {
              const rows = [...document.querySelectorAll('.post-index a')];
              const paths = new Set(rows.map((e) => e.pathname.replace(/\/$/, '')));
              const combinations = new Set();
              for (const row of rows) {
                const doc = new DOMParser().parseFromString(
                  await (await fetch(row.href)).text(),
                  'text/html',
                );
                const links = (s) =>
                  [...doc.querySelectorAll(s + ' a')].map((a) => a.pathname.replace(/\/$/, ''));
                const recs = links('.related-posts'),
                  excluded = links('.adjacent-nav').concat(row.pathname.replace(/\/$/, ''));
                if (
                  new Set(recs).size !== recs.length ||
                  recs.length > 2 ||
                  recs.some((p) => !paths.has(p) || excluded.includes(p))
                )
                  throw Error('bad recommendations for ' + row.id);
                if (recs.length === 2) combinations.add(recs.sort().join(','));
              }
              return combinations.size;
            });
            assert.ok(pairs >= 45, 'expected at least the initial 45 distinct reading pairs');
          }
        }
        if (run('margin-fit')) {
          const margin = one('.index-margin');
          const position = () => margin.evaluate(el => getComputedStyle(el).position);
          for (const path of ['/', '/journal/', '/tech/', '/curricula/', '/tech/infra/']) {
            await page.setViewportSize({width, height: 640});
            await go(path);
            await scroll(await page.evaluate(() => document.documentElement.scrollHeight / 2));
            await shot('margin-' + (path.split('/').filter(Boolean).join('-') || 'home'));
            if (width === 1280) {
              assert.equal(await position(), 'sticky', path);
              assert.ok(await margin.evaluate(el => {
                const r = el.getBoundingClientRect();
                return r.top >= 0 && r.bottom <= innerHeight;
              }), path);
              if (path === '/') {
                const misses = await page.locator('.post-index a[data-number-date]').evaluateAll(async rows => {
                  const rail = document.querySelector('.index-margin');
                  const failures = [];
                  for (const row of rows) {
                    row.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse' }));
                    await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));
                    const box = rail.getBoundingClientRect();
                    if (box.top < 0 || box.bottom > innerHeight)
                      failures.push([row.id, box.height]);
                  }
                  return failures;
                });
                assert.deepEqual(misses, [], 'home margin clipped after changing reading selection');
              }
              await margin.evaluate(el => el.style.paddingBottom = '110vh');
              await settle();
              assert.equal(await position(), 'static', 'oversize ' + path);
              await margin.evaluate(el => el.style.removeProperty('padding-bottom'));
              await settle();
              assert.equal(await position(), 'sticky', 'restored ' + path);
            } else if (width <= 760) {
              assert.equal(await position(), 'static', path);
            }
            await page.setViewportSize({width, height});
            await settle();
            if (width <= 760) {
              const poster = path === '/' || path === '/journal/';
              assert.equal(await position(), poster ? 'sticky' : 'static', 'portrait ' + path);
            } else if (width === 1280) {
              assert.equal(await position(), 'sticky', 'regular ' + path);
            }
          }
        }
        if (run('course-flow')) {
          const follow = async (link, href) => {
            await Promise.all([
              page.waitForURL(site + href),
              touch ? link.tap() : link.press('Enter'),
            ]);
            await settle();
          };
          for (const path of ['/curricula/', '/tech/infra/']) {
            await go(path);
            const missions = await page.locator('.mission').evaluateAll(nodes =>
              nodes.map(node => ({
                id: node.id,
                links: [node.querySelector('.links a'), ...node.querySelectorAll('.stage')]
                  .map(a => ({ id: a.id, href: a.getAttribute('href'), label: a.querySelector(':scope > span:nth-of-type(2)')?.textContent })),
              })),
            );
            for (const {id, links} of missions) {
              await follow(one('#' + links[0].id), links[0].href);
              for (const [i, lesson] of links.entries()) {
                const next = links[i + 1];
                const destination = next?.href ?? path + '#' + id;
                const first = one('.related-posts a');
                assert.equal(await first.getAttribute('href'), destination);
                assert.deepEqual(await page.locator('[data-reading-return]').evaluateAll(rows =>
                  rows.map(row => row.getAttribute('href'))), Array(2).fill(path + '#' + lesson.id));
                assert.ok(await one('[data-section="curricula"][aria-current]').isVisible());
                if (next) {
                  assert.ok((await first.innerText()).includes('다음 실습 0' + (i + 1)));
                  assert.equal(await first.locator('strong').innerText(), next.label);
                  const paths = await page.locator('.post-navigation a').evaluateAll(rows =>
                    rows.map(a => a.pathname.replace(/\/$/u, '')));
                  assert.equal(paths.length, new Set(paths).size);
                }
                const sameMission = await page.locator('.post-navigation a').evaluateAll(rows =>
                  rows.map(a => a.getAttribute('href')));
                for (const { href } of links) {
                  const root = href.split('/?')[0];
                  assert.ok(sameMission.filter(url => url.startsWith(root)).every(url => url === href));
                }
                if (id === 'mission-conference' && i === 1 && path === '/curricula/') {
                  await scroll(1e6);
                  await shot('course-next');
                }
                await follow(first, destination);
              }
              assert.ok(await one('#' + id).evaluate(el =>
                el.getBoundingClientRect().top >= 0 && el.getBoundingClientRect().top < innerHeight));
            }
            await go(missions[0].links[1].href.split('?')[0]);
            assert.equal(await one('[data-reading-return]').getAttribute('href'), '/posts/');
            assert.equal(await page.locator('.post-navigation a[href*="from="]').count(), 0);
          }
        }
        if (run(4)) {
          await go('/tech/');
          const title = one('.post-index a > span');
          await shot('tech');
          assert.equal(await title.evaluate((e) => getComputedStyle(e).textWrapStyle), 'balance');
          assert.ok(
            await page
              .locator('.post-index a')
              .evaluateAll((rows) =>
                rows.every(
                  (e) =>
                    e.querySelector('span').getBoundingClientRect().right <
                    e.querySelector('time').getBoundingClientRect().left,
                ),
              ),
          );
          for (const [path, from] of [
            ['/curricula/', 'curricula'],
            ['/tech/infra/', 'infra'],
          ]) {
            await go(path);
            const title = one('.syllabus h1');
            assert.equal(await title.innerText(), '인프라공방');
            assert.equal(await title.locator('a, button, [tabindex]').count(), 0, 'duplicate course link');
            assert.equal(await title.evaluate(e => getComputedStyle(e).color), 'rgb(35, 59, 187)');
            for (const id of ['resources', 'mission']) {
              const link = one('.syllabus nav a[href="#' + id + '"]');
              if (touch) await link.tap();
              else await link.press('Enter');
              await page.waitForFunction(id => {
                const heading = document.getElementById(id).getBoundingClientRect();
                return location.hash === '#' + id && heading.top >= 0 && heading.top < innerHeight
                  && document.querySelector('.syllabus nav [aria-current]')?.hash === '#' + id;
              }, id);
            }
            await go(path);
            const guides = page.locator('.syllabus a[id^=post-]');
            assert.deepEqual(await guides.allTextContents(), ['학습 목표', '미션 진행방법']);
            for (const [s, n] of [
              ['.mission .stage', 6],
              ['.mission .links a[id^=post-]', 2],
              ['.mission a[href^="/tech/infra"]', 0],
              ['.mission a[href^="https://github.com/"]', 2],
              ['#resources .course-reading a', 11],
              ['.syllabus nav [aria-current]', 1],
              ['.syllabus a[href*="inflearn.com"]', 1],
            ]) {
              assert.equal(await page.locator(s).count(), n, s);
            }
            await shot(from);
            for (let i = 0; i < 2; i++) {
              if (i === 1 && width > 760) await scroll(10000);
              const guide = guides.nth(i),
                id = await guide.getAttribute('id');
              const position = await page.evaluate(() => scrollY);
              await guide.press('Enter');
              await page.waitForSelector('.article-head');
              assert.equal(new URL(page.url()).search, '?from=' + from);
              const back = one('[data-reading-return]');
              await page.waitForFunction(
                (hash) => document.querySelector('[data-reading-return]').hash === hash,
                '#' + id,
              );
              await back.press('Enter');
              await page.waitForFunction((id) => document.activeElement?.id === id, id);
              await settle();
              assert.equal(new URL(page.url()).pathname, path);
              if (width > 760)
                assert.ok(
                  Math.abs((await page.evaluate(() => scrollY)) - position) < 4,
                  'sticky link lost reading position',
                );
            }
          }
        }
        if (run(5)) {
          const search = async (query) => {
            await go('/search/?q=' + encodeURIComponent(query));
            await page.waitForSelector('[data-search-pending]', { state: 'detached' });
            await settle();
          };
          await search('TCP');
          const rows = page.locator('#search-results li a[id^="post-"]');
          const highlights = page.locator('#search-results li small mark');
          const rank = await page.evaluate(async () => {
            const api = await import('/pagefind/pagefind.js');
            return Promise.all(
              (await api.search('TCP')).results.map(async (r) =>
                new URL((await r.data()).url, location.href).pathname.replace(/\/$/, ''),
              ),
            );
          });
          assert.ok((await rows.count()) >= 7);
          assert.deepEqual(
            await rows.evaluateAll((links) => links.map((e) => e.pathname.replace(/\/$/, ''))),
            rank,
          );
          assert.ok(
            (await highlights.count()) >= 3,
            'missing Pagefind body matches',
          );
          assert.match(await one('#search-results small mark').innerText(), /^TCP$/i);
          await shot('search');
          const id = await rows.nth(1).getAttribute('id');
          await rows.nth(1).press('Enter');
          await page.waitForSelector('.article-head');
          await one('[data-reading-return]').press('Enter');
          await page.waitForFunction((key) => document.activeElement?.id === key, id);
          assert.equal(await one('#query').inputValue(), 'TCP');
          assert.equal(await rows.count(), rank.length);
          await search('SpringCamp');
          assert.equal(await rows.count(), 1);
          assert.equal(await highlights.count(), 0, 'title-only match');
          await search('톰캣');
          assert.ok((await highlights.count()) > 0);
          await search('qzwtivl'.repeat(40));
          assert.equal(
            await highlights.count(),
            0,
            'partial index tokens are not literal matches',
          );
          await shot('long-search');
          await search('zxqwryiizpq');
          assert.equal(await rows.count(), 0);
          assert.ok(await one('#search-alternative').isVisible());
          await page.route('**/pagefind/pagefind.js', (r) => r.abort(), { times: 1 });
          await search('test');
          assert.match(await one('#search-status').innerText(), /못했습니다/);
        }
        if (run(6)) {
          await page.addInitScript(() => {
            window.addEventListener('pagereveal', (event) => {
              window.dateEffects = [];
              if (event.viewTransition)
                event.viewTransition.ready.then(
                  () => {
                    window.dateEffects = document
                      .getAnimations()
                      .map((a) => a.effect?.pseudoElement || a.animationName || '')
                      .filter((n) => n.includes('reading-date'));
                  },
                  () => {},
                );
            });
          });
          for (const [path, sel] of [
            ['/', '[data-number-year="2023"][data-number-date="1109"]'],
            ['/tech/', '.post-index a'],
            ['/posts/', '.post-index a'],
            ['/journal/', '.post-index a'],
            ['/search/?q=TCP', '#search-results .post-index a'],
          ]) {
            await go(path);
            await page.waitForSelector('[data-search-pending]', { state: 'detached' });
            const item = page.locator(sel).nth(path === '/' ? 2 : 0);
            const expected = await item.getAttribute('data-number-date');
            const id = await item.getAttribute('id');
            if (touch) await item.tap();
            else await item.press('Enter');
            await page.waitForSelector('.dateline svg');
            await settle();
            assert.equal(
              await page
                .locator('.dateline [data-digit]')
                .evaluateAll((ns) => ns.map((n) => n.dataset.digit).join('')),
              expected,
            );
            assert.equal(
              await one('[data-reading-return]').getAttribute('data-reading-return'),
              id.slice(5),
            );
            if (!reduced)
              await page.waitForFunction(() => window.dateEffects?.length > 0, null, {
                timeout: 1500,
              });
            else assert.deepEqual(await page.evaluate(() => window.dateEffects), []);
            if (!reduced) {
              const effects = await page.evaluate(() => window.dateEffects);
              for (const name of ['old', 'group', 'new']) {
                assert.ok(
                  effects.includes('::view-transition-' + name + '(reading-date)'),
                  path + ' date ' + name,
                );
              }
            }
            if (path === '/') await shot('reading');
            await one('[data-reading-return]').click();
            await page.waitForSelector('#' + id);
            await settle();
            assert.deepEqual(await page.evaluate(() => window.dateEffects), []);
          }
          await go('/posts/tcp-error-recovery/');
          assert.deepEqual(await page.evaluate(() => window.dateEffects), []);
          const next = await one('.related-posts a').evaluate((a) => a.pathname);
          await one('.related-posts a').click();
          await page.waitForURL(
            (url) => url.pathname.replace(/\/$/, '') === next.replace(/\/$/, ''),
          );
          await page.waitForSelector('.article-head');
          await settle();
          assert.deepEqual(await page.evaluate(() => window.dateEffects), []);
        }
        if (run('visit')) {
          const mission = '#post-7b4ef2a7-32e3-4b8e-b243-ec88a5e38708';
          const activate = (link) => touch ? link.tap() : link.press('Enter');
          for (const [path, selector, footer] of [
            ['/tech/', mission, true],
            ['/tech/?topic=guide', mission, false],
            ['/curricula/', '.syllabus .links a', false],
          ]) {
            await go(path);
            const guide = selector !== mission;
            const row = one(selector);
            const top = (await row.boundingBox()).y;
            await scroll(guide && width > 760 ? 800 : Math.max(0, top - height * 0.37));
            const start = await page.evaluate(() => scrollY);
            const y = (await row.boundingBox()).y;
            await activate(row);
            await page.waitForSelector('.article-head');
            const compact = await one('.post-mobile-toc summary').isVisible();
            if (compact) await activate(one('.post-mobile-toc summary'));
            const links = page.locator(compact ? '.post-mobile-toc a' : '.post-toc ol a');
            await activate(links.nth(guide ? 1 : 2));
            await page.waitForFunction(() => {
              const target = document.querySelector('.post-content h2:target');
              return target && Math.abs(target.getBoundingClientRect().top) < 100;
            });
            if (footer) await scroll(1e6);
            const back = page.locator('[data-reading-return]');
            await activate(footer ? back.last() : back.first());
            await page.waitForURL((u) => u.pathname + u.search === path);
            await settle();
            const restored = (await row.boundingBox()).y;
            assert.ok(Math.abs(restored - y) < 3, path + ' after TOC: ' + y + ' → ' + restored);
            if (!touch) assert.ok(await row.evaluate(e => e === document.activeElement));
            if (guide && width > 760)
              assert.ok(Math.abs((await page.evaluate(() => scrollY)) - start) < 3);
            if (footer) await shot('return-after-toc');
          }
          await go('/posts/7b4ef2a7-32e3-4b8e-b243-ec88a5e38708/');
          assert.equal(await one('[data-reading-return]').getAttribute('href'), '/posts/');
        }
        if (run('keyboard')) {
          await go('/posts/7b4ef2a7-32e3-4b8e-b243-ec88a5e38708/');
          await page.keyboard.press('Tab');
          assert.equal(await page.evaluate(() => document.activeElement.hash), '#main-content');
          await page.keyboard.press('Tab');
          assert.equal(await page.evaluate(() => document.activeElement.innerText.trim()), '목차로 이동');
          await shot('skip-to-contents');
          await page.keyboard.press('Enter');
          if (width <= 1050) {
            assert.ok(await one('.post-mobile-toc summary').evaluate(e => e === document.activeElement));
            await page.keyboard.press('Enter');
            await page.keyboard.press('Tab');
          }
          const toc = one(width <= 1050 ? '.post-mobile-toc a' : '.post-toc ol a');
          assert.ok(await toc.evaluate(e => e === document.activeElement), 'first section focused');
          await page.keyboard.press('Enter');
          await page.waitForFunction(() => {
            const target = document.querySelector('.post-content h2:target');
            return target && Math.abs(target.getBoundingClientRect().top) < 90;
          });
          await settle();
          const pre = one('.post-content pre');
          await one('.code-copy').focus();
          await page.keyboard.press('Tab');
          await settle();
          assert.ok(await pre.evaluate(e => {
            const style = getComputedStyle(e);
            return e.matches(':focus-visible') && parseFloat(style.outlineWidth) >= 2
              && parseFloat(style.outlineOffset) <= -parseFloat(style.outlineWidth);
          }), 'code focus outline must be within the scrollport');
          await shot('code-focus');
          await go('/posts/95248237-c6a4-4489-a51e-6c548c0c103c/');
          assert.equal(await page.locator('.plain-skip').count(), 1, 'no empty TOC shortcut');
        }
        if (run('profile')) {
          await go('/about/');
          const mail = one('.profile-mail');
          assert.match(await mail.innerText(), /강의·협업 문의/);
          assert.equal(await mail.getAttribute('href'), await one('.contact-mail').getAttribute('href'));
          assert.equal(await page.locator('[data-toc]').count(), 7);
          await shot('profile-first');
          for (const [id, text] of [
            ['culture', '개발 문화'], ['projects', '사업·프로젝트'], ['activity', '강의·대외활동'],
          ]) {
            const link = one('#intro a[href="#' + id + '"]');
            assert.ok((await link.innerText()).includes(text));
            assert.ok(await link.evaluate(e => {
              const r = e.getBoundingClientRect();
              return r.top >= 0 && r.bottom <= innerHeight && r.height > 0 && e.getClientRects().length === 1;
            }), 'one visible link in the first viewport: ' + text);
            if (touch) await link.tap();
            else await link.press('Enter');
            await page.waitForFunction(id => {
              const current = document.querySelector('[data-toc][aria-current]');
              const y = document.getElementById(id).getBoundingClientRect().top;
              return location.hash === '#' + id && current?.hash === location.hash && y >= 0 && y < 65;
            }, id);
            if (id === 'activity') {
              await shot('profile-activity');
              const inquiry = one('#activity a[href^="mailto:"]');
              assert.equal(await inquiry.isVisible(), width <= 760, 'activity inquiry on a single column');
              if (width <= 760) {
                assert.equal(await inquiry.getAttribute('href'), await mail.getAttribute('href'));
                assert.equal(await inquiry.innerText(), await mail.innerText());
                assert.ok(await inquiry.evaluate(el => {
                  const { left, right, top, bottom, height } = el.getBoundingClientRect();
                  const heading = document.querySelector('#activity h2').getBoundingClientRect();
                  return left > heading.right && top <= heading.top && bottom >= heading.bottom &&
                    bottom <= innerHeight && height >= 44 &&
                    el.contains(document.elementFromPoint((left + right) / 2, (top + bottom) / 2));
                }), 'activity inquiry beside heading');
                await one('#activity').focus();
                await page.keyboard.press('Tab');
                assert.ok(await inquiry.evaluate(el => el === document.activeElement));
                await page.addStyleTag({content: '#activity h2, #activity a[href^="mailto:"]{font-size:36px!important}'});
                await settle();
                assert.ok(await inquiry.evaluate(el => {
                  const box = el.getBoundingClientRect();
                  const heading = document.querySelector('#activity h2').getBoundingClientRect();
                  const grid = document.querySelector('#activity ul').getBoundingClientRect();
                  return box.top >= heading.bottom && box.right <= innerWidth && grid.top - box.bottom >= 8;
                }), 'enlarged inquiry below heading');
                await shot('profile-activity-large');
              }
            }
            await go('/about/');
          }
          if (width <= 760) {
            const summary = one('.profile-toc summary');
            if (touch) await summary.tap();
            else await summary.press('Enter');
            await shot('profile-expanded');
            assert.ok(await one('.profile-toc').evaluate(e => e.open));
          }
        }
        console.log('PASS', step, width);
      } catch (error) {
        errors.push([
          width,
          page.url(),
          error.message.slice(0, 210),
          error.stack.split('\n').find((l) => l.includes('verify-reader')),
        ]);
      } finally {
        await page.close();
      }
    }),
  );
} finally {
  await browser.close();
}
if (errors.length) {
  console.error(errors);
  process.exitCode = 1;
}
