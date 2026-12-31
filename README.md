# Tombola delle Emoji

La tombola per bambini che **non conoscono ancora i numeri**. A ogni numero da 1 a 90 corrisponde una figura: l'app la estrae, la mostra e ne pronuncia il nome; il bambino la riconosce e la copre sulla propria cartella.

**Gioca: [tombola.monaripietro.it](https://tombola.monaripietro.it/)** · gratuita, senza registrazione, senza pubblicità né tracciamento.

![L'app con il leone, numero 16, appena estratto e il tabellone con le 90 figure](docs/img/app.png)

## Come si gioca

1. **Stampa le cartelle** dalla sezione «Cartelle», a colori o in bianco e nero: una per foglio A4 orizzontale. Danne una a ogni bambino, con fagioli, bottoni o tappi come segnalini.
2. **Premi Estrai.** L'app mostra la figura e ne dice il nome. Tocca la figura per riascoltarlo, o «Da solo» per far estrarre l'app a intervalli regolari.
3. **Copri la figura** se è sulla tua cartella.
4. **Quando qualcuno vince**, tocca in «Vincite» il codice stampato in alto sulla sua cartella, per esempio `A1`. Se all'inizio segni in «Chi gioca?» le cartelle distribuite, l'app annuncia le vincite da sola.

| Premio | Figure uscite |
|---|---|
| Ambo, terna, quaterna, cinquina | 2, 3, 4, 5 **sulla stessa riga** |
| Tombola | tutte le 15 della cartella |

Una riga vince un solo premio: chi ha fatto ambo può fare terna, quaterna o cinquina solo con un'altra riga. La tombola resta aperta a tutti.

Dopo ogni vincita l'app passa al premio successivo; puoi anche sceglierlo a mano. La partita resta salvata nel browser: se ricarichi la pagina, riprende da dove eri.

## Le cartelle

| A colori | In bianco e nero |
|---|---|
| ![Cartella A6 con figure a colori](assets/anteprime/colori.png) | ![Cartella A6 con disegni al tratto](assets/anteprime/bianco-nero.png) |

Sono 24, divise in quattro serie (A–D) da sei. Le sei cartelle di una serie contengono insieme tutti i 90 numeri, una sola volta. Si scaricano tutte insieme, per serie o singolarmente. Le due versioni hanno gli stessi numeri; quella in bianco e nero usa solo linee sottili, consuma meno inchiostro e si può colorare.

## Limiti noti

- La voce dipende dal dispositivo. Se manca quella italiana, l'app lo segnala e il nome va letto da un adulto. Se pronuncia male una parola, provane un'altra in «Opzioni».
- Con cartelle diverse da queste puoi inserire i numeri, ma l'app controlla solo che siano usciti, non che siano sulla stessa riga.

## Sviluppo

Il sito è fatto di file statici, senza compilazione né dipendenze: scarica il repository e apri `index.html`. Node.js 22 o successivo serve solo per i test e per rigenerare i PDF.

```bash
npm ci
```

```bash
npx playwright install chromium
```

```bash
npm test
```

| Percorso | Contenuto |
|---|---|
| `js/data.js` | le 90 associazioni numero–figura–nome |
| `js/cards.js` | le 24 cartelle, generate da `npm run cards` |
| `js/game.js` | logica di gioco |
| `js/app.js` | interfaccia e voce |
| `cartelle/`, `cartelle/bn/` | i PDF a colori e in bianco e nero, generati da `npm run pdf` |
| `tests/` | test di logica, cartelle, PDF e browser |

Requisiti e scelte sono descritti nella [specifica](docs/SPEC.md); il percorso di realizzazione e l'elenco dei test nel [piano](docs/PLAN.md). Per contribuire leggi [CONTRIBUTING.md](CONTRIBUTING.md).

Ogni modifica su `main` viene testata e pubblicata su GitHub Pages. In *Settings → Pages* la sorgente deve essere «GitHub Actions».

## Licenze

- **Codice:** [Apache 2.0](LICENSE).
- **Cartelle e documentazione:** [CC BY 4.0](LICENSE-CONTENT.md). Puoi copiarle, modificarle e distribuirle, anche a scopo commerciale, citando l'autore.
- **Emoji e font:** di terzi, vedi [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
