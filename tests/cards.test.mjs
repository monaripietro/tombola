import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import '../js/data.js';
import '../js/cards.js';
import { generateCards, render } from '../scripts/generate-cards.mjs';

const root = new URL('../', import.meta.url);
const entries = Object.entries(globalThis.TombolaCards);
const flat = (card) => card.flat().filter(Boolean);

test('T9 (C1, D2): 24 cartelle da 15 numeri, 5 per riga', () => {
  assert.deepEqual(entries.map(([c]) => c), ['A', 'B', 'C', 'D'].flatMap((s) => [1, 2, 3, 4, 5, 6].map((i) => s + i)));
  entries.forEach(([code, card]) => {
    assert.equal(card.length, 3, code);
    card.forEach((row) => {
      assert.equal(row.length, 9, code);
      assert.equal(row.filter(Boolean).length, 5, code);
    });
  });
});

test('T10 (C2, C3): colonne corrette e crescenti', () => {
  entries.forEach(([code, card]) => {
    for (let c = 0; c < 9; c++) {
      const column = card.map((row) => row[c]).filter(Boolean);
      assert.ok(column.length >= 1 && column.length <= 3, code);
      assert.deepEqual(column, [...column].sort((a, b) => a - b), code);
      column.forEach((n) => assert.equal(Math.min(Math.floor(n / 10), 8), c, `${code}: ${n}`));
    }
  });
});

test('T11 (C4): ogni serie contiene 1-90 una sola volta', () => {
  const expected = Array.from({ length: 90 }, (_, i) => i + 1);
  for (const s of 'ABCD') {
    const all = entries.filter(([c]) => c[0] === s).flatMap(([, card]) => flat(card));
    assert.deepEqual(all.sort((a, b) => a - b), expected, s);
  }
});

test('T12 (C5): nessuna cartella o riga ripetuta', () => {
  const key = (list) => list.filter(Boolean).sort((a, b) => a - b).join();
  assert.equal(new Set(entries.map(([, card]) => key(flat(card)))).size, 24);
  assert.equal(new Set(entries.flatMap(([, card]) => card.map(key))).size, 72);
});

test('T13 (C6): il generatore riproduce js/cards.js', () => {
  assert.equal(render(generateCards()), readFileSync(new URL('js/cards.js', root), 'utf8'));
});

test('T14 (D5, V2): 90 associazioni distinte, ognuna con la sua immagine', () => {
  const data = globalThis.TombolaData;
  assert.deepEqual(data.map((d) => d.n), Array.from({ length: 90 }, (_, i) => i + 1));
  assert.equal(new Set(data.map((d) => d.e)).size, 90);
  assert.equal(new Set(data.map((d) => d.t)).size, 90);
  data.forEach(({ n }) => assert.ok(existsSync(new URL(`assets/emoji/${n}.svg`, root)), `manca ${n}.svg`));
  const images = data.map(({ n }) => readFileSync(new URL(`assets/emoji/${n}.svg`, root), 'utf8'));
  assert.equal(new Set(images).size, 90);
  const drawings = data.map(({ n }) => readFileSync(new URL(`assets/emoji-bn/${n}.svg`, root), 'utf8'));
  assert.equal(new Set(drawings).size, 90);
});
