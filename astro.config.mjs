// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import pagefind from 'astro-pagefind';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { legacyRedirects } from './src/lib/posts.ts';

// Loading errors must stop the build instead of publishing aliases in the sitemap.
/** @type {import('./src/lib/posts').LegacySourcePage[]} */
const migrationPages = JSON.parse(readFileSync(new URL('./docs/migration-inventory.json', import.meta.url), 'utf8')).pages;
const canonicalPaths = new Set(migrationPages.flatMap(page =>
  page.collectionStatus === 'collected' && page.targetPath ? [page.targetPath.split(/[?#]/, 1)[0]] : []));
const legacyPaths = new Set(legacyRedirects(migrationPages, canonicalPaths)
  .map(({ path }) => path)
  .filter(path => !canonicalPaths.has(path)));

// Page metadata is the source of indexing policy; do not parse frontmatter again here.
const noindexPaths = new Set();

// GitHub Light tokens that need more contrast against the article's #f7f4ec code surface.
const codeInk = new Map([
  ['#E36209', '#AC4909'],
  ['#D73A49', '#B52E3A'],
  ['#22863A', '#1A7330'],
  ['#6A737D', '#555E68'],
]);

// 사용자 사이트와 커스텀 도메인 모두 루트에서 제공하므로 base path가 없다.
export default defineConfig({
  site: 'https://www.brainbackdoor.com',
  integrations: [
    react(),
    // 원문 이전 시 따옴표·대시 등 문장 부호를 자동 치환하지 않는다.
    mdx({ smartypants: false }),
    {
      name: 'exclude-noindex-pages-from-sitemap',
      hooks: {
        'astro:build:generated': ({ dir }) => {
          noindexPaths.clear();
          const root = fileURLToPath(dir);
          /** @param {string} relative */
          function collect(relative) {
            for (const entry of readdirSync(join(root, relative), { withFileTypes: true })) {
              const path = join(relative, entry.name);
              if (entry.isDirectory()) {
                if (!['content', '_astro', 'pagefind', '__review'].includes(entry.name)) collect(path);
              } else if (entry.name.endsWith('.html')) {
                const html = readFileSync(join(root, path), 'utf8');
                if (/<meta\s+name="robots"\s+content="[^"]*\bnoindex\b[^"]*"\s*\/?\>/.test(html)) {
                  const urlPath = '/' + path.split('\\').join('/').replace(/(?:^|\/)index\.html$/, '').replace(/\.html$/, '');
                  noindexPaths.add(urlPath.replace(/\/+$/, '') || '/');
                }
              }
            }
          }
          collect('');
        },
      },
    },
    sitemap({
      filter: page => {
        const path = decodeURIComponent(new URL(page).pathname).replace(/\/+$/, '') || '/';
        return !legacyPaths.has(path) && !noindexPaths.has(path);
      },
    }),
    pagefind(),
    {
      name: 'separate-vite-caches',
      hooks: {
        'astro:config:setup': ({ command, updateConfig }) => {
          // 빌드의 production React 캐시가 실행 중인 dev 서버를 덮어쓰지 않게 한다.
          updateConfig({ vite: { cacheDir: `node_modules/.vite/${command}` } });
        },
      },
    },
  ],
  i18n: {
    defaultLocale: 'ko',
    locales: ['ko', 'en'],
    routing: {
      // 한국어는 prefix 없이 / 로, 영어는 /en/ 으로
      prefixDefaultLocale: false,
    },
  },
  markdown: {
    shikiConfig: {
      theme: 'github-light',
      wrap: false,
      transformers: [
        {
          tokens(lines) {
            for (const line of lines) {
              for (const token of line) {
                if (token.color) token.color = codeInk.get(token.color.toUpperCase()) ?? token.color;
              }
            }
          },
          // Shiki가 pre에 박는 인라인 배경색을 걷어낸다.
          // 인라인 스타일은 CSS로 덮을 수 없어 !important가 필요해지는데,
          // 그러면 이후 어떤 규칙도 코드블록 배경을 조정할 수 없게 된다.
          pre(node) {
            const style = String(node.properties.style ?? '');
            node.properties.style = style.replace(/background-color:[^;]*;?/g, '');
          },
        },
      ],
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
