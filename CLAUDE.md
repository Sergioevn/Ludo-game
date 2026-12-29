# Ludo · La Lega della Pizza
Regalo per Ludo, da giocare sul telefono in verticale. Finale: degustazione per due a Caiazzo (non svelarlo prima della fine).

Percorso: index.html (Posillipo → palestra → ActonMan) → corsa.html (Snorlax) → volo nella stessa pagina → sorpresa.
- `battle-v7.js`: mappe, dialoghi e lotta con ActonMan (`rivals` = attacchi).
- `corsa.js`: corsa con Snorlax (`FOE` = PS, `CHARGE` = ricarica).
- `src/volo.src.js`: volo con Zefira, creatura originale. I testi sono in cima, in `TXT`.
  Ricompila: `npm i three esbuild && npx esbuild src/volo.src.js --bundle --minify --format=iife --outfile=volo.js`
- A ogni rilascio cambia `version` in `sw.js`. Percorsi sempre relativi.

Prossimo passo: ricevere da Sergio le nuove frasi di Snorlax (quelle di ActonMan sono fatte), nome della creatura e frase tra le stelle.
