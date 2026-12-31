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

  const newGame = () => ({ extracted: [], phase: 0 });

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

  const serialize = (game) => JSON.stringify({ extracted: game.extracted, phase: game.phase });

  // Ricostruisce una partita salvata; se i dati non sono validi ne crea una nuova.
  function restore(text) {
    try {
      const { extracted, phase } = JSON.parse(text);
      const valid = Array.isArray(extracted)
        && extracted.every((n) => Number.isInteger(n) && n >= 1 && n <= TOTAL)
        && new Set(extracted).size === extracted.length
        && Number.isInteger(phase) && phase >= 0 && phase < PHASES.length;
      if (valid) return { extracted, phase };
    } catch { /* dati assenti o corrotti */ }
    return newGame();
  }

  return { TOTAL, PHASES, TOMBOLA, newGame, draw, parseCode, parseNumbers, missing, checkCard, serialize, restore };
})();
