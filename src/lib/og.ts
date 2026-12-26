import { createElement } from 'react';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { readFileSync } from 'node:fs';
import { editionFigures, figureForm, publicationCode } from './edition';
import { getYear } from './date';

export function cardKey(path: string) {
  return path.replace(/^\/|\/$/g, '') || 'home';
}

export function cardPath(path: string, noindex = false) {
  return '/og/' + (noindex ? 'default' : cardKey(path)) + '.png';
}

export function cardArt(title: string, pubDate?: Date) {
  return pubDate
    ? { title, code: publicationCode(pubDate), year: getYear(pubDate) }
    : { title };
}

const fonts: Parameters<typeof satori>[1]['fonts'] = [
  { name: 'Manrope', data: readFileSync('src/assets/og-fonts/manrope-800.woff'), weight: 800 },
  { name: 'PlexKR', data: readFileSync('src/assets/og-fonts/plexkr-700.woff'), weight: 700 },
];

function imageURI(svg: string) {
  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
}

const mark = imageURI(readFileSync('public/favicon.svg', 'utf8'));
// The local title fonts do not contain emoji. Keep the author's sunglasses in the SQL title.
const sunglasses = imageURI(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64">
  <circle cx="32" cy="32" r="30" fill="#ffc73a"/>
  <path fill="#161619" d="M4 19H60V23H57Q54 44 34 34L32 26 30 34Q10 44 7 23H4Z"/>
  <path d="M19 43Q32 55 45 43" fill="none" stroke="#161619" stroke-width="4"/>
</svg>`);

function dateArt(code: string) {
  const { figures, box } = figureForm(code, 'square');
  const digits = figures.map(({ digit, x, y, blue }) =>
    `<path transform="translate(${x} ${y})" fill="${blue ? '#203bc0' : '#1b1a20'}" fill-rule="evenodd" d="${editionFigures[digit]}"/>`
  );
  return imageURI(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${box}">
    ${digits.join('')}<path d="M82 130L136 80L108 139Z" fill="#f44a25"/>
  </svg>`);
}

export async function generateCard({ title, code, year }: ReturnType<typeof cardArt>) {
  const length = Array.from(title).reduce((sum, c) => sum + (/^[ -~]$/.test(c) ? 0.57 : 1), 0);
  const size = length <= 7 ? 92 : length <= 15 ? 78 : length <= 24 ? 66 : 56;
  const art = code ? dateArt(code) : mark;
  const tree = createElement('div', {
    style: {
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      width: 1200, height: 630, padding: '68px 72px', background: '#fcf9f1',
      color: '#161619', fontFamily: 'Manrope, PlexKR', fontWeight: 800,
    },
  },
    createElement('img', { src: art, width: 380, height: code ? 413 : 380 }),
    createElement('div', {
      style: {
        width: 594, height: 410, display: 'flex', flexDirection: 'column',
        borderTop: '4px solid #161619', paddingTop: 24, justifyContent: 'space-between',
      },
    },
      createElement('div', {
        style: {
          fontSize: size, letterSpacing: '-0.04em', lineHeight: 1.2,
          wordBreak: 'keep-all', lineClamp: Math.floor(318 / (size * 1.2)), overflow: 'hidden',
        },
      }, title),
      year && createElement('div', { style: { fontSize: 44, letterSpacing: '-0.04em' } }, year),
    ),
  );
  const svg = await satori(tree, { width: 1200, height: 630, fonts, graphemeImages: { '😎': sunglasses } });
  return new Resvg(svg, { font: { loadSystemFonts: false } }).render().asPng();
}
