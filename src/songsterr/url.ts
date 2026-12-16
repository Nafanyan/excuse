export interface SongsterrRef { songId: number; url: string; slugTitle: string }

/** Accepts songsterr.com song links like /a/wsa/<artist-title>-tab-s<id>[t<track>]. */
export function parseSongsterrUrl(input: string): SongsterrRef | null {
  let u: URL;
  try { u = new URL(input.trim()); } catch { return null; }
  if (!/(^|\.)songsterr\.com$/.test(u.hostname)) return null;
  const m = u.pathname.match(/\/a\/wsa\/(.+)-tab-s(\d+)(?:t\d+)?\/?$/);
  if (!m) return null;
  const slugTitle = m[1].split('-').filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
  return { songId: Number(m[2]), url: `https://www.songsterr.com${u.pathname}`, slugTitle };
}
