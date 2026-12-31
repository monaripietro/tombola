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
    getVoices: () => [{ lang: 'it-IT', name: 'Prova', voiceURI: 'prova' }],
    cancel() {},
    speak(u) { window.spoken.push({ text: u.text, lang: u.lang, ...(u.voice && { voice: u.voice.voiceURI }) }); },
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
const show = async (page, view) => {
  await page.click(`.tabs a[href="#${view}"]`);
  await page.waitForSelector(`#view-${view}`);
};
const checkCard = async (page, code) => {
  await show(page, 'vincite');
  await page.click(`#check-cards button:text-is("${code}")`);
  return page.textContent('#dialog-title');
};
const settled = (page) => page.waitForTimeout(900); // l'animazione dura 500 ms
async function check(page, text) {
  await show(page, 'vincite');
  if (!await page.isVisible('#check-input')) await page.click('summary');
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
  await page.evaluate(() => { document.getElementById('draw').click(); document.getElementById('reset').click(); document.querySelector('#dialog-actions .red').click(); });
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
  assert.match(await page.getAttribute('#figure img', 'src'), new RegExp(`/${n}\\.svg$`));
  assert.equal(await page.locator('.cell.active').count(), 5);
  assert.equal(await page.getAttribute('.cell.last', 'id'), `cell-${n}`);
  assert.deepEqual(await page.locator('.history-item span').allTextContents(), ['4', '3', '2']);
  assert.equal(await page.textContent('#announcer'), `${n}, ${name}`);
  await page.click('#repeat');
  await page.click('#figure');
  const said = { text: `${n}. ${name}`, lang: 'it-IT' };
  assert.deepEqual(await page.evaluate(() => window.spoken), [said, said, said]);
  await page.click('#cell-1');
  assert.equal((await page.evaluate(() => window.spoken)).at(-1).text, '1. Cane');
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
  for (let i = 0; i < 12 && await page.evaluate(() => document.activeElement.id) !== 'draw'; i++) await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'draw');
  for (let i = 1; i <= 90; i++) await page.keyboard.press('Enter');
  assert.equal(await count(page), 90);
  assert.equal(await page.locator('.cell.active').count(), 90);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'draw');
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
  const page = await open(t, { saved: { extracted: [a, b, c], phase: 1 } });
  assert.equal(await checkCard(page, 'A1'), 'Non ancora', '3 usciti, ma su due righe');
  assert.equal(await page.locator('.mini-card td.out').count(), 3);
  assert.equal(await page.locator('.mini-card td.in').count(), 12);
  await page.keyboard.press('Escape');
  await page.click('.phase:has-text("Ambo")');
  assert.equal(await checkCard(page, 'A1'), 'Ambo!');
  assert.match(await page.textContent('#dialog-message'), /A1 ha fatto Ambo.*Terna/);
  await page.click('#dialog-actions button');
  assert.equal(await page.textContent('.win'), 'A1 ✕');

  assert.match(await check(page, `${a} ${a}`), /è uscito/);
  assert.match(await check(page, `${a} ${b} 95`), /non validi: 95/);
  assert.match(await check(page, `${a} ${b}`), /tutti usciti.*stessa riga/);
  const out = [1, 2, 3, 4, 5].find((n) => ![a, b, c].includes(n));
  assert.match(await check(page, `${a} ${out}`), /non è uscito/);
});

test('T25 (F12): la partita sopravvive al ricaricamento, non al reset', async (t) => {
  const page = await open(t, { saved: { extracted: [], phase: 0, players: ['B2'], wins: [[], [], [], [], []] } });
  await page.click('#draw');
  await settled(page);
  const n = await page.textContent('#display-number');
  await show(page, 'vincite');
  await page.click('.phase:has-text("Quaterna")');
  await page.reload();
  assert.equal(await page.textContent('#display-number'), n);
  assert.match(await page.textContent('.phase[aria-pressed="true"]'), /Quaterna/);
  await show(page, 'opzioni');
  await page.click('#reset');
  await page.click('#dialog-actions .light'); // «No»: non cambia nulla
  assert.equal(await count(page), 1);
  await page.click('#reset');
  await page.click('#dialog-actions .red');
  await page.reload();
  assert.equal(await count(page), 0);
  assert.match(await page.textContent('#goal'), /Ambo/);
  assert.equal(await page.textContent('#players [aria-pressed="true"]'), 'B2', 'chi gioca resta segnato');
});

