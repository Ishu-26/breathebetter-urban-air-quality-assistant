-- BreatheBetter – Urban Air Quality Assistant
-- Supabase PostgreSQL Schema & Row Level Security (RLS) Policies
-- Run this script in the Supabase SQL Editor (free tier compatible).

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- 1. User Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  city text not null default 'New Delhi',
  latitude double precision not null default 28.6139,
  longitude double precision not null default 77.2090,
  household_size integer not null default 2 check (household_size >= 1 and household_size <= 20),
  lifestyle text not null default 'working_professional' check (
    lifestyle in ('student', 'working_professional', 'family', 'senior_citizen', 'other')
  ),
  commute_method text not null default 'public_transport' check (
    commute_method in ('walking', 'cycling', 'public_transport', 'two_wheeler', 'car', 'work_from_home')
  ),
  preferences jsonb not null default '{"concerns":["outdoor_pollution"],"language":"en","notifications":{"highAqiAlert":true,"ventilationWindow":true,"dailyPlanReminder":false},"indoorSetup":{"hasPurifier":false,"budget":"free"}}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists email text;

alter table public.profiles enable row level security;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Automatically create a public.profiles row whenever a user signs up in auth.users
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do update
    set email = excluded.email,
        display_name = coalesce(nullif(excluded.display_name, ''), public.profiles.display_name);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill any already-registered auth.users into public.profiles
insert into public.profiles (id, email, display_name)
select
  id,
  email,
  coalesce(raw_user_meta_data->>'display_name', split_part(email, '@', 1))
from auth.users
on conflict (id) do nothing;

-- 2. Daily Plans
create table if not exists public.daily_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_date date not null,
  plan_data jsonb not null,
  completed_actions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, plan_date)
);

alter table public.daily_plans enable row level security;

drop policy if exists "Users can read their own daily plans" on public.daily_plans;
create policy "Users can read their own daily plans"
  on public.daily_plans for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own daily plans" on public.daily_plans;
create policy "Users can insert their own daily plans"
  on public.daily_plans for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own daily plans" on public.daily_plans;
create policy "Users can update their own daily plans"
  on public.daily_plans for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own daily plans" on public.daily_plans;
create policy "Users can delete their own daily plans"
  on public.daily_plans for delete
  using (auth.uid() = user_id);

-- 3. Environmental Impact Logs
create table if not exists public.impact_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  action_type text not null check (
    action_type in ('public_transport', 'carpool', 'walk_cycle', 'no_idling', 'reduce_indoor_smoke')
  ),
  distance_km double precision not null default 0 check (distance_km >= 0 and distance_km <= 500),
  estimated_impact jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.impact_logs enable row level security;

drop policy if exists "Users can read their own impact logs" on public.impact_logs;
create policy "Users can read their own impact logs"
  on public.impact_logs for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own impact logs" on public.impact_logs;
create policy "Users can insert their own impact logs"
  on public.impact_logs for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own impact logs" on public.impact_logs;
create policy "Users can delete their own impact logs"
  on public.impact_logs for delete
  using (auth.uid() = user_id);

-- 4. Community Reports (Publicly readable non-PII fields, authenticated create/acknowledge)
create table if not exists public.community_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  report_type text not null check (
    report_type in ('smoke', 'dust', 'vehicle_exhaust', 'waste_burning', 'industrial_odor', 'clean_air')
  ),
  description text not null check (char_length(description) between 5 and 500),
  approximate_location text not null check (char_length(approximate_location) between 2 and 120),
  city text not null default '',
  acknowledgements integer not null default 0 check (acknowledgements >= 0),
  created_at timestamptz not null default now()
);

alter table public.community_reports enable row level security;

-- Public read access ONLY on community_reports (contains no home addresses or profile PII)
drop policy if exists "Anyone can view community reports" on public.community_reports;
create policy "Anyone can view community reports"
  on public.community_reports for select
  using (true);

drop policy if exists "Authenticated users can create community reports" on public.community_reports;
create policy "Authenticated users can create community reports"
  on public.community_reports for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own community reports" on public.community_reports;
create policy "Users can delete their own community reports"
  on public.community_reports for delete
  using (auth.uid() = user_id);

-- RPC function to safely increment acknowledgements without exposing arbitrary row updates
create or replace function public.acknowledge_community_report(report_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  new_count integer;
begin
  update public.community_reports
  set acknowledgements = acknowledgements + 1
  where id = report_id
  returning acknowledgements into new_count;

  return coalesce(new_count, 0);
end;
$$;

grant execute on function public.acknowledge_community_report(uuid) to anon, authenticated;
