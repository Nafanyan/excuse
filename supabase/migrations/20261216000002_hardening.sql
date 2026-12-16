-- Only invited, active members get access; atomic part import and tag replacement.

-- Self sign-ups (no invite) start inactive; invited users are active. Admin tools may activate others.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, active)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1), ''),
    new.invited_at is not null
  );
  return new;
end;
$$;

create or replace function public.is_active_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active);
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and active);
$$;

do $$
declare t text;
begin
  foreach t in array array['instruments','songs','tags','song_tags','part_files','parts','part_versions','setlists','setlist_songs'] loop
    execute format('drop policy "members all" on public.%I', t);
    execute format('create policy "members all" on public.%I for all to authenticated using (public.is_active_member()) with check (public.is_active_member())', t);
  end loop;
end $$;

drop policy "members read profiles" on public.profiles;
create policy "members read profiles" on public.profiles for select to authenticated using (public.is_active_member() or id = auth.uid());
drop policy "own views" on public.song_views;
create policy "own views" on public.song_views for all to authenticated
  using (user_id = auth.uid() and public.is_active_member()) with check (user_id = auth.uid() and public.is_active_member());

drop policy "members read parts" on storage.objects;
drop policy "members upload parts" on storage.objects;
drop policy "members update parts" on storage.objects;
drop policy "members delete parts" on storage.objects;
create policy "members read parts" on storage.objects for select to authenticated using (bucket_id = 'parts' and public.is_active_member());
create policy "members upload parts" on storage.objects for insert to authenticated with check (bucket_id = 'parts' and public.is_active_member());
create policy "members update parts" on storage.objects for update to authenticated using (bucket_id = 'parts' and public.is_active_member());
create policy "members delete parts" on storage.objects for delete to authenticated using (bucket_id = 'parts' and public.is_active_member());

-- One file → its part_files row, one part + version per track, current versions set. All or nothing.
-- p_tracks: [{label, instrument_id, track_index, tuning}]
create or replace function public.import_parts(p_song_id uuid, p_storage_path text, p_source text, p_tracks jsonb)
returns setof public.parts
language plpgsql security invoker set search_path = public as $$
declare
  v_file uuid;
  v_part public.parts;
  v_version uuid;
  t jsonb;
begin
  insert into public.part_files (song_id, storage_path, source) values (p_song_id, p_storage_path, p_source) returning id into v_file;
  for t in select * from jsonb_array_elements(p_tracks) loop
    insert into public.parts (song_id, label, instrument_id)
    values (p_song_id, t ->> 'label', nullif(t ->> 'instrument_id', '')::uuid) returning * into v_part;
    insert into public.part_versions (part_id, file_id, track_index, tuning)
    values (v_part.id, v_file, (t ->> 'track_index')::int,
            case when jsonb_typeof(t -> 'tuning') = 'array' then array(select jsonb_array_elements_text(t -> 'tuning')::int) end)
    returning id into v_version;
    update public.parts set current_version_id = v_version where id = v_part.id returning * into v_part;
    return next v_part;
  end loop;
end;
$$;

-- New file version for one existing part, made current.
create or replace function public.add_part_version(p_part_id uuid, p_storage_path text, p_source text, p_track_index int, p_tuning int[])
returns public.part_versions
language plpgsql security invoker set search_path = public as $$
declare
  v_file uuid;
  v_version public.part_versions;
begin
  insert into public.part_files (song_id, storage_path, source)
  select song_id, p_storage_path, p_source from public.parts where id = p_part_id returning id into v_file;
  if v_file is null then raise exception 'part % not found', p_part_id; end if;
  insert into public.part_versions (part_id, file_id, track_index, tuning) values (p_part_id, v_file, p_track_index, p_tuning) returning * into v_version;
  update public.parts set current_version_id = v_version.id where id = p_part_id;
  return v_version;
end;
$$;

-- Replace a song's tags in one transaction.
create or replace function public.set_song_tags(p_song_id uuid, p_names text[]) returns void
language plpgsql security invoker set search_path = public as $$
begin
  insert into public.tags (name)
  select distinct lower(trim(n)) from unnest(p_names) n where trim(n) <> ''
  on conflict (name) do nothing;
  delete from public.song_tags where song_id = p_song_id;
  insert into public.song_tags (song_id, tag_id)
  select p_song_id, id from public.tags where name in (select lower(trim(n)) from unnest(p_names) n);
end;
$$;

-- "Viewed" uses the database clock, like updated_at.
create or replace function public.mark_viewed(p_song_id uuid) returns void
language sql security invoker set search_path = public as $$
  insert into public.song_views (user_id, song_id, viewed_at) values (auth.uid(), p_song_id, now())
  on conflict (user_id, song_id) do update set viewed_at = now();
$$;
