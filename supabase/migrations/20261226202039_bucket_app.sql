-- Spazio pubblico in sola lettura per APK e aggiornamenti: ci scrive solo il rilascio automatico
insert into storage.buckets (id, name, public) values ('app', 'app', true) on conflict (id) do nothing;
