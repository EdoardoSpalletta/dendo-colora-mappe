// Calcolo dei punti. Lo STESSO file gira nel gioco e sul server
// (supabase/functions/partita): dopo una modifica lancia "npm run sincronizza".
const U = 50; // le coordinate in map.json sono intere, in cinquantesimi di grado

// Anello codificato a differenze -> punti chiusi + riquadro
export function ring(e) {
  const p = new Float32Array(e.length + 2), b = [1e9, 1e9, -1e9, -1e9];
  for (let i = 0, x = 0, y = 0; i < e.length; i += 2) {
    x += e[i]; y += e[i + 1];
    const X = p[i] = x / U, Y = p[i + 1] = y / U;
    b[0] = Math.min(b[0], X); b[1] = Math.min(b[1], Y); b[2] = Math.max(b[2], X); b[3] = Math.max(b[3], Y);
  }
  p[e.length] = p[0]; p[e.length + 1] = p[1];
  return { p, b };
}

export function leggiMappa(righe) {
  const land = [], monti = [], paesi = [], oggi = []; let info = null, vuoti = []; // paesi: 1444 (o la mappa aggiunta), oggi: confini attuali
  for (const o of righe) {
    if (o.mappa) { info = { ...o.mappa, natura: o.natura, decori: o.decori, acque: o.acque }; monti.push(...(o.monti ?? []).map(ring)); vuoti = Object.entries(o.vuoti ?? {}).map(([z, R]) => [z, R.map(ring)]); continue; }
    if (o.land) { land.push(...o.land.map(ring)); continue; }
    const r = o.p.map(ring), b = [...r[0].b];
    for (const q of r) { b[0] = Math.min(b[0], q.b[0]); b[1] = Math.min(b[1], q.b[1]); b[2] = Math.max(b[2], q.b[2]); b[3] = Math.max(b[3], q.b[3]); }
    (o.o ? oggi : paesi).push({ ...o, r, b });
  }
  // Montagne e altre terre invalicabili sono buchi nella terra che conta: colorarle non dà e non toglie punti
  return { land: [...land, ...monti, ...vuoti.flatMap(v => v[1])], coste: land, monti, vuoti, paesi, oggi, info };
}

// Riempie anelli su una griglia (pari-dispari: i mari interni restano buchi)
function raster(rr, buf, w, h, v) {
  const k = v.k, ox = w / 2 - v.x * k, oy = h / 2 - v.y * k, rows = [];
  for (const { p, b } of rr) {
    if (b[3] * k + oy < 0 || b[1] * k + oy > h || b[0] * k + ox > w || b[2] * k + ox < 0) continue;
    let x0 = p[0] * k + ox, y0 = p[1] * k + oy;
    for (let i = 2; i < p.length; i += 2) {
      const x1 = p[i] * k + ox, y1 = p[i + 1] * k + oy;
      const a = Math.max(0, Math.ceil(Math.min(y0, y1) - .5)), z = Math.min(h, Math.ceil(Math.max(y0, y1) - .5)), m = (x1 - x0) / (y1 - y0);
      for (let y = a; y < z; y++) (rows[y] ||= []).push(x0 + (y + .5 - y0) * m);
      x0 = x1; y0 = y1;
    }
  }
  rows.forEach((q, y) => {
    q.sort((a, b) => a - b);
    for (let i = 0; i + 1 < q.length; i += 2) riga(buf, w, y, q[i], q[i + 1], 1);
  });
}
function riga(buf, w, y, x0, x1, val) {
  const a = Math.max(0, Math.ceil(x0 - .5)), z = Math.min(w, Math.ceil(x1 - .5));
  if (a < z) buf.fill(val, y * w + a, y * w + z);
}

