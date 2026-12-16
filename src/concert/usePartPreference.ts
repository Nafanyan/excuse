import { useCallback, useState } from 'react';

/** label tells apart parts without an instrument, or several parts of one instrument. */
export interface PartPreference { instrumentId?: string; label?: string; lyrics?: boolean }
export type PartChoice<P> = { kind: 'part'; part: P } | { kind: 'lyrics' };

const KEY = 'excuse.partPreference';

/** The part shown on stage: lyrics if chosen (or no parts), else the preferred instrument's part, else the first one. */
export function pickPart<P extends { instrument_id: string | null; label: string }>(parts: P[], preferred: PartPreference): PartChoice<P> {
  if (preferred.lyrics || parts.length === 0) return { kind: 'lyrics' };
  const mine = preferred.instrumentId ? parts.filter((p) => p.instrument_id === preferred.instrumentId) : [];
  const byLabel = (list: P[]) => list.find((p) => p.label === preferred.label);
  const part = (mine.length ? byLabel(mine) ?? mine[0] : undefined) ?? byLabel(parts) ?? parts[0];
  return { kind: 'part', part };
}

const read = (): PartPreference => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; }
};

/** Remembered per device, applies to every song of every setlist. */
export function usePartPreference() {
  const [preferred, setPreferred] = useState<PartPreference>(read);
  const set = useCallback((p: PartPreference) => { localStorage.setItem(KEY, JSON.stringify(p)); setPreferred(p); }, []);
  return { preferred, set };
}
