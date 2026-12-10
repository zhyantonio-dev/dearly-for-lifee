-- Run this once in your Neon SQL Editor before deploying the site.
-- Dearly stores encrypted letter fields in Postgres.

create table if not exists public.dearly_letters (
  share_id text primary key
    check (share_id ~ '^[a-f0-9]{36}$'),
  ciphertext text not null,
  salt text not null,
  iv text not null,
  iterations integer not null check (iterations between 100000 and 1000000),
  password_protected boolean not null,
  revoked boolean not null default false,
  creator_token_hash char(64) not null
    check (creator_token_hash ~ '^[a-f0-9]{64}$'),
  status text not null default 'uploading'
    check (status in ('uploading', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

revoke all on table public.dearly_letters from public;
