# Come vengono scelti i paesi

## In breve

Ogni paese ha una **difficoltà** da 1 (facile) a 3 (difficile). Una partita ha sempre 5 paesi, dal più facile al più difficile:

| Modalità | Facili | Medi | Difficili |
|---|---|---|---|
| Europa 1444, Europa di oggi | 1 | 2 | 2 |
| Mondo 1444, Mondo di oggi, sfida del giorno | 2 | 2 | 1 |

Nel gioco la difficoltà è scritta accanto al nome del paese e nell'atlante. La regola di ogni modalità è nella classifica.

Dentro ogni gruppo si estrae a caso, senza ripetizioni nella stessa partita. Tra una partita e l'altra un paese può tornare:
il gioco non ricorda quelli già usciti.

La difficoltà decide **solo quali paesi escono**. Non cambia i punti: un paese facile e uno difficile valgono 1000 entrambi.

C'è anche la difficoltà **4**: il paese si vede nell'atlante ma non viene estratto. Serve per quelli troppo piccoli da disegnare.

## Le modalità

| Modalità | Paesi sulla mappa | Facili | Medi | Difficili | Mai estratti |
|---|---|---|---|---|---|
| Europa 1444 | 173 | 30 | 55 | 88 | 0 |
| Mondo 1444 | 517 | 43 | 114 | 240 | 120 |
| Sfida del giorno | come Mondo 1444 | | | | |
| Europa di oggi | 38 | 16 | 12 | 10 | 0 |
| Mondo di oggi | 175 | 38 | 81 | 56 | 0 |

Mondo contiene anche i paesi europei. La Russia di oggi sta solo in Mondo.

Con pochi paesi in un gruppo è facile rivederli: in Europa di oggi i difficili sono 10 e ne escono 2 a partita.

## Chi decide la difficoltà

**Europa 1444 e Mondo 1444: notorietà e grandezza.** Ogni paese ha un punteggio:

- **70% notorietà**, un voto da 0 a 10 dato a mano (Francia 10, Firenze 9, Ragusa 7, Beloozero 1; 3 se non è stato valutato);
- **30% grandezza**, cioè il posto in classifica per superficie sulla mappa.

Poi si ordinano dal punteggio più alto al più basso:

| | Facili | Medi | Difficili | Mai estratti |
|---|---|---|---|---|
| Europa 1444 | i primi 30 | i 55 seguenti | gli altri | nessuno |
| Mondo 1444 | i primi 45 | i 125 seguenti | gli altri | quelli sotto una superficie minima |

In Mondo 1444 i paesi delle **Americhe** salgono poi di un livello: i facili diventano medi (Aztechi, Cusco) e i medi difficili.

La stessa nazione può avere difficoltà diverse nelle due mappe. Il risultato è scritto nell'SVG, in `data-difficolta`, e lì si corregge.

**Paesi di oggi: a mano**, in base a quanto sono noti e riconoscibili.

**Vecchia mappa del 1444: a mano**, come sopra. Non è più nel menu.

## Dove gira l'estrazione

- **Partita normale online:** estrae il server, quando premi il tasto. Ogni giocatore riceve paesi diversi.
- **Senza connessione:** estrae il telefono, con le stesse regole. Il punteggio non va in classifica.
- **Sfida del giorno:** estrae il server, quando gioca il primo della giornata. Quei 5 paesi restano uguali per tutti fino a
  mezzanotte, ora italiana. Rigiocandola per allenamento escono gli stessi.

La regola è una sola, la funzione `scegli` in `www/punti.js`, usata sia dal gioco sia dal server.

## Come cambiare la difficoltà

1. Apri l'SVG della mappa in `mappe/`, per esempio `europa-1444.svg`.
2. Trova il paese e cambia `data-difficolta`: `1`, `2`, `3`, oppure `4` per non farlo uscire.
3. Lancia `npm run mappe` e poi `npm test`.

Non spostare le righe dei paesi: le partite salvate ricordano la posizione. Cambiare la difficoltà invece è sempre sicuro,
e vale dalla partita successiva.

Per cambiare la struttura della partita (per esempio 1 facile, 2 medi, 2 difficili) si modifica la funzione
`mix` in `www/punti.js`, poi si lancia `npm run sincronizza`. I tre numeri sono facili, medi e difficili: la somma deve fare 5.

Se in una mappa aggiunta manca una difficoltà, i posti vuoti si riempiono con gli altri paesi a caso, anche con quelli di difficoltà 4.