// Contorno riempito (regola "nonzero", come il canvas)
function lazo(p, buf, w, h, v) {
  const k = v.k, ox = w / 2 - v.x * k, oy = h / 2 - v.y * k, rows = [], n = p.length;
  for (let i = 0; i < n; i += 2) {
    const x0 = p[i] * k + ox, y0 = p[i + 1] * k + oy, x1 = p[(i + 2) % n] * k + ox, y1 = p[(i + 3) % n] * k + oy, s = y1 > y0 ? 1 : -1;
    const a = Math.max(0, Math.ceil(Math.min(y0, y1) - .5)), z = Math.min(h, Math.ceil(Math.max(y0, y1) - .5)), m = (x1 - x0) / (y1 - y0);
    for (let y = a; y < z; y++) (rows[y] ||= []).push([x0 + (y + .5 - y0) * m, s]);
  }
  rows.forEach((q, y) => {
    q.sort((a, b) => a[0] - b[0]);
    for (let i = 0, giri = 0; i + 1 < q.length; i++) { giri += q[i][1]; if (giri) riga(buf, w, y, q[i][0], q[i + 1][0], 1); }
  });
}

// Pennellata: ogni tratto è una capsula (convessa), quindi una sola striscia per riga
function pennello(p, r, buf, w, h, v, val) {
  const k = v.k, ox = w / 2 - v.x * k, oy = h / 2 - v.y * k, R = Math.max(r * k, .5);
  for (let i = 0; i === 0 || i + 3 < p.length; i += 2) {
    const j = i + 3 < p.length ? i + 2 : i;
    const xa = p[i] * k + ox, ya = p[i + 1] * k + oy, xb = p[j] * k + ox, yb = p[j + 1] * k + oy;
    const L = Math.hypot(xb - xa, yb - ya) || 1, nx = -(yb - ya) / L * R, ny = (xb - xa) / L * R;
    const q = [xa + nx, ya + ny, xb + nx, yb + ny, xb - nx, yb - ny, xa - nx, ya - ny];
    for (let y = Math.max(0, Math.ceil(Math.min(ya, yb) - R - .5)), z = Math.min(h - 1, Math.floor(Math.max(ya, yb) + R)); y <= z; y++) {
      const c = y + .5; let m = 1e9, M = -1e9;
      for (const [x, t] of [[xa, ya], [xb, yb]]) { const d = R * R - (c - t) ** 2; if (d > 0) { const s = Math.sqrt(d); m = Math.min(m, x - s); M = Math.max(M, x + s); } }
      for (let e = 0; e < 8; e += 2) { const y0 = q[e + 1], y1 = q[(e + 3) % 8]; if ((y0 <= c) !== (y1 <= c)) { const x = q[e] + (c - y0) * (q[(e + 2) % 8] - q[e]) / (y1 - y0); m = Math.min(m, x); M = Math.max(M, x); } }
      if (m < M) riga(buf, w, y, m, M, val);
    }
  }
}

