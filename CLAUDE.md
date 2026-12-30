# Ludo · La Lega della Pizza
Regalo per Ludo, da giocare sul telefono in verticale. Finale: degustazione per due a Caiazzo (non svelarlo prima della fine).

Percorso: index.html (Posillipo → palestra → ActonMan) → corsa.html (Snorlax) → di nuovo in palestra, si parla con Gino → volo nella stessa pagina → sorpresa.
- `battle-v7.js`: mappe, dialoghi e lotta con ActonMan (`rivals` = attacchi).
- `corsa.js`: corsa con Snorlax (`FOE` = PS, `CHARGE` = ricarica).
- `src/volo.src.js`: volo con Lugia animato in 3D. I testi sono in cima, in `TXT`.
  Ricompila: `npm i three esbuild && npx esbuild src/volo.src.js --bundle --minify --format=iife --outfile=volo.js`
- A ogni rilascio cambia `version` in `sw.js`. Percorsi sempre relativi.

Prossimo passo: ricevere da Sergio le nuove frasi di Snorlax (quelle di ActonMan sono fatte), eventuale frase tra le stelle.

## Prova grafica «cinema» (dalla versione 16 è nel gioco)

- Pagina: volo-cinema.html. File: volo-cinema.js, src/volo-cinema.src.js, src/cinema.js. volo.js resta solo come versione classica di riserva.
- Per compilare: npm i three esbuild mp4-muxer && npx esbuild src/volo-cinema.src.js --bundle --minify --format=iife --outfile=volo-cinema.js
- Per tornare indietro: caricare volo.js al posto di volo-cinema.js in volo.html e in `loadFlight` (battle-v7.js) e cambiare `version`.
- Luce della versione cinema: sole a 10 gradi, tramonto da 11 s, notte da 21 s con luna, stelle, finestre e lanterne. I tempi sono in `sky(t)` dentro src/cinema.js.

## Aggiornamento 17 · Schermata di ingresso

- `ingresso.js`, caricato solo da index.html: notte su Napoli, il Vesuvio disegna uno spicchio di pizza, titolo e transizione verso il gioco. Frasi in `TXT`, tempi in `CUE`. Non compare al ritorno in palestra (index.html#palestra).
- Per toglierla: eliminare la riga con ingresso.js da index.html e da sw.js, poi cambiare `version`.

## Aggiornamento 21 · Nuova Ludo in azione

- `art/ludo.png`: dalla versione 23 celle 132×108 (disegno di Chat). Righe: fronte, lato, spalle, in groppa (0-1 spalle, 2-3 lato). Colonne: 0-1 ferma, 2-5 corsa, 6 posa (pugno in alto o calcio volante).
- `battle-v7.js`: corsa a 4 fotogrammi con polvere, respiro da ferma e mossa speciale dopo 5,5 secondi (`ludoPose`, `STUNT`).
- `ingresso.js`: alla sfida Ludo salta con il pugno in alto. Nel volo i capelli si muovono al vento.
- Il disegno arriva da `src/ludo-tavola.png`: `python3 ludo-importa.py ludo-tavola.png ../art/ludo.png` dentro `src/` lo allinea e ricava le pose in groppa.

## Aggiornamento 22

- Battuto Snorlax si torna in palestra. Il volo parte parlando con Gino (`takeOff` in battle-v7.js); la corsa non carica più il volo.

## Aggiornamento 23

- Ludo con la grafica di Chat in mappa, ingresso e volo.

## Aggiornamento 24

- Il riquadro finale non ha più i pulsanti Rivola e Palestra (`reveal` in src/volo-cinema.src.js). Per rigiocare si riapre il gioco.

## Aggiornamento 25

- Ampharos è di nuovo nella squadra (tre compagni, sprite in art/team7.png). I pulsanti Posillipo, Palestra e Lotta restano tolti.
