-- Spazio privato per map.json: lo legge solo la funzione "partita"
insert into storage.buckets (id, name, public) values ('dati', 'dati', false) on conflict (id) do nothing;
