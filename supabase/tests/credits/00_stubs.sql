-- Supabase-like stubs for a local test (not part of the site repo)
create extension if not exists pgcrypto;  -- present on Supabase
do $r$ begin if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; create role authenticated nologin; create role service_role nologin; end if; end $r$;
create table public.marketplace_accounts (id uuid primary key);
grant usage on schema public to anon, authenticated, service_role;
alter role service_role bypassrls;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
create table public.ext_installs (key_hash text primary key, fp_hash text, net_day text, created_at timestamptz default now(), blocked text);
create schema if not exists storage; create table if not exists storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint);
insert into public.marketplace_accounts values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
