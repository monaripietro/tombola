// Genera js/cards.js: 4 serie da 6 cartelle. Stesso seme, stesse cartelle.
// ATTENZIONE: cambiare seme o algoritmo rende errata la verifica delle
// cartelle già stampate. Per averne altre, aggiungere nuove serie in coda.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SEED = 20261231;
const SERIES = ['A', 'B', 'C', 'D'];

function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const COLUMNS = Array.from({ length: 9 }, (_, c) => {
  const first = c === 0 ? 1 : c * 10;
  const last = c === 8 ? 90 : c * 10 + 9;
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
});

// Quanti numeri di ogni colonna vanno in ognuna delle 6 cartelle (1-3).
function columnCounts(random) {
  for (;;) {
    const counts = Array.from({ length: 6 }, () => Array(9).fill(1));
    const free = Array(6).fill(6);
    const extras = shuffle(COLUMNS.flatMap((n, c) => Array(n.length - 6).fill(c)), random);
    const ok = extras.every((c) => {
      const cards = [0, 1, 2, 3, 4, 5].filter((k) => free[k] > 0 && counts[k][c] < 3);
      if (!cards.length) return false;
      const k = cards[Math.floor(random() * cards.length)];
      counts[k][c]++;
      free[k]--;
      return true;
    });
    if (ok) return counts;
  }
}

// Dispone i numeri sulle righe, 5 per riga.
function layout(columns, random) {
  for (;;) {
    const rows = [0, 1, 2].map(() => Array(9).fill(0));
    columns.forEach((numbers, c) => {
      const chosen = shuffle([0, 1, 2], random).slice(0, numbers.length).sort();
      chosen.forEach((r, i) => { rows[r][c] = numbers[i]; });
    });
    if (rows.every((row) => row.filter(Boolean).length === 5)) return rows;
  }
}

export function generateCards() {
  const random = mulberry32(SEED);
  const cards = {};
  const seenRows = new Set();
  for (const series of SERIES) {
    let batch;
    let keys;
    do {
      const counts = columnCounts(random);
      const pools = COLUMNS.map((numbers) => shuffle(numbers, random));
      batch = counts.map((perColumn) => layout(
        perColumn.map((n, c) => pools[c].splice(0, n).sort((a, b) => a - b)), random));
      keys = batch.flat().map((row) => row.filter(Boolean).join());
    } while (keys.some((k) => seenRows.has(k)));
    keys.forEach((k) => seenRows.add(k));
    batch.forEach((card, i) => { cards[`${series}${i + 1}`] = card; });
  }
  return cards;
}

export function render(cards) {
  const body = Object.entries(cards).map(([code, rows]) =>
    `  ${code}: [\n${rows.map((r) => `    [${r.map((n) => String(n).padStart(2)).join(', ')}],`).join('\n')}\n  ],`);
  return `'use strict';

// File generato da scripts/generate-cards.mjs: non modificare a mano.
// Ogni cartella ha 3 righe da 9 caselle; 0 indica una casella vuota.
globalThis.TombolaCards = Object.freeze({
${body.join('\n')}
});
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(new URL('../js/cards.js', import.meta.url), render(generateCards()));
  console.log('Creato js/cards.js');
}
