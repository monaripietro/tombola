import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import '../js/cards.js';

const dir = new URL('../cartelle/', import.meta.url);
const cards = globalThis.TombolaCards;
const codes = Object.keys(cards);
const expected = {
  'tombola-tutte.pdf': codes,
  ...Object.fromEntries(['A', 'B', 'C', 'D'].map((s) => [`tombola-serie-${s}.pdf`, codes.filter((c) => c[0] === s)])),
  ...Object.fromEntries(codes.map((c) => [`cartella-${c}.pdf`, [c]])),
};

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
test('T15 (C7, F13): 29 file con le pagine giuste, A4 orizzontali', async () => {
  assert.deepEqual(readdirSync(dir).filter((f) => f.endsWith('.pdf')).sort(), Object.keys(expected).sort());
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
      for (const part of ['https://tombola.monaripietro.it/', '© 2026 monaripietro', 'CC BY 4.0', 'Noto Emoji, Google, Apache 2.0']) {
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
