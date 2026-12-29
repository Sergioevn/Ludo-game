# Ludo · La Lega della Pizza
Regalo per Ludo, da giocare sul telefono in verticale. Finale: degustazione per due a Caiazzo (non svelarlo prima della fine).

Percorso: index.html (Posillipo → palestra → ActonMan) → corsa.html (Snorlax) → volo nella stessa pagina → sorpresa.
- `battle-v7.js`: mappe, dialoghi e lotta con ActonMan (`rivals` = attacchi).
- `corsa.js`: corsa con Snorlax (`FOE` = PS, `CHARGE` = ricarica).
- `src/volo.src.js`: volo con Lugia animato in 3D. I testi sono in cima, in `TXT`.
  Ricompila: `npm i three esbuild && npx esbuild src/volo.src.js --bundle --minify --format=iife --outfile=volo.js`
- A ogni rilascio cambia `version` in `sw.js`. Percorsi sempre relativi.

Prossimo passo: ricevere da Sergio le nuove frasi di Snorlax (quelle di ActonMan sono fatte), eventuale frase tra le stelle.

## Prova grafica «cinema» (dalla versione 16 è nel gioco)

- Pagina: volo-cinema.html. File: volo-cinema.js, src/volo-cinema.src.js, src/cinema.js. volo.js resta solo come versione classica di riserva.
- Per compilare: npm i three esbuild mp4-muxer && npx esbuild src/volo-cinema.src.js --bundle --minify --format=iife --outfile=volo-cinema.js
- Per adottarla: volo.html e corsa.html devono caricare volo-cinema.js al posto di volo.js; aggiungere il file ad `assets` e cambiare `version` in sw.js.
- Per tornare indietro: rimettere volo.js in quei due file (commit git 1b815ee) e cambiare `version`.
- Luce della versione cinema: sole a 10 gradi, tramonto da 11 s, notte da 21 s con luna, stelle, finestre e lanterne. I tempi sono in `sky(t)` dentro src/cinema.js.

## Aggiornamento 17 · Schermata di ingresso

- `ingresso.js`, caricato solo da index.html: notte su Napoli, il Vesuvio disegna uno spicchio di pizza, titolo e transizione verso il gioco. Frasi in `TXT`, tempi in `CUE`. Non compare al ritorno in palestra (index.html#palestra).
- Per toglierla: eliminare la riga con ingresso.js da index.html e da sw.js, poi cambiare `version`.