test('T26 (F13): i 58 link di download portano a un file', async (t) => {
  const page = await open(t);
  await show(page, 'cartelle');
  const links = () => page.locator('a[download]').evaluateAll((all) => all.map((a) => a.getAttribute('href')));
  const color = await links();
  await page.check('input[value="bn"]');
  const bn = await links();
  assert.ok(bn.every((href) => href.startsWith('cartelle/bn/')));
  assert.equal(new Set([...color, ...bn]).size, 58);
  [...color, ...bn].forEach((href) => assert.ok(existsSync(new URL(href, root)), `manca ${href}`));
  await page.reload();
  assert.equal(await page.isChecked('input[value="bn"]'), true, 'la scelta è ricordata');
});

test('T27 (V1, V3): da disco, senza richieste esterne né errori', async (t) => {
  const page = await open(t);
  await page.click('#draw');
  await settled(page);
  assert.deepEqual(page.requests.filter((u) => !u.startsWith('file:')), []);
  assert.deepEqual(page.errors, []);
  assert.equal(await page.evaluate(() => document.fonts.check('600 16px Fredoka')), true);
});

const SCREENS = [[360, 740], [390, 844], [768, 1024], [820, 1180], [1024, 768], [1180, 820], [1366, 768], [1920, 1080]];
for (const [width, height] of SCREENS) {
  test(`T28 (N2): impaginazione a ${width}×${height}`, async (t) => {
    const page = await open(t, { width, saved: { extracted: [1, 2, 3, 70, 32], phase: 0 } });
    await page.setViewportSize({ width, height });
    const box = (s) => page.locator(s).boundingBox();
    const [image, name, draw, last] = await Promise.all(['#figure img', '#display-name', '#draw', '#cell-90'].map(box));
    const bottom = width < 960 ? (await box('.tabs')).y : height;
    const apart = image.y + image.height <= name.y || image.x + image.width <= name.x;
    assert.ok(apart, 'la figura copre il nome');
    assert.ok(draw.y + draw.height <= bottom, 'Estrai non è visibile senza scorrere');
    if (width >= 768) assert.ok(last.y + last.height <= bottom, 'il tabellone non sta in una schermata');
    for (const view of ['gioca', 'vincite', 'cartelle', 'opzioni']) {
      await show(page, view);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${view}: scorre in orizzontale`);
      const small = await page.locator('button:visible, select:visible').evaluateAll((all) => all
        .filter((el) => el.className !== 'cell').map((el) => [el.textContent.trim().slice(0, 20), el.getBoundingClientRect()])
        .filter(([, r]) => r.width < 40 || r.height < 44).map(([text, r]) => `${text} ${r.width}×${r.height}`));
      assert.deepEqual(small, [], `${view}: comandi troppo piccoli`);
    }
    await checkCard(page, 'A1');
    const dialog = await box('#dialog');
    assert.ok(dialog.x >= 0 && dialog.x + dialog.width <= width);
  });
}

test('T29 (N1): nessuna violazione rilevata da axe', async (t) => {
  const page = await open(t, { saved: { extracted: [5, 16, 33], phase: 1, players: ['A1'], wins: [['A1'], [], [], [], []] }, reduced: true });
  await page.evaluate(() => { document.getElementById('voice-notice').hidden = false; });
  await page.addScriptTag({ content: readFileSync(axePath, 'utf8') });
  const run = () => page.evaluate(async () => (await window.axe.run()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`));
  for (const view of ['gioca', 'vincite', 'cartelle', 'opzioni']) {
    await show(page, view);
    if (view === 'vincite') await page.click('summary');
    assert.deepEqual(await run(), [], view);
  }
  await checkCard(page, 'A1');
  assert.deepEqual(await run(), [], 'finestra');
});

test('T32 (F15): l\'app riconosce da sola chi vince e passa al premio dopo', async (t) => {
  // Manca un solo numero, presente sia in A1 sia in una cartella della serie B: vincono insieme.
  const all = Array.from({ length: 90 }, (_, i) => i + 1);
  const n = row('A1', 0)[0];
  const twin = Object.keys(cards).find((c) => c[0] === 'B' && cards[c].flat().includes(n));
  const saved = { extracted: all.filter((x) => x !== n), phase: 4, players: ['A1', twin], wins: [['A1'], ['A1'], ['A1'], ['A1'], []], awarded: false };
  const page = await open(t, { saved, reduced: true });
  await page.click('#draw');
  assert.equal(await page.textContent('#dialog-title'), 'Tombola!');
  assert.match(await page.textContent('#dialog-message'), new RegExp(`Le cartelle A1 e ${twin} hanno fatto Tombola`));
  assert.match((await page.evaluate(() => window.spoken)).at(-1).text, new RegExp(`^${n}\\..*Complimenti`), 'prima la figura, poi il premio');

  const ambo = await open(t, { saved: { extracted: row('A1', 0).slice(0, 2), phase: 0 }, reduced: true });
  await checkCard(ambo, 'A1');
  await ambo.click('#dialog-actions button');
  assert.match(await ambo.textContent('#goal'), /Ambo/, 'fino alla prossima estrazione si può ancora vincere in due');
  await show(ambo, 'gioca');
  await ambo.click('#draw');
  assert.match(await ambo.textContent('#goal'), /Terna/);
});

