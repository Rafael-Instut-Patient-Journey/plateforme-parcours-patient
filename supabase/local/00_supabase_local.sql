-- Mode local (PGlite) : le minimum de Supabase pour que les migrations
-- tournent À L'IDENTIQUE, sans Docker ni compte Supabase.
--
-- Différences avec supabase/tests/00_supabase_stub.sql (tests psql) :
--   * auth.uid() lit les claims JWT exactement comme Supabase
--     (request.jwt.claim.sub ou request.jwt.claims ->> 'sub') ;
--   * auth.users porte encrypted_password, au format bcrypt de Supabase
--     Auth (GoTrue) : la connexion de l'application fonctionne pareil sur
--     les deux bases.
--
-- Ce fichier n'est JAMAIS exécuté sur Supabase : le vrai schéma auth existe.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
end;
$$;

create schema if not exists auth;

create table if not exists auth.users (
  id                 uuid primary key default gen_random_uuid(),
  email              text unique,
  encrypted_password text,
  raw_user_meta_data jsonb default '{}'::jsonb,
  created_at         timestamptz not null default now(),
  last_sign_in_at    timestamptz
);

create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid;
$$;

grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
-- Comme sur Supabase : les rôles d'API n'ont aucun droit sur auth.users.
revoke all on auth.users from anon, authenticated;
