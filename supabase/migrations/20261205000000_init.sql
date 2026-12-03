-- Biruh-Enat initial schema (draft for Melekte to extend)
-- Enable required extensions before applying in Supabase SQL editor / CLI

create extension if not exists "pgcrypto";
create extension if not exists "vector";

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  alias text,
  lang text not null default 'am',
  auto_delete_hours int not null default 24,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_own"
  on public.profiles for all
  using (id = auth.uid())
  with check (id = auth.uid());

-- Remaining tables: trusted_contacts, oauth_tokens, evidence_items, custody_log,
-- exposure_batches, exposure_fragments, chains, inferences, alerts, law_chunks
-- See docs/DATABASE.md — add in follow-up migrations with RLS on every table.
