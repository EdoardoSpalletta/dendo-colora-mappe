# Le mappe del gioco

Ogni mappa è un file SVG in questa cartella. `europa-1444.svg`, `mondo-1444.svg` e `oggi.svg` sono le
mappe del menu; `1444.svg` è quella di prima e serve solo alle partite già iniziate. Ogni altro file
compare nel gioco sotto **Altre**, con partite e classifica sue.

## Aggiungere una mappa

1. Metti qui il file, per esempio `terre-di-mezzo.svg`. Nel nome solo minuscole, numeri e trattini: è anche il nome della classifica, quindi poi non cambiarlo.
2. Fai commit e push (o carica il file dal sito di GitHub). Al resto pensa il rilascio: converte, controlla, aggiorna server, telefoni e sito.
3. Se qualcosa non va il rilascio si ferma e dice quale forma correggere. Per controllare prima: `npm run mappe`.

Aggiungi solo mappe disegnate da voi o con una licenza che lo permette: il repository e il gioco sono pubblici.

## Cambiare una mappa che c'è già

1. Modifica il file SVG in questa cartella e salvalo con lo stesso nome.
2. Facoltativo, per controllare subito: `npm install` la prima volta, poi `npm run mappe` e `npm run prova` (apre il gioco su http://localhost:3000 con un server finto).
3. Fai commit e push. Il rilascio converte la mappa, la prova e la porta su Supabase, app e sito. Su Supabase non serve fare niente a mano.

Si può cambiare forma, colore, nome e dati, e aggiungere paesi in fondo. Non si può spostare o togliere un paese: il rilascio si ferma e lo dice.
Le partite già finite tengono i loro punti. Il server vede la mappa nuova entro 5 minuti dalla fine del rilascio.

## Come si disegna (Inkscape, Illustrator, Figma)

- **Un paese = una forma chiusa con un nome e un colore pieno.** Il nome è quello dell'oggetto: in Inkscape l'etichetta nel pannello Livelli e oggetti, in Illustrator e Figma il nome del livello.
- **Più pezzi** (isole): un gruppo con il nome del paese, oppure forme con lo stesso nome.
- Servono **almeno 5 paesi**.
- Se due forme si sovrappongono vale quella che si vede sopra. Le fessure sottili lungo i confini si chiudono da sole.
- Una forma chiamata **`mare`** o `sfondo` viene ignorata.
- Una forma chiamata **`terra`** (facoltativa) è la terra senza paesi. Senza, la terra è l'insieme dei paesi.
- Testi, immagini e forme senza riempimento non contano. I testi puoi quindi lasciarli.
- Dimensioni libere: la mappa viene adattata da sola.
- Usa colori diversi tra vicini: valgono 400 punti su 1000.

## Dati facoltativi

Si aggiungono nel file con un editor di testo, o in Inkscape da Modifica > Editor XML.

Su `<svg>`:

| Attributo | A cosa serve |
| --- | --- |
| `data-nome`, `data-en` | nome della mappa in italiano e in inglese (massimo 24 caratteri) |
| `data-frase`, `data-frase-en` | frase nel menu (massimo 75 caratteri) |
| `data-crediti`, `data-crediti-en` | fonte della mappa: si apre toccando la riga in fondo al menu, quando la mappa è scelta |
| `data-crediti-breve`, `data-crediti-breve-en` | la stessa cosa in una riga, massimo 70 caratteri |
| `data-colori="no"` | conta solo la sagoma, non il colore |

Sulla forma o sul gruppo di un paese:

| Attributo | A cosa serve |
| --- | --- |
| `data-en` | nome in inglese |
| `data-capitale`, `data-capitale-en` | capitale, usata dall'aiuto e dall'atlante |
| `data-lontano` | `nome\|nome inglese\|x,y`: un pezzo staccato che vale il 5% dei punti; `x,y` è un punto al suo interno. Per esempio la Guyana per la Francia |
| `data-difficolta` | 1 facile, 2 media, 3 difficile, 4 non esce: vedi [SCELTA-DEI-PAESI.md](SCELTA-DEI-PAESI.md) |

Un esempio completo è in `test/mappe/terre-di-prova.svg`.

## Le due mappe principali

Hanno `data-unita="50"`: le coordinate sono già quelle del gioco e vengono copiate esatte, senza adattarle.

- Se sposti una costa, modifica anche la forma `terra`: contano solo i punti dipinti sulla terra.
- Se allarghi un paese, restringi il vicino: qui le sovrapposizioni non si tolgono da sole.
- In Inkscape non cambiare dimensioni della pagina o `viewBox`.
- Un tracciato chiamato `monti` è una zona invalicabile: si vede sempre come montagna, il colore non ci si ferma e non conta nei punti.
- `vuoto-<clima>` è un'altra terra invalicabile (deserto, giungla…): funziona come `monti`, con la texture di quel clima.
- `natura-<clima>` colora le terre vuote nel menu e nell'atlante, mai in partita. Climi: `deserto`, `outback`, `savana`, `prateria`, `foresta`, `giungla`, `taiga`, `neve`.
- `laghi-1` sono laghi: si vedono e basta, non cambiano i punti.
- `decoro-<sprite>-<numero>` è un cerchio (`circle`): lo sprite sta al centro e compare quando il cerchio è abbastanza grande sullo schermo. Gli sprite sono in `www/natura.js`.
- `data-centro` è la posizione della capitale, `data-zona` vale `E` (Europa) o `M` (Mondo).
- `www/map.json` e `www/mappe/` sono generati: non modificarli a mano.
