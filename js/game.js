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
  // awarded: il premio in gioco è appena stato vinto, dalla prossima estrazione si passa oltre.
  const newGame = (players = []) => ({ extracted: [], phase: 0, players: [...players], wins: PHASES.map(() => []), awarded: false });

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
  function checkCard(game, card, phase = game.phase) {
    const rows = card.map((row) => row.filter((n) => n && game.extracted.includes(n)).length);
    const total = rows.reduce((a, b) => a + b, 0);
    const best = phase === TOMBOLA ? total : Math.max(...rows);
    return { rows, total, best, won: best >= PHASES[phase].target };
  }

  // Cartelle in gioco che hanno raggiunto il premio corrente e non sono ancora state annunciate.
  const winners = (game, cards) => game.players.filter((code) =>
    !game.wins[game.phase].includes(code) && checkCard(game, cards[code]).won);

  // Cartelle in gioco a cui manca una sola figura per il premio corrente.
  const almost = (game, cards) => game.players.filter((code) =>
    checkCard(game, cards[code]).best === PHASES[game.phase].target - 1);

  function award(game, codes) {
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
    if (phase === game.phase && !game.wins[phase].length) game.awarded = false;
  }

  // Un premio assegnato resta in gioco fino all'estrazione successiva: così chi
  // vince con lo stesso numero può ancora farsi riconoscere. Poi si passa oltre.
  function advance(game) {
    if (!game.awarded || game.phase === TOMBOLA) return false;
    do game.phase++; while (game.phase < TOMBOLA && game.wins[game.phase].length);
    game.awarded = false;
    return true;
  }

  const serialize = ({ extracted, phase, players, wins, awarded }) => JSON.stringify({ extracted, phase, players, wins, awarded });

  // Ricostruisce una partita salvata; se i dati non sono validi ne crea una nuova.
  // I salvataggi delle versioni precedenti non hanno tutti i campi.
  function restore(text, cards = {}) {
    try {
      const { extracted, phase, players = [], wins = PHASES.map(() => []), awarded = wins[phase]?.length > 0 } = JSON.parse(text);
      const codes = (list) => Array.isArray(list) && list.every((c) => Object.hasOwn(cards, c)) && new Set(list).size === list.length;
      const valid = Array.isArray(extracted)
        && extracted.every((n) => Number.isInteger(n) && n >= 1 && n <= TOTAL)
        && new Set(extracted).size === extracted.length
        && Number.isInteger(phase) && phase >= 0 && phase < PHASES.length
        && codes(players) && typeof awarded === 'boolean'
        && Array.isArray(wins) && wins.length === PHASES.length && wins.every(codes);
      if (valid) return { extracted, phase, players, wins, awarded };
    } catch { /* dati assenti o corrotti */ }
    return newGame();
  }

  return { TOTAL, PHASES, TOMBOLA, newGame, draw, parseCode, parseNumbers, missing, checkCard, winners, almost, award, choosePhase, removeWin, advance, serialize, restore };
})();
