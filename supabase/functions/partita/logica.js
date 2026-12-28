// Regole della partita online, senza dipendenze da Supabase (così si prova con node --test).
import { calcola, mappaSfida, scegli } from './punti.js';

export class Errore extends Error {}
const no = c => { throw new Errore(c); };
const LIMITI = { partiteOra: 60, tratti: 400, numeri: 24000 };
const UUID = /^[0-9a-f-]{36}$/i;

export function controllaTurno(t) {
  if (!t || !Array.isArray(t.tratti) || !t.tratti.length || t.tratti.length > LIMITI.tratti) no('tratti_non_validi');
  if (!/^#[0-9a-f]{6}$/i.test(t.colore ?? '')) no('colore_non_valido');
  let n = 0;
  const tratti = t.tratti.map(s => {
    if (!s || !['b', 'l', 'e'].includes(s.t) || !Array.isArray(s.p) || s.p.length < 2 || s.p.length % 2) no('tratti_non_validi');
    if ((n += s.p.length) > LIMITI.numeri) no('disegno_troppo_grande');
    for (let i = 0; i < s.p.length; i++) if (!Number.isFinite(s.p[i]) || Math.abs(s.p[i]) > 400) no('tratti_non_validi');
    const r = s.t === 'l' ? 0 : s.r;
    if (!Number.isFinite(r) || r < 0 || r > 60) no('tratti_non_validi');
    return { t: s.t, r, p: s.p };
  });
  return { tratti, colore: t.colore.toLowerCase(), aiuto: t.aiuto === true };
}

// Tipi: G sfida del giorno; E e M la mappa 1444 di prima (non più nel menu, valgono le partite già iniziate); OE e OM con i paesi di oggi; X:nome per le mappe aggiunte
async function atlante(mappa, tipo, giorno) {
  if (tipo === 'G' && mappaSfida(giorno) !== '1444') tipo = 'X:' + mappaSfida(giorno);
  if (['E', 'M', 'G'].includes(tipo)) return { land: mappa.land, paesi: mappa.paesi, sagoma: false };
  if (['OE', 'OM'].includes(tipo)) return { land: mappa.land, paesi: mappa.oggi, sagoma: true };
  const id = /^X:([a-z0-9-]{1,30})$/.exec(tipo)?.[1], m = id && await mappa.extra?.(id);
  return m ? { land: m.land, paesi: m.paesi, sagoma: !!m.info?.sagoma } : no('tipo_non_valido');
}
// "mappa" dice al gioco su quale mappa si gioca la sfida
const testo = g => g instanceof Date ? new Date(g - g.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) : g;
const fuori = p => ({ id: p.id, tipo: p.tipo, ...(p.tipo === 'G' && { mappa: mappaSfida(testo(p.giorno)) }), paesi: p.paesi, fatti: p.fatti, turni: p.turni, punti: p.punti });

export async function gestisci(corpo, utente, db, mappa) {
  if (corpo?.azione === 'inizia') {
    const { tipo } = corpo;
    if (typeof tipo !== 'string') no('tipo_non_valido');
    if (tipo === 'G') {
      const giorno = await db.oggi();
      // Un gioco non aggiornato mostrerebbe i paesi sbagliati
      if (mappaSfida(giorno) !== '1444' && !corpo.mappe) no('versione_vecchia');
      const A = await atlante(mappa, tipo, giorno), gia = await db.partitaDelGiorno(utente, giorno);
      if (gia) return gia.fine ? no('gia_giocata') : fuori(gia); // si riprende da dove si era
      const paesi = await db.sfida(giorno, scegli(A.paesi, 'M'));
      return fuori(await db.nuova({ utente, tipo, giorno, paesi }));
    }
    const A = await atlante(mappa, tipo);
    if (await db.partiteUltimaOra(utente) >= LIMITI.partiteOra) no('troppe_partite');
    return fuori(await db.nuova({ utente, tipo, paesi: scegli(A.paesi, tipo[0] === 'X' ? 'M' : tipo.at(-1)) }));
  }
  if (corpo?.azione === 'turno') {
    if (!UUID.test(corpo.id ?? '')) no('partita_non_trovata');
    const p = await db.trova(corpo.id, utente) ?? no('partita_non_trovata');
    if (p.fine || corpo.n !== p.fatti) no('turno_non_valido');
    const t = controllaTurno(corpo), i = p.paesi[p.fatti], A = await atlante(mappa, p.tipo, testo(p.giorno));
    if (!A.paesi[i]) no('partita_non_trovata');
    const e = calcola(A.land, A.paesi[i], t.tratti, t.colore, t.aiuto, A.sagoma);
    const turni = [...p.turni, { i, tot: e.tot, ps: e.ps, pc: e.pc, mio: t.colore, aiuto: t.aiuto }], fatti = p.fatti + 1;
    const dopo = { turni, fatti, punti: p.punti + e.tot, ...(fatti === 5 && { fine: new Date().toISOString() }) };
    // "p.fatti" nella condizione: due invii insieme non contano due volte
    if (!await db.aggiorna(p.id, p.fatti, dopo)) no('turno_non_valido');
    return { tot: e.tot, fatti, punti: dopo.punti, finita: fatti === 5 };
  }
  if (corpo?.azione === 'elimina') { await db.eliminaUtente(utente); return { ok: true }; }
  no('azione_non_valida');
}
