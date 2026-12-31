# Specifica: Tombola delle Emoji

| | |
|---|---|
| Versione | 1.2 |
| Data | 31 dicembre 2026 |
| Piano di realizzazione | [PLAN.md](PLAN.md) |

Questo documento definisce **che cosa** deve fare il progetto e **come si verifica**. Ogni requisito ha un codice, usato nel piano e nei test. Se codice e specifica divergono, si corregge il codice oppure si aggiorna prima la specifica.

## 1. Obiettivo

Permettere di giocare una partita di tombola anche a **bambini che non conoscono i numeri**. A ogni numero da 1 a 90 corrisponde un'emoji con un nome: il bambino ascolta il nome, riconosce la figura e la copre sulla propria cartella.

**Utenti**

- **Bambino:** riconosce figure e parole pronunciate. Non deve mai aver bisogno di leggere un numero o un testo.
- **Conduttore:** adulto o bambino che sa leggere. Estrae, verifica le vincite, stampa le cartelle.

## 2. Vincoli

| ID | Vincolo | Verifica |
|---|---|---|
| V1 | Serverless: solo file statici su GitHub Pages. Nessun backend, account, database remoto o tracciamento. | Nessuna richiesta di rete verso altri domini durante l'uso |
| V2 | Una partita è giocabile senza conoscere i numeri. | L'emoji è l'elemento dominante in display, tabellone e cartelle; ogni estrazione pronuncia il nome |
| V3 | Nessuna compilazione per pubblicare: il contenuto del repository è il sito. | `index.html` funziona sia da GitHub Pages sia aperto da disco |

## 3. Decisioni

| ID | Decisione | Motivo |
|---|---|---|
| D1 | Cartella classica 3×9 con 15 numeri, 5 per riga | Scelta del committente |
| D2 | 24 cartelle: 4 serie (A–D) da 6 | Scelta del committente |
| D3 | Codice stampato su ogni cartella (`A1`–`D6`), usato per verificare le vincite | Scelta del committente |
| D4 | CC BY 4.0 per cartelle e documentazione; Apache 2.0 per il codice | Scelta del committente. La licenza Apache era già nel repository |
| D5 | Le emoji sono immagini SVG di Noto Emoji (v2.047), incluse nel repository e usate **sia nell'app sia nei PDF** | Le emoji di sistema cambiano tra Apple, Android e Windows. Chi non legge i numeri si affida alla figura: deve essere la stessa sullo schermo e sulla carta |
| D6 | PDF generati una volta con uno script e inclusi nel repository | Il download non richiede librerie nel browser. L'app conosce già tutte le cartelle, quindi può verificarle |
| D7 | Tailwind via CDN sostituito da CSS proprio; font Fredoka incluso nel repository | Richiesto da V1 e V3; l'app funziona senza rete |
| D8 | Script JavaScript classici, non moduli ES | I browser bloccano i moduli ES nelle pagine aperte da disco (V3) |
| D9 | L'URL pubblico è `https://tombola.monaripietro.it/`, dominio personalizzato su GitHub Pages | Scelta del committente. L'indirizzo `monaripietro.github.io/tombola/` vi reindirizza |
| D10 | Quattro sezioni: Gioca, Vincite, Cartelle, Opzioni | Il bambino usa solo «Gioca», dove figura e pulsante dominano; l'adulto trova il resto a un tocco di distanza |
| D11 | Cartelle in due versioni con gli stessi numeri: a colori e in bianco e nero | Su richiesta: la stampa in bianco e nero non deve sprecare inchiostro. I disegni al tratto derivano dal font Noto Emoji monocromatico, svuotando le zone piene |
| D12 | La voce è quella scelta dal dispositivo, salvo scelta esplicita nelle opzioni | Usare la prima voce dell'elenco può dare una voce di bassa qualità |

## 4. Requisiti funzionali

### 4.1 Estrazione

- **F1.** Ogni numero da 1 a 90 esce al massimo una volta per partita, con probabilità uniforme tra quelli rimasti.
- **F2.** Durante l'animazione «Estrai» è disattivato: un clic produce una sola estrazione. *(bug 1)*
- **F3.** Il reset annulla un'animazione in corso; la nuova partita inizia con 0 estratti. *(bug 2)*
- **F4.** All'estrazione vengono mostrati emoji, numero e nome, e una voce italiana legge numero e nome. «Ripeti» li rilegge.
- **F5.** Se la sintesi vocale non è disponibile, il gioco continua senza errori e un avviso invita il conduttore a leggere il nome ad alta voce.
- **F6.** Sono visibili gli ultimi 3 estratti prima di quello corrente.
- **F7.** Dopo il novantesimo numero, un messaggio segnala la fine e non avvengono altre estrazioni.

