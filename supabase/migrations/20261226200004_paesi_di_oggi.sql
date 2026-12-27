-- Partite con i paesi di oggi: OE (Europa) e OM (Mondo), classifiche separate
alter table public.partite drop constraint partite_tipo_check;
alter table public.partite add constraint partite_tipo_check check (tipo in ('E', 'M', 'G', 'OE', 'OM'));
