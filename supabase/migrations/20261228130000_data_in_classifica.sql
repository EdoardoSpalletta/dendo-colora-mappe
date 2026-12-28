-- La classifica dice anche quando è stato fatto il punteggio. Cambia il tipo restituito, quindi la funzione va ricreata
drop function public.classifica(text);
create function public.classifica(p_tipo text) returns table (posizione bigint, nick text, punti int, io boolean, quando timestamptz)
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
  select n.pos, n.nick, n.punti, n.io, n.fine from numerati n where n.riga <= 50 or n.io order by n.riga
$$;
revoke all on function public.classifica(text) from public, anon, authenticated;
grant execute on function public.classifica(text) to anon, authenticated;
