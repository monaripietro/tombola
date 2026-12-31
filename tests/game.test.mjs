import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/cards.js';
import '../js/game.js';

const G = globalThis.TombolaGame;
const A1 = globalThis.TombolaCards.A1;
const numbers = (row) => row.filter(Boolean);
const playing = (extracted, phase = 0) => ({ extracted, phase });

test('T1 (F1, F7): 90 estrazioni diverse, poi nessuna', () => {
  const game = G.newGame();
  for (let i = 0; i < 90; i++) assert.ok(G.draw(game));
  assert.equal(new Set(game.extracted).size, 90);
  assert.equal(Math.min(...game.extracted), 1);
  assert.equal(Math.max(...game.extracted), 90);
  assert.equal(G.draw(game), null);
  assert.equal(game.extracted.length, 90);
});

test('T2 (F1): il primo estratto è uniforme', () => {
  // Sorteggio esatto: 90 valori equidistanti devono dare i 90 numeri, una volta ciascuno.
  const first = Array.from({ length: 90 }, (_, i) => G.draw(G.newGame(), () => (i + 0.5) / 90));
  assert.equal(new Set(first).size, 90);
  // Con il generatore reale: chi quadrato con 89 gradi di libertà; 160 ha probabilità < 0,00001.
  const counts = Array(91).fill(0);
  const runs = 45000;
  for (let i = 0; i < runs; i++) counts[G.draw(G.newGame())]++;
  const expected = runs / 90;
  const chi = counts.slice(1).reduce((sum, c) => sum + (c - expected) ** 2 / expected, 0);
  assert.ok(chi < 160, `chi quadrato ${chi}`);
});

test('T3 (F9, bug 3): i duplicati contano una volta sola', () => {
  assert.deepEqual(G.parseNumbers('5 5'), { numbers: [5], invalid: [] });
  assert.deepEqual(G.parseNumbers('5, 12;5-12').numbers, [5, 12]);
});

test('T4 (F9, bug 4): i valori non validi sono segnalati', () => {
  assert.deepEqual(G.parseNumbers('5 12 95'), { numbers: [5, 12], invalid: ['95'] });
  assert.deepEqual(G.parseNumbers('abc 0 7x 1e1').invalid, ['abc', '0', '7x', '1e1']);
});

test('T5 (F8): riconosce ogni premio', () => {
  A1.forEach((row) => {
    [2, 3, 4, 5].forEach((target, phase) => {
      assert.equal(G.checkCard(playing(numbers(row).slice(0, target), phase), A1).won, true);
      assert.equal(G.checkCard(playing(numbers(row).slice(0, target - 1), phase), A1).won, false);
    });
  });
  assert.equal(G.checkCard(playing(A1.flatMap(numbers), G.TOMBOLA), A1).won, true);
});

test('T6 (F8): numeri su righe diverse non fanno un premio', () => {
  const spread = A1.map((row) => numbers(row)[0]);
  assert.equal(G.checkCard(playing(spread, 0), A1).won, false);
  const fourteen = A1.flatMap(numbers).slice(1);
  assert.equal(G.checkCard(playing(fourteen, G.TOMBOLA), A1).won, false);
});

test('T7 (F8): lettura dei codici', () => {
  assert.equal(G.parseCode(' a 1 '), 'A1');
  assert.equal(G.parseCode('D6'), 'D6');
  ['5 12', '12', '', 'A', 'AA1', 'A1 5'].forEach((t) => assert.equal(G.parseCode(t), null));
  ['E1', 'A7', 'A0'].forEach((c) => assert.equal(Object.hasOwn(globalThis.TombolaCards, G.parseCode(c)), false));
});

test('T8 (F12): salvataggio e dati corrotti', () => {
  const game = playing([3, 90, 41], 2);
  assert.deepEqual(G.restore(G.serialize(game)), game);
  const bad = [null, '', '{', 'null', '[]', '{"extracted":[1,1],"phase":0}', '{"extracted":[91],"phase":0}',
    '{"extracted":["1"],"phase":0}', '{"extracted":[1],"phase":9}', '{"extracted":[1]}'];
  bad.forEach((text) => assert.deepEqual(G.restore(text), G.newGame(), String(text)));
});
