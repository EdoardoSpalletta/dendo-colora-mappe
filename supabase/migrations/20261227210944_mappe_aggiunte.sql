-- Mappe aggiunte: ognuna ha il suo tipo "X:nome-del-file" e quindi la sua classifica
alter table public.partite drop constraint partite_tipo_check;
alter table public.partite add constraint partite_tipo_check check (tipo in ('E', 'M', 'G', 'OE', 'OM') or tipo ~ '^X:[a-z0-9-]{1,30}$');
