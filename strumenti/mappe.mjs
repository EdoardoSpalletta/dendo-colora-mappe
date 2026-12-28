// Legge le mappe in mappe/*.svg e scrive i file che usano gioco e server:
//   1444.svg + oggi.svg -> www/map.json        altre.svg -> www/mappe/altre.json + www/mappe/elenco.json
// Come si disegna una mappa: mappe/LEGGIMI.md
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { DOMParser } from '@xmldom/xmldom';
import svgpath from 'svgpath';
import Clipper from 'clipper-lib';

const U = 50, RISERVATI = /^(mare|sea|sfondo|background)$/i, TERRA = /^(terra|land)$/i, MONTI = /^(monti|montagne|mountains)$/i;
// Nomi messi dai programmi di disegno, non dall'autore
const AUTO = /^(path|rect|polygon|polyline|circle|ellipse|g|svg|use|layer|livello|tracciato|gruppo|group|shape|forma)[ _-]*[\d_-]*$/i;
const FORME = ['path', 'polygon', 'polyline', 'rect', 'circle', 'ellipse'], num = (e, k) => parseFloat(e.getAttribute(k)) || 0;

function stili(doc) { // regole tipo .cls-1{fill:#abc}, come le scrive Illustrator
  const s = {};
  for (const t of Array.from(doc.getElementsByTagName('style')))
    for (const [, sel, corpo] of (t.textContent ?? '').matchAll(/([^{}]+)\{([^}]*)\}/g))
      for (const c of sel.split(',')) if (/^\s*\.[\w-]+\s*$/.test(c)) s[c.trim().slice(1)] = (s[c.trim().slice(1)] ?? '') + ';' + corpo;
  return s;
}
function proprieta(e, k, css) {
  const da = t => t?.match(new RegExp('(?:^|;)\\s*' + k + '\\s*:\\s*([^;!]+)'))?.[1].trim();
  return da(e.getAttribute('style')) ?? (e.getAttribute('class') ?? '').split(/\s+/).map(c => da(css[c])).find(Boolean) ?? (e.getAttribute(k) || undefined);
}
function eredita(e, k, css) { for (; e?.getAttribute; e = e.parentNode) { const v = proprieta(e, k, css); if (v && v !== 'inherit') return v; } }
const NOMI = { white: '#ffffff', black: '#000000', red: '#ff0000', green: '#008000', blue: '#0000ff', yellow: '#ffff00', orange: '#ffa500', purple: '#800080', gray: '#808080', grey: '#808080', pink: '#ffc0cb', brown: '#a52a2a' };
function colore(c) {
  if (!c) return null; c = c.toLowerCase();
  if (NOMI[c]) return NOMI[c];
  if (/^#[0-9a-f]{3}$/.test(c)) return '#' + [...c.slice(1)].map(x => x + x).join('');
  if (/^#[0-9a-f]{6}/.test(c)) return c.slice(0, 7);
  const m = c.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/);
  return m ? '#' + m.slice(1, 4).map(v => Math.min(255, +v).toString(16).padStart(2, '0')).join('') : null;
}
const pulito = s => s.replace(/_x([0-9a-f]{2,4})_/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/_+/g, ' ').trim();
function nomeSuo(e) {
  const t = Array.from(e.childNodes ?? []).find(n => n.nodeName === 'title')?.textContent?.trim();
  const v = e.getAttribute('data-nome') || e.getAttribute('inkscape:label') || t; if (v) return AUTO.test(v) ? null : v.trim();
  const id = e.getAttribute('id'); return id && !AUTO.test(id) ? pulito(id) : null;
}
function tracciato(e) {
  const n = k => num(e, k);
  switch (e.nodeName) {
    case 'path': return e.getAttribute('d') ?? '';
    case 'rect': return `M${n('x')} ${n('y')}h${n('width')}v${n('height')}h${-n('width')}z`;
    case 'circle': case 'ellipse': { const a = n('rx') || n('r'), b = n('ry') || n('r'); return `M${n('cx') - a} ${n('cy')}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0z`; }
    default: return 'M' + (e.getAttribute('points') ?? '').trim() + 'z';
  }
}
// Anelli in coordinate del file, curve spezzate in segmenti
function anelli(e) {
  let p = svgpath(tracciato(e)).abs().unshort().unarc();
  for (let q = e; q?.getAttribute; q = q.parentNode) if (q.nodeName !== 'svg' && q.getAttribute('transform')) p = p.transform(q.getAttribute('transform'));
  const out = []; let r = null, x = 0, y = 0;
  p.abs().iterate(s => {
    const [c, ...a] = s;
    if (c === 'M') { r = [[a[0], a[1]]]; out.push(r); } else if (c === 'L') r.push([a[0], a[1]]);
    else if (c === 'H') r.push([a[0], y]); else if (c === 'V') r.push([x, a[0]]);
    else if (c === 'C') for (let i = 1; i <= 12; i++) { const t = i / 12, u = 1 - t; r.push([0, 1].map(k => u ** 3 * [x, y][k] + 3 * u * u * t * a[k] + 3 * u * t * t * a[2 + k] + t ** 3 * a[4 + k])); }
    else if (c === 'Q') for (let i = 1; i <= 10; i++) { const t = i / 10, u = 1 - t; r.push([0, 1].map(k => u * u * [x, y][k] + 2 * u * t * a[k] + t * t * a[2 + k])); }
    if (c === 'Z') { [x, y] = r[0]; r = [r[0]]; } else [x, y] = r.at(-1);
  });
  return out.filter(r => r.length >= 3);
}
const codifica = r => { const o = []; let px = 0, py = 0; for (const [x, y] of r) { const X = Math.round(x), Y = Math.round(y); if (o.length && X === px && Y === py) continue; o.push(X - px, Y - py); px = X; py = Y; } return o; };

/* ---------- pulizia delle forme disegnate a mano ---------- */
const C = Clipper, K = 100, dentroC = R => R.map(r => r.map(([x, y]) => ({ X: Math.round(x * K), Y: Math.round(y * K) }))), fuoriC = R => R.map(r => r.map(p => [p.X / K, p.Y / K]));
function unione(R, regola) { const c = new C.Clipper(), o = new C.Paths(); c.StrictlySimple = true; c.AddPaths(R, C.PolyType.ptSubject, true); c.Execute(C.ClipType.ctUnion, o, regola, regola); return o; }
function meno(R, S) { const c = new C.Clipper(), o = new C.Paths(); c.StrictlySimple = true; c.AddPaths(R, C.PolyType.ptSubject, true); c.AddPaths(S, C.PolyType.ptClip, true); c.Execute(C.ClipType.ctDifference, o, 1, 1); return o; }
function sposta(R, d) { const c = new C.ClipperOffset(3), o = new C.Paths(); c.AddPaths(R, C.JoinType.jtMiter, C.EndType.etClosedPolygon); c.Execute(o, d * K); return o; }
const area = r => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return Math.abs(s / 2); };
function sistema(R, minimo) {
  return fuoriC(R).map(r => { const t = C.Clipper.CleanPolygon(r.map(([X, Y]) => ({ X, Y })), .8); return t.map(p => [p.X, p.Y]); })
    .filter(r => r.length >= 3 && area(r) >= minimo).sort((a, b) => area(b) - area(a));
}
// Un punto ben dentro il paese, per l'aiuto quando manca la capitale
function centro(R) {
  const g = R[0], xs = g.map(p => p[0]), ys = g.map(p => p[1]), [a, b, c, d] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  let m = -1, m1 = g[0];
  for (let i = 1; i < 30; i++) for (let j = 1; j < 30; j++) {
    const x = a + (c - a) * i / 30, y = b + (d - b) * j / 30; let dentro = false, dist = 1e9;
    for (const r of R) for (let k = 0, h = r.length - 1; k < r.length; h = k++) {
      const [x1, y1] = r[k], [x2, y2] = r[h];
      if ((y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) dentro = !dentro;
      const L = (x2 - x1) ** 2 + (y2 - y1) ** 2, t = L ? Math.max(0, Math.min(1, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / L)) : 0;
      dist = Math.min(dist, Math.hypot(x - x1 - t * (x2 - x1), y - y1 - t * (y2 - y1)));
    }
    if (dentro && dist > m) { m = dist; m1 = [x, y]; }
  }
  return m1;
}

/* ---------- lettura di un file ---------- */
export function leggiSvg(testo, id) {
  const guai = [], doc = new DOMParser({ onError: (l, m) => { if (l !== 'warning') throw new Error(`${id}.svg non è un SVG valido: ${m}`); } }).parseFromString(testo, 'image/svg+xml');
  const svg = doc.documentElement, css = stili(doc), at = (e, k) => e.getAttribute('data-' + k) || undefined;
  const gia = svg.getAttribute('data-unita') === String(U); // mappe del gioco: coordinate già pronte, si copiano esatte
  const paesi = new Map(), terra = [], vette = [], natura = {}, decori = [], laghi = [], vuoti = {};
  const visita = (e, saltato) => {
    if (e.nodeType !== 1 || saltato || ['defs', 'clipPath', 'mask', 'symbol', 'pattern', 'marker', 'text', 'metadata'].includes(e.nodeName)) return;
    if (proprieta(e, 'display', css) === 'none') return;
    if (!FORME.includes(e.nodeName)) { for (const f of Array.from(e.childNodes ?? [])) visita(f); return; }
    let q = e, nome = null, voce = e;
    for (; q?.getAttribute && q !== svg; q = q.parentNode) {
      if (q !== e && q.getAttribute('inkscape:groupmode') === 'layer' && !TERRA.test(nomeSuo(q) ?? '') && !RISERVATI.test(nomeSuo(q) ?? '')) break;
      if ((nome = nomeSuo(q))) { voce = q; break; }
    }
    if (nome && RISERVATI.test(nome)) return;
    const R = anelli(e); if (!R.length) return;
    // Solo per bellezza, nell'atlante: natura-giungla = clima di una zona vuota, decoro-cammello-1 = uno sprite dentro quel cerchio
    const abb = /^(natura|decoro|laghi|vuoto)-([a-z0-9]+)/.exec(e.getAttribute('id') ?? '');
    if (abb?.[1] === 'natura') { (natura[abb[2]] ??= []).push(...R); return; }
    if (abb?.[1] === 'vuoto') { (vuoti[abb[2]] ??= []).push(...R); return; }
    if (abb?.[1] === 'laghi') { laghi.push(...R); return; }
    if (abb) { const q = R[0], xs = q.map(p => p[0]), ys = q.map(p => p[1]), l = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; decori.push([abb[2], (l[0] + l[1]) / 2, (l[2] + l[3]) / 2, (l[1] - l[0]) / 2]); return; }
    const regola = eredita(e, 'fill-rule', css) === 'evenodd' ? 'evenodd' : 'nonzero';
    if (nome && TERRA.test(nome)) { terra.push({ R, regola }); return; }
    if (nome && MONTI.test(nome)) { vette.push({ R, regola }); return; }
    const c = eredita(e, 'fill', css);
    if (c === 'none' || c === 'transparent') return;
    if (!nome) { guai.push(`una forma (${e.getAttribute('id') || e.nodeName}) non ha un nome`); return; }
    if (!paesi.has(nome)) paesi.set(nome, { nome, voce, col: colore(c), pezzi: [] });
    const p = paesi.get(nome); p.col ??= colore(c); p.pezzi.push({ R, regola });
  };
  visita(svg);
  for (const p of paesi.values()) if (!p.col) guai.push(`"${p.nome}" non ha un colore pieno`);
  if (paesi.size < 5) guai.push(`servono almeno 5 paesi con un nome, ne ho trovati ${paesi.size}`);
  const info = { id, nome: at(svg, 'nome') ?? pulito(id.replaceAll('-', ' ')), en: at(svg, 'en'), frase: at(svg, 'frase'), fraseEn: at(svg, 'frase-en'), crediti: at(svg, 'crediti'), creditiEn: at(svg, 'crediti-en'), creditiBreve: at(svg, 'crediti-breve'), creditiBreveEn: at(svg, 'crediti-breve-en'), sagoma: at(svg, 'colori') === 'no' || undefined };
  for (const k of ['frase', 'fraseEn']) if (info[k]?.length > 75) guai.push(`la frase del menu supera i 75 caratteri (${info[k].length})`);
  if (info.nome.length > 24) guai.push('il nome della mappa supera i 24 caratteri');
  if (guai.length) throw new Error(`${id}.svg:\n  - ` + [...new Set(guai)].join('\n  - '));

  let porta = r => r; // da coordinate del file a cinquantesimi
  if (!gia) {
    let a = 1e99, b = 1e99, c = -1e99, d = -1e99;
    for (const { R } of [...terra, ...vette, ...[...paesi.values()].flatMap(p => p.pezzi)]) for (const r of R) for (const [x, y] of r) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
    const k = Math.min(340 / (c - a), 160 / (d - b)) * U; porta = r => r.map(([x, y]) => [(x - (a + c) / 2) * k, (y - (b + d) / 2) * k]);
  }
  const forma = pezzi => {
    if (gia) return pezzi.flatMap(p => p.R);
    return unione(pezzi.flatMap(p => unione(dentroC(p.R.map(porta)), p.regola === 'evenodd' ? 0 : 1)), 1);
  };
  // Se due forme si sovrappongono vale quello che si vede: chi sta sopra toglie spazio a chi sta sotto
  const tutti = [...paesi.values()], forme = tutti.map(p => forma(p.pezzi));
  if (!gia) for (let i = tutti.length - 1, sopra = []; i >= 0; i--) { const f = forme[i]; if (sopra.length) forme[i] = meno(f, sopra); sopra = unione([...sopra, ...f], 1); }
  const voci = tutti.map((p, i) => {
    const F = forme[i], R = gia ? F : sistema(F, 25), v = p.voce;
    if (!R.length) throw new Error(`${id}.svg: "${p.nome}" è troppo piccolo per essere disegnato`);
    const c = at(v, 'centro')?.split(',').map(Number) ?? centro(R).map(x => +(x / U).toFixed(2));
    const lon = at(v, 'lontano')?.split('|'), lontano = lon && { n: lon[0], en: lon[1], c: lon[2].split(',').map(Number) };
    return { F, o: { n: p.nome, lontano, en: at(v, 'en'), cap: at(v, 'capitale'), cen: at(v, 'capitale-en'), c, col: p.col, d: +(at(v, 'difficolta') ?? 1), z: at(v, 'zona') ?? 'M', p: R.map(codifica).filter(e => e.length >= 6) } };
  });
  let T = terra.flatMap(t => t.R), M = gia ? vette.flatMap(t => t.R) : [];
  // Montagne: dove c'è un paese vince il paese
  if (!gia && vette.length) M = sistema(meno(forma(vette), unione(forme.flat(), 1)), 25);
  if (!gia) { // terra = quella disegnata più tutti i paesi, chiudendo le fessure lungo i confini
    const tutto = [...(terra.length ? forma(terra) : []), ...(vette.length ? forma(vette) : []), ...voci.flatMap(v => v.F)];
    T = sistema(sposta(sposta(unione(tutto, 1), 4), -4), 25);
  }
  const codici = R => R.map(codifica).filter(e => e.length >= 6);
  const nat = Object.fromEntries(Object.entries(natura).map(([z, R]) => [z, codici(R.map(porta))]));
  const dec = decori.map(([n, x, y, r]) => { const [[a, b], [c]] = porta([[x, y], [x + r, y]]); return [n, a, b, c - a].map(v => typeof v === 'string' ? v : +(v / U).toFixed(2)); }).sort((a, b) => b[3] - a[3]);
  const acque = laghi.length ? { laghi: codici(laghi.map(porta)) } : undefined;
  const vuo = Object.fromEntries(Object.entries(vuoti).map(([z, R]) => [z, codici(R.map(porta))]));
  return { info, acque, ...(Object.keys(vuo).length && { vuoti: vuo }), monti: codici(M), ...(Object.keys(nat).length && { natura: nat }), ...(dec.length && { decori: dec }), land: T.map(codifica).filter(e => e.length >= 6), paesi: voci.map(v => v.o) };
}

// Le partite salvate ricordano la posizione dei paesi: rinominare e aggiungere in fondo si può, spostare o togliere no
export function controllaOrdine(id, prima, dopo) {
  const guai = [];
  prima.forEach((n, i) => {
    if (dopo[i] === n) return;
    const j = dopo.indexOf(n);
    if (j >= 0) guai.push(`"${n}" era al posto ${i + 1} e ora è al ${j + 1}`);
    else if (i >= dopo.length || prima.includes(dopo[i])) guai.push(`"${n}" (posto ${i + 1}) non c'è più`);
  });
  if (guai.length) throw new Error(`${id}.svg: l'ordine dei paesi è cambiato e le partite salvate non tornerebbero.\n  - ${guai.slice(0, 5).join('\n  - ')}${guai.length > 5 ? `\n  - e altri ${guai.length - 5}` : ''}\nRimetti l'ordine di prima e lascia i paesi nuovi in fondo.`);
}
const nomi = (f, tieni = () => true) => existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')).filter(r => r.n && tieni(r)).map(r => r.n) : [];

const righe = r => '[\n' + r.map(o => JSON.stringify(o)).join(',\n') + '\n]\n';
export function converti(dir = 'mappe', www = 'www', dico = console.log) {
  const m = {}, elenco = [];
  for (const f of readdirSync(dir).filter(f => f.endsWith('.svg')).sort()) {
    const id = f.slice(0, -4); if (!/^[a-z0-9-]{1,30}$/.test(id)) throw new Error(`${f}: nel nome del file usa solo minuscole, numeri e trattini`);
    m[id] = leggiSvg(readFileSync(`${dir}/${f}`, 'utf8'), id);
  }
  const base = m['1444'], oggi = m.oggi; if (!base || !oggi) throw new Error('Mancano mappe/1444.svg o mappe/oggi.svg');
  controllaOrdine('1444', nomi(www + '/map.json', r => !r.o), base.paesi.map(p => p.n));
  controllaOrdine('oggi', nomi(www + '/map.json', r => r.o), oggi.paesi.map(p => p.n));
  for (const id in m) if (id !== '1444' && id !== 'oggi') controllaOrdine(id, nomi(`${www}/mappe/${id}.json`), m[id].paesi.map(p => p.n));
  writeFileSync(www + '/map.json', righe([...base.land.map(l => ({ land: [l] })), ...base.paesi, ...oggi.paesi.map(p => ({ o: 1, ...p }))]));
  writeFileSync(www + '/acque.json', JSON.stringify({ ...oggi.acque, decori: oggi.decori }) + '\n'); // solo da vedere: al server non serve
  dico(`map.json: 1444 (${base.paesi.length} paesi), oggi (${oggi.paesi.length})`);
  if (!existsSync(www + '/mappe')) mkdirSync(www + '/mappe');
  for (const [id, { info, acque, vuoti, monti, natura, decori, land, paesi }] of Object.entries(m)) if (id !== '1444' && id !== 'oggi') {
    writeFileSync(`${www}/mappe/${id}.json`, righe([{ mappa: info, ...(monti.length && { monti }), natura, decori, acque, vuoti }, ...land.map(l => ({ land: [l] })), ...paesi])); elenco.push(info); dico(`mappe/${id}.json: ${info.nome} (${paesi.length} paesi)`);
  }
  writeFileSync(www + '/mappe/elenco.json', righe(elenco).replace('[\n\n]', '[]'));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { converti(); } catch (e) { console.error(e.message); process.exit(1); }
}
