import { toCheckInstrument } from '../data/group';
import type { Instrument } from '../data/types';
import type { TrackSummary } from '../score/loadScore';
import type { Assignment } from '../tuning/check';

export interface TrackMapping { trackIndex: number; instrumentId: string | null }

/** Matches tracks to band instruments of the same kind, in order. Leftover tracks get no instrument. */
export function matchTracks(tracks: TrackSummary[], instruments: Instrument[]): TrackMapping[] {
  const free = [...instruments];
  return tracks.map((t) => {
    const i = free.findIndex((inst) => inst.kind === t.kind);
    if (i < 0) return { trackIndex: t.index, instrumentId: null };
    const [inst] = free.splice(i, 1);
    return { trackIndex: t.index, instrumentId: inst.id };
  });
}

/** Tuning-check input: tuned tracks that are mapped to an instrument. */
export function assignmentsFor(tracks: TrackSummary[], mapping: TrackMapping[], instruments: Instrument[]): Assignment[] {
  const out: Assignment[] = [];
  for (const m of mapping) {
    const track = tracks.find((t) => t.index === m.trackIndex);
    const inst = instruments.find((i) => i.id === m.instrumentId);
    if (!track?.tuning || !inst) continue;
    out.push({ track: { index: track.index, name: track.name, tuning: track.tuning }, instrument: toCheckInstrument(inst) });
  }
  return out;
}
