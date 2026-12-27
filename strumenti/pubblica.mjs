// Carica su Supabase Storage la mappa del server, l'APK e l'aggiornamento per i telefoni.
// Lo lancia GitHub. Uso: node strumenti/pubblica.mjs mappa | app aggiornamento.zip app.apk
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL } from '../www/config.js';
import { VERSIONE, BUILD, NATIVA } from '../www/versione.js';

const chiave = process.env.SUPABASE_SECRET_KEY;
if (!chiave) throw new Error('Manca SUPABASE_SECRET_KEY');
const sb = createClient(process.env.SUPABASE_URL || SUPABASE_URL, chiave, { auth: { persistSession: false } });
// Supabase ogni tanto risponde con un errore passeggero (5xx, rete): si riprova fino a 5 volte
const PAUSA = Number(process.env.PAUSA ?? 5000);
const riprova = async (cosa, fn) => {
  for (let n = 1; ; n++) {
    const { data, error } = await fn().catch(error => ({ error }));
    if (!error) return data;
    const stato = Number(error.status ?? error.statusCode) || 0;
    if (n === 5 || (stato && stato < 500 && stato !== 429)) throw error;
    console.log(`${cosa}: errore ${stato || error.message}, riprovo (${n} di 4)`);
    await new Promise(r => setTimeout(r, PAUSA * n));
  }
};
const carica = async (bucket, nome, dati, contentType, cacheControl = '0') => {
  await riprova(`${bucket}/${nome}`, () => sb.storage.from(bucket).upload(nome, dati, { upsert: true, contentType, cacheControl }));
  console.log(`${bucket}/${nome}: ${dati.length} byte`);
};
const [cosa, zip, apk] = process.argv.slice(2);
if (cosa === 'mappa') {
  await carica('dati', 'map.json', readFileSync('www/map.json'), 'application/json');
  for (const f of readdirSync('www/mappe')) if (f !== 'elenco.json') await carica('dati', 'mappe/' + f, readFileSync('www/mappe/' + f), 'application/json');
}
else if (cosa === 'app') {
  if (!BUILD) throw new Error('Manca il numero di build');
  const dati = readFileSync(zip), www = `www-${BUILD}.zip`;
  await carica('app', www, dati, 'application/zip', '31536000');
  await carica('app', 'dendo.apk', readFileSync(apk), 'application/vnd.android.package-archive');
  // Per ultimo: da qui in poi i telefoni vedono la novità
  await carica('app', 'versione.json', Buffer.from(JSON.stringify({ build: Number(BUILD), versione: `${VERSIONE}.${BUILD}`, nativa: NATIVA, www, sha256: createHash('sha256').update(dati).digest('hex') })), 'application/json');
  const { data } = await sb.storage.from('app').list();
  const vecchi = (data ?? []).map(f => f.name).filter(n => /^www-\d+\.zip$/.test(n)).sort((a, b) => parseInt(b.slice(4)) - parseInt(a.slice(4))).slice(3);
  if (vecchi.length) await sb.storage.from('app').remove(vecchi);
} else throw new Error('Uso: pubblica.mjs mappa | app zip apk');
