import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import '../js/cards.js';

const root = new URL('../', import.meta.url);
const APP = new URL('index.html', root).href; // aperta da disco: verifica anche V3
const KEY = 'tombola-emoji';
const cards = globalThis.TombolaCards;
const row = (code, i) => cards[code][i].filter(Boolean);
const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

let browser;
before(async () => { browser = await chromium.launch(); });
after(() => browser.close());

// Voce simulata: registra ciò che viene pronunciato.
function fakeVoice() {
  window.spoken = [];
  const synth = {
    getVoices: () => [{ lang: 'it-IT', name: 'Prova' }],
    cancel() {},
    speak(u) { window.spoken.push({ text: u.text, lang: u.lang }); },
    addEventListener() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
}
function noVoice() {
  Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true });
}

async function open(t, { width = 1280, reduced = false, voice = fakeVoice, saved } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 800 }, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  t.after(() => context.close());
  const page = await context.newPage();
  page.errors = [];
  page.requests = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('request', (r) => page.requests.push(r.url()));
  page.on('requestfailed', (r) => page.errors.push(`non caricato: ${r.url()}`));
  page.on('dialog', (d) => d.accept());
  await page.addInitScript(voice);
  await page.goto(APP);
  if (saved) {
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(saved)]);
    await page.reload();
  }
  return page;
}
const count = async (page) => Number(await page.textContent('#count'));
const settled = (page) => page.waitForTimeout(900); // l'animazione dura 500 ms
async function check(page, text) {
  await page.fill('#check-input', text);
  await page.press('#check-input', 'Enter');
  return page.textContent('#check-result');
}

test('T19 (F2, bug 1): un doppio clic estrae un solo numero', async (t) => {
  const page = await open(t);
  await page.dblclick('#draw');
  await settled(page);
  assert.equal(await count(page), 1);
  // Con un solo numero rimasto l'originale registrava un valore non valido.
  const last = await open(t, { saved: { extracted: Array.from({ length: 89 }, (_, i) => i + 1), phase: 0 } });
  await last.dblclick('#draw');
  await settled(last);
  assert.equal(await count(last), 90);
  assert.deepEqual(last.errors, []);
});

test('T20 (F3, bug 2): il reset annulla l\'animazione in corso', async (t) => {
  const page = await open(t);
  await page.evaluate(() => { document.getElementById('draw').click(); document.getElementById('reset').click(); });
  await settled(page);
  assert.equal(await count(page), 0);
  assert.equal(await page.textContent('#display-name'), 'Pronti?');
  await page.click('#draw');
  await settled(page);
  assert.equal(await count(page), 1);
});

test('T21 (F4, F6): display, tabellone, storico, contatore e voce', async (t) => {
  const page = await open(t, { saved: { extracted: [1, 2, 3, 4], phase: 0 } });
  await page.click('#draw');
  await settled(page);
  const n = Number(await page.textContent('#display-number'));
  const name = await page.textContent('#display-name');
  assert.ok(n > 4);
  assert.equal(await count(page), 5);
  assert.match(await page.getAttribute('#display-image img', 'src'), new RegExp(`/${n}\\.svg$`));
  assert.equal(await page.locator('.cell.active').count(), 5);
  assert.equal(await page.getAttribute('.cell.last', 'id'), `cell-${n}`);
  assert.deepEqual(await page.locator('.history-item span').allTextContents(), ['4', '3', '2']);
  assert.equal(await page.textContent('#announcer'), `${n}, ${name}`);
  await page.click('#repeat');
  const said = { text: `${n}. ${name}`, lang: 'it-IT' };
  assert.deepEqual(await page.evaluate(() => window.spoken), [said, said]);
});

test('T22 (F5): senza voce il gioco continua e compare l\'avviso', async (t) => {
  const page = await open(t, { voice: noVoice });
  assert.equal(await page.isVisible('#voice-notice'), true);
  await page.click('#draw');
  await settled(page);
  assert.equal(await count(page), 1);
  assert.deepEqual(page.errors, []);
  assert.equal(await (await open(t)).isVisible('#voice-notice'), false);
});

