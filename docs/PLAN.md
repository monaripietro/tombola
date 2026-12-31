# Piano di realizzazione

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
│   └── fonts/                  Fredoka
├── cartelle/                   29 PDF: 1 completo, 4 serie, 24 singoli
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
- Per ciascuno dei quattro bug, scrivere prima un test che lo riproduce, poi correggerlo.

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
- **GitHub:** test automatici a ogni push, modelli per issue e pull request.

**Uscita:** CI verde; i comandi del README eseguiti così come sono scritti.

### 8. Pubblicazione
- Stato al 31 dicembre 2026: `tombola.monaripietro.it` risponde in HTTPS, ma con errore 404. Non risultano pubblicazioni e `main` non contiene un file `CNAME`: la sorgente di Pages è probabilmente «GitHub Actions», da confermare.
- Aggiungere un workflow che, a ogni push su `main`, esegue i test e pubblica il sito.
- Verifica finale contro la specifica, requisito per requisito.
- Pull request verso `main` solo su richiesta. Il merge spetta al proprietario del repository.

**Uscita:** `https://tombola.monaripietro.it/` mostra l'app e i PDF si scaricano.

## Punto di controllo

La cartella di prova della fase 5 viene mostrata al committente **prima** di generare tutti i PDF: grafica, attribuzione e URL sono costosi da cambiare dopo la stampa.

## Azioni del proprietario

1. Approvare specifica e piano, con il punto da confermare in [SPEC.md, sezione 10](SPEC.md#10-punto-da-confermare).
2. Verificare in *Settings → Pages* che la sorgente sia **GitHub Actions** e che *Enforce HTTPS* sia attivo. Con la sorgente «Deploy from a branch» il workflow di pubblicazione fallirebbe.
3. Facoltativo: impostare l'URL dell'app nel campo *Website* del repository.
