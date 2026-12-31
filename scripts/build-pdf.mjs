// Crea i PDF delle cartelle in cartelle/.
//   npm run pdf                  tutti i 29 file
//   npm run pdf -- A1 prova.pdf  una sola cartella, nel file indicato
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

const cell = (n) => (n
  ? `<div class="cell"><img src="assets/emoji/${n}.svg" alt="${data[n - 1].t}"><b>${n}</b></div>`
  : '<div class="cell empty"></div>');

const page = (code) => `
<section>
  <header><h1>Tombola delle Emoji</h1><p class="code">Cartella <b>${code}</b></p></header>
  <div class="grid">${cards[code].flat().map(cell).join('')}</div>
  <footer>
    <a class="url" href="${URL_APP}">${URL_APP}</a>
    <p>© 2026 monaripietro · Licenza <a href="${URL_LICENSE}">CC BY 4.0</a><br>Emoji: Noto Emoji, Google, Apache 2.0</p>
  </footer>
</section>`;

const html = (codes, title) => `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><title>${title}</title><style>
@font-face { font-family: Fredoka; font-weight: 400; src: url(assets/fonts/fredoka-latin-400-normal.woff2); }
@font-face { font-family: Fredoka; font-weight: 600; src: url(assets/fonts/fredoka-latin-600-normal.woff2); }
@page { size: 297mm 210mm; margin: 0; }
* { box-sizing: border-box; margin: 0; }
body { font-family: Fredoka; color: #1f2937; }
section { width: 297mm; height: 210mm; padding: 10mm; display: flex; flex-direction: column; gap: 4mm; break-after: page; overflow: hidden; }
section:last-child { break-after: auto; }
header, footer { display: flex; justify-content: space-between; align-items: center; }
h1 { color: #1d4ed8; font-size: 30pt; line-height: 1; }
.code { padding: 1mm 5mm; border: .8mm solid #1d4ed8; border-radius: 4mm; font-size: 16pt; }
.code b { font-size: 26pt; font-weight: 600; line-height: 1.1; }
.grid { flex: 1; display: grid; grid-template: repeat(3, 1fr) / repeat(9, 1fr); gap: 1.5mm; padding: 2mm; border: 1mm solid #60a5fa; border-radius: 6mm; background: #e0f2fe; }
.cell { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1mm; border: .5mm solid #475569; border-radius: 3mm; background: #fff; }
.cell img { width: 25mm; height: 25mm; }
.cell b { font-size: 24pt; font-weight: 600; line-height: 1; }
.empty { border: .3mm dashed #93c5fd; background: none; }
a { color: #1d4ed8; }
.url { font-size: 15pt; font-weight: 600; text-decoration: none; }
footer p { font-size: 10pt; line-height: 1.35; text-align: right; }
</style></head><body>${codes.map(page).join('')}</body></html>`;

const all = Object.keys(cards);
const [only, output] = process.argv.slice(2);
let jobs;
if (only) {
  if (!Object.hasOwn(cards, only) || !output) throw new Error('Uso: npm run pdf -- <codice> <file.pdf>');
  jobs = [[output, [only], `Tombola delle Emoji, cartella ${only}`]];
} else {
  mkdirSync(path('cartelle'), { recursive: true });
  jobs = [
    [path('cartelle/tombola-tutte.pdf'), all, 'Tombola delle Emoji, 24 cartelle'],
    ...[...new Set(all.map((c) => c[0]))].map((s) =>
      [path(`cartelle/tombola-serie-${s}.pdf`), all.filter((c) => c[0] === s), `Tombola delle Emoji, serie ${s}`]),
    ...all.map((c) => [path(`cartelle/cartella-${c}.pdf`), [c], `Tombola delle Emoji, cartella ${c}`]),
  ];
}

const temp = path('.pdf-temp.html'); // nella radice, perché i percorsi delle immagini sono relativi
const browser = await chromium.launch();
try {
  const tab = await browser.newPage();
  for (const [file, codes, title] of jobs) {
    writeFileSync(temp, html(codes, title));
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
