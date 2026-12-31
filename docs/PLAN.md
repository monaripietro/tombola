# Piano di realizzazione

> Le fasi 0–8 descrivono la versione 1.0, già pubblicata. La batteria di test è aggiornata alla 1.2.

Attua la [specifica](SPEC.md). I codici tra parentesi rimandano ai requisiti. Le fasi sono in ordine di dipendenza; ognuna termina con un commit e con il proprio criterio di uscita soddisfatto.

## Struttura finale

```text
tombola/
├── index.html                  pagina unica: gioco e download
├── css/style.css
├── js/
│   ├── data.js                 90 associazioni numero–emoji–nome
│   ├── cards.js                24 cartelle (generato, non modificare a mano)
│   ├── game.js                 logica pura: estrazione, verifica, salvataggio
│   └── app.js                  interfaccia e voce
├── assets/
│   ├── emoji/                  90 SVG Noto Emoji
│   ├── emoji-bn/               90 disegni al tratto
│   ├── anteprime/              miniature delle due versioni
│   └── fonts/                  Fredoka
├── cartelle/                   29 PDF a colori: 1 completo, 4 serie, 24 singoli
│   └── bn/                     gli stessi 29 in bianco e nero
├── scripts/
│   ├── generate-cards.mjs      crea js/cards.js
│   └── build-pdf.mjs           crea i PDF
├── tests/                      test della logica, delle cartelle e del browser
├── docs/                       SPEC.md, PLAN.md
├── .github/                    CI, pubblicazione su Pages, modelli per issue e pull request
├── README.md · CONTRIBUTING.md · CODE_OF_CONDUCT.md · CHANGELOG.md
├── LICENSE · LICENSE-CONTENT.md · THIRD_PARTY_NOTICES.md
└── package.json                solo strumenti di sviluppo
```

Node e Playwright servono solo a chi rigenera i PDF o esegue i test. Il sito non ha dipendenze.

## Fasi

### 0. Base di partenza
- Importare il file originale come `index.html`, senza modifiche, così la cronologia mostra ogni cambiamento.

**Uscita:** il file nel repository è identico all'originale.

### 1. Struttura e risorse locali (V1, V3, D5, D7, D8)
- Separare HTML, CSS, dati, logica e interfaccia.
- Includere i 90 SVG e il font; eliminare i CDN.

**Uscita:** l'app funziona da disco e senza rete; nessuna richiesta esterna; l'aspetto resta riconoscibile.

### 2. Correzione dei bug (F1–F7, F9–F11)
- Per ciascuno dei quattro bug, scrivere prima un test che lo riproduce, poi correggerlo (T3, T4, T19, T20).

**Uscita:** i quattro test falliscono sul comportamento originale e passano su quello nuovo.

### 3. Cartelle (C1–C6)
- Scrivere il generatore con seme fisso e produrre `js/cards.js`.

**Uscita:** un test verifica C1–C5 su tutte le 24 cartelle; due esecuzioni producono lo stesso file.

### 4. Verifica per codice e salvataggio (F8, F12)
- Aggiungere la verifica con cartella evidenziata e il ripristino della partita.

**Uscita:** test per ogni premio, incluso il caso di due numeri usciti su righe diverse, che **non** è un ambo.

### 5. PDF (C7–C12)
- Creare il modello A4 e generare **una cartella di prova**.
- Controllare la resa, anche in scala di grigi, e la distinguibilità delle emoji simili.
- Generare i 29 PDF.

**Uscita:** numero di pagine, formato A4, testi e link verificati automaticamente; controllo visivo di tutte le 24 cartelle.

### 6. Sezione download e accessibilità (F13, F14, N1, N2)
- Aggiungere la sezione, sistemare contrasto, tastiera, focus e resa su telefono.

**Uscita:** tutti i 29 link funzionano; prove a 360, 768 e 1280 px; partita completa giocata da tastiera.

### 7. Documentazione e CI (N4)
- **README:** scopo, link all'app, come si gioca, stampa delle cartelle, sviluppo, struttura, licenze, crediti, screenshot.
- **Altri documenti:** contributi, codice di condotta, changelog, licenze.
- **GitHub:** test automatici a ogni pull request e push su `main`, modelli per issue e pull request.

**Uscita:** CI verde; i comandi del README eseguiti così come sono scritti.

### 8. Pubblicazione
- Stato al 31 dicembre 2026: `tombola.monaripietro.it` risponde in HTTPS, ma con errore 404. Non risultano pubblicazioni e `main` non contiene un file `CNAME`: la sorgente di Pages è probabilmente «GitHub Actions», da confermare.
- Aggiungere un workflow che, a ogni push su `main`, esegue i test e pubblica il sito.
- Verifica finale contro la specifica, requisito per requisito.
- Pull request verso `main` solo su richiesta. Il merge spetta al proprietario del repository.

**Uscita:** `https://tombola.monaripietro.it/` mostra l'app e i PDF si scaricano.

## Batteria di test

Ogni test cita nel nome il requisito che verifica. `npm test` esegue tutto; la CI lo ripete a ogni pull request e a ogni push su `main`, e **blocca la pubblicazione** se un test fallisce.

### Logica di gioco: `tests/game.test.mjs`