### 4.2 Verifica delle vincite

**Regola:** ambo, terna, quaterna e cinquina valgono 2, 3, 4 e 5 numeri estratti **sulla stessa riga**. La tombola vale tutti i 15 numeri della cartella.

**Una riga, un premio:** la riga che ha vinto ambo, terna, quaterna o cinquina non vale più per gli altri tre premi. La stessa cartella può vincere ancora con un'altra riga. La tombola conta sempre tutte le righe. *(scelta del committente)*

- **F22.** L'app ricorda con quale riga è stato vinto ogni premio e applica la regola all'annuncio automatico, al controllo per codice e all'avviso «Manca 1 figura». Nella cartella mostrata le righe già premiate sono attenuate. Togliendo un premio la riga torna valida.
  - Se più righe libere raggiungono insieme il premio, vince la più piena.
  - Se nessuna cartella segnata ha più righe libere, il premio viene saltato: con una sola cartella, dopo la quaterna si passa alla tombola.
  - Se una cartella si completa mentre un altro premio è ancora in gioco, la tombola viene annunciata subito e i premi rimasti non si assegnano.
  - La verifica per numeri (F9) non conosce la cartella e non può applicare la regola. Lo stesso vale per i premi salvati con versioni precedenti alla 1.2.

- **F8. Per codice.** Toccando il codice della cartella (`A1`–`D6`) l'app la mostra con le figure uscite evidenziate e dice se il premio in gioco è raggiunto. Se sì, il premio viene assegnato.
- **F9. Per numeri.** Resta la verifica manuale, utile con cartelle di altro tipo.
  - I duplicati sono contati una volta sola: `5 5` non è un ambo. *(bug 3)*
  - Valori non numerici o fuori da 1–90 bloccano la verifica e vengono elencati: `5 12 95` segnala `95`. *(bug 4)*
  - L'esito dice «numeri tutti usciti», non «vittoria confermata»: senza cartella la riga non è verificabile.
- **F10.** Il tasto Invio avvia la verifica.
- **F11.** Il premio in gioco si può cambiare a mano, e un premio assegnato si può togliere.
- **F15. Riconoscimento automatico.** Segnando le cartelle distribuite, l'app annuncia da sola chi vince dopo ogni estrazione, anche se sono più d'uno. Lo stesso controllo avviene tornando a «Gioca», così valgono anche le cartelle segnate a partita iniziata e il premio cambiato a mano. Ambo, terna, quaterna e cinquina vanno al primo che li raggiunge; la tombola è annunciata a ogni cartella che la completa. Un premio assegnato resta in gioco fino all'estrazione successiva, così chi vince con la stessa figura è riconosciuto; poi si passa al premio seguente.

### 4.3 Aiuti per chi gioca e per chi conduce

- **F16. Estrazione automatica.** «Da solo» estrae a intervalli di 5, 8, 12 o 20 secondi. Si ferma con «Pausa», a ogni vincita, cambiando sezione o lasciando la pagina.
- **F17. Opzioni ricordate.** Voce accesa o spenta, scelta della voce, velocità, lettura del numero o solo del nome, schermo semplice senza tabellone.
- **F18.** Toccando una figura del tabellone, dello storico o quella estratta, se ne riascolta il nome.
- **F19.** Il premio in gioco è mostrato anche a caselle, per chi non sa leggere.
- **F21.** Sotto il tabellone l'app dice quali cartelle sta controllando e a chi manca una sola figura; se non ne è segnata nessuna, invita a farlo.
- **F20.** Durante la partita lo schermo resta acceso, se il dispositivo lo consente.

### 4.4 Continuità della partita

- **F12.** Numeri estratti, premi, cartelle in gioco e opzioni sono salvati in `localStorage`: ricaricando la pagina la partita riprende. Una nuova partita azzera numeri e premi, dopo conferma, ma conserva cartelle in gioco e opzioni. I salvataggi della versione 1.0 restano validi. Dati corrotti o assenti avviano una nuova partita senza errori.

> F12 non è uno dei quattro bug né una richiesta esplicita. È incluso perché un ricaricamento accidentale oggi fa perdere la partita. Può essere escluso senza effetti sul resto.

### 4.5 Cartelle da scaricare

- **F13.** La sezione «Cartelle» offre, a colori o in bianco e nero:
  - un PDF con tutte le 24 cartelle (24 pagine);
  - un PDF per ciascuna serie (6 pagine);
  - un PDF per ciascuna cartella (1 pagina).
- **F14.** La sezione spiega in breve come usarle: stampare, distribuire, coprire le figure con segnalini.

