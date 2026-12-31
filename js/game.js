'use strict';

// Logica di gioco pura: nessun accesso a pagina, voce o memoria del browser.
globalThis.TombolaGame = (() => {
  const TOTAL = 90;
  const PHASES = Object.freeze([
    { name: 'Ambo', target: 2 },
    { name: 'Terna', target: 3 },
    { name: 'Quaterna', target: 4 },
    { name: 'Cinquina', target: 5 },
    { name: 'Tombola', target: 15 },
  ]);
  const TOMBOLA = PHASES.length - 1;

  // players: codici delle cartelle in gioco; wins: per ogni premio, le cartelle che lo hanno vinto.
  // rows: per ogni premio, la riga con cui ogni cartella lo ha vinto; quella riga non vale più per gli altri premi.
  // awarded: il premio in gioco è appena stato vinto, dalla prossima estrazione si passa oltre.
  const newGame = (players = []) => ({ extracted: [], phase: 0, players: [...players], wins: PHASES.map(() => []), rows: PHASES.map(() => ({})), awarded: false });

  // Estrae un numero tra quelli rimasti; null se sono finiti.
  function draw(game, random = Math.random) {
    const left = [];
    for (let n = 1; n <= TOTAL; n++) if (!game.extracted.includes(n)) left.push(n);
    if (!left.length) return null;
    const number = left[Math.floor(random() * left.length)];
    game.extracted.push(number);
    return number;
  }

  // "a 1" → "A1"; null se il testo non ha la forma di un codice.
  function parseCode(text) {
    const match = /^\s*([a-z])\s*(\d+)\s*$/i.exec(text);
    return match ? match[1].toUpperCase() + match[2] : null;
  }

  // Separa numeri validi (senza duplicati) e valori non validi.
  function parseNumbers(text) {
    const numbers = new Set();
    const invalid = [];
    for (const token of text.split(/[\s,;.\-]+/).filter(Boolean)) {
      const n = Number(token);
      if (/^\d+$/.test(token) && n >= 1 && n <= TOTAL) numbers.add(n);
      else invalid.push(token);
    }
    return { numbers: [...numbers], invalid };
  }

  const missing = (game, numbers) => numbers.filter((n) => !game.extracted.includes(n));

  // Ambo-cinquina si contano sulla stessa riga, la tombola su tutta la cartella.
  // used: le righe che hanno già vinto un altro premio, escluse da ambo a cinquina.
  function checkCard(game, card, phase = game.phase, used = []) {
    const rows = card.map((row) => row.filter((n) => n && game.extracted.includes(n)).length);
    const total = rows.reduce((a, b) => a + b, 0);
    const best = phase === TOMBOLA ? total : Math.max(0, ...rows.filter((_, i) => !used.includes(i)));
    return { rows, total, best, won: best >= PHASES[phase].target };
  }

  // Righe della cartella che hanno già vinto un premio diverso da quello indicato.
  const usedRows = (game, code, phase = game.phase) => game.rows
    .filter((won, i) => i !== phase && Object.hasOwn(won, code)).map((won) => won[code]);

  const check = (game, cards, code, phase = game.phase) =>
    checkCard(game, cards[code], phase, usedRows(game, code, phase));

  // Cartelle in gioco che hanno raggiunto il premio corrente e non sono ancora state annunciate.
  const winners = (game, cards) => game.players.filter((code) =>
    !game.wins[game.phase].includes(code) && check(game, cards, code).won);

  // Vincitori da annunciare. Una cartella può completarsi mentre un altro premio è ancora in
  // gioco, perché le sue righe hanno già vinto: allora si passa subito alla tombola.
  function findWinners(game, cards) {
    const found = winners(game, cards);
    if (found.length || game.phase === TOMBOLA) return found;
    const full = game.players.filter((code) =>
      !game.wins[TOMBOLA].includes(code) && checkCard(game, cards[code], TOMBOLA).won);
    if (full.length) choosePhase(game, TOMBOLA);
    return full;
  }

  // Il premio che si giocherà alla prossima estrazione: salta quelli già vinti e quelli
  // che nessuna cartella in gioco può più vincere, perché ha esaurito le righe.
  function nextPhase(game) {
    if (!game.awarded || game.phase === TOMBOLA) return game.phase;
    const possible = (phase) => !game.players.length
      || game.players.some((code) => new Set(usedRows(game, code, phase)).size < 3);
    let phase = game.phase + 1;
    while (phase < TOMBOLA && (game.wins[phase].length || !possible(phase))) phase++;
    return phase;
  }

  // Cartelle in gioco a cui manca una sola figura per il premio della prossima estrazione.
  function almost(game, cards) {
    const phase = nextPhase(game);
    return game.players.filter((code) => check(game, cards, code, phase).best === PHASES[phase].target - 1);
  }

  // Se più righe libere hanno raggiunto il premio, vince la più piena.
  function award(game, cards, codes) {
    if (game.phase !== TOMBOLA) {
      for (const code of codes) {
        if (Object.hasOwn(game.rows[game.phase], code)) continue;
        const used = usedRows(game, code);
        const { rows, best } = check(game, cards, code);
        game.rows[game.phase][code] = rows.findIndex((n, i) => n === best && !used.includes(i));
      }
    }
    game.wins[game.phase] = [...new Set([...game.wins[game.phase], ...codes])];
    game.awarded = true;
  }

  // Scelta a mano: il premio si gioca davvero, anche se qualcuno lo ha già vinto.
  function choosePhase(game, phase) {
    game.phase = phase;
    game.awarded = false;
  }

  function removeWin(game, phase, code) {
    game.wins[phase] = game.wins[phase].filter((c) => c !== code);
    delete game.rows[phase][code];
    if (phase === game.phase && !game.wins[phase].length) game.awarded = false;
  }

  // Un premio assegnato resta in gioco fino all'estrazione successiva: così chi
  // vince con lo stesso numero può ancora farsi riconoscere. Poi si passa oltre.
  function advance(game) {
    if (!game.awarded || game.phase === TOMBOLA) return false;
    game.phase = nextPhase(game);
    game.awarded = false;
    return true;
  }

  const serialize = ({ extracted, phase, players, wins, rows, awarded }) => JSON.stringify({ extracted, phase, players, wins, rows, awarded });

  // Ricostruisce una partita salvata; se i dati non sono validi ne crea una nuova.
  // I salvataggi delle versioni precedenti non hanno tutti i campi.
  function restore(text, cards = {}) {
    try {
      const { extracted, phase, players = [], wins = PHASES.map(() => []), rows = PHASES.map(() => ({})), awarded = wins[phase]?.length > 0 } = JSON.parse(text);
      const codes = (list) => Array.isArray(list) && list.every((c) => Object.hasOwn(cards, c)) && new Set(list).size === list.length;
      const valid = Array.isArray(extracted)
        && extracted.every((n) => Number.isInteger(n) && n >= 1 && n <= TOTAL)
        && new Set(extracted).size === extracted.length
        && Number.isInteger(phase) && phase >= 0 && phase < PHASES.length
        && codes(players) && typeof awarded === 'boolean'
        && Array.isArray(wins) && wins.length === PHASES.length && wins.every(codes)
        && Array.isArray(rows) && rows.length === PHASES.length && rows.every((won, i) => won && typeof won === 'object'
          && Object.entries(won).every(([code, row]) => wins[i].includes(code) && [0, 1, 2].includes(row)));
      if (valid) return { extracted, phase, players, wins, rows, awarded };
    } catch { /* dati assenti o corrotti */ }
    return newGame();
  }

  return { TOTAL, PHASES, TOMBOLA, newGame, draw, parseCode, parseNumbers, missing, checkCard, usedRows, check, nextPhase, winners, findWinners, almost, award, choosePhase, removeWin, advance, serialize, restore };
})();