| ID | Verifica | Requisiti |
|---|---|---|
| T1 | 90 estrazioni danno 90 numeri diversi; la novantunesima non produce nulla | F1, F7 |
| T2 | Su molte partite simulate, ogni numero esce per primo con frequenza compatibile con l'uniformità | F1 |
| T3 | `5 5` è contato come un solo numero e non è un ambo | F9 (bug 3) |
| T4 | `5 12 95`, `abc` e `0` segnalano i valori non validi e bloccano la verifica | F9 (bug 4) |
| T5 | Ambo, terna, quaterna e cinquina sono riconosciuti sulla stessa riga; la tombola con 15 numeri su 15 | F8 |
| T6 | Due numeri usciti su righe diverse non sono un ambo; 14 numeri non sono una tombola | F8 |
| T7 | I codici accettano minuscole e spazi; `E1`, `A7` e `A0` sono rifiutati | F8 |
| T8 | Il salvataggio ripristina la partita, anche della versione 1.0; dati corrotti, duplicati o fuori intervallo danno una partita nuova | F12 |
| T36 | 300 partite intere confrontate con un arbitro indipendente: nessuna vincita mancata, nessuna di troppo | F15 |
| T37 | Premio scelto a mano, premio tolto, avviso «manca 1 figura» | F11, F15, F21 |
| T39 | Una riga già premiata non vince altri premi; premio tolto, premi impossibili saltati, salvataggio | F22 |
| T30 | Più vincitori con lo stesso numero; il premio avanza solo dopo l'assegnazione | F15 |

### Cartelle: `tests/cards.test.mjs`

| ID | Verifica | Requisiti |
|---|---|---|
| T9 | 24 cartelle, 15 numeri ciascuna, 5 per riga | C1, D2 |
| T10 | Colonne corrette, da 1 a 3 numeri, in ordine crescente | C2, C3 |
| T11 | Ogni serie contiene i numeri da 1 a 90 una sola volta | C4 |
| T12 | Nessuna cartella e nessuna riga ripetuta | C5 |
| T13 | Il generatore riproduce esattamente `js/cards.js` | C6 |
| T14 | 90 associazioni, emoji e nomi tutti diversi, un'immagine per ciascuna | D5, V2 |

### PDF: `tests/pdf.test.mjs`

| ID | Verifica | Requisiti |
|---|---|---|
| T15 | 58 file, 29 per versione: 24, 6 e 1 pagine secondo il tipo, tutte A4 orizzontali | C7, F13 |
| T16 | I numeri stampati in ogni pagina corrispondono al codice stampato e ai dati dell'app | C11, F8 |
| T17 | Ogni pagina contiene codice, URL, attribuzione, licenza e credito; i link sono corretti | C11 |
| T18 | Dimensione complessiva entro 20 MB | C12 |
| T31 | Nessun fondo colorato e copertura media del foglio sotto la soglia | C13 |

### Web app nel browser: `tests/app.test.mjs`

| ID | Verifica | Requisiti |
|---|---|---|
| T19 | Un doppio clic su ESTRAI estrae un solo numero | F2 (bug 1) |
| T20 | Un reset durante l'animazione lascia 0 estratti | F3 (bug 2) |
| T21 | L'estrazione aggiorna display, tabellone, storico e contatore, e pronuncia numero e nome in italiano | F4, F6 |
| T22 | Senza sintesi vocale il gioco continua e compare l'avviso | F5 |
| T23 | Partita completa di 90 estrazioni usando solo la tastiera | F7, N1 |
| T24 | Verifica per codice e per numeri con Invio; la cartella evidenzia i numeri usciti | F8, F9, F10 |
| T25 | Dopo un ricaricamento la partita riprende; dopo il reset no | F12 |
| T26 | Tutti i link di download portano a un file esistente | F13 |
| T27 | Nessuna richiesta verso altri domini; l'app funziona aperta da disco | V1, V3 |
| T28 | Su 8 formati di schermo, dal telefono al monitor: nessuno scorrimento orizzontale, Estrai sempre visibile, tabellone intero da 768 px in su, comandi alti almeno 44 px | N2 |
| T29 | Contrasto del testo almeno 4,5:1 e assenza di violazioni rilevabili in automatico (axe), in tutte le sezioni | N1 |
| T32 | L'app annuncia da sola le vincite, anche multiple, e passa al premio successivo | F15 |
| T38 | Cartelle segnate a partita iniziata; seconda tombola annunciata | F15, F21 |
| T40 | Controllo di una cartella con una riga già premiata: esito, spiegazione e riga attenuata | F22 |
| T33 | L'estrazione automatica rispetta l'intervallo e si ferma con la pausa o cambiando sezione | F16 |
| T34 | Le opzioni di voce e schermo hanno effetto e sono ricordate | F17, D12 |
| T35 | Il tabellone si percorre con le frecce | N1 |

### Prove manuali prima della pubblicazione

I test automatici girano su Chromium. Restano da provare a mano:

| ID | Prova |
|---|---|
| M1 | Voce italiana udibile su un iPhone o iPad e su un dispositivo Android |
| M2 | Una partita breve su Safari e Firefox |
| M3 | Stampa reale di una cartella, a colori e in bianco e nero, senza bordi tagliati |
| M4 | Una partita con un bambino che non conosce i numeri: riconosce le figure senza aiuto? È la prova diretta dell'obiettivo (V2) |

## Punto di controllo

La cartella di prova della fase 5 viene mostrata al committente **prima** di generare tutti i PDF: grafica, attribuzione e URL sono costosi da cambiare dopo la stampa.

## Azioni del proprietario

1. Approvare specifica e piano, con il punto da confermare in [SPEC.md, sezione 10](SPEC.md#10-punto-da-confermare).
2. Verificare in *Settings → Pages* che la sorgente sia **GitHub Actions** e che *Enforce HTTPS* sia attivo. Con la sorgente «Deploy from a branch» il workflow di pubblicazione fallirebbe.
3. Facoltativo: impostare l'URL dell'app nel campo *Website* del repository.
