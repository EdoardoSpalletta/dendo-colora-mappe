# Come vengono scelti i paesi

## In breve

Ogni paese ha una **difficoltà** da 1 a 3. Una partita ha sempre 5 paesi, nello stesso ordine:

| Turno | Difficoltà |
|---|---|
| 1 e 2 | 1, facile |
| 3 e 4 | 2, media |
| 5 | 3, difficile |

Dentro ogni gruppo si estrae a caso, senza ripetizioni nella stessa partita. Tra una partita e l'altra un paese può tornare:
il gioco non ricorda quelli già usciti.

La difficoltà decide **solo quali paesi escono**. Non cambia i punti: un paese facile e uno difficile valgono 1000 entrambi.

C'è anche la difficoltà **4**: il paese si vede nell'atlante ma non viene estratto. Serve per quelli troppo piccoli da disegnare.

## Le modalità

| Modalità | Paesi sulla mappa | Facili | Medi | Difficili | Mai estratti |
|---|---|---|---|---|---|
| Europa 1444 | 173 | 30 | 55 | 88 | 0 |
| Mondo 1444 | 517 | 45 | 125 | 228 | 119 |
| Sfida del giorno | come Mondo 1444 | | | | |
| Europa di oggi | 38 | 16 | 17 | 5 | 0 |
| Mondo di oggi | 175 | 38 | 86 | 51 | 0 |

Mondo contiene anche i paesi europei. La Russia di oggi sta solo in Mondo.

Con pochi paesi in un gruppo la probabilità di rivederli è alta: in Europa di oggi i difficili sono 5
(Kosovo, Lussemburgo, Moldavia, Montenegro, Macedonia del Nord), quindi il quinto turno è sempre uno di questi.

## Chi decide la difficoltà

**Europa 1444 e Mondo 1444: la dimensione.** I paesi sono ordinati dal più grande al più piccolo sulla mappa:

| | Facili | Medi | Difficili | Mai estratti |
|---|---|---|---|---|
| Europa 1444 | i primi 30 | dal 31° all'85° | gli altri | nessuno |
| Mondo 1444 | i primi 45 | dal 46° al 170° | gli altri | quelli sotto una superficie minima |

Conta la superficie, non quanto un paese è famoso: Beloozero è medio come la Borgogna, Firenze è difficile.
La stessa nazione può avere difficoltà diverse nelle due mappe.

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

Per cambiare la struttura della partita (per esempio 1 facile, 2 medi, 2 difficili) si modifica `[[1, 2], [2, 2], [3, 1]]`
in `scegli`, poi si lancia `npm run sincronizza`. Sono coppie *difficoltà, quanti paesi*.

Se in una mappa aggiunta manca una difficoltà, i posti vuoti si riempiono con gli altri paesi a caso, anche con quelli di difficoltà 4.
