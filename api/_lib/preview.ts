// The picture chat apps show with a room link: the question and the ring of everyone who is in.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { drawRing, drawTime, escape, ink, type Seat } from './ring.js';

const width = 1200;
const height = 630;
const edge = 64;
const ringSize = 540;
const column = width - ringSize - edge * 2 - 16;

// vercel.json puts these files next to the function. The pictures are the ones of the app as PNG, because Resvg cannot read WebP.
const file = (...path: string[]) => join(process.cwd(), ...path);
const font = { fontFiles: [file('node_modules/@expo-google-fonts/gabarito/800ExtraBold/Gabarito_800ExtraBold.ttf')], loadSystemFonts: false, defaultFontFamily: 'Gabarito' };
const picture = (name: string) => `data:image/png;base64,${readFileSync(file('assets/preview', `${name}.png`)).toString('base64')}`;
const svg = (content: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Gabarito" font-weight="800">${content}</svg>`;

/** The font only knows Latin letters. Emoji are left out, a text in another script is not drawn at all. */
function drawable(text: string) {
  if (/[^\p{Script=Latin}\P{L}]/u.test(text)) return '';
  return text.normalize('NFC').replace(/[^\p{Script=Latin}\p{Nd} .,:;!?'"’‘“”„–\-&+%()/€@#]/gu, ' ').replace(/\s+/g, ' ').replace(/ (?=[?!.,:;])/g, '').trim();
}

function measure(text: string) { return new Resvg(svg(`<text x="0" y="100" font-size="100">${escape(text)}</text>`), { font }).getBBox()?.width ?? 0; }

const sizes = [104, 92, 80, 70, 60, 52];
const smallest = sizes[sizes.length - 1];

/** A word that is too long even in the smallest size is cut in two. */
function parts(word: string): { word: string; width: number }[] {
  const wide = measure(word);
  const half = Math.ceil(word.length / 2);
  return wide <= column * 100 / smallest ? [{ word, width: wide }] : [...parts(`${word.slice(0, half)}-`), ...parts(word.slice(half))];
}

/** As large as it fits into the column, on three lines at most. */
function headline(text: string) {
  const words = text.split(' ').flatMap(parts);
  for (const size of sizes) {
    const lines: { text: string; width: number }[] = [];
    for (const { word, width: wide } of words) {
      const last = lines[lines.length - 1];
      if (last && last.width + 24 + wide <= column * 100 / size) { last.text += ` ${word}`; last.width += 24 + wide; } else lines.push({ text: word, width: wide });
    }
    if (size === smallest || (lines.length <= 3 && lines.every((line) => line.width <= column * 100 / size))) return { size, lines: lines.slice(0, 4).map((line) => line.text) };
  }
  throw new Error('unreachable');
}

export function drawPreview({ color, activity, asks, question, otherwise, day, time, seats }: { color: string; activity: string; asks: string; question: string; otherwise: string; day: string; time: string; seats: Seat[] }): Uint8Array<ArrayBuffer> {
  const { size, lines } = headline(drawable(question) || otherwise);
  const above = drawable(asks);
  const tall = (above ? 62 : 0) + lines.length * size * 1.04 + 74;
  const top = (height - tall) / 2 + (above ? 62 : 0);
  const image = svg(`<rect width="${width}" height="${height}" fill="${color}"/><g fill="${ink}">
    ${above ? `<text x="${edge}" y="${top - 26}" font-size="40">${escape(above)}</text>` : ''}
    ${lines.map((line, index) => `<text x="${edge}" y="${top + size * (0.8 + index * 1.04)}" font-size="${size}" letter-spacing="${size * -0.02}">${escape(line)}</text>`).join('')}
    <text x="${edge}" y="${top + lines.length * size * 1.04 + 50}" font-size="46">${escape(day)}</text></g>
    <g transform="translate(${width - edge - ringSize} ${(height - ringSize) / 2})">${drawRing({ seats, size: ringSize, colors: { page: color, main: ink, text: ink }, picture, middle: drawTime({ size: ringSize, time, activity, color: ink, picture }) })}</g>`);
  return new Uint8Array(new Resvg(image, { font }).render().asPng());
}
