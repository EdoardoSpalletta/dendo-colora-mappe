// Tutto quello che parla con Supabase. Gli errori escono come Error('codice').
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
export const attivo = !!(SUPABASE_URL && SUPABASE_KEY && globalThis.supabase);
const sb = attivo ? globalThis.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;
export const appUrl = `${SUPABASE_URL}/storage/v1/object/public/app`;
export const io = { id: null, nick: null, email: null };

const codice = e => {
  const c = e?.code, m = e?.message ?? '';
  if (c === 'email_exists') return 'email_usata';
  if (c === 'over_email_send_rate_limit') return 'troppe_email';
  if (c === 'email_address_not_authorized') return 'email_non_autorizzata';
  if (c === 'otp_expired') return 'codice_sbagliato';
  if (c === 'otp_disabled' || c === 'user_not_found') return 'email_sconosciuta';
  return /^[a-z_]+$/.test(m) ? m : 'rete';
};
const ok = ({ data, error }) => { if (error) throw new Error(codice(error)); return data; };

async function leggi() {
  const { session } = ok(await sb.auth.getSession());
  io.id = session?.user.id ?? null; io.email = session?.user.email || null;
  io.nick = io.id ? ok(await sb.from('profili').select('nick').eq('utente', io.id).maybeSingle())?.nick ?? null : null;
}
export const avvia = () => leggi();
async function chiama(body) {
  const { data, error } = await sb.functions.invoke('partita', { body });
  if (error) throw new Error('rete');
  if (data.errore) throw new Error(data.errore);
  return data;
}
// L'ospite nasce alla prima partita o al primo nickname: così il nome si può scegliere anche alla fine
const ospite = async () => { if (!io.id) { ok(await sb.auth.signInAnonymously()); await leggi(); } };
export async function impostaNick(nick) {
  await ospite();
  return io.nick = ok(await sb.rpc('imposta_nick', { p_nick: nick }));
}
export const inizia = async tipo => { await ospite(); return chiama({ azione: 'inizia', tipo, mappe: 1 }); };
// I paesi della sfida di oggi, per chi l'ha già finita: servono per rigiocarla senza punteggio
export const paesiSfida = async () => ok(await sb.from('partite').select('paesi,giorno').eq('tipo', 'G').not('fine', 'is', null).order('giorno', { ascending: false }).limit(1).maybeSingle());
export const turno = (id, n, tratti, colore, aiuto) => chiama({ azione: 'turno', id, n, tratti, colore, aiuto });
export const classifica = async tipo => ok(await sb.rpc('classifica', { p_tipo: tipo }));
export const mieiNumeri = async () => ok(await sb.rpc('miei_numeri'));
// Email: "collega" aggiunge l'email all'ospite, "accedi" entra in un account che c'è già
export async function mandaCodice(email, accedi) {
  ok(accedi ? await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false } }) : await sb.auth.updateUser({ email }));
}
export async function confermaCodice(email, token, accedi) {
  ok(await sb.auth.verifyOtp({ email, token, type: accedi ? 'email' : 'email_change' })); await leggi();
}
export async function esci() { await sb.auth.signOut({ scope: 'local' }); await leggi(); }
export async function elimina() { await chiama({ azione: 'elimina' }); await esci(); }
