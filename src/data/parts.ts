import { cacheFirst, networkFirst } from '../offline/idb';
import { applyShift, parseScore, summarize, type Score } from '../score/loadScore';
import type { TrackMapping } from '../songs/matchTracks';
import { supabase } from './supabase';
import type { Part, PartFile, PartSource, PartVersion } from './types';

export interface PartWithVersion extends Part { version: PartVersion; file: PartFile }

const ext = (name: string) => (name.match(/\.[a-z0-9]+$/i)?.[0] ?? '.gp').toLowerCase();

async function storeFile(songId: string, bytes: Uint8Array, source: PartSource, fileName: string): Promise<PartFile> {
  const path = `${songId}/${crypto.randomUUID()}${ext(fileName)}`;
  const up = await supabase.storage.from('parts').upload(path, bytes, { contentType: 'application/octet-stream' });
  if (up.error) throw up.error;
  const { data, error } = await supabase.from('part_files').insert({ song_id: songId, storage_path: path, source }).select().single();
  if (error) throw error;
  return data as PartFile;
}

async function addVersion(partId: string, fileId: string, trackIndex: number, tuning: number[] | null): Promise<PartVersion> {
  const { data, error } = await supabase.from('part_versions')
    .insert({ part_id: partId, file_id: fileId, track_index: trackIndex, tuning }).select().single();
  if (error) throw error;
  await supabase.from('parts').update({ current_version_id: data.id }).eq('id', partId);
  return data as PartVersion;
}

/**
 * Stores a score file and creates one part per track. The file is parsed first:
 * if it is not a score, nothing is uploaded or written.
 */
export async function importScoreFile(
  songId: string, bytes: Uint8Array, source: PartSource, mapping: TrackMapping[], fileName = 'score.gp',
): Promise<Part[]> {
  const summary = summarize(parseScore(bytes));
  const file = await storeFile(songId, bytes, source, fileName);
  const parts: Part[] = [];
  for (const t of summary.tracks) {
    const instrumentId = mapping.find((m) => m.trackIndex === t.index)?.instrumentId ?? null;
    const { data, error } = await supabase.from('parts').insert({ song_id: songId, label: t.name || `Дорожка ${t.index + 1}`, instrument_id: instrumentId }).select().single();
    if (error) throw error;
    await addVersion(data.id, file.id, t.index, t.tuning);
    parts.push(data as Part);
  }
  return parts;
}

export const listParts = (songId: string) => networkFirst(`parts:${songId}`, () => fetchParts(songId));

async function fetchParts(songId: string): Promise<PartWithVersion[]> {
  const { data, error } = await supabase.from('parts')
    .select('*, version:part_versions!parts_current_version_fk(*, file:part_files(*))')
    .eq('song_id', songId).order('created_at');
  if (error) throw error;
  return (data as (Part & { version: (PartVersion & { file: PartFile }) | null })[])
    .filter((p) => p.version)
    .map(({ version, ...p }) => ({ ...p, version: version!, file: version!.file }));
}

export async function updatePart(partId: string, patch: Partial<Pick<Part, 'label' | 'instrument_id'>>): Promise<void> {
  const { error } = await supabase.from('parts').update(patch).eq('id', partId);
  if (error) throw error;
}

/** Track of a new file to use for an existing part: same name, else the only track, else the same index. */
export function pickTrackForPart(trackNames: string[], partLabel: string, oldIndex: number): number {
  const byName = trackNames.findIndex((n) => n === partLabel);
  if (byName >= 0) return byName;
  if (trackNames.length === 1) return 0;
  return Math.min(oldIndex, trackNames.length - 1);
}

export async function uploadNewVersion(part: PartWithVersion, bytes: Uint8Array, fileName: string): Promise<PartVersion> {
  const summary = summarize(parseScore(bytes));
  const idx = pickTrackForPart(summary.tracks.map((t) => t.name), part.label, part.version.track_index);
  const file = await storeFile(part.song_id, bytes, 'file', fileName);
  return addVersion(part.id, file.id, idx, summary.tracks[idx].tuning);
}

export async function listVersions(partId: string): Promise<(PartVersion & { file: PartFile })[]> {
  const { data, error } = await supabase.from('part_versions').select('*, file:part_files(*)').eq('part_id', partId).order('created_at', { ascending: false });
  if (error) throw error;
  return data as (PartVersion & { file: PartFile })[];
}

export async function restoreVersion(partId: string, versionId: string): Promise<void> {
  const { error } = await supabase.from('parts').update({ current_version_id: versionId }).eq('id', partId);
  if (error) throw error;
}

export async function deletePart(partId: string): Promise<void> {
  const { error } = await supabase.from('parts').delete().eq('id', partId);
  if (error) throw error;
}

/** Raw bytes of a stored file; kept on the device after the first download. */
export function fetchPartFile(file: PartFile): Promise<Uint8Array> {
  return cacheFirst(`file:${file.id}`, async () => {
    const { data, error } = await supabase.storage.from('parts').download(file.storage_path);
    if (error) throw error;
    return new Uint8Array(await data.arrayBuffer());
  });
}

const scores = new Map<string, Score>();
/** Parsed score of a stored file, with the song's shift applied to every fretted staff. */
export async function loadPartScore(file: PartFile, shift = 0): Promise<Score> {
  const key = `${file.id}:${shift}`;
  const hit = scores.get(key);
  if (hit) return hit;
  const score = parseScore(await fetchPartFile(file));
  applyShift(score, shift);
  scores.set(key, score);
  return score;
}

export function downloadName(title: string, part: PartWithVersion): string {
  return `${title} - ${part.label}${ext(part.file.storage_path)}`.replace(/[\\/:*?"<>|]/g, '_');
}
