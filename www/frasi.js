// Battute di Dendo: [italiano, inglese]. Aggiungi pure le tue.
const FRASI = {
  enorme: [
    ['Coalizione in arrivo: hai fatto arrabbiare tre continenti.', 'Coalition incoming: you’ve upset three continents.'],
    ['Più che un paese, è una partita finita nel 1820.', 'That’s not a country, that’s a campaign saved in 1820.'],
    ['Governare tutto questo? Auguri con i ribelli.', 'Governing all that? Good luck with the rebels.'],
    ['I vicini non esistono più. Nemmeno i vicini dei vicini.', 'The neighbours are gone. So are the neighbours’ neighbours.'],
  ],
  grande: [
    ['Questo sarà terribile per l’aggressive expansion.', 'This will be terrible for your aggressive expansion.'],
    ['Hai un casus belli per tutta quella roba?', 'Do you have a casus belli for all of that?'],
    ['I vicini stanno già firmando un’alleanza contro di te.', 'The neighbours are already signing an alliance against you.'],
    ['Bella annessione. Peccato per la tregua.', 'Lovely annexation. Shame about the truce.'],
    ['Sovraestensione al 200%, ma con stile.', 'Overextension at 200%, but make it stylish.'],
  ],
  piccolo: [
    ['Hai firmato una pace davvero generosa.', 'You signed a very generous peace deal.'],
    ['Ne hai lasciato metà ai ribelli?', 'Did you leave half of it to the rebels?'],
    ['Con così poche province il manpower sono due fratelli e un mulo.', 'With this few provinces, your manpower is two brothers and a mule.'],
    ['Una nazione tascabile. Pronta per il vassallaggio.', 'A pocket-sized nation. Ready to be a vassal.'],
  ],
  altrove: [
    ['Hai invaso il paese sbagliato. Capita, ma scusati.', 'You invaded the wrong country. It happens, but do apologise.'],
    ['Esploratori persi in terra incognita.', 'Explorers lost somewhere in uncharted land.'],
    ['Complimenti, hai fondato una colonia. Non era richiesta.', 'Congratulations, you founded a colony. Nobody asked for one.'],
    ['Il consigliere militare ha chiesto le ferie.', 'Your military advisor has asked for a holiday.'],
  ],
  colore: [
    ['Confini ottimi, bandiera di qualcun altro.', 'Great borders, someone else’s flag.'],
    ['Con quel colore ti scambiano per un ribelle.', 'In that colour they’ll take you for a rebel.'],
    ['La sagoma c’è. L’araldo di corte invece piange.', 'The shape is there. The court herald is in tears.'],
  ],
  forma: [
    ['Il colore è giusto. Il resto lo decide il trattato di pace.', 'The colour is right. The peace treaty can sort out the rest.'],
    ['Bandiera perfetta, confini negoziabili.', 'Perfect flag, negotiable borders.'],
    ['Almeno sulla mappa ti riconoscono dal colore.', 'At least they’ll know you by your colour.'],
  ],
  aiuto: [
    ['Le spie costano: 100 punti alla rete informativa.', 'Spies aren’t free: 100 points to the network.'],
    ['Hai corrotto un cartografo. Il tesoriere non approva.', 'You bribed a mapmaker. The treasurer disapproves.'],
  ],
  top: [
    ['Prestigio alle stelle. I rivali rosicano.', 'Prestige through the roof. Your rivals are fuming.'],
    ['Confini così puliti che fanno commuovere.', 'Borders so clean they bring a tear to the eye.'],
    ['Confessa: hai più di mille ore di gioco.', 'Admit it: you have over a thousand hours in.'],
    ['Un sovrano 6/6/6 col pennello.', 'A 6/6/6 ruler, with a paintbrush.'],
  ],
  buono: [
    ['Pace vantaggiosa, vicini quasi contenti.', 'A favourable peace, and the neighbours are almost happy.'],
    ['Stabilità +1. Il popolo applaude.', 'Stability +1. The people applaud.'],
    ['Diplomazia riuscita. Solo un paio di rivendicazioni aperte.', 'Diplomacy worked. Only a couple of open claims.'],
  ],
  medio: [
    ['Rivendicazione debole, ma la presentiamo lo stesso.', 'A weak claim, but we’ll press it anyway.'],
    ['Pace bianca: nessuno vince, tutti brontolano.', 'White peace: nobody wins, everybody grumbles.'],
    ['Confini da contenzioso secolare.', 'Borders worth a century of disputes.'],
  ],
  basso: [
    ['Bancarotta cartografica dichiarata.', 'Cartographic bankruptcy declared.'],
    ['Stabilità −3. I contadini hanno visto la mappa.', 'Stability −3. The peasants have seen the map.'],
    ['Reggenza lunga: il pennello lo teneva l’erede di tre anni.', 'Long regency: the three-year-old heir had the brush.'],
  ],
};
// Battute dedicate: valgono solo se il disegno è almeno riconoscibile
const FRASI_PAESE = {
  'Francia': [['Adesso tocca ai vassalli. Con calma. O senza.', 'Now for the vassals. Slowly. Or not.']],
  'Bisanzio': [['Ogni giocatore promette di salvarlo. Tu almeno l’hai colorato.', 'Every player swears they’ll save it. At least you painted it.']],
  'Ottomani': [['Coloralo bene: tra un’ora sarà il triplo.', 'Paint it well: in an hour it’ll be three times bigger.']],
  'Ming': [['Fermo e tranquillo finché nessuno tocca il mandato.', 'Calm and quiet, until someone touches the mandate.']],
  'Austria': [['Pochi confini, tantissimi matrimoni.', 'Not many borders, plenty of weddings.']],
  'Borgogna': [['Goditela: l’eredità è già dal notaio.', 'Enjoy it: the will is already with the notary.']],
  'Inghilterra': [['Quel pezzo in Francia? Cent’anni di discussioni.', 'That bit in France? A hundred years of arguing.']],
  'Scozia': [['Amica della Francia, vicina dell’Inghilterra. Che stress.', 'Friends with France, next door to England. Stressful.']],
  'Castiglia': [['Un matrimonio ben scelto e raddoppia.', 'One well-chosen wedding and it doubles.']],
  'Portogallo': [['Piccolo in Europa, ma guarda le navi.', 'Small in Europe, but look at those ships.']],
  'Venezia': [['I confini? Fatti di dogane e gondole.', 'Borders? Made of tolls and gondolas.']],
  'Moscovia': [['Oggi una macchia, domani undici fusi orari.', 'A smudge today, eleven time zones tomorrow.']],
  'Brandeburgo': [['Poca terra, ma vedessi le caserme.', 'Not much land, but you should see the barracks.']],
  'Granada': [['Un turno di pausa e la Castiglia bussa.', 'Blink, and Castile is at the door.']],
  'Navarra': [['Sopravvivere fin qui è già una vittoria.', 'Surviving this long already counts as a win.']],
  "Orda d'Oro": [['Dieci cavalli per ogni abitante.', 'Ten horses for every inhabitant.']],
  'Timuridi': [['Tutto unito, finché vive il nonno.', 'All in one piece, as long as grandpa lives.']],
  'Aztechi': [['Occhio alle vele all’orizzonte.', 'Keep an eye on those sails on the horizon.']],
  'Boemia': [['Eretici? Quali eretici?', 'Heretics? What heretics?']],
  'Lituania': [['Enorme. E nessuno sa bene perché.', 'Huge. And nobody is quite sure why.']],
};
// Per la modalità con i paesi di oggi
const FRASI_OGGI = {
  'Italia': [['Lo stivale c’è. Ora il tacco.', 'The boot is there. Now the heel.']],
  'Cile': [['Lungo e stretto: una pennellata e via.', 'Long and thin: one brushstroke and done.']],
  'Croazia': [['Un boomerang con le spiagge.', 'A boomerang with beaches.']],
  'Norvegia': [['I fiordi: il peggior nemico del pennello.', 'Fjords: a paintbrush’s worst enemy.']],
  'Indonesia': [['Migliaia di isole. Auguri.', 'Thousands of islands. Good luck.']],
  'Stati Uniti': [['Confine nord fatto col righello. Grazie.', 'Northern border drawn with a ruler. Thank you.']],
  'Egitto': [['Due lati su quattro li ha fatti il righello.', 'Two sides out of four were done with a ruler.']],
  'Svizzera': [['Neutrale anche con il pennello.', 'Neutral, even with a paintbrush.']],
  'Islanda': [['Zero vicini, zero scuse.', 'No neighbours, no excuses.']],
  'Gambia': [['Un fiume con un paese intorno.', 'A river with a country around it.']],
  'Francia': [['Dal 1444 ha fatto carriera.', 'It’s come a long way since 1444.']],
  'Germania': [['Cinquanta staterelli dopo, eccola in un pezzo solo.', 'Fifty little states later, here it is in one piece.']],
  'Mongolia': [['Una volta era un po’ più grande.', 'It used to be slightly bigger.']],
  'Portogallo': [['Stessi confini dal medioevo. Rispetto.', 'Same borders since the Middle Ages. Respect.']],
};
const FINALE = [
  [4200, ['L’impero dove non asciuga mai la vernice.', 'The empire on which the paint never dries.']],
  [3200, ['Grande potenza riconosciuta. Prossimo passo: tutto il resto.', 'Recognised as a great power. Next step: everything else.']],
  [2000, ['Regno rispettabile. I creditori possono aspettare.', 'A respectable kingdom. The creditors can wait.']],
  [800, ['Hai ancora la capitale. È qualcosa.', 'You still have your capital. That’s something.']],
  [0, ['Partita da ricominciare, come alle due di notte.', 'Time to restart the campaign, like it’s 2 a.m.']],
];
let ultime = [];
// e: esito del turno, r: {iou, dipinti, area}, col: somiglianza del colore 0-1
export function battuta(nome, e, r, col, aiuto, oggi) {
  if (oggi) col = .6; // il colore non conta: niente battute sul colore
  const speciali = oggi ? FRASI_OGGI : FRASI_PAESE;
  const q = r.dipinti / Math.max(1, r.area), gruppi = [];
  if (r.iou < .02) gruppi.push(FRASI.altrove);
  else if (q > 4) gruppi.push(FRASI.enorme);
  else if (q > 1.7) gruppi.push(FRASI.grande);
  else if (q < .45) gruppi.push(FRASI.piccolo);
  else if (e.ps >= 380 && col < .45) gruppi.push(FRASI.colore);
  else if (e.ps < 330 && col > .75) gruppi.push(FRASI.forma);
  else gruppi.push(e.tot >= 850 ? FRASI.top : e.tot >= 650 ? FRASI.buono : e.tot >= 380 ? FRASI.medio : FRASI.basso);
  if (r.iou > .45 && speciali[nome] && Math.random() < .5) gruppi.unshift(speciali[nome]);
  else if (aiuto && r.iou >= .02 && Math.random() < .4) gruppi.unshift(FRASI.aiuto);
  const nuove = gruppi[0].filter(f => !ultime.includes(f)), scelta = nuove.length ? nuove : gruppi[0];
  const f = scelta[Math.floor(Math.random() * scelta.length)];
  ultime = [f, ...ultime].slice(0, 12);
  return f;
}
export const finale = tot => FINALE.find(f => tot >= f[0])[1];
