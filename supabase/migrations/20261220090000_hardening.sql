revoke execute on function public.delete_current_user() from authenticated;

revoke update on public.organizations from authenticated;
grant update (name, kind, scoring_software, retain_card_photos) on public.organizations
  to authenticated;

create or replace function public.rotate_invite_code(org uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  code text;
begin
  if not public.is_org_owner(org) then
    raise exception 'only the owner can change the invite code' using errcode = '42501';
  end if;
  code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  update public.organizations set invite_code = code where id = org;
  return code;
end;
$$;

revoke execute on function public.rotate_invite_code(uuid) from public, anon;
grant execute on function public.rotate_invite_code(uuid) to authenticated;

alter table public.scorecards
  add column source_hash text check (source_hash ~ '^[0-9a-f]{64}$');

create unique index scorecards_event_source_hash_idx
  on public.scorecards (event_id, source_hash)
  where source_hash is not null;

create or replace function public.event_is_open(event uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select e.status = 'open' from public.events e where e.id = event), false);
$$;

revoke execute on function public.event_is_open(uuid) from public, anon;
grant execute on function public.event_is_open(uuid) to authenticated;

create or replace function public.guard_scorecard_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not public.event_is_open(new.event_id) then
    raise exception 'event is finalized' using errcode = '55000', hint = 'event-finalized';
  end if;
  return new;
end;
$$;

create trigger scorecards_guard_insert
  before insert on public.scorecards
  for each row execute function public.guard_scorecard_insert();

create or replace function public.save_card_review(
  card uuid,
  card_rows_json jsonb,
  corrected integer,
  confirm boolean
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  org uuid;
  event uuid;
begin
  select s.organization_id, s.event_id into org, event from public.scorecards s where s.id = card;
  if org is null then
    raise exception 'scorecard not found' using errcode = 'P0002';
  end if;
  if not public.event_is_open(event) then
    raise exception 'event is finalized' using errcode = '55000', hint = 'event-finalized';
  end if;
  if jsonb_typeof(card_rows_json) <> 'array' or jsonb_array_length(card_rows_json) > 8 then
    raise exception 'invalid rows' using errcode = '22023';
  end if;
  delete from public.card_rows where scorecard_id = card;
  insert into public.card_rows (
    id, organization_id, scorecard_id, position, name_as_read, name_confidence, player_id,
    scores, confidence, card_out, card_in, card_total
  )
  select
    coalesce((r ->> 'id')::uuid, gen_random_uuid()),
    org,
    card,
    (r ->> 'position')::smallint,
    coalesce(r ->> 'name_as_read', ''),
    coalesce((r ->> 'name_confidence')::real, 0),
    (r ->> 'player_id')::uuid,
    array(
      select v::smallint
      from jsonb_array_elements_text(r -> 'scores') with ordinality as s (v, i)
      order by i
    ),
    array(
      select coalesce(v::real, 0)
      from jsonb_array_elements_text(r -> 'confidence') with ordinality as c (v, i)
      order by i
    ),
    (r ->> 'card_out')::smallint,
    (r ->> 'card_in')::smallint,
    (r ->> 'card_total')::smallint
  from jsonb_array_elements(card_rows_json) as r;
  update public.scorecards
  set
    corrected_cells = greatest(corrected, 0),
    status = case when confirm then 'confirmed' else 'needs_review' end,
    confirmed_at = case when confirm then now() else null end,
    confirmed_by = case when confirm then (select auth.uid()) else null end
  where id = card;
end;
$$;

revoke execute on function public.save_card_review(uuid, jsonb, integer, boolean) from public, anon;
grant execute on function public.save_card_review(uuid, jsonb, integer, boolean) to authenticated;

create table public.subscriber_entitlements (
  user_id uuid primary key references auth.users (id) on delete cascade,
  entitlement text not null,
  active boolean not null default false,
  expires_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.subscriber_entitlements enable row level security;

create policy "subscriber_entitlements_select_own" on public.subscriber_entitlements
  for select to authenticated
  using (user_id = (select auth.uid()));

create table public.billing_settings (
  id boolean primary key default true check (id),
  enforce_event_limit boolean not null default false,
  free_events integer not null default 1 check (free_events >= 0)
);

insert into public.billing_settings (id) values (true);

alter table public.billing_settings enable row level security;

create policy "billing_settings_select_authenticated" on public.billing_settings
  for select to authenticated
  using (true);

create or replace function public.organization_is_entitled(org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members m
    join public.subscriber_entitlements e on e.user_id = m.user_id
    where m.organization_id = org
      and e.active
      and (e.expires_at is null or e.expires_at > now())
  );
$$;

revoke execute on function public.organization_is_entitled(uuid) from public, anon;
grant execute on function public.organization_is_entitled(uuid) to authenticated;

create or replace function public.guard_event_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  settings public.billing_settings%rowtype;
  existing integer;
begin
  select * into settings from public.billing_settings where id;
  if not coalesce(settings.enforce_event_limit, false) then
    return new;
  end if;
  select count(*) into existing from public.events e where e.organization_id = new.organization_id;
  if existing >= settings.free_events and not public.organization_is_entitled(new.organization_id) then
    raise exception 'subscription required' using errcode = 'P0001', hint = 'subscription-required';
  end if;
  return new;
end;
$$;

create trigger events_guard_limit
  before insert on public.events
  for each row execute function public.guard_event_limit();

create or replace function public.remove_owned_organizations()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.organizations where created_by = old.id;
  return old;
end;
$$;

revoke execute on function public.remove_owned_organizations() from public, anon, authenticated;

create trigger on_auth_user_deleting
  before delete on auth.users
  for each row execute function public.remove_owned_organizations();
