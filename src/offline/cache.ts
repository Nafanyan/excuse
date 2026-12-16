import { cacheFirst, networkFirst } from './idb';
import { fetchPartFile, listParts } from '../data/parts';
import { getSetlist } from '../data/setlists';
import { getSong } from '../data/songs';

export { cacheFirst, networkFirst };

/** partId null: the song's parts list itself could not be loaded. failed: the check could not run at all. */
export interface CacheReport { total: number; cached: number; missing: { songId: string; partId: string | null }[]; failed?: boolean }

/** Downloads everything a setlist needs on stage: songs, their parts and part files. */
export async function cacheSetlist(setlistId: string): Promise<CacheReport> {
  const { songs } = await getSetlist(setlistId);
  const report: CacheReport = { total: 0, cached: 0, missing: [] };
  await Promise.all(songs.map((s) => cacheSongInto(s.id, report)));
  return report;
}

export async function cacheSong(songId: string): Promise<CacheReport> {
  const report: CacheReport = { total: 0, cached: 0, missing: [] };
  await cacheSongInto(songId, report);
  return report;
}

async function cacheSongInto(songId: string, report: CacheReport) {
  await getSong(songId).catch(() => {});
  let parts;
  try {
    parts = await listParts(songId);
  } catch {
    report.total++;
    report.missing.push({ songId, partId: null });
    return;
  }
  // A file may hold several parts; download each file once but count every part.
  const files = new Map<string, Promise<boolean>>();
  for (const p of parts) {
    report.total++;
    if (!files.has(p.file.id)) files.set(p.file.id, fetchPartFile(p.file).then(() => true, () => false));
    if (await files.get(p.file.id)) report.cached++;
    else report.missing.push({ songId, partId: p.id });
  }
}
