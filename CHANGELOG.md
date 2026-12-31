# Registro delle modifiche

## 1.2.0

### Corretto
- Dopo la prima tombola l'app non annunciava le successive.
- Le cartelle segnate a partita iniziata venivano controllate solo all'estrazione seguente.
- Un premio già vinto e riscelto a mano veniva ignorato.

### Cambiato
- Una riga che ha vinto ambo, terna, quaterna o cinquina non può vincere un altro di questi premi. La tombola resta aperta a tutti.
- Se nessuna cartella segnata può più vincere un premio, l'app passa al successivo.

### Aggiunto
- Sotto il tabellone: quali cartelle l'app sta controllando e a chi manca una sola figura.

## 1.1.1 (31 dicembre 2026)

### Corretto
- Dopo un aggiornamento il browser poteva mostrare la pagina nuova con stile e codice vecchi, rimasti in cache.

## 1.1.0 (31 dicembre 2026)

### Aggiunto
- Cartelle in bianco e nero con disegni al tratto, da colorare e con meno inchiostro.
- Riconoscimento automatico di chi vince, anche in più d'uno, e passaggio al premio successivo.
- Estrazione automatica con pausa.
- Opzioni: scelta e velocità della voce, solo nome senza numero, schermo semplice.
- Tocca una figura per riascoltarne il nome.
- Schermo sempre acceso durante la partita, dove possibile.

### Cambiato
- Nuovo aspetto con quattro sezioni; su tablet e computer il gioco sta in una sola schermata.
- La vincita si controlla toccando il codice della cartella, senza scrivere.
- Cartelle a colori senza fondi colorati. Numeri e figure sono gli stessi: quelle già stampate restano valide.

### Corretto
- L'app usava la prima voce italiana dell'elenco invece di quella scelta dal dispositivo.

## 1.0.0 (31 dicembre 2026)

### Aggiunto
- 24 cartelle in PDF A4 da scaricare: tutte, per serie o singole.
- Verifica delle vincite con il codice della cartella, riga per riga.
- Salvataggio automatico della partita nel browser.
- Avviso quando la voce italiana non è disponibile.
- Test automatici e pubblicazione su GitHub Pages.

### Corretto
- Un doppio clic su «Estrai» estraeva due numeri.
- Ricominciare durante l'animazione lasciava un numero estratto nella nuova partita.
- `5 5` veniva accettato come ambo.
- I numeri fuori da 1–90 venivano ignorati senza avviso.

### Cambiato
- Emoji, font e stile sono inclusi nel sito: nessuna richiesta a servizi esterni, stesse figure su ogni dispositivo.
- La figura è più grande del numero.
- Contrasto, uso da tastiera e supporto agli screen reader migliorati.