const un = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function lab(c) {
  const [r, g, b] = c.map(v => (v /= 255) > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92), f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const x = f((.4124 * r + .3576 * g + .1805 * b) / .9505), y = f(.2126 * r + .7152 * g + .0722 * b), z = f((.0193 * r + .1192 * g + .9505 * b) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
export function vicino(a, b) {
  const p = lab(un(a)), q = lab(un(b));
  return Math.max(0, Math.min(1, 1 - (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) - 4) / 60));
}

// tratti: [{t:'b'|'l'|'e', r, p:[x,y,...]}] in coordinate mappa
export function calcola(land, paese, tratti, colore, aiuto, soloSagoma = false) {
  const b = [...paese.b];
  for (const s of tratti) if (s.t !== 'e') for (let i = 0; i < s.p.length; i += 2) {
    const r = s.r || 0;
    b[0] = Math.min(b[0], s.p[i] - r); b[1] = Math.min(b[1], s.p[i + 1] - r); b[2] = Math.max(b[2], s.p[i] + r); b[3] = Math.max(b[3], s.p[i + 1] + r);
  }
  const lw = b[2] - b[0] + .4, lh = b[3] - b[1] + .4;
  const k = Math.min(300 / Math.max(paese.b[2] - paese.b[0], paese.b[3] - paese.b[1]), 1000 / Math.max(lw, lh));
  const v = { k, x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 }, w = Math.ceil(lw * k), h = Math.ceil(lh * k);
  const T = new Uint8Array(w * h), L = new Uint8Array(w * h), P = new Uint8Array(w * h);
  raster(paese.r, T, w, h, v); raster(land, L, w, h, v);
  for (const s of tratti) s.t === 'l' ? lazo(s.p, P, w, h, v) : pennello(s.p, s.r, P, w, h, v, s.t === 'e' ? 0 : 1);
  let a = 0, u = 0, dipinti = 0, area = 0;
  for (let i = 0; i < T.length; i++) if (L[i]) { if (P[i]) dipinti++; if (T[i]) area++; if (T[i] & P[i]) a++; if (T[i] | P[i]) u++; }
  const iou = u ? a / u : 0, col = vicino(colore, paese.col);
  // Un pezzo lontano (la Guyana per la Francia) vale il 5%: basta coprirne buona parte per averlo tutto
  let resta = 1;
  if (paese.lontano) {
    const [x, y] = paese.lontano.c, G = new Uint8Array(w * h); let t = 0, f = 0;
    raster(paese.r.filter(r => x > r.b[0] && x < r.b[2] && y > r.b[1] && y < r.b[3]), G, w, h, v);
    for (let i = 0; i < G.length; i++) if (G[i] & L[i]) { t++; f += P[i]; }
    resta = t ? Math.min(1, f / t / .6) : 1;
  }
  // Con i paesi di oggi il colore non conta: la sagoma vale tutti i 1000 punti
  const ps = Math.round((soloSagoma ? 1000 : 600) * Math.min(1, iou / .92) * (.95 + .05 * resta)), pc = soloSagoma ? 0 : Math.round(400 * col * Math.min(1, iou / .2));
  return { ps, pc, tot: Math.max(0, ps + pc - (aiuto ? 100 : 0)), iou, col, dipinti, area, b, ...(resta < .5 && { manca: paese.lontano }) };
}

// Alleggerisce un tratto: toglie i punti che non cambiano la forma (Douglas-Peucker)
export function semplifica(p, tol) {
  const n = p.length / 2, tieni = new Uint8Array(n), pila = [[0, n - 1]];
  tieni[0] = tieni[n - 1] = 1;
  while (pila.length) {
    const [a, z] = pila.pop(); let max = tol, m = 0;
    const ax = p[2 * a], ay = p[2 * a + 1], dx = p[2 * z] - ax, dy = p[2 * z + 1] - ay, l2 = dx * dx + dy * dy;
    for (let i = a + 1; i < z; i++) {
      const ex = p[2 * i] - ax, ey = p[2 * i + 1] - ay, t = l2 ? Math.max(0, Math.min(1, (ex * dx + ey * dy) / l2)) : 0;
      const d = Math.hypot(ex - t * dx, ey - t * dy);
      if (d > max) { max = d; m = i; }
    }
    if (m) { tieni[m] = 1; pila.push([a, m], [m, z]); }
  }
  return p.filter((_, i) => tieni[i >> 1]).map(x => Math.round(x * 1000) / 1000);
}

// La sfida del giorno: dal giorno del cambio usa la mappa nuova; quelle di prima restano sulla vecchia
export const SFIDA_DAL = '2026-12-28', mappaSfida = giorno => String(giorno).slice(0, 10) >= SFIDA_DAL ? 'mondo-1444' : '1444';

// Quanti paesi facili, medi e difficili escono in una partita: 5 in tutto, in quest'ordine
export const mix = tipo => ['E', 'OE', 'X:europa-1444'].includes(tipo) ? [1, 2, 2] : [2, 2, 1];
export function scegli(paesi, tipo, caso = Math.random) {
  const out = [], soloE = tipo === 'E' || tipo === 'OE', q = mix(tipo);
  for (const d of [1, 2, 3]) {
    const a = paesi.map((_, i) => i).filter(i => paesi[i].d === d && (!soloE || paesi[i].z === 'E'));
    for (let j = 0; j < q[d - 1] && a.length; j++) out.push(a.splice(Math.floor(caso() * a.length), 1)[0]);
  }
  // Mappe senza abbastanza paesi di una difficoltà: si completa con gli altri
  const altri = paesi.map((_, i) => i).filter(i => !out.includes(i) && (!soloE || paesi[i].z === 'E'));
  while (out.length < 5 && altri.length) out.push(altri.splice(Math.floor(caso() * altri.length), 1)[0]);
  return out;
}
