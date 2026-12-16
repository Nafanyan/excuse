import { networkFirst } from '../offline/idb';
import { supabase } from './supabase';
import type { Song, SongStatus, Tag } from './types';

export interface SongFilter { status?: SongStatus; tagId?: string; createdBy?: string }
export interface SongListItem extends Song { tags: Tag[]; isNew: boolean }

type Row = Song & { song_tags: { tags: Tag | null }[] };

async function myViews(): Promise<Map<string, string>> {
  const { data } = await supabase.from('song_views').select('song_id, viewed_at');
  return new Map((data ?? []).map((v) => [v.song_id as string, v.viewed_at as string]));
}

const toItem = (row: Row, views: Map<string, string>): SongListItem => {
  const { song_tags, ...song } = row;
  const seen = views.get(song.id);
  return { ...song, tags: song_tags.map((st) => st.tags).filter((t): t is Tag => !!t), isNew: !seen || seen < song.updated_at };
};

export const listSongs = (filter: SongFilter = {}) => networkFirst(`songs:${JSON.stringify(filter)}`, () => fetchSongs(filter));

async function fetchSongs(filter: SongFilter): Promise<SongListItem[]> {
  let q = supabase.from('songs').select('*, song_tags(tags(id, name))').order('title');
  if (filter.status) q = q.eq('status', filter.status);
  if (filter.createdBy) q = q.eq('created_by', filter.createdBy);
  const [{ data, error }, views] = await Promise.all([q, myViews()]);
  if (error) throw error;
  const items = (data as Row[]).map((r) => toItem(r, views));
  return filter.tagId ? items.filter((s) => s.tags.some((t) => t.id === filter.tagId)) : items;
}

export const getSong = (id: string) => networkFirst(`song:${id}`, () => fetchSong(id));

async function fetchSong(id: string): Promise<SongListItem> {
  const [{ data, error }, views] = await Promise.all([
    supabase.from('songs').select('*, song_tags(tags(id, name))').eq('id', id).single(),
    myViews(),
  ]);
  if (error) throw error;
  return toItem(data as Row, views);
}

export async function createSong(input: Partial<Song> & { title: string }): Promise<Song> {
  const { data, error } = await supabase.from('songs').insert(input).select().single();
  if (error) throw error;
  return data as Song;
}

export async function updateSong(id: string, patch: Partial<Song>): Promise<void> {
  const { error } = await supabase.from('songs').update(patch).eq('id', id);
  if (error) throw error;
}

export async function markViewed(songId: string): Promise<void> {
  await supabase.from('song_views').upsert({ song_id: songId, viewed_at: new Date().toISOString() });
}

export const listTags = () => networkFirst('tags', fetchTags);

async function fetchTags(): Promise<Tag[]> {
  const { data, error } = await supabase.from('tags').select('id, name').order('name');
  if (error) throw error;
  return data as Tag[];
}

export async function setTags(songId: string, names: string[]): Promise<void> {
  const clean = [...new Set(names.map((n) => n.trim().toLowerCase()).filter(Boolean))];
  let tags: Tag[] = [];
  if (clean.length) {
    const { data, error } = await supabase.from('tags').upsert(clean.map((name) => ({ name })), { onConflict: 'name' }).select('id, name');
    if (error) throw error;
    tags = data as Tag[];
  }
  await supabase.from('song_tags').delete().eq('song_id', songId);
  if (tags.length) {
    const { error } = await supabase.from('song_tags').insert(tags.map((t) => ({ song_id: songId, tag_id: t.id })));
    if (error) throw error;
  }
}
