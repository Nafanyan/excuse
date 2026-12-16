-- Song durations. Durations imported into notes as "Длительность M:SS" move here.
alter table public.songs add column duration_sec integer check (duration_sec > 0);
update public.songs
   set duration_sec = (substring(notes from '^Длительность (\d{1,2}):\d{2}\s*$'))::int * 60
                    + (substring(notes from '^Длительность \d{1,2}:(\d{2})\s*$'))::int,
       notes = ''
 where notes ~ '^Длительность \d{1,2}:\d{2}\s*$' and notes !~ '^Длительность 0?0:00' and duration_sec is null;

-- Setlist blocks: header rows inside the ordered setlist.
alter table public.setlist_songs alter column song_id drop not null;
alter table public.setlist_songs add column block_title text;
alter table public.setlist_songs add constraint setlist_item_kind check (
  (song_id is not null and block_title is null) or (song_id is null and length(btrim(block_title)) > 0));
create unique index setlist_songs_unique_song on public.setlist_songs (setlist_id, song_id) where song_id is not null;

create or replace function public.set_setlist_items(p_setlist_id uuid, p_items jsonb) returns void
language plpgsql security invoker set search_path = public as $$
begin
  delete from public.setlist_songs where setlist_id = p_setlist_id;
  insert into public.setlist_songs (setlist_id, song_id, block_title, position)
  select p_setlist_id, (e->>'song_id')::uuid, e->>'block', (ord - 1)::int
  from jsonb_array_elements(p_items) with ordinality as t(e, ord);
end $$;
grant execute on function public.set_setlist_items(uuid, jsonb) to authenticated;
