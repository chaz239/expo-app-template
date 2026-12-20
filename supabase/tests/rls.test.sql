\set ON_ERROR_STOP 1
\set QUIET 1
\pset tuples_only on
\pset format unaligned
\set owner '11111111-1111-1111-1111-111111111111'
\set staff '22222222-2222-2222-2222-222222222222'
\set outsider '33333333-3333-3333-3333-333333333333'
\set course 'aaaaaaaa-0000-0000-0000-000000000001'
\set event 'bbbbbbbb-0000-0000-0000-000000000001'
\set card 'cccccccc-0000-0000-0000-000000000001'
\set player 'dddddddd-0000-0000-0000-000000000001'

insert into auth.users values (:'owner', 'owner@example.test'), (:'staff', 'staff@example.test'), (:'outsider', 'out@example.test');

set role authenticated;
set request.jwt.claim.sub = :'owner';
select public.create_organization('Maple Moor Tuesday League', 'league', 'golf-genius') as org \gset
insert into public.courses (id, organization_id, name, tee_name, holes, par, stroke_index, course_rating, slope)
values (:'course', :'org', 'Maple Moor', 'White', 9, '{4,4,3,5,4,4,3,4,5}', '{4,6,9,1,5,2,8,7,3}', 35.6, 124);
insert into public.events (id, organization_id, course_id, name, event_date)
values (:'event', :'org', :'course', 'Week 1', '2027-06-01');
insert into public.players (id, organization_id, name, ghin_number, handicap_index)
values (:'player', :'org', 'Pat Kim', '1234567', 12.4);
insert into public.scorecards (id, organization_id, event_id, image_path, source_hash)
values (:'card', :'org', :'event', :'org' || '/' || :'event' || '/' || :'card' || '.jpg', repeat('a', 64));
insert into storage.objects (bucket_id, name) values ('scorecards', :'org' || '/' || :'event' || '/' || :'card' || '.jpg');

select public.save_card_review(:'card', '[{"id":"eeeeeeee-0000-0000-0000-000000000001","position":0,"name_as_read":"P Kim","name_confidence":0.9,"player_id":"dddddddd-0000-0000-0000-000000000001","scores":[5,4,null,6,5,4,3,5,6],"confidence":[0.9,0.9,0,0.9,0.9,0.9,0.9,0.9,0.9],"card_out":null,"card_in":null,"card_total":41}]'::jsonb, 2, true);
select tests.expect((select status = 'confirmed' and corrected_cells = 2 and confirmed_by is not null from public.scorecards), 'review confirms the card');
select tests.expect((select scores[3] is null and card_total = 41 from public.card_rows), 'review keeps empty holes as null');
select tests.expect(public.consume_scan_quota(:'org') = 1 and public.consume_scan_quota(:'org') = 2, 'quota counts reads');

select tests.expect_failure(
  format('insert into public.scorecards (organization_id, event_id, source_hash) values (%L, %L, %L)', :'org', :'event', repeat('a', 64)),
  'the same photo cannot be added twice to an event');
select tests.expect_failure(
  format('update public.organizations set created_by = %L', :'staff'),
  'owner cannot reassign created_by');
select tests.expect_failure(
  format('update public.organizations set invite_code = %L', 'AAAAAAAAAA'),
  'invite code is only changed through rotate_invite_code');
select invite_code as first_code from public.organizations \gset
select public.rotate_invite_code(:'org') as rotated \gset
select tests.expect(:'rotated' <> :'first_code', 'owner can rotate the invite code');
select tests.expect_failure('select public.delete_current_user()', 'direct account deletion RPC is revoked');
select tests.expect_failure('insert into public.subscriber_entitlements (user_id, entitlement, active) values (auth.uid(), ''pro'', true)', 'clients cannot grant themselves an entitlement');
update public.billing_settings set enforce_event_limit = true;
select tests.expect((select not enforce_event_limit from public.billing_settings), 'clients cannot change billing settings');

\echo '--- outsider sees nothing'
set request.jwt.claim.sub = :'outsider';
select tests.expect((select count(*) from public.organizations) = 0, 'outsider sees no clubs');
select tests.expect((select count(*) from public.card_rows) = 0, 'outsider sees no scores');
select tests.expect((select count(*) from storage.objects) = 0, 'outsider sees no photos');
select tests.expect_failure(format('select public.consume_scan_quota(%L)', :'org'), 'outsider cannot spend another club''s quota');
select tests.expect_failure(format('select public.rotate_invite_code(%L)', :'org'), 'outsider cannot rotate the invite code');
select tests.expect_failure(format('select public.save_card_review(%L, ''[]''::jsonb, 0, false)', :'card'), 'outsider cannot save a review');
select public.create_organization('Other Club', 'club', 'bluegolf') as other \gset
select tests.expect_failure(
  format('insert into public.events (organization_id, course_id, name, event_date) values (%L, %L, %L, %L)', :'other', :'course', 'x', '2027-01-01'),
  'event cannot use another club''s course');
