import { useCallback, useState } from 'react';

export interface PartPreference { instrumentId?: string; lyrics?: boolean }
export type PartChoice<P> = { kind: 'part'; part: P } | { kind: 'lyrics' };

const KEY = 'excuse.partPreference';

/** The part shown on stage: lyrics if chosen (or no parts), else the preferred instrument's part, else the first one. */
export function pickPart<P extends { instrument_id: string | null }>(parts: P[], preferred: PartPreference): PartChoice<P> {
  if (preferred.lyrics || parts.length === 0) return { kind: 'lyrics' };
  const mine = preferred.instrumentId ? parts.find((p) => p.instrument_id === preferred.instrumentId) : undefined;
  return { kind: 'part', part: mine ?? parts[0] };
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
