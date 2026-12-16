import { networkFirst } from '../offline/idb';
import { supabase } from './supabase';
import type { Setlist, Song } from './types';

export interface SetlistWithSongs { setlist: Setlist; songs: Song[] }

export const listSetlists = () => networkFirst('setlists', fetchSetlists);

async function fetchSetlists(): Promise<Setlist[]> {
  const { data, error } = await supabase.from('setlists').select('*').order('date', { ascending: false, nullsFirst: true });
  if (error) throw error;
  return data as Setlist[];
}

export const getSetlist = (id: string) => networkFirst(`setlist:${id}`, () => fetchSetlist(id));

async function fetchSetlist(id: string): Promise<SetlistWithSongs> {
  const [s, items] = await Promise.all([
    supabase.from('setlists').select('*').eq('id', id).single(),
    supabase.from('setlist_songs').select('position, song:songs(*)').eq('setlist_id', id).order('position'),
  ]);
  if (s.error) throw s.error;
  if (items.error) throw items.error;
  return { setlist: s.data as Setlist, songs: (items.data as unknown as { song: Song }[]).map((r) => r.song) };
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
