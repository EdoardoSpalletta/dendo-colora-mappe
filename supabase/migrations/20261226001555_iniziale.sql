-- Dendo colora mappe: profili, partite, sfida del giorno, classifica.
-- Il client non scrive mai i punteggi: li scrive solo la funzione "partita".

create table public.profili (
  utente     uuid primary key references auth.users (id) on delete cascade,
  nick       text not null check (nick ~ '^[[:alnum:]_ -]{3,16}$'),
  chiave     text generated always as (lower(nick)) stored unique,
  creato_il  timestamptz not null default now()
);

create table public.sfide (
  giorno  date primary key,
  paesi   int[] not null check (cardinality(paesi) = 5)
);

create table public.partite (
  id      uuid primary key default gen_random_uuid(),
  utente  uuid not null references auth.users (id) on delete cascade,
  tipo    text not null check (tipo in ('E', 'M', 'G')),   -- Europa, Mondo, Giorno
  giorno  date references public.sfide (giorno),
  paesi   int[] not null check (cardinality(paesi) = 5),
  fatti   int not null default 0 check (fatti between 0 and 5),
  turni   jsonb not null default '[]',
  punti   int not null default 0 check (punti between 0 and 5000),
  inizio  timestamptz not null default now(),
  fine    timestamptz,
  check ((tipo = 'G') = (giorno is not null))
);
-- Un solo tentativo al giorno per persona
create unique index partite_una_al_giorno on public.partite (utente, giorno) where tipo = 'G';
create index partite_classifica on public.partite (tipo, giorno, punti desc) where fine is not null;
create index partite_utente on public.partite (utente, inizio desc);

-- Pezzi di parola non ammessi nei nickname: aggiungi qui i tuoi
create table public.parole_vietate (parola text primary key);
insert into public.parole_vietate values
  ('admin'), ('moderator'), ('supabase'), ('cazz'), ('merd'), ('stronz'), ('puttan'), ('fuck'), ('shit'), ('bitch');

alter table public.profili        enable row level security;
alter table public.sfide          enable row level security;
alter table public.partite        enable row level security;
alter table public.parole_vietate enable row level security;

revoke all on public.profili, public.sfide, public.partite, public.parole_vietate from anon, authenticated;
grant select on public.profili, public.partite to authenticated;
grant select, insert, update, delete on public.profili, public.sfide, public.partite, public.parole_vietate to service_role;

create policy "leggo il mio profilo" on public.profili for select to authenticated using (utente = (select auth.uid()));
create policy "leggo le mie partite" on public.partite for select to authenticated using (utente = (select auth.uid()));

-- Imposta o cambia il nickname
create function public.imposta_nick(p_nick text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_nick  text := regexp_replace(btrim(p_nick), '\s+', ' ', 'g');
  v_nudo  text;
begin
  if auth.uid() is null then raise exception 'non_autenticato'; end if;
  if v_nick is null or v_nick !~ '^[[:alnum:]_ -]{3,16}$' then raise exception 'nick_non_valido'; end if;
  v_nudo := regexp_replace(translate(lower(v_nick), '0134578', 'oieastb'), '[_ -]', '', 'g');
  if exists (select 1 from public.parole_vietate w where strpos(v_nudo, w.parola) > 0) then raise exception 'nick_vietato'; end if;
  insert into public.profili (utente, nick) values (auth.uid(), v_nick)
    on conflict (utente) do update set nick = excluded.nick;
  return v_nick;
exception when unique_violation then raise exception 'nick_occupato';
end $$;

-- Data italiana: la sfida cambia a mezzanotte a Roma
create function public.oggi() returns date language sql stable set search_path = '' as
$$ select (now() at time zone 'Europe/Rome')::date $$;

-- Migliore partita di ognuno; primi 50 più la riga di chi guarda
create function public.classifica(p_tipo text) returns table (posizione bigint, nick text, punti int, io boolean)
language sql stable security definer set search_path = '' as $$
  with migliori as (
    select distinct on (p.utente) p.utente, p.punti, p.fine
    from public.partite p
    where p.tipo = p_tipo and p.fine is not null and (p_tipo <> 'G' or p.giorno = public.oggi())
    order by p.utente, p.punti desc, p.fine
  ), ordinati as (
    select rank() over (order by m.punti desc) as pos, f.nick, m.punti, m.fine,
           coalesce(m.utente = auth.uid(), false) as io
    from migliori m join public.profili f on f.utente = m.utente
  ), numerati as (
    select o.*, row_number() over (order by o.pos, o.fine) as riga from ordinati o
  )
  select n.pos, n.nick, n.punti, n.io from numerati n where n.riga <= 50 or n.io order by n.riga
$$;

-- I miei numeri
create function public.miei_numeri() returns table (tipo text, partite bigint, record int)
language sql stable security definer set search_path = '' as $$
  select p.tipo, count(*), max(p.punti) from public.partite p
  where p.utente = auth.uid() and p.fine is not null group by p.tipo
$$;

revoke all on function public.imposta_nick(text), public.classifica(text), public.miei_numeri(), public.oggi() from public, anon, authenticated;
grant execute on function public.imposta_nick(text), public.miei_numeri() to authenticated;
grant execute on function public.classifica(text) to anon, authenticated;
grant execute on function public.oggi() to service_role;