test('T33 (F16): estrazione automatica, pausa e arresto', async (t) => {
  const page = await open(t, { reduced: true });
  await page.clock.install();
  await page.click('#auto');
  assert.equal(await count(page), 1);
  await page.clock.runFor(8100);
  assert.equal(await count(page), 2);
  await page.click('#auto');
  await page.clock.runFor(30000);
  assert.equal(await count(page), 2, 'in pausa non estrae');
  await page.click('#auto');
  await show(page, 'vincite');
  await page.clock.runFor(30000);
  assert.equal(await count(page), 3, 'cambiando sezione si ferma');
});

test('T34 (F17): opzioni di voce e schermo, ricordate', async (t) => {
  const page = await open(t, { reduced: true });
  await show(page, 'opzioni');
  await page.click('#opt-number');
  await page.click('#opt-simple');
  await page.selectOption('#opt-voice', { label: 'Prova' });
  await page.reload();
  await show(page, 'gioca');
  assert.equal(await page.isVisible('#board'), false);
  await page.click('#draw');
  const [said] = await page.evaluate(() => window.spoken);
  assert.equal(said.text, await page.textContent('#display-name'), 'solo il nome, senza numero');
  assert.equal(said.voice, 'prova');
  const fresh = await open(t, { reduced: true });
  await fresh.click('#draw');
  assert.equal((await fresh.evaluate(() => window.spoken))[0].voice, undefined, 'senza scelta decide il dispositivo');
});

test('T35 (N1): il tabellone si percorre con le frecce', async (t) => {
  const page = await open(t);
  await page.focus('#cell-1');
  for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft']) await page.keyboard.press(key);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'cell-11');
  assert.equal(await page.locator('#board [tabindex="0"]').count(), 1);
});

test('T38 (F15, F21): cartelle segnate a partita iniziata e altre tombole', async (t) => {
  const page = await open(t, { saved: { extracted: row('A1', 0).slice(0, 2), phase: 0 }, reduced: true });
  assert.match(await page.textContent('#watch'), /Segna chi gioca/);
  await show(page, 'vincite');
  for (const code of ['A1', 'A2']) await page.click(`#players button:text-is("${code}")`);
  assert.equal(await page.isVisible('#dialog'), false, 'mentre si segna non interrompe');
  await show(page, 'gioca');
  assert.equal(await page.textContent('#dialog-title'), 'Ambo!');
  await page.click('#dialog-actions button');
  assert.match(await page.textContent('#watch'), /Controllo le cartelle A1 e A2/);

  const all = Array.from({ length: 90 }, (_, i) => i + 1);
  const n = row('A2', 0)[0];
  const second = await open(t, { saved: { extracted: all.filter((x) => x !== n), phase: 4, players: ['A1', 'A2'], wins: [[], [], [], [], ['A1']], awarded: true }, reduced: true });
  assert.match(await second.textContent('#watch'), /Manca 1 figura a A2/);
  await second.click('#draw');
  assert.match(await second.textContent('#dialog-message'), /La cartella A2 ha fatto Tombola/, 'la seconda tombola è annunciata');
});

test('T40 (F22): controllo di una cartella con una riga già premiata', async (t) => {
  const saved = { extracted: row('A1', 0).slice(0, 3), phase: 1, players: ['A1'], wins: [['A1'], [], [], [], []], rows: [{ A1: 0 }, {}, {}, {}, {}], awarded: false };
  const page = await open(t, { saved, reduced: true });
  await checkCard(page, 'A1');
  assert.equal(await page.textContent('#dialog-title'), 'Non ancora');
  assert.match(await page.textContent('#dialog-message'), /già vinto non contano/);
  assert.deepEqual(await page.$$eval('.mini-card tr', (rows) => rows.map((r) => r.className)), ['used', '', '']);
});