## 5. Specifica delle cartelle

### 5.1 Composizione

- **C1.** 3 righe × 9 colonne, 15 numeri, esattamente 5 per riga.
- **C2.** Colonne: 1–9, 10–19, 20–29, …, 70–79, 80–90.
- **C3.** Ogni colonna contiene da 1 a 3 numeri, crescenti dall'alto in basso.
- **C4.** Le 6 cartelle di una serie contengono insieme tutti i numeri da 1 a 90, una sola volta.
- **C5.** Non esistono due cartelle con gli stessi 15 numeri, né due righe uguali tra le 72 totali.
- **C6.** La generazione è riproducibile: stesso seme, stesse cartelle. Dopo la prima pubblicazione i dati **non cambiano**, perché renderebbero errata la verifica delle cartelle già stampate. Nuove cartelle si aggiungono come nuove serie.

### 5.2 Impaginazione

- **C7.** Una cartella per pagina, A4 orizzontale (297 × 210 mm), margini di almeno 10 mm.
- **C8.** Caselle di circa 30 × 42 mm. L'emoji misura almeno 22 mm; il numero è sotto e più piccolo.
- **C9.** Font Fredoka e bordi arrotondati, come nell'app. Le caselle vuote hanno solo un bordo grigio sottile e tratteggiato.
- **C10.** Leggibile anche in bianco e nero: nessuna informazione affidata al solo colore.
- **C11.** Ogni pagina riporta:
  - titolo e codice cartella ben visibile;
  - URL `https://tombola.monaripietro.it/`, cliccabile;
  - «© 2026 monaripietro · CC BY 4.0», con link a `https://creativecommons.org/licenses/by/4.0/deed.it`;
  - credito alle emoji: «Emoji: Noto Emoji, Google», con «Apache 2.0» nella versione a colori e «OFL 1.1» in quella in bianco e nero.
- **C12.** Dimensione massima complessiva dei PDF: 20 MB.
- **C13. Inchiostro.** Nessun fondo colorato. La versione in bianco e nero usa solo linee: in media copre meno del 4,5% del foglio.

## 6. Requisiti non funzionali

- **N1. Accessibilità:** contrasto del testo almeno 4,5:1, anche per i numeri estratti; uso completo da tastiera; focus gestito nella finestra modale; estrazione annunciata agli screen reader; animazioni ridotte se richiesto dal sistema.
- **N2. Dispositivi:** utilizzabile da 360 px di larghezza, senza scorrimento orizzontale. Su telefono, figura ed Estrai sono visibili senza scorrere; su tablet e computer lo è anche tutto il tabellone. I comandi sono alti almeno 44 px.
- **N3. Browser:** ultime due versioni di Chrome, Edge, Firefox e Safari.
- **N4. Qualità:** la logica di gioco è separata dall'interfaccia e coperta da test automatici, eseguiti a ogni pull request e a ogni push su `main`.

## 7. Licenze

| Contenuto | Licenza | File |
|---|---|---|
| Codice | Apache 2.0 | `LICENSE` (invariato) |
| Cartelle PDF e documentazione | CC BY 4.0 | `LICENSE-CONTENT.md` |
| Immagini Noto Emoji | Apache 2.0 | `THIRD_PARTY_NOTICES.md` |
| Disegni al tratto, dal font Noto Emoji | SIL OFL 1.1 | `THIRD_PARTY_NOTICES.md` |
| Font Fredoka | SIL OFL 1.1 | `THIRD_PARTY_NOTICES.md` |

La licenza CC BY copre composizione e grafica delle cartelle. Non modifica la licenza delle emoji e del font, che restano di terzi.

## 8. Fuori ambito

- Generazione di cartelle nel browser, cartelle digitali giocabili e multiplayer.
- Lingue diverse dall'italiano.
- Codice QR sulle cartelle.
- Modifica delle associazioni numero–emoji: restano le 90 attuali.

## 9. Rischi

| Rischio | Contromisura |
|---|---|
| Alcune figure si somigliano (5 Auto, 66 Polizia, 83 Auto corsa, 86 Van) e un bambino può confonderle | Controllo visivo alla dimensione di stampa. Se il problema è reale, si propone un cambio **prima** di pubblicare i PDF: dopo, C6 lo impedisce |
| L'URL stampato non è modificabile dopo la stampa: se il dominio scade o cambia, le cartelle puntano a un indirizzo morto | Verificare che il sito risponda in HTTPS prima di generare i PDF definitivi; mantenere attivo il dominio |
| La voce italiana dipende dal dispositivo | F5 |

## 10. Attribuzione

Le cartelle sono attribuite a `monaripietro`, nome utente GitHub, come confermato dal committente.
