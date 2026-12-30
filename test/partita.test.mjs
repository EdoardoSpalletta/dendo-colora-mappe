import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { apri } from './backend.mjs';
import { gestisci } from '../supabase/functions/partita/logica.js';
import { calcola, leggiMappa, mappaSfida, SFIDA_DAL, scegli, semplifica } from '../www/punti.js';
import { controllaOrdine, converti, leggiSvg } from '../strumenti/mappe.mjs';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';

const mappa = leggiMappa(JSON.parse(readFileSync('www/map.json', 'utf8')));
const perfetto = i => ({ tratti: mappa.paesi[i].r.map(r => ({ t: 'l', r: 0, p: [...r.p] })), colore: mappa.paesi[i].col });
const perfettoG = i => { const p = nuove['mondo-1444'].paesi[i]; return { tratti: p.r.slice(0, 390).map(r => ({ t: 'l', r: 0, p: [...r.p] })), colore: p.col }; };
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
  const { come, db, utente, pg } = await apri(), a = await utente(), b = await utente(), G = (u, c) => gestisci(c, u, db, { ...mappa, extra: async id => nuove[id] ?? null });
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
  assert.equal(cl.length, 1); assert.equal(cl[0].nick, 'Dendo Uno'); assert.equal(cl[0].io, false); assert.ok(Math.abs(Date.now() - new Date(cl[0].quando)) < 6e4); assert.ok(cl[0].punti > 4900 && cl[0].punti <= 5000);
  // il client non può scrivere né leggere le partite altrui
  await assert.rejects(come(a, 'update partite set punti=5000'), /permission denied/);
  await assert.rejects(come(a, "insert into partite(utente,tipo,paesi) values($1,'E','{1,2,3,4,5}')", [a]), /permission denied/);
  assert.equal((await come(b, 'select * from partite')).length, 0); assert.equal((await come(a, 'select * from partite')).length, 1);
  await assert.rejects(come(null, 'select * from profili'), /permission denied/);
  // sfida del giorno: stessi paesi, si riprende, un solo tentativo
  const ga = await G(a, { azione: 'inizia', tipo: 'G', mappe: 1 }), gb = await G(b, { azione: 'inizia', tipo: 'G', mappe: 1 });
  assert.deepEqual(ga.paesi, gb.paesi);
  await G(a, { azione: 'turno', id: ga.id, n: 0, ...perfettoG(ga.paesi[0]) });
  const ri = await G(a, { azione: 'inizia', tipo: 'G', mappe: 1 }); assert.equal(ri.id, ga.id); assert.equal(ri.fatti, 1);
  for (let n = 1; n < 5; n++) await G(a, { azione: 'turno', id: ga.id, n, ...perfettoG(ga.paesi[n]) });
  await assert.rejects(G(a, { azione: 'inizia', tipo: 'G', mappe: 1 }), err('gia_giocata'));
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

