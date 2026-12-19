do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin bypassrls;
  end if;
end;
$$;
create schema auth;
create schema storage;
create schema extensions;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create table storage.buckets (
  id text primary key,
  name text,
  public boolean,
  file_size_limit bigint,
  allowed_mime_types text[]
);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
grant usage on schema public, auth, storage to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
grant all on storage.objects to authenticated;
create schema tests;
grant usage on schema tests to authenticated;
create function tests.expect_failure(statement text, label text) returns void
language plpgsql as $$
begin
  execute statement;
  raise exception 'FAIL: % (statement succeeded but should have been refused)', label;
exception
  when raise_exception then
    if sqlerrm like 'FAIL:%' then
      raise;
    end if;
    raise notice 'ok: % (%)', label, sqlerrm;
  when others then
    raise notice 'ok: % (%)', label, sqlerrm;
end;
$$;
create function tests.expect(condition boolean, label text) returns void
language plpgsql as $$
begin
  if condition is distinct from true then
    raise exception 'FAIL: %', label;
  end if;
  raise notice 'ok: %', label;
end;
$$;
grant execute on all functions in schema tests to authenticated;
