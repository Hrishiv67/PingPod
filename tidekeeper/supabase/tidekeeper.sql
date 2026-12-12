-- Tidekeeper (a student demo for a hospitality challenge): one table of JSON rows that
-- every screen of the demo shares live, and a bucket for the guests' proof photos.
-- Applied to the demo's Supabase project as the migration "tidekeeper_demo_sync".
--
-- The data is made up (demo guests and actions), so anyone with the publishable key may
-- read and write it. A real resort build would put staff actions behind sign-in and let
-- a guest write only their own stay's rows.

create table if not exists public.tk_rows (
  kind text not null check (kind in ('meta', 'stay', 'party', 'host', 'log')),
  id text not null,
  body jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (kind, id)
);

comment on table public.tk_rows is 'Tidekeeper demo state (fake guests and actions), shared live between the demo screens.';

alter table public.tk_rows enable row level security;

create policy "tk demo rows are readable" on public.tk_rows for select to anon, authenticated using (true);
create policy "tk demo rows can be added" on public.tk_rows for insert to anon, authenticated with check (true);
create policy "tk demo rows can be changed" on public.tk_rows for update to anon, authenticated using (true) with check (true);
create policy "tk demo rows can be removed" on public.tk_rows for delete to anon, authenticated using (true);

alter publication supabase_realtime add table public.tk_rows;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tk-proofs', 'tk-proofs', true, 300000, array['image/jpeg'])
on conflict (id) do nothing;

create policy "tk proof photos can be uploaded" on storage.objects for insert to anon, authenticated with check (bucket_id = 'tk-proofs');