select tests.expect_failure(
  format('insert into public.scorecards (organization_id, event_id) values (%L, %L)', :'other', :'event'),
  'scorecard cannot point at another club''s event');
select tests.expect_failure(
  format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'scorecards', :'org' || '/x/y.jpg'),
  'cannot upload into another club''s folder');
select tests.expect_failure(
  'insert into storage.objects (bucket_id, name) values (''scorecards'', ''not-a-uuid/y.jpg'')',
  'cannot upload outside a club folder');
select tests.expect((select count(*) from public.organizations) = 1, 'outsider sees only their own club');
delete from storage.objects where bucket_id = 'scorecards';
update storage.objects set name = 'stolen.jpg' where bucket_id = 'scorecards';
delete from public.card_rows;
update public.scorecards set status = 'confirmed';
reset role;
select tests.expect((select count(*) from storage.objects where name like :'org' || '/%') = 1, 'outsider cannot delete or rename another club''s photos');
select tests.expect((select count(*) from public.card_rows) = 1, 'outsider cannot delete another club''s scores');
set role authenticated;
set request.jwt.claim.sub = :'outsider';

\echo '--- staff join with the invite code'
set request.jwt.claim.sub = :'staff';
select tests.expect(public.join_organization(lower(:'rotated')) = :'org'::uuid, 'invite code joins the club');
select tests.expect((select count(*) from public.card_rows) = 1 and (select count(*) from storage.objects) = 1, 'staff see club scores and photos');
update public.organizations set name = 'hijack';
select tests.expect((select name from public.organizations) = 'Maple Moor Tuesday League', 'staff cannot rename the club');
select tests.expect_failure(format('select public.rotate_invite_code(%L)', :'org'), 'staff cannot rotate the invite code');

\echo '--- finalized events are locked'
update public.events set status = 'finalized' where id = :'event';
select tests.expect_failure(
  format('insert into public.scorecards (organization_id, event_id) values (%L, %L)', :'org', :'event'),
  'no new cards on a finalized event');
select tests.expect_failure(
  format('select public.save_card_review(%L, ''[]''::jsonb, 0, false)', :'card'),
  'no review changes on a finalized event');
update public.events set status = 'open' where id = :'event';

\echo '--- event limit'
reset role;
update public.billing_settings set enforce_event_limit = true, free_events = 1;
set role authenticated;
set request.jwt.claim.sub = :'owner';
select tests.expect_failure(
  format('insert into public.events (organization_id, course_id, name, event_date) values (%L, %L, %L, %L)', :'org', :'course', 'Week 2', '2027-06-08'),
  'second event needs a subscription when enforcement is on');
reset role;
insert into public.subscriber_entitlements (user_id, entitlement, active, expires_at)
values (:'staff', 'pro', true, now() + interval '30 days');
set role authenticated;
set request.jwt.claim.sub = :'owner';
insert into public.events (organization_id, course_id, name, event_date) values (:'org', :'course', 'Week 2', '2027-06-08');
select tests.expect((select count(*) from public.events where organization_id = :'org') = 2, 'any member''s subscription unlocks more events');
reset role;
update public.subscriber_entitlements set expires_at = now() - interval '1 day';
set role authenticated;
set request.jwt.claim.sub = :'owner';
select tests.expect_failure(
  format('insert into public.events (organization_id, course_id, name, event_date) values (%L, %L, %L, %L)', :'org', :'course', 'Week 3', '2027-06-15'),
  'an expired subscription does not unlock events');
select tests.expect((select count(*) from public.subscriber_entitlements) = 0, 'owner cannot read another user''s entitlement');

\echo '--- deleting a player keeps card rows'
delete from public.players;
select tests.expect((select player_id is null from public.card_rows), 'deleting a player unlinks card rows');

\echo '--- deleting a staff member keeps the club''s cards'
set request.jwt.claim.sub = :'staff';
insert into public.scorecards (id, organization_id, event_id) values ('cccccccc-0000-0000-0000-000000000002', :'org', :'event');
select public.save_card_review('cccccccc-0000-0000-0000-000000000002', '[]'::jsonb, 0, true);
reset role;
delete from auth.users where id = :'staff';
select tests.expect((select created_by is null and confirmed_by is null from public.scorecards where id = 'cccccccc-0000-0000-0000-000000000002'), 'staff deletion keeps their cards, unattributed');
set role authenticated;
set request.jwt.claim.sub = :'owner';

\echo '--- deleting the owner removes their club'
reset role;
delete from auth.users where id = :'owner';
select tests.expect((select count(*) from public.organizations where id = :'org') = 0, 'owner deletion cascades the club');
select tests.expect((select count(*) from public.card_rows) = 0, 'club scores are removed with it');
select tests.expect((select count(*) from public.organizations where id = :'other') = 1, 'other clubs are untouched');
\echo 'ALL DATABASE TESTS PASSED'
