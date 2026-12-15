-- Foto-Countdown: öffentliche gemeinsame Daten für alle Personen mit dem Link.
-- Achtung: Jeder, der die App-URL kennt, kann Termine und Fotos ansehen, hinzufügen,
-- ändern und löschen. Die Fotos sind über öffentliche URLs erreichbar.

create table if not exists public.shared_state (
  id text primary key check (id = 'main'),
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.shared_state enable row level security;

drop policy if exists "Anyone can read shared countdown" on public.shared_state;
create policy "Anyone can read shared countdown"
  on public.shared_state for select to anon using (true);

drop policy if exists "Anyone can create shared countdown" on public.shared_state;
create policy "Anyone can create shared countdown"
  on public.shared_state for insert to anon with check (id = 'main');

drop policy if exists "Anyone can update shared countdown" on public.shared_state;
create policy "Anyone can update shared countdown"
  on public.shared_state for update to anon using (id = 'main') with check (id = 'main');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 10485760, array['image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 10485760, allowed_mime_types = array['image/jpeg'];

drop policy if exists "Anyone can view countdown photos" on storage.objects;
create policy "Anyone can view countdown photos"
  on storage.objects for select to anon using (bucket_id = 'photos');

drop policy if exists "Anyone can upload countdown photos" on storage.objects;
create policy "Anyone can upload countdown photos"
  on storage.objects for insert to anon with check (bucket_id = 'photos');

drop policy if exists "Anyone can replace countdown photos" on storage.objects;
create policy "Anyone can replace countdown photos"
  on storage.objects for update to anon using (bucket_id = 'photos') with check (bucket_id = 'photos');

drop policy if exists "Anyone can delete countdown photos" on storage.objects;
create policy "Anyone can delete countdown photos"
  on storage.objects for delete to anon using (bucket_id = 'photos');
