import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { apri } from './backend.mjs';
import { gestisci } from '../supabase/functions/partita/logica.js';
import { calcola, leggiMappa, semplifica } from '../www/punti.js';

const mappa = leggiMappa(JSON.parse(readFileSync('www/map.json', 'utf8')));
const perfetto = i => ({ tratti: mappa.paesi[i].r.map(r => ({ t: 'l', r: 0, p: [...r.p] })), colore: mappa.paesi[i].col });
const err = c => e => { assert.equal(e.message.replace(/^.*?: /, ''), c); return true; };

test('gioco e server usano lo stesso calcolo', () => {
  assert.equal(readFileSync('www/punti.js', 'utf8'), readFileSync('supabase/functions/partita/punti.js', 'utf8'));
});
test('punteggi: perfetto, aiuto, vuoto, bordo e gomma', () => {
  const pt = mappa.paesi.find(p => p.n === 'Portogallo'), t = perfetto(mappa.paesi.indexOf(pt));
  assert.equal(calcola(mappa.land, pt, t.tratti, pt.col, false).tot, 1000);
  assert.equal(calcola(mappa.land, pt, t.tratti, pt.col, true).tot, 900);
  const bordo = [{ t: 'b', r: .1, p: [...pt.r[0].p] }];
  assert.ok(calcola(mappa.land, pt, bordo, pt.col, false).ps < 200, 'il solo bordo vale poco');
  const tutto = [{ t: 'b', r: 20, p: [pt.c[0], pt.c[1]] }];
  assert.ok(calcola(mappa.land, pt, tutto, pt.col, false).ps < 100, 'colorare tutto non conviene');
  assert.equal(calcola(mappa.land, pt, [...t.tratti, { t: 'e', r: 30, p: [pt.c[0], pt.c[1]] }], pt.col, false).tot, 0);
});
test('paesi di oggi: conta solo la sagoma', () => {
  const it = mappa.oggi.find(p => p.n === 'Italia'), t = it.r.map(r => ({ t: 'l', r: 0, p: [...r.p] }));
  const a = calcola(mappa.land, it, t, '#00ff00', false, true);
  assert.equal(a.tot, 1000); assert.equal(a.pc, 0); assert.ok(mappa.oggi.length > 150); assert.ok(mappa.paesi.every(p => !p.o));
});
test('coste: la terra visibile di un\'isola vale tutta', () => {
  for (const [k, n] of [['paesi', 'Cipro'], ['oggi', 'Cipro'], ['paesi', 'Ceylon (Kotte)'], ['oggi', 'Islanda'], ['oggi', 'Madagascar']]) {
    const p = mappa[k].find(p => p.n === n), [x, y, X, Y] = p.b, d = .12;
    const r = calcola(mappa.land, p, [{ t: 'l', r: 0, p: [x - d, y - d, X + d, y - d, X + d, Y + d, x - d, Y + d] }], p.col, false, k === 'oggi');
    assert.ok(r.iou > .995, n + ' ' + r.iou);
  }
});
test('semplifica tiene la forma', () => {
  const p = []; for (let i = 0; i <= 300; i++) p.push(Math.cos(i / 48) * 5, Math.sin(i / 48) * 5);
  const q = semplifica(p, .02); assert.ok(q.length < p.length / 3); assert.equal(q[0], 5);
});
test('partita completa, sicurezza e classifica', async () => {
  const { come, db, utente, pg } = await apri(), a = await utente(), b = await utente(), G = (u, c) => gestisci(c, u, db, mappa);
  // nickname
  assert.equal((await come(a, "select imposta_nick('  Dendo   Uno ') n"))[0].n, 'Dendo Uno');
  await assert.rejects(come(b, "select imposta_nick('dendo uno')"), err('nick_occupato'));
  await assert.rejects(come(b, "select imposta_nick('4dm1n_x')"), err('nick_vietato'));
  await assert.rejects(come(b, "select imposta_nick('<b>')"), err('nick_non_valido'));
  await come(b, "select imposta_nick('Èlena-2')");
  // partita
  const p = await G(a, { azione: 'inizia', tipo: 'E' });
  assert.equal(new Set(p.paesi).size, 5); assert.ok(p.paesi.every(i => mappa.paesi[i].z === 'E'));
  await assert.rejects(G(b, { azione: 'turno', id: p.id, n: 0, ...perfetto(p.paesi[0]) }), err('partita_non_trovata'));
  await assert.rejects(G(a, { azione: 'turno', id: p.id, n: 3, ...perfetto(p.paesi[0]) }), err('turno_non_valido'));
  await assert.rejects(G(a, { azione: 'turno', id: p.id, n: 0, tratti: [{ t: 'b', r: 1e9, p: [0, 0] }], colore: '#000000' }), err('tratti_non_validi'));
  // due invii contemporanei: ne vale uno
  const due = await Promise.allSettled([0, 0].map(() => G(a, { azione: 'turno', id: p.id, n: 0, ...perfetto(p.paesi[0]) })));
  assert.equal(due.filter(x => x.status === 'fulfilled').length, 1);
  for (let n = 1; n < 5; n++) await G(a, { azione: 'turno', id: p.id, n, ...perfetto(p.paesi[n]), punti: 99999 });
  await assert.rejects(G(a, { azione: 'turno', id: p.id, n: 5, ...perfetto(0) }), err('turno_non_valido'));
  const cl = await come(b, "select * from classifica('E')");
  assert.equal(cl.length, 1); assert.equal(cl[0].nick, 'Dendo Uno'); assert.equal(cl[0].io, false); assert.ok(cl[0].punti > 4900 && cl[0].punti <= 5000);
  // il client non può scrivere né leggere le partite altrui
  await assert.rejects(come(a, 'update partite set punti=5000'), /permission denied/);
  await assert.rejects(come(a, "insert into partite(utente,tipo,paesi) values($1,'E','{1,2,3,4,5}')", [a]), /permission denied/);
  assert.equal((await come(b, 'select * from partite')).length, 0); assert.equal((await come(a, 'select * from partite')).length, 1);
  await assert.rejects(come(null, 'select * from profili'), /permission denied/);
  // sfida del giorno: stessi paesi, si riprende, un solo tentativo
  const ga = await G(a, { azione: 'inizia', tipo: 'G' }), gb = await G(b, { azione: 'inizia', tipo: 'G' });
  assert.deepEqual(ga.paesi, gb.paesi);
  await G(a, { azione: 'turno', id: ga.id, n: 0, ...perfetto(ga.paesi[0]) });
  const ri = await G(a, { azione: 'inizia', tipo: 'G' }); assert.equal(ri.id, ga.id); assert.equal(ri.fatti, 1);
  for (let n = 1; n < 5; n++) await G(a, { azione: 'turno', id: ga.id, n, ...perfetto(ga.paesi[n]) });
  await assert.rejects(G(a, { azione: 'inizia', tipo: 'G' }), err('gia_giocata'));
  assert.equal((await come(a, "select * from classifica('G')"))[0].io, true);
  // paesi di oggi: classifica separata
  const o = await G(a, { azione: 'inizia', tipo: 'OE' }); assert.ok(o.paesi.every(i => mappa.oggi[i].z === 'E'));
  for (let n = 0; n < 5; n++) await G(a, { azione: 'turno', id: o.id, n, colore: '#123456', tratti: mappa.oggi[o.paesi[n]].r.slice(0, 390).map(r => ({ t: 'l', r: 0, p: [...r.p] })) });
  assert.equal((await come(b, "select * from classifica('OE')")).length, 1); assert.equal((await come(b, "select * from classifica('OM')")).length, 0);
  // eliminazione
  await G(a, { azione: 'elimina' });
  assert.equal((await pg.query('select count(*)::int c from partite where utente=$1', [a])).rows[0].c, 0);
  assert.equal((await come(b, "select * from classifica('E')")).length, 0);
});
test('un disegno al limite resta veloce', () => {
  const tratti = Array.from({ length: 40 }, () => ({ t: 'b', r: 3, p: Array.from({ length: 600 }, () => Math.random() * 60 - 50) }));
  const t = performance.now(); calcola(mappa.land, mappa.paesi[0], tratti, '#000000', false); const ms = performance.now() - t;
  console.log('  peggior caso', ms | 0, 'ms'); assert.ok(ms < 1500);
});
