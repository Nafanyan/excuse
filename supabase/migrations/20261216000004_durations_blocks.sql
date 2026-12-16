-- Song durations. Durations imported into notes as "Длительность M:SS" move here.
alter table public.songs add column duration_sec integer check (duration_sec > 0);
update public.songs
   set duration_sec = (substring(notes from '^Длительность (\d{1,2}):\d{2}\s*$'))::int * 60
                    + (substring(notes from '^Длительность \d{1,2}:(\d{2})\s*$'))::int,
       notes = ''
 where notes ~ '^Длительность \d{1,2}:\d{2}\s*$' and duration_sec is null;
