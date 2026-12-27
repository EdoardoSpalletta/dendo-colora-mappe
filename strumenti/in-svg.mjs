// Il contrario di mappe.mjs per le due mappe del gioco: node strumenti/in-svg.mjs map.json
import { readFileSync, writeFileSync } from 'node:fs';
const righe = JSON.parse(readFileSync(process.argv[2] ?? 'www/map.json', 'utf8')), x = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const d = R => R.map(e => `M${e[0]} ${e[1]}l${e.slice(2).join(' ').replaceAll(' -', '-')}z`).join('');
const terra = righe.flatMap(r => r.land ?? []);
for (const [id, nome, en, sel] of [['1444', '1444', '1444', r => r.n && !r.o], ['oggi', 'Oggi', 'Today', r => r.o]]) {
  const usati = new Set(), slug = n => { let s = n.normalize('NFD').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase(); while (usati.has(s) || /^\d/.test(s)) s = 'p-' + s; usati.add(s); return s; };
  const P = righe.filter(sel).map(r => `<path id="${slug(r.n)}" inkscape:label="${x(r.n)}"${r.en ? ` data-en="${x(r.en)}"` : ''} data-capitale="${x(r.cap)}"${r.cen ? ` data-capitale-en="${x(r.cen)}"` : ''} data-centro="${r.c}" data-difficolta="${r.d}" data-zona="${r.z}" fill="${r.col}" d="${d(r.p)}"/>`);
  writeFileSync(`mappe/${id}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="-9000 -5700 18000 9200" data-unita="50" data-nome="${nome}" data-en="${en}" fill-rule="evenodd" stroke="#0f2b38" stroke-width="4">
<rect id="mare" x="-9000" y="-5700" width="18000" height="9200" fill="#1c7fa0" stroke="none"/>
<path id="terra" fill="#fbf8e6" d="${d(terra)}"/>
${P.join('\n')}
</svg>
`);
}
