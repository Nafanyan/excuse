begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

-- Users: one admin, two members
insert into auth.users (id, email, instance_id, aud, role, invited_at)
values
  ('00000000-0000-0000-0000-00000000000a', 'admin@test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', now()),
  ('00000000-0000-0000-0000-00000000000b', 'b@test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', now()),
  ('00000000-0000-0000-0000-00000000000c', 'c@test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', now()),
  ('00000000-0000-0000-0000-00000000000d', 'stranger@test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', now());
update public.profiles set active = false where id = '00000000-0000-0000-0000-00000000000d';
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000000a';

insert into public.songs (id, title, created_by) values ('10000000-0000-0000-0000-000000000001', 'Seed', '00000000-0000-0000-0000-00000000000a');
insert into public.song_views (user_id, song_id) values ('00000000-0000-0000-0000-00000000000c', '10000000-0000-0000-0000-000000000001');
insert into storage.objects (bucket_id, name, owner) values ('parts', 'seed/file.gp', '00000000-0000-0000-0000-00000000000a');

-- anon
set local role anon;
select is((select count(*) from public.songs), 0::bigint, 'anon cannot read songs');
select is((select count(*) from storage.objects where bucket_id = 'parts'), 0::bigint, 'anon cannot read part files');
reset role;

-- member b
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select lives_ok($$ insert into public.songs (title) values ('Новая') $$, 'member can add a song');
select is((select count(*) from public.songs where title in ('Seed', 'Новая')), 2::bigint, 'member reads all songs');
select is((select created_by from public.songs where title = 'Новая'), '00000000-0000-0000-0000-00000000000b'::uuid, 'created_by defaults to caller');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000000c';
select is((select role from public.profiles where id = '00000000-0000-0000-0000-00000000000c'), 'member', 'member cannot promote another profile');
select is((select count(*) from public.song_views), 0::bigint, 'member cannot see other users views');
reset role;

-- admin
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000000c';
reset role;
select is((select role from public.profiles where id = '00000000-0000-0000-0000-00000000000c'), 'admin', 'admin can change roles');

-- a user without access sees nothing
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}';
select is((select count(*) from public.songs), 0::bigint, 'uninvited user cannot read songs');
select throws_ok($$ insert into public.songs (title) values ('spam') $$, '42501', null, 'uninvited user cannot add songs');
select is((select count(*) from storage.objects where bucket_id = 'parts'), 0::bigint, 'uninvited user cannot read part files');
reset role;

-- import_parts is all-or-nothing and sets the current version
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is(
  (select count(*) from public.import_parts('10000000-0000-0000-0000-000000000001', 'seed/a.gp', 'file',
    '[{"label":"G","instrument_id":null,"track_index":0,"tuning":[64,59,55,50,45,40]},{"label":"B","instrument_id":null,"track_index":1,"tuning":null}]'::jsonb)),
  2::bigint, 'import_parts creates one part per track');
select is((select count(*) from public.parts where song_id = '10000000-0000-0000-0000-000000000001' and current_version_id is null), 0::bigint, 'every imported part has a current version');
reset role;

-- registration is open only to emails an admin added
select throws_ok($$ insert into auth.users (id, email, instance_id, aud, role) values
  ('00000000-0000-0000-0000-0000000000e1', 'nobody@test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated') $$,
  'P0001', 'email_not_allowed', 'unknown email cannot register');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select throws_ok($$ select public.add_member('friend@test', 'Друг') $$, '42501', null, 'member cannot add members');
select throws_ok($$ insert into public.allowed_emails (email) values ('friend@test') $$, '42501', null, 'member cannot write the list directly');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is(public.add_member('  New@Test ', 'Новичок'), 'added', 'admin adds an email');
select is((select email from public.allowed_emails), 'new@test', 'email is normalized');
select is(public.add_member('stranger@test', ''), 'activated', 'adding an existing user gives access');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*) from public.allowed_emails), 0::bigint, 'member cannot read the list');
reset role;
select ok((select active from public.profiles where id = '00000000-0000-0000-0000-00000000000d'), 'existing user became active');

select lives_ok($$ insert into auth.users (id, email, instance_id, aud, role) values
  ('00000000-0000-0000-0000-0000000000e2', 'new@test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated') $$, 'added email can register');
select is((select display_name || ':' || active::text from public.profiles where id = '00000000-0000-0000-0000-0000000000e2'), 'Новичок:true', 'registered member is active and named by the admin');
select is((select count(*) from public.allowed_emails), 0::bigint, 'the entry is used up');

select * from finish();
rollback;
