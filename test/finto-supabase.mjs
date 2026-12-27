// Finto Supabase per provare il gioco in locale senza account: node test/finto-supabase.mjs
// Usa lo stesso SQL e la stessa logica del server vero. Il codice email è sempre 123456.
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { apri } from './backend.mjs';
import { Errore, gestisci } from '../supabase/functions/partita/logica.js';
import { leggiMappa } from '../www/punti.js';
const WWW = process.env.WWW || 'www', leggi = f => leggiMappa(JSON.parse(readFileSync(`${WWW}/${f}`, 'utf8')));
const mappa = { ...leggi('map.json'), extra: async id => { try { return leggi(`mappe/${id}.json`); } catch { return null; } } }, { come, db, utente, pg } = await apri();
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const profilo = async id => { const u = (await pg.query('select * from auth.users where id=$1', [id])).rows[0]; return u && { id, aud: 'authenticated', role: 'authenticated', email: u.email ?? '', is_anonymous: !u.email, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() }; };
const sessione = async id => ({ access_token: `${b64({ alg: 'HS256' })}.${b64({ sub: id, exp: 9999999999 })}.x`, token_type: 'bearer', expires_in: 1e8, expires_at: 9999999999, refresh_token: id, user: await profilo(id) });
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png' };
const PORTA = +process.env.PORTA || 3000;
http.createServer(async (q, r) => {
  const url = new URL(q.url, 'http://x'), P = url.pathname, dai = (x, s = 200) => { r.writeHead(s, { 'content-type': 'application/json' }); r.end(JSON.stringify(x)); };
  let testo = ''; for await (const c of q) testo += c;
  const uid = (() => { try { return JSON.parse(Buffer.from(q.headers.authorization.split('.')[1], 'base64url')).sub; } catch { return null; } })(), c = testo ? JSON.parse(testo) : {};
  try {
    if (P === '/config.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(`export const SUPABASE_URL=location.origin;export const SUPABASE_KEY='finta';`); }
    if (P === '/auth/v1/signup') return dai(await sessione(await utente()));
    if (P === '/auth/v1/user') { if (q.method === 'PUT') globalThis.attesa = { uid, email: c.email }; return dai(await profilo(uid)); }
    if (P === '/auth/v1/otp') return dai({});
    if (P === '/auth/v1/verify') {
      if (c.token !== '123456') return dai({ code: 'otp_expired', error_code: 'otp_expired', msg: 'x' }, 403);
      if (c.type === 'email_change') { await pg.query('update auth.users set email=$2 where id=$1', [attesa.uid, attesa.email]); return dai(await sessione(attesa.uid)); }
      return dai(await sessione((await pg.query('select id from auth.users where email=$1', [c.email])).rows[0].id));
    }
    if (P === '/auth/v1/logout') return dai({});
    if (P === '/rest/v1/partite') return dai(await come(uid, "select paesi from partite where tipo='G' and fine is not null order by giorno desc limit 1"));
    if (P === '/rest/v1/profili') return dai(await come(uid, 'select nick from profili'));
    if (P === '/rest/v1/rpc/imposta_nick') return dai((await come(uid, 'select imposta_nick($1) n', [c.p_nick]))[0].n);
    if (P === '/rest/v1/rpc/classifica') return dai(await come(uid, 'select * from classifica($1)', [c.p_tipo]));
    if (P === '/functions/v1/partita') return dai(await gestisci(c, uid, db, mappa));
    const f = P === '/' ? '/index.html' : P; r.writeHead(200, { 'content-type': TIPI[extname(f)] ?? 'text/plain' }); r.end(readFileSync(WWW + f));
  } catch (e) { e instanceof Errore ? dai({ errore: e.message }) : dai({ message: e.message, code: 'P0001' }, e.code === 'ENOENT' ? 404 : 400); }
}).listen(PORTA, () => console.log('http://localhost:' + PORTA));
