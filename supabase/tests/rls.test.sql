begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

-- Users: one admin, two members
insert into auth.users (id, email, instance_id, aud, role)
values
  ('00000000-0000-0000-0000-00000000000a', 'admin@test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000c', 'c@test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');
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
select is((select count(*) from public.songs), 2::bigint, 'member reads all songs');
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

select * from finish();
rollback;
