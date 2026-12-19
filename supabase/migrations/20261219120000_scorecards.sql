create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  kind text not null check (kind in ('club', 'league', 'outing')),
  scoring_software text not null default 'other'
    check (scoring_software in ('golf-genius', 'bluegolf', 'golf-league-tracker', 'spreadsheet', 'other')),
  retain_card_photos boolean not null default false,
  invite_code text not null unique
    default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.organization_members (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'staff' check (role in ('owner', 'staff')),
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create index organization_members_user_id_idx on public.organization_members (user_id);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  tee_name text not null default '' check (char_length(tee_name) <= 40),
  holes smallint not null check (holes in (9, 18)),
  par smallint[] not null,
  stroke_index smallint[] not null,
  course_rating numeric(4, 1) check (course_rating between 20 and 90),
  slope smallint check (slope between 55 and 155),
  created_at timestamptz not null default now(),
  unique (id, organization_id),
  check (cardinality(par) = holes),
  check (cardinality(stroke_index) = holes)
);

create index courses_organization_id_idx on public.courses (organization_id);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  ghin_number text check (ghin_number ~ '^[0-9]{5,10}$'),
  handicap_index numeric(3, 1) check (handicap_index between -10 and 54),
  created_at timestamptz not null default now(),
  unique (id, organization_id)
);

create index players_organization_id_idx on public.players (organization_id);
create unique index players_ghin_unique_idx on public.players (organization_id, ghin_number)
  where ghin_number is not null;

create table public.events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  course_id uuid not null,
  name text not null check (char_length(name) between 1 and 120),
  event_date date not null,
  status text not null default 'open' check (status in ('open', 'finalized')),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (id, organization_id),
  foreign key (course_id, organization_id)
    references public.courses (id, organization_id) on delete restrict
);

create index events_organization_id_idx on public.events (organization_id, event_date desc);
create index events_course_id_idx on public.events (course_id, organization_id);

create table public.scorecards (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  event_id uuid not null,
  image_path text,
  status text not null default 'uploaded'
    check (status in ('uploaded', 'reading', 'needs_review', 'confirmed', 'failed')),
  group_label text check (char_length(group_label) <= 40),
  attested boolean,
  model text,
  error text,
  raw_extraction jsonb,
  read_ms integer,
  corrected_cells integer not null default 0 check (corrected_cells >= 0),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  confirmed_by uuid references auth.users (id) on delete set null,
  confirmed_at timestamptz,
  unique (id, organization_id),
  foreign key (event_id, organization_id)
    references public.events (id, organization_id) on delete cascade
);

create index scorecards_event_id_idx on public.scorecards (event_id, organization_id, created_at);

create table public.card_rows (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  scorecard_id uuid not null,
  position smallint not null check (position between 0 and 7),
  name_as_read text not null default '' check (char_length(name_as_read) <= 120),
  name_confidence real not null default 0 check (name_confidence between 0 and 1),
  player_id uuid,
  scores smallint[] not null,
  confidence real[] not null,
  card_out smallint,
  card_in smallint,
  card_total smallint,
  created_at timestamptz not null default now(),
  unique (scorecard_id, position),
  check (cardinality(scores) in (9, 18)),
  check (cardinality(confidence) = cardinality(scores)),
  foreign key (scorecard_id, organization_id)
    references public.scorecards (id, organization_id) on delete cascade,
  foreign key (player_id, organization_id)
    references public.players (id, organization_id) on delete set null (player_id)
);

create index card_rows_scorecard_id_idx on public.card_rows (scorecard_id, organization_id);
create index card_rows_player_id_idx on public.card_rows (player_id, organization_id);

create table public.scan_usage (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  day date not null default current_date,
  scans integer not null default 0,
  primary key (organization_id, day)
);

create or replace function public.is_org_member(org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = org and m.user_id = (select auth.uid())
  );
$$;

create or replace function public.is_org_owner(org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = org and m.user_id = (select auth.uid()) and m.role = 'owner'
  );
$$;

