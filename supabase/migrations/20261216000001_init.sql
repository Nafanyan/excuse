-- Excuse band app: initial schema

create type public.song_status as enum ('proposed', 'learning', 'repertoire', 'shelved');

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null default '',
  role text not null default 'member' check (role in ('admin', 'member')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1), ''));
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Non-admins may edit their own display name only; role changes need an admin.
create or replace function public.guard_profile_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.role := old.role;
    new.active := old.active;
  end if;
  return new;
end;
$$;

create trigger guard_profile_role before update on public.profiles
  for each row execute function public.guard_profile_role();

create table public.instruments (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in ('guitar', 'bass', 'keys', 'drums', 'vocals', 'other')),
  label text not null,
  string_count int not null default 6,
  low_tuning int[],
  high_tuning int[],
  created_at timestamptz not null default now()
);

create table public.songs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  artist text not null default '',
  songsterr_url text,
  bpm int,
  shift int not null default 0,
  status public.song_status not null default 'proposed',
  notes text not null default '',
  lyrics text not null default '',
  created_by uuid not null default auth.uid() references public.profiles,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end;
$$;
create trigger songs_touch before update on public.songs for each row execute function public.touch_updated_at();

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table public.song_tags (
  song_id uuid not null references public.songs on delete cascade,
  tag_id uuid not null references public.tags on delete cascade,
  primary key (song_id, tag_id)
);

create table public.part_files (
  id uuid primary key default gen_random_uuid(),
  song_id uuid not null references public.songs on delete cascade,
  storage_path text not null,
  source text not null check (source in ('file', 'songsterr')),
  uploaded_by uuid not null default auth.uid() references public.profiles,
  created_at timestamptz not null default now()
);

create table public.parts (
  id uuid primary key default gen_random_uuid(),
  song_id uuid not null references public.songs on delete cascade,
  label text not null,
  instrument_id uuid references public.instruments on delete set null,
  current_version_id uuid,
  created_at timestamptz not null default now()
);

create table public.part_versions (
  id uuid primary key default gen_random_uuid(),
  part_id uuid not null references public.parts on delete cascade,
  file_id uuid not null references public.part_files on delete cascade,
  track_index int not null,
  tuning int[],
  uploaded_by uuid not null default auth.uid() references public.profiles,
  created_at timestamptz not null default now()
);

alter table public.parts add constraint parts_current_version_fk
  foreign key (current_version_id) references public.part_versions on delete set null;

-- A new part version bumps the song so others see it as "new".
create or replace function public.touch_song_from_part() returns trigger language plpgsql as $$
begin
  update public.songs set updated_at = now() where id = (select song_id from public.parts where id = new.part_id);
  return new;
end;
$$;
create trigger part_versions_touch_song after insert on public.part_versions
  for each row execute function public.touch_song_from_part();

create table public.song_views (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  song_id uuid not null references public.songs on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (user_id, song_id)
);

create table public.setlists (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  date date,
  created_by uuid not null default auth.uid() references public.profiles,
  created_at timestamptz not null default now()
);

create table public.setlist_songs (
  setlist_id uuid not null references public.setlists on delete cascade,
  song_id uuid not null references public.songs on delete cascade,
  position int not null,
  constraint setlist_position_unique unique (setlist_id, position) deferrable initially deferred
);

-- Replace a setlist's songs in one transaction.
create or replace function public.set_setlist_songs(p_setlist_id uuid, p_song_ids uuid[]) returns void
language plpgsql security invoker set search_path = public as $$
begin
  delete from public.setlist_songs where setlist_id = p_setlist_id;
  insert into public.setlist_songs (setlist_id, song_id, position)
  select p_setlist_id, s.id, s.ord - 1 from unnest(p_song_ids) with ordinality as s(id, ord);
end;
$$;

-- Row level security: everything requires an authenticated band member.
do $$
declare t text;
begin
  foreach t in array array['instruments','songs','tags','song_tags','part_files','parts','part_versions','setlists','setlist_songs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "members all" on public.%I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

alter table public.profiles enable row level security;
create policy "members read profiles" on public.profiles for select to authenticated using (true);
create policy "own or admin update profile" on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());
create policy "admin delete profile" on public.profiles for delete to authenticated using (public.is_admin());

alter table public.song_views enable row level security;
create policy "own views" on public.song_views for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Storage bucket for part files
insert into storage.buckets (id, name, public) values ('parts', 'parts', false) on conflict do nothing;
create policy "members read parts" on storage.objects for select to authenticated using (bucket_id = 'parts');
create policy "members upload parts" on storage.objects for insert to authenticated with check (bucket_id = 'parts');
create policy "members update parts" on storage.objects for update to authenticated using (bucket_id = 'parts');
create policy "members delete parts" on storage.objects for delete to authenticated using (bucket_id = 'parts');