test('i file del gioco corrispondono agli SVG in mappe/', () => {
  const d = mkdtempSync(tmpdir() + '/dendo-'); converti('mappe', d, () => {});
  assert.equal(readFileSync(d + '/map.json', 'utf8'), readFileSync('www/map.json', 'utf8'), 'lancia npm run mappe');
  assert.equal(readFileSync(d + '/acque.json', 'utf8'), readFileSync('www/acque.json', 'utf8'));
  assert.deepEqual(readdirSync(d + '/mappe'), readdirSync('www/mappe'));
  for (const f of readdirSync(d + '/mappe')) assert.equal(readFileSync(d + '/mappe/' + f, 'utf8'), readFileSync('www/mappe/' + f, 'utf8'));
});
const PROVA = readFileSync('test/mappe/terre-di-prova.svg', 'utf8');
const provaMappa = () => { const { info, land, paesi } = leggiSvg(PROVA, 'terre-di-prova'); return leggiMappa(JSON.parse(JSON.stringify([{ mappa: info }, ...land.map(l => ({ land: [l] })), ...paesi]))); };
test('mappa disegnata a mano: nomi, colori, buchi, gruppi, curve', () => {
  const m = provaMappa(), p = Object.fromEntries(m.paesi.map(p => [p.n, p]));
  assert.deepEqual(Object.keys(p), ['Valdombra', 'Alto Mare', 'Isole Grigie', 'Pietrafredda', "Regno dell'Anello", 'Enclave']);
  assert.deepEqual(Object.values(p).map(p => p.col), ['#7b3fa0', '#2f8f5b', '#8c96a0', '#ffa500', '#cc3333', '#eeee44']);
  assert.equal(p['Isole Grigie'].r.length, 2); assert.equal(p["Regno dell'Anello"].r.length, 2); assert.equal(p.Valdombra.cap, 'Rocca Nera');
  assert.equal(m.land.length, 4, 'terraferma, due isole e il lago: nessuna fessura lungo i confini');
  // il lazo riempie anche i buchi: chi ha un'enclave non può arrivare al 100%
  for (const q of m.paesi) if (q.n !== "Regno dell'Anello") assert.ok(calcola(m.land, q, q.r.map(r => ({ t: 'l', r: 0, p: [...r.p] })), q.col, false).iou > .97, q.n);
  const s = scegli(m.paesi, 'M'); assert.equal(new Set(s).size, 5); assert.ok(s.every(i => m.paesi[i]));
});
test('mappa sbagliata: errori comprensibili', () => {
  const svg = x => `<svg xmlns="http://www.w3.org/2000/svg">${x}</svg>`;
  assert.throws(() => leggiSvg(svg('<path id="path1" fill="red" d="M0 0h9v9z"/>'), 'x'), /path1.*non ha un nome[^]*almeno 5 paesi/);
  const s = leggiSvg(svg('<rect id="Sotto" width="90" height="90" fill="red"/><rect id="Sopra" x="30" y="30" width="30" height="30" fill="blue"/>' + [1, 2, 3].map(i => `<rect id="P${'abc'[i - 1]}" x="${i * 100}" width="50" height="50" fill="green"/>`).join('')), 'x');
  assert.equal(s.paesi[0].p.length, 2, 'chi sta sopra buca chi sta sotto');
  assert.throws(() => leggiSvg(svg('<path id="Roma" d="M0 0h9v9z"/>'), 'x'), /"Roma" non ha un colore/);
});
test('ordine dei paesi protetto', () => {
  const a = ['A', 'B', 'C'], c = d => controllaOrdine('x', a, d);
  c(['A', 'B', 'C', 'D']); c(['A', 'Bi', 'C']);
  assert.throws(() => c(['B', 'A', 'C']), /"A" era al posto 1 e ora è al 2/); assert.throws(() => c(['A', 'C']), /"B" \(posto 2\) non c'è più/);
  assert.throws(() => c(['A', 'B']), /"C"/); assert.throws(() => c(['A', 'N', 'B', 'C']), /ordine/);
});
test('mappe aggiunte: partita e classifica proprie', async () => {
  const { come, db, utente } = await apri(), a = await utente(), M = { ...mappa, extra: async id => id === 'terre-di-prova' ? provaMappa() : null }, G = c => gestisci(c, a, db, M);
  await come(a, "select imposta_nick('Prova1')");
  for (const tipo of ['X:altra', 'X:../map', 'Z', null]) await assert.rejects(G({ azione: 'inizia', tipo }), err('tipo_non_valido'));
  const m = provaMappa(), p = await G({ azione: 'inizia', tipo: 'X:terre-di-prova' });
  for (let n = 0; n < 5; n++) { const q = m.paesi[p.paesi[n]]; await G({ azione: 'turno', id: p.id, n, colore: q.col, tratti: q.r.map(r => ({ t: 'l', r: 0, p: [...r.p] })) }); }
  const c = await come(a, "select * from classifica('X:terre-di-prova')"); assert.equal(c.length, 1); assert.ok(c[0].punti > 4000);
  assert.equal((await come(a, "select * from classifica('E')")).length, 0);
});
const nuove = Object.fromEntries(['europa-1444', 'mondo-1444'].map(id => [id, leggiMappa(JSON.parse(readFileSync(`www/mappe/${id}.json`, 'utf8')))]));
test('sfida del giorno: dal cambio usa la mappa nuova, prima la vecchia', async () => {
  const { db, utente } = await apri(), a = await utente(), M = { ...mappa, extra: async id => nuove[id] ?? null };
  assert.equal(mappaSfida('2026-12-20'), '1444'); assert.equal(mappaSfida(SFIDA_DAL), 'mondo-1444');
  for (const [giorno, id] of [['2026-12-20', '1444'], ['2027-01-15', 'mondo-1444']]) {
    const D = { ...db, oggi: async () => giorno }, G = c => gestisci(c, a, D, M), m = id === '1444' ? mappa : nuove[id];
    if (id !== '1444') await assert.rejects(G({ azione: 'inizia', tipo: 'G' }), err('versione_vecchia'));
    const p = await G({ azione: 'inizia', tipo: 'G', mappe: 1 }); assert.equal(p.mappa, id);
    for (let n = 0; n < 5; n++) { const q = m.paesi[p.paesi[n]], r = await G({ azione: 'turno', id: p.id, n, colore: q.col, tratti: q.r.slice(0, 390).map(r => ({ t: 'l', r: 0, p: [...r.p] })) }); assert.ok(r.tot > 900, q.n + ' ' + r.tot); if (n === 1) assert.equal((await G({ azione: 'inizia', tipo: 'G', mappe: 1 })).mappa, id); }
  }
});
test('mappe del 1444: capitali dentro il loro paese', () => {
  const dentro = (R, [x, y]) => R.reduce((d, { p }) => { for (let i = 0; i + 3 < p.length; i += 2) if (p[i + 1] > y !== p[i + 3] > y && x < (p[i + 2] - p[i]) * (y - p[i + 1]) / (p[i + 3] - p[i + 1]) + p[i]) d = !d; return d; }, false);
  for (const id in nuove) for (const p of nuove[id].paesi) assert.ok(dentro(p.r, p.c), `${id}: ${p.n} (${p.cap})`);
  const cap = n => nuove['mondo-1444'].paesi.find(p => p.n === n)?.cap; assert.equal(cap('Moscovia'), 'Mosca'); assert.equal(cap('Aztechi'), 'Tenochtitlán'); assert.equal(cap('Irochesi'), undefined);
  assert.ok(nuove['europa-1444'].paesi.filter(p => p.d < 4 && !p.cap).length < 5);
});
test('difficoltà: 1-2-2 in Europa, 2-2-1 nel mondo e nella sfida', () => {
  const G = (l, t) => { for (let i = 0; i < 300; i++) { const q = scegli(l, t); assert.equal(new Set(q).size, 5); assert.equal(q.map(j => l[j].d).join(''), /E$|europa/.test(t) ? '12233' : '11223'); if (t === 'OE') assert.ok(q.every(j => l[j].z === 'E')); } };
  G(nuove['europa-1444'].paesi, 'X:europa-1444'); G(nuove['mondo-1444'].paesi, 'X:mondo-1444'); G(nuove['mondo-1444'].paesi, 'G'); G(mappa.oggi, 'OE'); G(mappa.oggi, 'OM');
});
test('montagne: colorarle non cambia il punteggio e nessun paese ci finisce dentro', () => {
  for (const id in nuove) {
    const m = nuove[id]; assert.ok(m.monti.length > 3);
    for (const p of m.paesi) { const r = calcola(m.land, p, p.r.map(r => ({ t: 'l', r: 0, p: [...r.p] })), p.col, false); assert.ok(r.tot > 950, `${id} ${p.n} ${r.tot}`); }
  }
  assert.ok(nuove['mondo-1444'].vuoti.length > 3);
  const m = nuove['europa-1444'], h = m.paesi.find(p => p.n === 'Ungheria'), t = h.r.map(r => ({ t: 'l', r: 0, p: [...r.p] })), sopra = m.monti.filter(r => r.b[0] > h.b[0] && r.b[2] < h.b[2] + 6 && r.b[1] > h.b[1] - 3 && r.b[3] < h.b[3] + 3).map(r => ({ t: 'l', r: 0, p: [...r.p] }));
  assert.ok(sopra.length); const a = calcola(m.land, h, t, h.col, false), b = calcola(m.land, h, [...t, ...sopra], h.col, false), c = calcola(m.coste, h, [...t, ...sopra], h.col, false);
  assert.ok(Math.abs(a.iou - b.iou) < .01, a.iou + ' ' + b.iou); assert.ok(c.iou < b.iou);
});
test('Francia di oggi: senza la Guyana si arriva a 950', () => {
  const f = mappa.oggi.find(p => p.n === 'Francia'), [x, y] = f.lontano.c, t = R => R.map(r => ({ t: 'l', r: 0, p: [...r.p] })), c = R => calcola(mappa.land, f, t(R), '#ff0000', false, true), G = r => x > r.b[0] && x < r.b[2] && y > r.b[1] && y < r.b[3];
  assert.equal(f.r.filter(G).length, 1); assert.equal(c(f.r).tot, 1000); const s = c(f.r.filter(r => !G(r))); assert.equal(s.tot, 950); assert.equal(s.manca.n, 'Guyana francese');
  // una pennellata alla buona sulla Guyana basta
  assert.equal(calcola(mappa.land, f, [...t(f.r.filter(r => !G(r))), { t: 'b', r: 1.4, p: [x, y] }], '#ff0000', false, true).tot, 1000);
});
test('Capodanno: festa dal 30 dicembre al 6 gennaio, con l\'anno già nuovo', async () => {
  const { inFesta, annoCorrente } = await import('../www/festa.js'), D = (a, m, g, h = 12) => new Date(a, m - 1, g, h);
  for (const [d, f, a] of [[D(2026, 12, 29), false, 2026], [D(2026, 12, 30, 0), true, 2027], [D(2027, 1, 6, 23), true, 2027], [D(2027, 1, 7, 0), false, 2027], [D(2027, 6, 6), false, 2027]]) { assert.equal(inFesta(d), f, String(d)); assert.equal(annoCorrente(d), a); }
});
