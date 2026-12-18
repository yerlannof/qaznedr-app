-- Supabase-like stubs for a local test (not part of the site repo)
do $r$ begin if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; create role authenticated nologin; create role service_role nologin; end if; end $r$;
create schema auth; create table auth.users (id uuid primary key);
grant usage on schema public to anon, authenticated, service_role;
alter role service_role bypassrls;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
create table public.ext_installs (key_hash text primary key, fp_hash text, net_day text, created_at timestamptz default now(), blocked text);
-- CONVEYOR stub (contract 18.12): report_orders + report_order_new
create table public.report_orders (id uuid primary key, user_id uuid not null references auth.users(id) on delete restrict,
  block_codes text[] not null, kind text not null default 'block_brief', status text not null default 'new',
  credits_reserved integer not null, created_at timestamptz default now());
create or replace function public.report_order_new(p_id uuid, p_user uuid, p_codes text[], p_credits integer) returns void
language sql as $$ insert into public.report_orders (id, user_id, block_codes, credits_reserved) values (p_id, p_user, p_codes, p_credits) $$;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
