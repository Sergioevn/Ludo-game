# Ludo · La Lega della Pizza — versione aggiornata (cache ludo-demo-25)

Questa è la versione di riferimento: riparti da questi file, non dallo ZIP precedente.
È la stessa pubblicata nel repo Sergioevn/Ludo-game. I file ora stanno nella cartella principale, non più in dist/.

## Modifiche fatte
1. Percorso consecutivo (battle-v7.js). Battuto ActonMan, Ludo cammina da sola fino a Ciro Salvo e parte la corsa. Durante la camminata (variabile `guided`) i tocchi sono ignorati. Le medaglie sono 2.
2. ActonMan (`rivals`): Impennata 16, «Uè frá, che c’hai n’euro?» 12, Quattro schiaffoni 28, «Che ha’ rett?» 18.
3. Corsa con Snorlax (corsa.js): 11 PS (`FOE`, erano 14), ricarica 2,3 s (`CHARGE`, era 2,85), mirino più tollerante, difficoltà che cala dopo ogni sconfitta, comandi anche con striscia e tocco. Dopo la vittoria parte il volo nella stessa pagina.
4. Volo rifatto in 3D (volo.js, sorgente src/volo.src.js): 34 secondi in profondità su Lugia con Ludo in sella. Niente anelli, non si perde, nessun indizio sulla meta. Musica originale sintetizzata.
5. Finale: nuvola, tavolo, insegna, poi la dedica.
6. Gino Sorbillo ora serve solo per rivolare.

## File tolti
forno.html, forno.js, art/pik-side.png, art/lugia.png, art/cielo.webp

## Regole per chi modifica
- Non toccare volo.js a mano: è compilato. Modifica src/volo.src.js (testi in `TXT`) e ricompila:
  npm i three esbuild && npx esbuild src/volo.src.js --bundle --minify --format=iife --outfile=volo.js
- A ogni rilascio cambia `version` in sw.js e controlla l'elenco `assets`.
- Solo percorsi relativi. Non svelare la meta prima del finale.
- Prova in locale: python -m http.server 8000 --bind 127.0.0.1

## Ancora da fare
- Nuove frasi di Snorlax.
- Idea proposta: frase tra le stelle e lanterne a forma di cuore prima della discesa.
- Prova su un telefono vero.

## Aggiornamento 14 · File cambiati rispetto a Ludo-game 2.zip

- `src/volo.src.js` — Modello 3D di Lugia costruito in codice, ali articolate con cinque dita, coda flessibile, placche dorsali, Ludo seduta, inquadratura adattata agli schermi verticali. Se WebGL2 non è disponibile, Canvas 2D disegna lo stesso modello con fondale semplificato.
- `volo.js` — File ricompilato da sorgente con Three.js 0.188.0 ed esbuild 0.28.2.
- `corsa.js` — Dialogo dopo la vittoria contro Snorlax.
- `battle-v7.js` — Dialogo di Gino per il volo successivo.
- `sw.js` — Cache aggiornata a ludo-demo-14. Il modello è incluso nel codice e non richiede file esterni.
- `CLAUDE.md` — Aggiornate le note per lo sviluppo.
- `LEGGIMI.md` — Aggiornati la versione, la descrizione del volo e questo elenco.

Per provare direttamente il volo, apri volo.html dal server locale. Per provare la transizione automatica, completa corsa.html. Il caricamento dei file sul sito resta separato.

## Aggiornamento 15

- Frase finale sotto «Pepe in Grani»: «Buon Natale amore ❤️» (`TXT.fine` in `src/volo.src.js`, `volo.js` ricompilato).

## Prova grafica «cinema» (dalla versione 16 è nel gioco)

- Pagina: volo-cinema.html. File: volo-cinema.js, src/volo-cinema.src.js, src/cinema.js. volo.js resta solo come versione classica di riserva.
- Per compilare: npm i three esbuild mp4-muxer && npx esbuild src/volo-cinema.src.js --bundle --minify --format=iife --outfile=volo-cinema.js
- Per tornare indietro: caricare volo.js al posto di volo-cinema.js in volo.html e in `loadFlight` (battle-v7.js) e cambiare `version`.
- Luce della versione cinema: sole a 10 gradi, tramonto da 11 s, notte da 21 s con luna, stelle, finestre e lanterne. I tempi sono in `sky(t)` dentro src/cinema.js.

## Aggiornamento 16

- corsa.html e volo.html usano volo-cinema.js. volo-cinema.html resta la pagina con Misura e Registra.

## Aggiornamento 17 · Schermata di ingresso

- `ingresso.js`, caricato solo da index.html: notte su Napoli, il Vesuvio disegna uno spicchio di pizza, titolo e transizione verso il gioco. Frasi in `TXT`, tempi in `CUE`. Non compare al ritorno in palestra (index.html#palestra).
- Per toglierla: eliminare la riga con ingresso.js da index.html e da sw.js, poi cambiare `version`.

## Aggiornamento 18

- sw.js: pagine e codice si aggiornano dalla rete, con la copia salvata come riserva. aggiorna.html ripulisce i file salvati e riapre il gioco.

## Aggiornamento 19

- Squadra: solo Pikachu e Whimsicott. Tolti i pulsanti Posillipo, Palestra e Lotta. Sprite in art/squadra.png.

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
