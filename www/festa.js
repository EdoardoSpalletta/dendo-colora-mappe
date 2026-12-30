// Capodanno: dal 30 dicembre al 6 gennaio (compresi) Dendo ha cappellino e trombetta, ogni anno. Conta la data del dispositivo
export const inFesta = (d = new Date()) => d.getMonth() === 11 ? d.getDate() >= 30 : d.getMonth() === 0 && d.getDate() <= 6;
// L'anno scritto nel menu: dal 30 dicembre è già quello nuovo
export const annoCorrente = (d = new Date()) => d.getFullYear() + (d.getMonth() === 11 && d.getDate() >= 30);

const ROSSO = [229, 61, 36], GIALLO = [255, 207, 63], BLU = [47, 116, 200], BIANCO = [255, 248, 232], SCURO = [43, 22, 32];
// cappello: [x, y del centro della base, mezza base, altezza, inclinazione]; tromba: [x, y dell'imboccatura, x, y della campana, mezza campana]; su = righe da aggiungere sopra
const POSTI = {
  g: { su: 24, cap: [50.5, 9, 13, 27, .14], tromba: [55, 48.5, 80, 55, 6] },
  gE: { su: 15, cap: [50.5, 20, 16, 30, .1], tromba: [55, 66.5, 80, 73, 6] },
  s: { su: 9, cap: [18.5, 5, 5.5, 11, .1], tromba: [21, 17.5, 30, 20, 2.2] },
  sE: { su: 5, cap: [18.5, 7, 6, 11, .08], tromba: [21, 25.5, 30, 28, 2.2] },
};
export function vesti(nome, img) {
  const E = nome.endsWith('E'), P = POSTI[(nome[0] === 's' ? 's' : 'g') + (E ? 'E' : '')], W = img.width, H = img.height + P.su, out = new ImageData(W, H), piccolo = nome[0] === 's';
  out.data.set(img.data, P.su * W * 4);
  const metti = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) out.data.set([...c, 255], (y * W + x) * 4); };
  // Prima il contorno scuro, poi i colori: lo stesso tratto del resto dello sprite
  const dipingi = tinta => {
    const M = new Map; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = tinta(x + .5, y + .5 - P.su); if (c) M.set(y * W + x, c); }
    for (const i of M.keys()) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], ...(piccolo ? [] : [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, 1], [1, -1], [-1, -1]])]) { const x = i % W + a, y = (i / W | 0) + b; if (x >= 0 && x < W && !M.has(y * W + x)) metti(x, y, SCURO); }
    for (const [i, c] of M) metti(i % W, i / W | 0, c);
  };
  const [tx, ty, cx, cy, mc] = P.tromba, L = Math.hypot(cx - tx, cy - ty), ux = (cx - tx) / L, uy = (cy - ty) / L, passo = piccolo ? 3 : 5;
  dipingi((x, y) => {
    const a = (x - tx) * ux + (y - ty) * uy, b = Math.abs(-(x - tx) * uy + (y - ty) * ux); if (a < 0 || a > L) return null;
    const m = (piccolo ? .7 : 1.4) + (mc - 1.4) * (a / L) ** 2; if (b > m) return null;
    return a > L - (piccolo ? 1.2 : 2.5) ? BIANCO : [GIALLO, ROSSO, BLU][Math.floor(a / passo) % 3];
  });
  const [bx, by, mb, alt, inc] = P.cap, s = Math.sin(inc), c = Math.cos(inc);
  dipingi((x, y) => {
    const u = (x - bx) * c + (y - by) * s, v = (x - bx) * s - (y - by) * c, r = piccolo ? 1.6 : 3.6; // v = altezza sopra la base
    if (Math.hypot(u, v - alt) < r) return v > alt + r * .2 && u < 0 ? BIANCO : GIALLO;
    const base = -(1 - (u / mb) ** 2) * mb * .22; if (v < base || v > alt || Math.abs(u) > mb * (1 - Math.max(0, v) / alt)) return null;
    const k = Math.floor((v + u * .55 + 40) / (piccolo ? 2.4 : 5)) % 3, t = [ROSSO, BIANCO, BLU][k];
    return u > mb * (1 - Math.max(0, v) / alt) * .45 ? t.map(q => q * .82 | 0) : t;
  });
  return out;
}
