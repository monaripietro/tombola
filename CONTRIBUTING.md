# Contribuire

Segnalazioni e proposte sono benvenute: apri una issue prima di iniziare una modifica consistente.

## Regole del progetto

1. **Prima il bambino.** Ogni funzione deve restare usabile da chi non conosce i numeri.
2. **Solo file statici.** Nessun backend, nessuna richiesta a servizi esterni, nessuna dipendenza nel sito.
3. **Le cartelle pubblicate non cambiano.** Chi le ha stampate deve poterle ancora verificare. Non modificare `js/data.js`, il seme o l'algoritmo di `scripts/generate-cards.mjs` in un modo che alteri le cartelle esistenti. Per averne altre, aggiungi nuove serie.

## Procedura

1. Crea un branch da `main`.
2. Se cambia il comportamento, aggiorna prima `docs/SPEC.md`.
3. Scrivi un test che fallisce, poi la modifica che lo fa passare.
4. Esegui `npm test` e aggiorna `CHANGELOG.md`.
5. Apri una pull request.

Se modifichi l'aspetto delle cartelle, rigenera i PDF:

```bash
npm run pdf
```

I contributi al codice sono accettati con licenza Apache 2.0, quelli a cartelle e documentazione con licenza CC BY 4.0.
