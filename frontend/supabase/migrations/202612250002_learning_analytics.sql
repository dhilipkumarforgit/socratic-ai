-- Socratic AI Stage 3 migration: Learning analytics, weak concepts & mastery tracking
-- Apply AFTER 202612220001_initial_schema.sql on your independent Supabase project.

alter table public.learning_sessions
  add column if not exists hints_used integer not null default 0 check (hints_used >= 0),
  add column if not exists understanding_score integer not null default 0 check (understanding_score between 0 and 100),
  add column if not exists weak_concepts jsonb not null default '[]'::jsonb;

create table if not exists public.concept_mastery (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null default 'General',
  concept text not null,
  mastery_score integer not null default 50 check (mastery_score between 0 and 100),
  attempts integer not null default 1 check (attempts >= 1),
  needs_revision boolean not null default false,
  last_practiced_at timestamptz not null default timezone('utc', now()),
  unique (user_id, concept)
);

create index if not exists concept_mastery_user_revision_idx
  on public.concept_mastery (user_id, needs_revision, last_practiced_at desc);

alter table public.concept_mastery enable row level security;

drop policy if exists "concept_mastery_select_own" on public.concept_mastery;
create policy "concept_mastery_select_own" on public.concept_mastery for select to authenticated
using (auth.uid() = user_id);

drop policy if exists "concept_mastery_insert_own" on public.concept_mastery;
create policy "concept_mastery_insert_own" on public.concept_mastery for insert to authenticated
with check (auth.uid() = user_id);

drop policy if exists "concept_mastery_update_own" on public.concept_mastery;
create policy "concept_mastery_update_own" on public.concept_mastery for update to authenticated
using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "concept_mastery_delete_own" on public.concept_mastery;
create policy "concept_mastery_delete_own" on public.concept_mastery for delete to authenticated
using (auth.uid() = user_id);

revoke all on public.concept_mastery from anon;
grant select, insert, update, delete on public.concept_mastery to authenticated;