create or replace function public.can_access_card_path(path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when split_part(path, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.is_org_member(split_part(path, '/', 1)::uuid)
    else false
  end;
$$;

revoke execute on function public.is_org_member(uuid) from public, anon;
revoke execute on function public.is_org_owner(uuid) from public, anon;
revoke execute on function public.can_access_card_path(text) from public, anon;
grant execute on function public.is_org_member(uuid) to authenticated;
grant execute on function public.is_org_owner(uuid) to authenticated;
grant execute on function public.can_access_card_path(text) to authenticated;

create or replace function public.create_organization(
  org_name text,
  org_kind text,
  software text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  org uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  insert into public.organizations (name, kind, scoring_software, created_by)
  values (trim(org_name), org_kind, software, (select auth.uid()))
  returning id into org;
  insert into public.organization_members (organization_id, user_id, role)
  values (org, (select auth.uid()), 'owner');
  return org;
end;
$$;

revoke execute on function public.create_organization(text, text, text) from public, anon;
grant execute on function public.create_organization(text, text, text) to authenticated;

create or replace function public.join_organization(code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  org uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  select o.id into org from public.organizations o where o.invite_code = upper(trim(code));
  if org is null then
    raise exception 'invite code not found' using errcode = 'P0002';
  end if;
  insert into public.organization_members (organization_id, user_id, role)
  values (org, (select auth.uid()), 'staff')
  on conflict do nothing;
  return org;
end;
$$;

revoke execute on function public.join_organization(text) from public, anon;
grant execute on function public.join_organization(text) to authenticated;

create or replace function public.consume_scan_quota(org uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  used integer;
begin
  if not public.is_org_member(org) then
    raise exception 'not a member' using errcode = '42501';
  end if;
  insert into public.scan_usage (organization_id, day, scans)
  values (org, current_date, 1)
  on conflict (organization_id, day) do update set scans = public.scan_usage.scans + 1
  returning scans into used;
  return used;
end;
$$;

revoke execute on function public.consume_scan_quota(uuid) from public, anon;
grant execute on function public.consume_scan_quota(uuid) to authenticated;

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.courses enable row level security;
alter table public.players enable row level security;
alter table public.events enable row level security;
alter table public.scorecards enable row level security;
alter table public.card_rows enable row level security;
alter table public.scan_usage enable row level security;

create policy "organizations_select_member" on public.organizations
  for select to authenticated
  using (public.is_org_member(id));

create policy "organizations_update_owner" on public.organizations
  for update to authenticated
  using (public.is_org_owner(id))
  with check (public.is_org_owner(id));

create policy "organizations_delete_owner" on public.organizations
  for delete to authenticated
  using (public.is_org_owner(id));

create policy "members_select_member" on public.organization_members
  for select to authenticated
  using (public.is_org_member(organization_id));

create policy "members_delete_owner_or_self" on public.organization_members
  for delete to authenticated
  using (
    (public.is_org_owner(organization_id) and role <> 'owner')
    or (user_id = (select auth.uid()) and role <> 'owner')
  );

create policy "courses_select_member" on public.courses
  for select to authenticated using (public.is_org_member(organization_id));
create policy "courses_insert_member" on public.courses
  for insert to authenticated with check (public.is_org_member(organization_id));
create policy "courses_update_member" on public.courses
  for update to authenticated
  using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));
create policy "courses_delete_member" on public.courses
  for delete to authenticated using (public.is_org_member(organization_id));

create policy "players_select_member" on public.players
  for select to authenticated using (public.is_org_member(organization_id));
create policy "players_insert_member" on public.players
  for insert to authenticated with check (public.is_org_member(organization_id));
create policy "players_update_member" on public.players
  for update to authenticated
  using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));
create policy "players_delete_member" on public.players
  for delete to authenticated using (public.is_org_member(organization_id));

create policy "events_select_member" on public.events
  for select to authenticated using (public.is_org_member(organization_id));
create policy "events_insert_member" on public.events
  for insert to authenticated with check (public.is_org_member(organization_id));
create policy "events_update_member" on public.events
  for update to authenticated
  using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));
create policy "events_delete_member" on public.events
  for delete to authenticated using (public.is_org_member(organization_id));

create policy "scorecards_select_member" on public.scorecards
  for select to authenticated using (public.is_org_member(organization_id));
create policy "scorecards_insert_member" on public.scorecards
  for insert to authenticated with check (public.is_org_member(organization_id));
create policy "scorecards_update_member" on public.scorecards
  for update to authenticated
  using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));
create policy "scorecards_delete_member" on public.scorecards
  for delete to authenticated using (public.is_org_member(organization_id));

create policy "card_rows_select_member" on public.card_rows
  for select to authenticated using (public.is_org_member(organization_id));
create policy "card_rows_insert_member" on public.card_rows
  for insert to authenticated with check (public.is_org_member(organization_id));
create policy "card_rows_update_member" on public.card_rows
  for update to authenticated
  using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));
create policy "card_rows_delete_member" on public.card_rows
  for delete to authenticated using (public.is_org_member(organization_id));

create policy "scan_usage_select_member" on public.scan_usage
  for select to authenticated using (public.is_org_member(organization_id));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('scorecards', 'scorecards', false, 10485760, array['image/jpeg'])
on conflict (id) do nothing;

create policy "scorecard_photos_select_member" on storage.objects
  for select to authenticated
  using (bucket_id = 'scorecards' and public.can_access_card_path(name));

create policy "scorecard_photos_insert_member" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'scorecards' and public.can_access_card_path(name));

create policy "scorecard_photos_delete_member" on storage.objects
  for delete to authenticated
  using (bucket_id = 'scorecards' and public.can_access_card_path(name));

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
begin
  select s.organization_id into org from public.scorecards s where s.id = card;
  if org is null then
    raise exception 'scorecard not found' using errcode = 'P0002';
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
