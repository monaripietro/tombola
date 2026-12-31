'use strict';

(() => {
  const data = globalThis.TombolaData;
  const cards = globalThis.TombolaCards;
  const { PHASES, TOMBOLA, TOTAL, ...logic } = globalThis.TombolaGame;

  const GAME_KEY = 'tombola-emoji';
  const SETTINGS_KEY = 'tombola-emoji-opzioni';
  const DEFAULTS = { speak: true, number: true, rate: '0.9', voice: '', pause: '8', simple: false, style: 'color' };
  const VIEWS = ['gioca', 'vincite', 'cartelle', 'opzioni'];
  const ROLL_STEPS = 10;
  const ROLL_MS = 50;

  const $ = (id) => document.getElementById(id);
  const item = (n) => data[n - 1];
  const list = (words) => new Intl.ListFormat('it').format(words);
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  function element(tag, className, ...children) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    el.append(...children);
    return el;
  }

  function button(className, label, onClick) {
    const el = element('button', className, label);
    el.type = 'button';
    el.addEventListener('click', onClick);
    return el;
  }

  function picture(n, alt = '') {
    const img = element('img');
    img.src = `assets/emoji/${n}.svg`;
    img.alt = alt;
    return img;
  }

  // --- Salvataggio: il gioco funziona anche se il browser lo impedisce ---
  const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
  const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* non disponibile */ } };

  function loadSettings() {
    const settings = { ...DEFAULTS };
    try {
      const saved = JSON.parse(read(SETTINGS_KEY)) ?? {};
      for (const key of Object.keys(DEFAULTS)) if (typeof saved[key] === typeof DEFAULTS[key]) settings[key] = saved[key];
    } catch { /* opzioni corrotte: valgono quelle iniziali */ }
    return settings;
  }

  const settings = loadSettings();
  let game = logic.restore(read(GAME_KEY), cards);
  let rollTimer = null;
  let autoTimer = null;
  let auto = false;

  const save = () => write(GAME_KEY, logic.serialize(game));

  // --- Voce ---
  const synth = window.speechSynthesis;
  const canSpeak = Boolean(synth && window.SpeechSynthesisUtterance);
  const showVoiceNotice = () => { $('voice-notice').hidden = false; };
  const italianVoices = () => synth.getVoices().filter((v) => /^it\b/i.test(v.lang));

  function refreshVoices() {
    const voices = italianVoices();
    // Un elenco vuoto non basta per dire che la voce manca: alcuni browser lo riempiono tardi.
    if (synth.getVoices().length) $('voice-notice').hidden = voices.length > 0;
    const option = (value, text) => { const o = element('option', '', text); o.value = value; return o; };
    $('opt-voice').replaceChildren(option('', 'Scelta dal dispositivo'), ...voices.map((v) => option(v.voiceURI, v.name)));
    $('opt-voice').value = voices.some((v) => v.voiceURI === settings.voice) ? settings.voice : '';
  }

  function speak(text) {
    if (!canSpeak || !settings.speak) return;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'it-IT';
    // Senza una scelta esplicita decide il sistema: la prima voce dell'elenco può essere di bassa qualità.
    const voice = settings.voice && italianVoices().find((v) => v.voiceURI === settings.voice);
    if (voice) utterance.voice = voice;
    utterance.rate = Number(settings.rate);
    utterance.onerror = (e) => {
      if (!['canceled', 'interrupted', 'not-allowed'].includes(e.error)) showVoiceNotice();
    };
    synth.speak(utterance);
  }

  const phrase = (n) => (settings.number ? `${n}. ${item(n).t}` : item(n).t);

  // --- Schermo acceso durante la partita ---
  let wakeLock = null;
  async function keepAwake() {
    if (wakeLock || !navigator.wakeLock) return;
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } catch { /* non consentito: nessuna conseguenza sul gioco */ }
  }

  // --- Sezioni ---
  function showView() {
    const name = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : VIEWS[0];
    VIEWS.forEach((v) => { $(`view-${v}`).hidden = v !== name; });
    document.querySelectorAll('.tabs a').forEach((a) => {
      if (a.hash === `#${name}`) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    if (name !== 'gioca') setAuto(false);
    scrollTo(0, 0);
    // Tornando al gioco si controlla subito: cartelle o premio possono essere cambiati.
    if (name === 'gioca' && rollTimer === null) announceWinners();
  }

  // --- Schermata di gioco ---
  // Il premio è disegnato a caselle, per chi non sa leggere: 2 per l'ambo, 15 per la tombola.
  function dots(phase) {
    const box = element('span', phase === TOMBOLA ? 'dots full' : 'dots');
    box.setAttribute('aria-hidden', 'true');
    const total = phase === TOMBOLA ? 15 : 5;
    for (let i = 0; i < total; i++) box.append(element('i', i < PHASES[phase].target ? 'on' : ''));
    return box;
  }

  function showNumber(n, name = item(n).t) {
    $('figure').replaceChildren(picture(n));
    $('display-number').textContent = n;
    $('display-name').textContent = name;
  }

  function buildBoard() {
    $('board').append(...data.map(({ n, t }) => {
      const cell = button('cell', '', () => speak(phrase(n)));
      cell.id = `cell-${n}`;
      cell.tabIndex = n === 1 ? 0 : -1;
      cell.append(picture(n), element('span', '', String(n)));
      cell.dataset.name = t;
      return cell;
    }));
    // Una sola tappa con Tab; dentro il tabellone ci si muove con le frecce.
    $('board').addEventListener('keydown', (event) => {
      const cells = [...$('board').children];
      const from = cells.indexOf(document.activeElement);
      const columns = cells.filter((c) => c.offsetTop === cells[0].offsetTop).length;
      const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns }[event.key];
      const next = step && cells[from + step];
      if (!next) return;
      event.preventDefault();
      cells[from].tabIndex = -1;
      next.tabIndex = 0;
      next.focus();
    });
  }

  function render() {
    const last = game.extracted.at(-1);
    if (last) {
      showNumber(last);
    } else {
      $('figure').replaceChildren(element('span', 'question', '?'));
      $('display-number').textContent = '';
      $('display-name').textContent = 'Pronti?';
    }

    data.forEach(({ n, t }) => {
      const cell = $(`cell-${n}`);
      const out = game.extracted.includes(n);
      cell.classList.toggle('active', out);
      cell.classList.toggle('last', n === last);
      cell.setAttribute('aria-label', `${n}, ${t}${out ? ', uscito' : ''}`);
    });
    $('count').textContent = game.extracted.length;

    const previous = game.extracted.slice(0, -1).slice(-3).reverse();
    $('history').replaceChildren(...previous.map((n) => {
      const box = button('history-item', '', () => speak(phrase(n)));
      box.setAttribute('aria-label', `Riascolta ${n}, ${item(n).t}`);
      box.append(picture(n), element('span', '', String(n)));
      return box;
    }));
    renderWins();
  }

  // --- Premi e cartelle ---
  function renderWins() {
    $('goal').replaceChildren(element('span', '', 'Si gioca per '), element('b', '', PHASES[game.phase].name), dots(game.phase));
    $('phases').replaceChildren(...PHASES.map(({ name }, i) => {
      const box = element('div', 'phase-box');
      const choose = button('phase', name, () => {
        logic.choosePhase(game, i);
        save();
        renderWins();
        $('phases').querySelectorAll('.phase')[i].focus();
        speak(`Adesso giochiamo per: ${name}`);
      });
      choose.append(dots(i));
      choose.setAttribute('aria-pressed', String(i === game.phase));
      box.append(choose, ...game.wins[i].map((code) => {
        const remove = button('win', `${code} ✕`, () => {
          logic.removeWin(game, i, code);
          save();
          renderWins();
          $('phases').querySelectorAll('.phase')[i].focus();
        });
        remove.setAttribute('aria-label', `Togli ${name} alla cartella ${code}`);
        return remove;
      }));
      return box;
    }));
    $('players').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(game.players.includes(b.textContent))));
    renderWatch();
    const n = game.players.length;
    $('players-count').textContent = n === 0 ? 'Nessuna cartella segnata.' : n === 1 ? '1 cartella in gioco.' : `${n} cartelle in gioco.`;
  }

  // Sotto il tabellone: che cosa sta controllando l'app, e chi è a un passo dal premio.
  function renderWatch() {
    const { players } = game;
    if (!players.length) {
      const link = element('a', '', 'Segna chi gioca');
      link.href = '#vincite';
      $('watch').replaceChildren(link, ' per farmi riconoscere le vincite');
      return;
    }
    const near = logic.almost(game, cards);
    const watching = players.length > 8 ? `Controllo ${players.length} cartelle.`
      : `Controllo ${players.length === 1 ? 'la cartella' : 'le cartelle'} ${list([...players].sort())}.`;
    $('watch').replaceChildren(watching, ...(near.length && game.extracted.length
      ? [' ', element('b', '', `Manca 1 figura a ${list(near.sort())}!`)] : []));
  }

  const codeGrid = (onClick) => Object.keys(cards).map((code) => button(`code s${code[0]}`, code, () => onClick(code)));

  function buildCodes() {
    $('check-cards').append(...codeGrid(checkCard));
    $('check-cards').querySelectorAll('button').forEach((b) => b.setAttribute('aria-label', `Controlla la cartella ${b.textContent}`));
    $('players').append(...codeGrid((code) => {
      game.players = game.players.includes(code) ? game.players.filter((c) => c !== code) : [...game.players, code];
      save();
      renderWins();
    }));
  }

  // --- Finestra ---
  function openDialog({ title, message, codes = [], party = false, actions = [] }) {
    setAuto(false);
    $('dialog-title').textContent = title;
    $('dialog-message').textContent = message;
    $('dialog-cards').replaceChildren(...codes.map(cardTable));
    $('confetti').replaceChildren(...(party && !reducedMotion() ? Array.from({ length: 24 }, (_, i) => {
      const piece = picture([6, 7, 10, 17, 29, 90][i % 6]);
      piece.style.cssText = `left:${(i * 41) % 100}%;animation-delay:${(i % 8) * 0.12}s`;
      return piece;
    }) : []));
    const close = (after) => () => { $('dialog').close(); after?.(); };
    const buttons = [...actions, { label: actions.length ? 'No' : 'Continua', className: actions.length ? 'light' : 'blue' }];
    $('dialog-actions').replaceChildren(...buttons.map(({ label, className, run }) => button(`button ${className}`, label, close(run))));
    if (!$('dialog').open) $('dialog').showModal();
    $('dialog').scrollTop = 0;
  }

  function cardTable(code) {
    const table = element('table', 'mini-card', element('caption', '', `Cartella ${code}`));
    // Per la tombola contano di nuovo tutte le righe.
    const used = game.phase === TOMBOLA ? [] : logic.usedRows(game, code);
    cards[code].forEach((row, i) => {
      const tr = table.insertRow();
      if (used.includes(i)) tr.className = 'used';
      row.forEach((n) => {
        const td = tr.insertCell();
        if (!n) return;
        const out = game.extracted.includes(n);
        td.className = out ? 'out' : 'in';
        td.append(picture(n, item(n).t), element('span', '', String(n)));
        if (out) td.append(element('span', 'visually-hidden', ' uscito'));
      });
    });
    return table;
  }

  function celebrate(codes, prefix = '') {
    const { name } = PHASES[game.phase];
    logic.award(game, cards, codes);
    save();
    renderWins();
    const who = `${codes.length > 1 ? 'Le cartelle' : 'La cartella'} ${list(codes)} ${codes.length > 1 ? 'hanno' : 'ha'} fatto ${name}!`;
    const next = game.phase === TOMBOLA ? null : PHASES[logic.nextPhase(game)];
    openDialog({
      title: `${name}!`,
      message: next ? `${who} Dalla prossima estrazione si gioca per ${next.name}.` : who,
      codes,
      party: true,
    });
    speak(`${prefix}Complimenti! ${who}`);
  }

  // Restituisce true se ha annunciato qualcuno.
  function announceWinners(prefix = '') {
    const codes = logic.findWinners(game, cards);
    if (codes.length) celebrate(codes.sort(), prefix);
    return codes.length > 0;
  }

  function checkCard(code) {
    const { won, best } = logic.check(game, cards, code);
    if (won) {
      celebrate([code]);
      return;
    }
    const { name, target } = PHASES[game.phase];
    const where = game.phase === TOMBOLA ? 'sulla cartella' : 'sulla stessa riga';
    const found = best === 0 ? 'Nessuna figura uscita' : best === 1 ? '1 figura uscita' : `${best} figure uscite`;
    const used = game.phase === TOMBOLA ? 0 : logic.usedRows(game, code).length;
    const message = used === 3 ? 'Ogni riga ha già vinto un premio: questa cartella può fare solo Tombola.'
      : `${found} ${where}: per ${name} ne servono ${target}.${used ? ' Le righe che hanno già vinto non contano.' : ''}`;
    openDialog({ title: 'Non ancora', message, codes: [code] });
    speak(`Non ancora. ${message}`);
  }

  function showResult(text, kind = '') {
    $('check-result').textContent = text;
    $('check-result').dataset.kind = kind;
  }

  function checkNumbers(text) {
    const { numbers, invalid } = logic.parseNumbers(text);
    if (invalid.length) {
      showResult(`Valori non validi: ${invalid.join(', ')}. Usa numeri da 1 a 90.`, 'error');
      return;
    }
    if (!numbers.length) {
      showResult('Scrivi almeno un numero.', 'error');
      return;
    }
    const missing = logic.missing(game, numbers);
    const { name, target } = PHASES[game.phase];
    let message;
    let kind = 'ok';
    if (missing.length) {
      kind = 'error';
      message = missing.length === 1
        ? `Il ${missing[0]} (${item(missing[0]).t}) non è uscito.`
        : `Non sono usciti: ${missing.join(', ')}.`;
    } else if (numbers.length === 1) {
      message = `Il ${numbers[0]} (${item(numbers[0]).t}) è uscito.`;
    } else if (numbers.length < target) {
      kind = 'warning';
      message = `Usciti tutti e ${numbers.length}, ma per ${name} ne servono ${target}.`;
    } else {
      message = `Numeri tutti usciti. Controlla che siano ${game.phase === TOMBOLA ? 'tutti quelli della cartella' : 'sulla stessa riga'}.`;
    }
    showResult(message, kind);
    speak(message);
  }

  // --- Estrazione ---
  function stopRoll() {
    clearInterval(rollTimer);
    rollTimer = null;
    $('draw').removeAttribute('aria-disabled');
  }

  function finishDraw() {
    stopRoll();
    logic.advance(game);
    const n = logic.draw(game);
    save();
    render();
    $('announcer').textContent = `${n}, ${item(n).t}`;
    if (!announceWinners(`${phrase(n)}. `)) speak(phrase(n));
    if (auto) scheduleAuto();
  }

  function startDraw() {
    if (rollTimer !== null) return;
    clearTimeout(autoTimer);
    if (game.extracted.length === TOTAL) {
      openDialog({
        title: 'Finito!',
        message: 'Tutte le figure sono uscite. Vuoi giocare ancora?',
        actions: [{ label: 'Nuova partita', className: 'blue', run: resetGame }],
      });
      return;
    }
    keepAwake();
    if (reducedMotion()) {
      finishDraw();
      return;
    }
    // aria-disabled invece di disabled: il pulsante non perde il focus da tastiera.
    $('draw').setAttribute('aria-disabled', 'true');
    let step = 0;
    rollTimer = setInterval(() => {
      if (++step >= ROLL_STEPS) finishDraw();
      else showNumber(Math.floor(Math.random() * TOTAL) + 1, '…');
    }, ROLL_MS);
  }

  // --- Estrazione automatica ---
  function scheduleAuto() {
    clearTimeout(autoTimer);
    autoTimer = setTimeout(startDraw, Number(settings.pause) * 1000);
  }

  function setAuto(on) {
    auto = on;
    clearTimeout(autoTimer);
    const icon = element('span', '', on ? '⏸️' : '▶️');
    icon.setAttribute('aria-hidden', 'true');
    $('auto').replaceChildren(icon, on ? ' Pausa' : ' Da solo');
    $('auto').setAttribute('aria-pressed', String(on));
  }

  function resetGame() {
    stopRoll();
    setAuto(false);
    game = logic.newGame(game.players);
    save();
    $('check-input').value = '';
    showResult('');
    $('announcer').textContent = '';
    render();
    location.hash = '#gioca';
    speak('Nuova partita. Buon divertimento!');
  }

  // --- Cartelle da scaricare ---
  function renderDownloads() {
    const folder = settings.style === 'bn' ? 'cartelle/bn/' : 'cartelle/';
    const link = (className, text, file, label) => {
      const a = element('a', className, text);
      a.href = `${folder}${file}.pdf`;
      a.download = settings.style === 'bn' ? `${file}-bn.pdf` : `${file}.pdf`;
      a.setAttribute('aria-label', label);
      return a;
    };
    const all = $('download-all');
    all.href = `${folder}tombola-tutte.pdf`;
    all.download = settings.style === 'bn' ? 'tombola-tutte-bn.pdf' : 'tombola-tutte.pdf';
    const series = {};
    Object.keys(cards).forEach((code) => { (series[code[0]] ??= []).push(code); });
    $('series').replaceChildren(...Object.entries(series).map(([letter, codes]) => element('div', 'series-item',
      element('h3', '', `Serie ${letter}`),
      element('div', 'series-cards', ...codes.map((code) => link(`code s${letter}`, code, `cartella-${code}`, `Scarica la cartella ${code}`))),
      link('series-all', `Tutta la serie ${letter}`, `tombola-serie-${letter}`, `Tutta la serie ${letter}, 6 cartelle`))));
  }

  // --- Opzioni ---
  function applySettings() {
    document.body.classList.toggle('simple', settings.simple);
    renderDownloads();
  }

  function bindSettings() {
    for (const key of ['speak', 'number', 'simple']) {
      $(`opt-${key}`).checked = settings[key];
      $(`opt-${key}`).addEventListener('change', (e) => changeSetting(key, e.target.checked));
    }
    for (const key of ['rate', 'pause', 'voice']) {
      if (key !== 'voice') $(`opt-${key}`).value = settings[key];
      $(`opt-${key}`).addEventListener('change', (e) => changeSetting(key, e.target.value));
    }
    document.getElementsByName('style').forEach((radio) => {
      radio.checked = radio.value === settings.style;
      radio.addEventListener('change', () => changeSetting('style', radio.value));
    });
  }

  function changeSetting(key, value) {
    settings[key] = value;
    write(SETTINGS_KEY, JSON.stringify(settings));
    if (key === 'speak' && !value && canSpeak) synth.cancel();
    applySettings();
  }

  // --- Avvio ---
  const repeat = () => { if (rollTimer === null && game.extracted.length) speak(phrase(game.extracted.at(-1))); };
  $('draw').addEventListener('click', startDraw);
  $('repeat').addEventListener('click', repeat);
  $('figure').addEventListener('click', repeat);
  $('auto').addEventListener('click', () => {
    setAuto(!auto);
    if (auto) startDraw();
  });
  $('reset').addEventListener('click', () => openDialog({
    title: 'Nuova partita?',
    message: 'Le figure uscite e i premi di questa partita andranno persi.',
    actions: [{ label: 'Sì, ricomincia', className: 'red', run: resetGame }],
  }));
  $('try-voice').addEventListener('click', () => speak(`${phrase(16)}. Adesso giochiamo per: Ambo`));
  $('check-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const code = logic.parseCode($('check-input').value);
    if (code && Object.hasOwn(cards, code)) checkCard(code);
    else checkNumbers($('check-input').value);
  });
  addEventListener('hashchange', showView);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) setAuto(false);
    else if (game.extracted.length) keepAwake();
  });

  buildBoard();
  buildCodes();
  bindSettings();
  applySettings();
  render();
  showView();

  if (canSpeak) {
    refreshVoices();
    synth.addEventListener?.('voiceschanged', refreshVoices);
  } else {
    showVoiceNotice();
  }
})();
