# Dendo colora mappe

Gioco originale in HTML/JS senza build, backend Supabase, app con Capacitor.

## Provarlo subito, senza account

Serve Node 22 o più recente.

    npm install
    npm run prova      # http://localhost:3000, con un finto Supabase in memoria (codice email: 123456)
    npm test           # punteggi, partita, sicurezza, classifica

## Metterlo online

Il progetto Supabase `lfvvhxacbynoyczflcha` ha già database e funzione, e `www/config.js` punta lì. Restano:

1. Dashboard > Authentication > Sign In / Providers: attiva **Allow anonymous sign-ins**.
2. Configura il rilascio automatico (sotto), che carica anche la mappa.
3. GitHub > Settings > Pages > Source: **GitHub Actions**. Il workflow "Rilascio" pubblica `www/` a ogni push.
4. Dashboard > Authentication > URL Configuration: metti l'indirizzo del sito in Site URL.
5. Per collegare le email: nei modelli "Change email address" e "Magic link" aggiungi `{{ .Token }}`.

Per modifiche successive da terminale: `npx supabase login`, `npx supabase link --project-ref lfvvhxacbynoyczflcha`,
poi `npx supabase db push` e `npx supabase functions deploy partita`.

## Rilascio automatico

A ogni push su `main` il workflow "Rilascio" prova il gioco, compila l'APK, crea una Release su GitHub e:

- carica `map.json` nel bucket `dati` e pubblica la funzione `partita`;
- carica l'APK e l'aggiornamento nel bucket pubblico `app`.

Una volta sola, in GitHub > Settings > Secrets and variables > Actions, crea:

| Segreto | Dove si trova |
| --- | --- |
| `SUPABASE_SECRET_KEY` | Supabase > Project Settings > API Keys > secret key |
| `SUPABASE_ACCESS_TOKEN` | https://supabase.com/dashboard/account/tokens |
| `FIRMA_P12` | la chiave di firma `android/app/amici.p12` in base64 (non sta nel repository: tienine una copia) |

Senza `FIRMA_P12` il rilascio si ferma. Senza quelli di Supabase l'APK si compila, ma server e telefoni non si aggiornano.
Le migrazioni del database restano manuali: `npx supabase db push`.

Link fisso per gli amici: `https://lfvvhxacbynoyczflcha.supabase.co/storage/v1/object/public/app/dendo.apk`

### Aggiornamenti sul telefono

All'apertura l'app legge `versione.json`: se c'è una versione nuova la scarica, controlla l'impronta e ricarica il gioco.
A partita in corso la applica alla riapertura. Se la nuova versione non parte, torna da sola alla precedente.
Se cambia `android/` o un plugin, aumenta `NATIVA` in `www/versione.js`: l'app mostrerà il link al nuovo APK.
Dopo una modifica a `strumenti/aggiorna.js` lancia `npm run aggiorna`.

L'app cerca novità quando si apre, quando ci si torna e quando si torna al menu, al massimo una volta al minuto.
Toccando il numero di versione nel menu si cerca subito, e si legge com'è andata.

### Aggiornamenti del sito

Al menu il sito controlla `versione.js`: se la build è più nuova riscarica i file e ricarica la pagina. Mai a partita in corso.

### APK

È un APK di debug: va bene per gli amici, non per Google Play. È firmato sempre con `android/app/amici.p12`, quindi
ogni versione si installa sopra la vecchia. Quel file è escluso da git: non pubblicarlo, non cambiarlo e non perderlo.
In locale: `npx cap sync android`, poi apri `android/` con Android Studio (JDK 21).
Per il Play Store serve un AAB firmato con una chiave tua, e l'`appId` definitivo.

## iPhone

Dal sito: Condividi > Aggiungi a schermata Home. Per l'App Store, su un Mac con Xcode:
`npm i @capacitor/ios && npx cap add ios && npx cap open ios`

## Mappe

Le mappe sono SVG in `mappe/`. Per aggiungerne una basta metterci il file: avrà partite e classifica proprie. Guida: `mappe/LEGGIMI.md`.
`npm run mappe` le converte (lo fa anche il rilascio, dentro `npm run aggiorna`).

### Crediti

Le mappe "Europa 1444" e "Mondo 1444" sono adattate da Europa Universalis IV, © Paradox Interactive, con il loro permesso informale.
Progetto amatoriale non ufficiale, gratuito e senza pubblicità: non è affiliato, approvato o sponsorizzato da Paradox Interactive.
Dettagli e licenze: `mappe/FONTI.md`. Senza un nuovo permesso il gioco deve restare gratuito e i crediti nel menu non vanno tolti.

## Come funziona

- `www/punti.js` calcola i punti ed è lo stesso file sul server. Se lo modifichi:
  `npm run sincronizza`, poi rilancia `functions deploy`. `map.json` nasce dagli SVG in `mappe/`: il rilascio lo carica nel bucket `dati`.
- Il server sceglie i paesi, riceve i tratti disegnati e ricalcola il punteggio, un turno alla volta.
  Il client non può scrivere nelle tabelle.
- La sfida del giorno usa la mappa mondo-1444 a partire dalla data `SFIDA_DAL` in `www/punti.js`; prima usava la vecchia.
- La sfida del giorno è uguale per tutti, si gioca una volta e cambia a mezzanotte (ora italiana).
- L'ospite anonimo nasce alla prima partita online. Compare in classifica solo quando sceglie un nickname,
  anche a fine partita: valgono pure le partite già giocate.
- La sfida del giorno si può rigiocare per allenamento: gli stessi paesi, ma vale solo il primo tentativo.
- I nickname vietati stanno nella tabella `parole_vietate`.

- Il menu mostra versione, numero di build (lo mette GitHub da solo) e sigla della mappa: se due giocatori hanno
  la stessa sigla, giocano con gli stessi confini. A ogni novità aumenta `VERSIONE` in `www/versione.js`.
- I paesi di oggi vengono da Natural Earth, conta solo la sagoma e hanno classifiche proprie (tipi `OE` e `OM`).
- `npm run claude` crea la versione in un solo file, senza parte online.

## Limiti noti

- La mappa è nel client: chi scrive un programma apposta può inviare un disegno perfetto. Falsificare il numero no.
- L'email predefinita di Supabase scrive solo ai membri del tuo team, 2 messaggi all'ora.
  Per gli altri serve un SMTP (Authentication > Emails). Nickname e classifica funzionano anche senza.
- Sul piano gratuito il progetto va in pausa dopo una settimana di inattività.

## Fonti

Geografia: Natural Earth (pubblico dominio); circondari tedeschi da Eurostat/GISCO, © EuroGeographics per i confini amministrativi. Carattere: Jersey 15 (licenza OFL), con 6 e 9 ridisegnati da `strumenti/cifre.py`. I confini del 1444 sono approssimati.
