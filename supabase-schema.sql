-- À exécuter une seule fois dans Supabase > SQL Editor.
create table if not exists public.user_data (
  user_id uuid not null references auth.users(id) on delete cascade,
  data_key text not null check (data_key in ('studio-wheel-options-v2','studio-countdown-v2','studio-notes-v1')),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, data_key)
);
alter table public.user_data enable row level security;
drop policy if exists "Users can read their own data" on public.user_data;
create policy "Users can read their own data" on public.user_data for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert their own data" on public.user_data;
create policy "Users can insert their own data" on public.user_data for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update their own data" on public.user_data;
create policy "Users can update their own data" on public.user_data for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete their own data" on public.user_data;
create policy "Users can delete their own data" on public.user_data for delete to authenticated using (auth.uid() = user_id);
