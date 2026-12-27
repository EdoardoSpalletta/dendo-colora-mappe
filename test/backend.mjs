// Database vero (Postgres in memoria) con le parti di Supabase che servono
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
export async function apri() {
  const pg = new PGlite();
  await pg.exec(`create schema auth; create table auth.users(id uuid primary key default gen_random_uuid(), email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true),'')::uuid $$;
    create schema storage; create table storage.buckets(id text primary key, name text, public boolean); create role anon; create role authenticated; create role service_role bypassrls;
    grant usage on schema auth, public to anon, authenticated, service_role; grant execute on function auth.uid() to anon, authenticated;`);
  for (const f of readdirSync('supabase/migrations').sort()) await pg.exec(readFileSync('supabase/migrations/' + f, 'utf8'));
  const come = (uid, sql, par = [], ruolo = uid ? 'authenticated' : 'anon') => pg.transaction(async t => {
    await t.query("select set_config('app.uid',$1,true)", [uid ?? '']); await t.exec('set local role ' + ruolo);
    return (await t.query(sql, par)).rows;
  });
  const S = (sql, par) => come(null, sql, par, 'service_role');
  const db = {
    oggi: async () => (await S('select public.oggi()::text as g'))[0].g,
    partitaDelGiorno: async (u, g) => (await S("select * from partite where utente=$1 and tipo='G' and giorno=$2", [u, g]))[0] ?? null,
    sfida: async (g, p) => { await S('insert into sfide values($1,$2) on conflict do nothing', [g, p]); return (await S('select paesi from sfide where giorno=$1', [g]))[0].paesi; },
    partiteUltimaOra: async u => Number((await S("select count(*) c from partite where utente=$1 and inizio>now()-interval '1 hour'", [u]))[0].c),
    nuova: async r => (await S('insert into partite(utente,tipo,giorno,paesi) values($1,$2,$3,$4) returning *', [r.utente, r.tipo, r.giorno ?? null, r.paesi]))[0],
    trova: async (id, u) => (await S('select * from partite where id=$1 and utente=$2', [id, u]))[0] ?? null,
    aggiorna: async (id, f, r) => (await S('update partite set turni=$3,fatti=$4,punti=$5,fine=$6 where id=$1 and fatti=$2 and fine is null returning id', [id, f, JSON.stringify(r.turni), r.fatti, r.punti, r.fine ?? null])).length === 1,
    eliminaUtente: u => pg.query('delete from auth.users where id=$1', [u]),
  };
  const utente = async () => (await pg.query('insert into auth.users default values returning id')).rows[0].id;
  return { pg, come, db, utente };
}