test('T23 (F7, N1): partita completa da tastiera', async (t) => {
  const page = await open(t, { reduced: true });
  await page.keyboard.press('Tab'); // link alle cartelle
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'draw');
  for (let i = 1; i <= 90; i++) await page.keyboard.press('Enter');
  assert.equal(await count(page), 90);
  assert.equal(await page.locator('.cell.active').count(), 90);
  await page.keyboard.press('Enter');
  assert.equal(await page.textContent('#dialog-title'), 'Finito!');
  await page.keyboard.press('Escape');
  assert.equal(await page.isVisible('#dialog'), false);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'draw');
  assert.equal(await count(page), 90);
});

test('T24 (F8, F9, F10): verifica per codice e per numeri', async (t) => {
  const [a, b] = row('A1', 0);
  const c = row('A1', 1)[0];
  const page = await open(t, { saved: { extracted: [a, b, c], phase: 0 } });
  assert.match(await check(page, 'a1'), /A1 ha fatto Ambo/);
  assert.equal(await page.textContent('#dialog-title'), 'Ambo!');
  assert.equal(await page.locator('.mini-card td.out').count(), 3);
  assert.equal(await page.locator('.mini-card td.in').count(), 12);
  await page.keyboard.press('Escape');

  await page.click('.phase:has-text("Terna")'); // 3 usciti, ma su due righe
  assert.match(await check(page, 'A1'), /non ancora/);
  await page.keyboard.press('Escape');
  await page.click('.phase:has-text("Ambo")');

  assert.match(await check(page, 'E1'), /non esiste/);
  assert.match(await check(page, `${a} ${a}`), /è uscito/);
  assert.match(await check(page, `${a} ${b} 95`), /non validi: 95/);
  assert.match(await check(page, `${a} ${b}`), /tutti usciti.*stessa riga/);
  const out = [1, 2, 3, 4, 5].find((n) => ![a, b, c].includes(n));
  assert.match(await check(page, `${a} ${out}`), /non è uscito/);
});

test('T25 (F12): la partita sopravvive al ricaricamento, non al reset', async (t) => {
  const page = await open(t);
  await page.click('#draw');
  await settled(page);
  await page.click('.phase:has-text("Quaterna")');
  const n = await page.textContent('#display-number');
  await page.reload();
  assert.equal(await page.textContent('#display-number'), n);
  assert.equal(await page.textContent('.phase[aria-pressed="true"]'), 'Quaterna');
  await page.click('#reset');
  await page.reload();
  assert.equal(await count(page), 0);
  assert.equal(await page.textContent('.phase[aria-pressed="true"]'), 'Ambo');
});

test('T26 (F13): i 29 link di download portano a un file', async (t) => {
  const page = await open(t);
  const links = await page.locator('a[download]').evaluateAll((all) => all.map((a) => a.getAttribute('href')));
  assert.equal(new Set(links).size, 29);
  links.forEach((href) => assert.ok(existsSync(new URL(href, root)), `manca ${href}`));
});

test('T27 (V1, V3): da disco, senza richieste esterne né errori', async (t) => {
  const page = await open(t);
  await page.click('#draw');
  await settled(page);
  assert.deepEqual(page.requests.filter((u) => !u.startsWith('file:')), []);
  assert.deepEqual(page.errors, []);
  assert.equal(await page.evaluate(() => document.fonts.check('600 16px Fredoka')), true);
});

for (const width of [360, 768, 1280]) {
  test(`T28 (N2): impaginazione a ${width} px`, async (t) => {
    const page = await open(t, { width, saved: { extracted: [70, 32], phase: 0 } });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const box = (s) => page.locator(s).boundingBox();
    const [image, name, draw, board] = await Promise.all(['#display-image img', '#display-name', '#draw', '#board'].map(box));
    assert.ok(image.y + image.height <= name.y, 'la figura copre il nome');
    if (width === 360) {
      assert.ok(draw.y < board.y);
      assert.ok(draw.y + draw.height <= 800, 'Estrai non è visibile senza scorrere');
    }
    await check(page, 'A1');
    const dialog = await box('#dialog');
    assert.ok(dialog.x >= 0 && dialog.x + dialog.width <= width);
  });
}

test('T29 (N1): nessuna violazione rilevata da axe', async (t) => {
  const page = await open(t, { saved: { extracted: [5, 16, 33], phase: 1 }, reduced: true });
  await page.evaluate(() => { document.getElementById('voice-notice').hidden = false; });
  await page.addScriptTag({ content: readFileSync(axePath, 'utf8') });
  const run = () => page.evaluate(async () => (await window.axe.run()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`));
  assert.deepEqual(await run(), []);
  await check(page, 'A1');
  assert.deepEqual(await run(), []);
});
