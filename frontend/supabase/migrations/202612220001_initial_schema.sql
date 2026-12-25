-- Socratic AI independent Supabase schema
-- Safe to apply to a NEW Supabase project. Review before applying to any existing database.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  display_name text,
  lang text not null default 'en' check (lang in ('en','ta','tanglish','hi')),
  level text not null default 'beginner' check (level in ('beginner','intermediate','advanced')),
  theme text not null default 'dark' check (theme in ('light','dark')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.learning_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  topic text not null default '',
  subject text not null default '',
  question text not null default '',
  mode text not null default 'learn' check (mode in ('learn','practice','hint','revision','explain')),
  completed boolean not null default false,
  messages jsonb not null default '[]'::jsonb,
  tutor_state jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists learning_sessions_user_updated_idx
  on public.learning_sessions (user_id, updated_at desc);

 drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists learning_sessions_set_updated_at on public.learning_sessions;
create trigger learning_sessions_set_updated_at before update on public.learning_sessions
for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.learning_sessions enable row level security;


-- Create a profile automatically when a new Supabase Auth user is created.
-- This avoids relying on a client-side profile insert during sign-up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, display_name)
  values (
    new.id,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '')
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Students can access only their own profile.
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select to authenticated
using (auth.uid() = user_id);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert to authenticated
with check (auth.uid() = user_id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update to authenticated
using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own" on public.profiles for delete to authenticated
using (auth.uid() = user_id);

-- Students can access only their own learning sessions.
drop policy if exists "learning_sessions_select_own" on public.learning_sessions;
create policy "learning_sessions_select_own" on public.learning_sessions for select to authenticated
using (auth.uid() = user_id);
drop policy if exists "learning_sessions_insert_own" on public.learning_sessions;
create policy "learning_sessions_insert_own" on public.learning_sessions for insert to authenticated
with check (auth.uid() = user_id);
drop policy if exists "learning_sessions_update_own" on public.learning_sessions;
create policy "learning_sessions_update_own" on public.learning_sessions for update to authenticated
using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "learning_sessions_delete_own" on public.learning_sessions;
create policy "learning_sessions_delete_own" on public.learning_sessions for delete to authenticated
using (auth.uid() = user_id);

revoke all on public.profiles from anon;
revoke all on public.learning_sessions from anon;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.learning_sessions to authenticated;
