import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { chromium } from 'playwright';
import '../js/cards.js';
import { html, STYLES } from '../scripts/build-pdf.mjs';

const dir = new URL('../cartelle/', import.meta.url);
const cards = globalThis.TombolaCards;
const codes = Object.keys(cards);
const single = {
  'tombola-tutte.pdf': codes,
  ...Object.fromEntries(['A', 'B', 'C', 'D'].map((s) => [`tombola-serie-${s}.pdf`, codes.filter((c) => c[0] === s)])),
  ...Object.fromEntries(codes.map((c) => [`cartella-${c}.pdf`, [c]])),
};

// Stessi file in due versioni: a colori e, in bn/, in bianco e nero.
const expected = Object.fromEntries(['', 'bn/'].flatMap((folder) => Object.entries(single).map(([f, list]) => [folder + f, list])));

async function readPages(name) {
  const doc = await getDocument({ data: new Uint8Array(readFileSync(new URL(name, dir))), verbosity: 0 }).promise;
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const { items } = await page.getTextContent();
    pages.push({
      view: page.view,
      text: items.map((t) => t.str).join(' ').replace(/\s+/g, ' '),
      tokens: items.map((t) => t.str.trim()).filter(Boolean),
      links: (await page.getAnnotations()).map((a) => a.url).filter(Boolean),
    });
  }
  return pages;
}

const pdfs = {};
test('T15 (C7, F13): 58 file con le pagine giuste, A4 orizzontali', async () => {
  assert.deepEqual(readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.pdf')).sort(), Object.keys(expected).sort());
  for (const [name, list] of Object.entries(expected)) {
    pdfs[name] = await readPages(name);
    assert.equal(pdfs[name].length, list.length, name);
    pdfs[name].forEach(({ view }) => {
      assert.ok(Math.abs(view[2] - 841.9) < 1.5 && Math.abs(view[3] - 595.3) < 1.5, `${name}: ${view}`);
    });
  }
});

test('T16 (C11, F8): i numeri stampati corrispondono al codice e ai dati', () => {
  for (const [name, list] of Object.entries(expected)) {
    pdfs[name].forEach(({ tokens }, i) => {
      assert.ok(tokens.includes(list[i]), `${name}: manca il codice ${list[i]}`);
      const printed = tokens.filter((t) => /^\d{1,2}$/.test(t)).map(Number);
      assert.deepEqual(printed, cards[list[i]].flat().filter(Boolean), `${name}, pagina ${i + 1}`);
    });
  }
});

test('T17 (C11): URL, attribuzione, licenza e crediti su ogni pagina', () => {
  for (const [name, pages] of Object.entries(pdfs)) {
    for (const { text, links } of pages) {
      for (const part of ['https://tombola.monaripietro.it/', '© 2026 monaripietro', 'CC BY 4.0', `Noto Emoji, Google, ${name.startsWith('bn/') ? 'OFL 1.1' : 'Apache 2.0'}`]) {
        assert.ok(text.includes(part), `${name}: manca «${part}» in ${text}`);
      }
      assert.deepEqual([...links].sort(), ['https://creativecommons.org/licenses/by/4.0/deed.it', 'https://tombola.monaripietro.it/'], name);
    }
  }
});

test('T18 (C12): meno di 20 MB in tutto', () => {
  const total = Object.keys(expected).reduce((sum, f) => sum + statSync(new URL(f, dir)).size, 0);
  assert.ok(total < 20 * 1024 * 1024, `${total} byte`);
});

test('T31 (C13): poco inchiostro, nessun fondo colorato', async () => {
  const temp = new URL('../.pdf-temp.html', import.meta.url);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1123, height: 794 } });
    const average = {};
    for (const [name, style] of Object.entries(STYLES)) {
      writeFileSync(temp, html(codes, name, style));
      await page.goto(temp.href);
      await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())); });
      const fills = await page.evaluate(() => [...document.querySelectorAll('body, body *')]
        .filter((el) => getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)' || getComputedStyle(el).backgroundImage !== 'none').length);
      assert.equal(fills, 0, `${name}: fondi colorati`);
      const shot = (await page.screenshot({ fullPage: true })).toString('base64');
      // Quota media di nero su tutto il foglio, come la vede una stampante in scala di grigi.
      average[name] = await page.evaluate(async (data) => {
        const img = new Image();
        img.src = `data:image/png;base64,${data}`;
        await img.decode();
        const canvas = new OffscreenCanvas(img.width, img.height);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const { data: px } = ctx.getImageData(0, 0, img.width, img.height);
        let dark = 0;
        for (let i = 0; i < px.length; i += 4) dark += 255 - (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]);
        return dark / 255 / (px.length / 4);
      }, shot);
    }
    assert.ok(average.bn < 0.045, `bianco e nero: ${average.bn}`);
    assert.ok(average.color < 0.07, `colori: ${average.color}`);
  } finally {
    await browser.close();
    rmSync(temp, { force: true });
  }
});
