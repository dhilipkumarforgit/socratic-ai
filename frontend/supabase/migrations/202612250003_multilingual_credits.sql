-- Socratic AI v2.0 migration: Expand language check to 7 languages (en, ta, tanglish, hi, ml, kn, te)
-- Safe to run on your existing Supabase project after migrations 0001 and 0002.

alter table public.profiles
  drop constraint if exists profiles_lang_check;

alter table public.profiles
  add constraint profiles_lang_check
  check (lang in ('en', 'ta', 'tanglish', 'hi', 'ml', 'kn', 'te'));
