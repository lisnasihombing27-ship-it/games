-- Run this entire file in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  password_hash text not null,
  total_points bigint not null default 0 check (total_points >= 0),
  total_wins bigint not null default 0,
  total_matches bigint not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.point_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  game_key text not null,
  session_id uuid,
  points integer not null,
  outcome text not null check (outcome in ('win','draw','loss')),
  created_at timestamptz not null default now(),
  constraint point_transactions_session_unique unique(session_id)
);
create index if not exists point_transactions_user_created_idx
  on public.point_transactions(user_id, created_at desc);

create table if not exists public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  game_key text not null,
  mode text not null check (mode in ('ai','friend')),
  difficulty text check (difficulty in ('easy','normal','hard')),
  board jsonb not null default '[null,null,null,null,null,null,null,null,null]'::jsonb,
  moves jsonb not null default '[]'::jsonb,
  turn text not null default 'X' check (turn in ('X','O')),
  status text not null default 'active' check (status in ('active','finished')),
  outcome text check (outcome in ('win','draw','loss')),
  points_awarded integer not null default 0,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists game_sessions_user_created_idx
  on public.game_sessions(user_id, created_at desc);

create table if not exists public.game_configs (
  game_key text primary key,
  config jsonb not null,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into public.game_configs(game_key, config) values
('tictactoe', '{"easy":{"win":10,"draw":3,"loss":0},"normal":{"win":20,"draw":5,"loss":0},"hard":{"win":35,"draw":10,"loss":0},"friend":{"win":0,"draw":0,"loss":0}}'::jsonb)
on conflict (game_key) do nothing;

-- The service-role key is used only by server-side Vercel functions.
-- Disable direct client access through RLS. Never put the service key in browser code.
alter table public.users enable row level security;
alter table public.point_transactions enable row level security;
alter table public.game_sessions enable row level security;
alter table public.game_configs enable row level security;
