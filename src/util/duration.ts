/** '3:45', '3.45' or '225' → seconds; '' → null; anything else → 'invalid'. */
export function parseDuration(input: string): number | null | 'invalid' {
  const s = input.trim();
  if (!s) return null;
  const ms = /^(\d{1,3})[:.](\d{2})$/.exec(s);
  if (ms) {
    const sec = Number(ms[2]);
    const total = Number(ms[1]) * 60 + sec;
    return sec < 60 && total > 0 ? total : 'invalid';
  }
  if (/^\d+$/.test(s)) return Number(s) > 0 ? Number(s) : 'invalid';
  return 'invalid';
}

export function formatDuration(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = String(sec % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}
