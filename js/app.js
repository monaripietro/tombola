'use strict';

(() => {
  const data = globalThis.TombolaData;
  const cards = globalThis.TombolaCards;
  const { PHASES, TOMBOLA, TOTAL, ...logic } = globalThis.TombolaGame;

  const STORAGE_KEY = 'tombola-emoji';
  const ROLL_STEPS = 10;
  const ROLL_MS = 50;

  const $ = (id) => document.getElementById(id);
  const item = (n) => data[n - 1];

  function element(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function picture(n, alt = '') {
    const img = element('img');
    img.src = `assets/emoji/${n}.svg`;
    img.alt = alt;
    return img;
  }

  // --- Salvataggio: il gioco funziona anche se il browser lo impedisce ---
  function load() {
    try { return logic.restore(localStorage.getItem(STORAGE_KEY)); } catch { return logic.newGame(); }
  }
  function save() {
    try { localStorage.setItem(STORAGE_KEY, logic.serialize(game)); } catch { /* non disponibile */ }
  }

  let game = load();
  let rollTimer = null;

  // --- Voce ---
  const synth = window.speechSynthesis;
  const canSpeak = Boolean(synth && window.SpeechSynthesisUtterance);
  const showVoiceNotice = () => { $('voice-notice').hidden = false; };
  const italianVoice = () => synth.getVoices().find((v) => /^it\b/i.test(v.lang));

  function checkVoices() {
    // Un elenco vuoto non basta per dire che la voce manca: alcuni browser lo riempiono tardi.
    if (synth.getVoices().length) $('voice-notice').hidden = Boolean(italianVoice());
  }

  function speak(text, rate = 1, pitch = 1) {
    if (!canSpeak) return;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'it-IT';
    utterance.voice = italianVoice() ?? null;
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.onerror = (e) => {
      if (!['canceled', 'interrupted', 'not-allowed'].includes(e.error)) showVoiceNotice();
    };
    synth.speak(utterance);
  }

  const speakNumber = (n) => speak(`${n}. ${item(n).t}`, 0.9, 1.1);

  // --- Disegno della pagina ---
  function showNumber(n, name = item(n).t) {
    $('display-image').replaceChildren(picture(n));
    $('display-number').textContent = n;
    $('display-name').textContent = name;
  }

  function buildBoard() {
    $('board').replaceChildren(...data.map(({ n, t }) => {
      const cell = element('li', 'cell');
      cell.id = `cell-${n}`;
      cell.append(picture(n, t), element('span', '', n));
      return cell;
    }));
  }

  function render() {
    const last = game.extracted.at(-1);
    if (last) {
      showNumber(last);
    } else {
      $('display-image').replaceChildren(element('span', 'display-empty', '?'));
      $('display-number').textContent = '';
      $('display-name').textContent = 'Pronti?';
    }

    data.forEach(({ n }) => {
      const cell = $(`cell-${n}`);
      cell.classList.toggle('active', game.extracted.includes(n));
      cell.classList.toggle('last', n === last);
    });
    $('count').textContent = game.extracted.length;

    const previous = game.extracted.slice(0, -1).slice(-3).reverse();
    $('history').replaceChildren(...(previous.length
      ? previous.map((n) => {
        const box = element('div', 'history-item');
        box.append(picture(n, item(n).t), element('span', '', n));
        return box;
      })
      : [element('p', 'empty', 'Ancora nessuno')]));
    renderPhases();
  }

  function renderPhases() {
    $('phases').querySelectorAll('button').forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i === game.phase));
      button.classList.toggle('done', i < game.phase);
    });
  }

  function buildPhases() {
    $('phases').replaceChildren(...PHASES.map(({ name }, i) => {
      const button = element('button', 'phase', name);
      button.type = 'button';
      button.addEventListener('click', () => {
        game.phase = i;
        save();
        renderPhases();
        speak(`Adesso giochiamo per: ${name}`);
      });
      return button;
    }));
  }

  function buildDownloads() {
    const series = {};
    Object.keys(cards).forEach((code) => { (series[code[0]] ??= []).push(code); });
    const link = (text, file, label) => {
      const a = element('a', '', text);
      a.href = `cartelle/${file}.pdf`;
      a.download = '';
      a.setAttribute('aria-label', label);
      return a;
    };
    $('series').replaceChildren(...Object.entries(series).map(([letter, codes]) => {
      const box = element('div', 'series-item');
      const list = element('div', 'series-cards');
      list.append(...codes.map((code) => link(code, `cartella-${code}`, `Scarica la cartella ${code}`)));
      const all = link(`Tutta la serie ${letter}`, `tombola-serie-${letter}`, `Scarica tutta la serie ${letter}, 6 cartelle`);
      all.className = 'series-all';
      box.append(element('h3', '', `Serie ${letter}`), list, all);
      return box;
    }));
  }

  function openDialog(title, message, card) {
    $('dialog-title').textContent = title;
    $('dialog-message').textContent = message;
    $('dialog-card').replaceChildren(...(card ? [card] : []));
    if (!$('dialog').open) $('dialog').showModal();
  }

  // --- Estrazione ---
  function stopRoll() {
    clearInterval(rollTimer);
    rollTimer = null;
    $('draw').removeAttribute('aria-disabled');
  }

  function finishDraw() {
    stopRoll();
    const n = logic.draw(game);
    save();
    render();
    $('announcer').textContent = `${n}, ${item(n).t}`;
    speakNumber(n);
  }

  function startDraw() {
    if (rollTimer !== null) return;
    if (game.extracted.length === TOTAL) {
      openDialog('Finito!', 'Tutti i numeri sono stati estratti.');
      return;
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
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

  function resetGame() {
    if (!confirm('Vuoi davvero ricominciare la partita?')) return;
    stopRoll();
    game = logic.newGame();
    save();
    $('check-input').value = '';
    showResult('');
    $('announcer').textContent = '';
    render();
    speak('Partita ricominciata. Buon divertimento!');
  }

  // --- Verifica ---
  function showResult(text, kind = '') {
    $('check-result').textContent = text;
    $('check-result').dataset.kind = kind;
  }

  function cardTable(card) {
    const table = element('table', 'mini-card');
    card.forEach((row) => {
      const tr = table.insertRow();
      row.forEach((n) => {
        const td = tr.insertCell();
        if (!n) return;
        const out = game.extracted.includes(n);
        td.className = out ? 'out' : 'in';
        td.append(picture(n, item(n).t), element('span', '', n));
        if (out) td.append(element('span', 'visually-hidden', 'uscito'));
      });
    });
    return table;
  }

  function checkCode(code) {
    const card = Object.hasOwn(cards, code) ? cards[code] : null;
    if (!card) {
      showResult(`La cartella ${code} non esiste. I codici vanno da A1 a D6.`, 'error');
      return;
    }
    const { name, target } = PHASES[game.phase];
    const { won, best } = logic.checkCard(game, card);
    const where = game.phase === TOMBOLA ? 'sulla cartella' : 'sulla stessa riga';
    const usciti = best === 1 ? '1 numero uscito' : `${best} numeri usciti`;
    const message = won
      ? `La cartella ${code} ha fatto ${name}!`
      : `${best ? usciti[0].toUpperCase() + usciti.slice(1) : 'Nessun numero uscito'} ${where}: per ${name} ne servono ${target}.`;
    showResult(won ? message : `Cartella ${code}: ${name} non ancora.`, won ? 'ok' : 'error');
    openDialog(won ? `${name}!` : 'Non ancora', message, cardTable(card));
    speak(won ? `Complimenti! ${name}!` : `Non ancora. ${message}`);
  }

  function checkNumbers(text) {
    const { numbers, invalid } = logic.parseNumbers(text);
    if (invalid.length) {
      showResult(`Valori non validi: ${invalid.join(', ')}. Usa numeri da 1 a 90 o un codice come A1.`, 'error');
      return;
    }
    if (!numbers.length) {
      showResult('Scrivi il codice della cartella o almeno un numero.', 'error');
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

  // --- Avvio ---
  $('draw').addEventListener('click', startDraw);
  $('repeat').addEventListener('click', () => {
    if (rollTimer === null && game.extracted.length) speakNumber(game.extracted.at(-1));
  });
  $('reset').addEventListener('click', resetGame);
  $('check-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const text = $('check-input').value;
    const code = logic.parseCode(text);
    if (code) checkCode(code);
    else checkNumbers(text);
  });

  buildBoard();
  buildPhases();
  buildDownloads();
  render();

  if (canSpeak) {
    checkVoices();
    synth.addEventListener?.('voiceschanged', checkVoices);
  } else {
    showVoiceNotice();
  }
})();
