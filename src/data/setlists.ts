import { networkFirst } from '../offline/idb';
import { supabase } from './supabase';
import type { Setlist, Song } from './types';

export type SetlistItem = { kind: 'song'; song: Song } | { kind: 'block'; title: string };

/** `songs` is the songs of `items`, in order. */
export interface SetlistWithSongs { setlist: Setlist; items: SetlistItem[]; songs: Song[] }

function withSongs(setlist: Setlist, items: SetlistItem[]): SetlistWithSongs {
  return { setlist, items, songs: items.flatMap((i) => (i.kind === 'song' ? [i.song] : [])) };
}

export const listSetlists = () => networkFirst('setlists', fetchSetlists);

export type SetlistSummary = Setlist & { totalSec: number; missing: number };

async function fetchSetlists(): Promise<SetlistSummary[]> {
  const { data, error } = await supabase.from('setlists').select('*, setlist_songs(song:songs(duration_sec))')
    .order('date', { ascending: false, nullsFirst: true });
  if (error) throw error;
  type Row = Setlist & { setlist_songs: { song: { duration_sec: number | null } | null }[] };
  return (data as Row[]).map(({ setlist_songs, ...s }) => {
    const songs = setlist_songs.flatMap((r) => (r.song ? [r.song] : []));
    return {
      ...s,
      totalSec: songs.reduce((a, x) => a + (x.duration_sec ?? 0), 0),
      missing: songs.filter((x) => !x.duration_sec).length,
    };
  });
}

export async function getSetlist(id: string): Promise<SetlistWithSongs> {
  const r = await networkFirst<SetlistWithSongs>(`setlist:${id}`, () => fetchSetlist(id));
  // Cached before blocks existed: { setlist, songs } only.
  if (!r.items) return withSongs(r.setlist, r.songs.filter(Boolean).map((song) => ({ kind: 'song', song })));
  return r;
}

async function fetchSetlist(id: string): Promise<SetlistWithSongs> {
  const [s, items] = await Promise.all([
    supabase.from('setlists').select('*').eq('id', id).single(),
    supabase.from('setlist_songs').select('position, block_title, song:songs(*)').eq('setlist_id', id).order('position'),
  ]);
  if (s.error) throw s.error;
  if (items.error) throw items.error;
  const rows = items.data as unknown as { block_title: string | null; song: Song | null }[];
  return withSongs(s.data as Setlist, rows.map((r): SetlistItem => (r.song ? { kind: 'song', song: r.song } : { kind: 'block', title: r.block_title ?? '' })));
}

export async function createSetlist(input: { name: string; date: string | null }): Promise<Setlist> {
  const { data, error } = await supabase.from('setlists').insert(input).select().single();
  if (error) throw error;
  return data as Setlist;
}

export async function updateSetlist(id: string, patch: { name?: string; date?: string | null }): Promise<void> {
  const { error } = await supabase.from('setlists').update(patch).eq('id', id);
  if (error) throw error;
}

export async function deleteSetlist(id: string): Promise<void> {
  const { error } = await supabase.from('setlists').delete().eq('id', id);
  if (error) throw error;
}

/** Replaces the setlist's songs; positions follow the array order. */
export async function setSetlistSongs(id: string, songIds: string[]): Promise<void> {
  const { error } = await supabase.rpc('set_setlist_songs', { p_setlist_id: id, p_song_ids: songIds });
  if (error) throw new Error(error.message);
}

/** Replaces the setlist's songs and block headers; positions follow the array order. */
export async function setSetlistItems(id: string, items: SetlistItem[]): Promise<void> {
  const p_items = items.map((i) => (i.kind === 'song' ? { song_id: i.song.id } : { block: i.title }));
  const { error } = await supabase.rpc('set_setlist_items', { p_setlist_id: id, p_items });
  if (error) throw new Error(error.message);
}
