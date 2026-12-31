// Crea i PDF delle cartelle in cartelle/.
//   npm run pdf                     tutti i 58 file: 29 a colori, 29 in bianco e nero (cartelle/bn/)
//   npm run pdf -- A1 prova.pdf bn  una sola cartella; «bn» per il bianco e nero
// Nessun fondo colorato: si stampano solo figure, numeri e linee sottili.
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import '../js/data.js';
import '../js/cards.js';

const root = new URL('../', import.meta.url);
const path = (p) => fileURLToPath(new URL(p, root));
const URL_APP = 'https://tombola.monaripietro.it/';
const URL_LICENSE = 'https://creativecommons.org/licenses/by/4.0/deed.it';
const { TombolaData: data, TombolaCards: cards } = globalThis;

export const STYLES = {
  color: { folder: 'cartelle/', images: 'emoji', ink: '#1d3fbb', text: '#1f2937', line: '.5mm', weight: 600, license: 'Apache 2.0', suffix: '' },
  bn: { folder: 'cartelle/bn/', images: 'emoji-bn', ink: '#000', text: '#000', line: '.25mm', weight: 400, license: 'OFL 1.1', suffix: ', bianco e nero' },
};

const cell = (style) => (n) => (n
  ? `<div class="cell"><img src="assets/${style.images}/${n}.svg" alt="${data[n - 1].t}"><b>${n}</b></div>`
  : '<div class="cell empty"></div>');

const page = (style) => (code) => `
<section>
  <header><h1>Tombola delle Emoji</h1><p class="code">Cartella <b>${code}</b></p></header>
  <div class="grid">${cards[code].flat().map(cell(style)).join('')}</div>
  <footer>
    <a class="url" href="${URL_APP}">${URL_APP}</a>
    <p>© 2026 monaripietro · Licenza <a href="${URL_LICENSE}">CC BY 4.0</a><br>Emoji: Noto Emoji, Google, ${style.license}</p>
  </footer>
</section>`;

export const html = (codes, title, style = STYLES.color) => `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><title>${title}</title><style>
@font-face { font-family: Fredoka; font-weight: 400; src: url(assets/fonts/fredoka-latin-400-normal.woff2); }
@font-face { font-family: Fredoka; font-weight: 600; src: url(assets/fonts/fredoka-latin-600-normal.woff2); }
@page { size: 297mm 210mm; margin: 0; }
* { box-sizing: border-box; margin: 0; }
body { font-family: Fredoka; color: ${style.text}; }
section { --ink: ${style.ink}; width: 297mm; height: 210mm; padding: 10mm; display: flex; flex-direction: column; gap: 4mm; break-after: page; overflow: hidden; }
section:last-child { break-after: auto; }
header, footer { display: flex; justify-content: space-between; align-items: center; }
h1 { color: var(--ink); font-size: 24pt; font-weight: ${style.weight}; line-height: 1; }
.code { padding: 1mm 5mm; border: ${style.line} solid var(--ink); border-radius: 4mm; font-size: 16pt; }
.code b { font-size: 26pt; font-weight: ${style.weight}; line-height: 1.1; }
.grid { flex: 1; display: grid; grid-template: repeat(3, 1fr) / repeat(9, 1fr); gap: 1.5mm; }
.cell { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1mm; border: ${style.line} solid var(--ink); border-radius: 3mm; }
.cell img { width: 27mm; height: 27mm; }
.cell b { font-size: 25pt; font-weight: ${style.weight}; line-height: 1; }
.empty { border: .2mm dashed #999; }
a { color: var(--ink); }
.url { font-size: 14pt; font-weight: ${style.weight}; text-decoration: none; }
footer p { font-size: 10pt; line-height: 1.35; text-align: right; }
</style></head><body>${codes.map(page(style)).join('')}</body></html>`;

async function build(jobs) {
  const temp = path('.pdf-temp.html'); // nella radice, perché i percorsi delle immagini sono relativi
  const browser = await chromium.launch();
  try {
    const tab = await browser.newPage();
    for (const [file, codes, title, style] of jobs) {
      writeFileSync(temp, html(codes, title + style.suffix, style));
      await tab.goto(new URL('.pdf-temp.html', root).href);
      await tab.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map((img) => img.decode()));
      });
      await tab.pdf({ path: file, preferCSSPageSize: true, printBackground: true });
      console.log(file);
    }
  } finally {
    await browser.close();
    rmSync(temp, { force: true });
  }
}

function allJobs(style) {
  const all = Object.keys(cards);
  const file = (name) => path(`${style.folder}${name}.pdf`);
  mkdirSync(path(style.folder), { recursive: true });
  return [
    [file('tombola-tutte'), all, 'Tombola delle Emoji, 24 cartelle', style],
    ...[...new Set(all.map((c) => c[0]))].map((s) =>
      [file(`tombola-serie-${s}`), all.filter((c) => c[0] === s), `Tombola delle Emoji, serie ${s}`, style]),
    ...all.map((c) => [file(`cartella-${c}`), [c], `Tombola delle Emoji, cartella ${c}`, style]),
  ];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [only, output, variant = 'color'] = process.argv.slice(2);
  if (only && !(Object.hasOwn(cards, only) && output && Object.hasOwn(STYLES, variant))) {
    throw new Error('Uso: npm run pdf -- <codice> <file.pdf> [bn]');
  }
  await build(only
    ? [[output, [only], `Tombola delle Emoji, cartella ${only}`, STYLES[variant]]]
    : Object.values(STYLES).flatMap(allJobs));
}
