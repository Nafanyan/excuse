import * as alphaTab from '@coderline/alphatab';
import type { InstrumentKind } from '../data/types';
import { lowest, type Tuning } from '../tuning/tunings';

export type Score = alphaTab.model.Score;

export interface TrackSummary {
  index: number;
  name: string;
  kind: InstrumentKind;
  tuning: Tuning | null;
  stringCount: number;
}

export interface ScoreSummary { title: string; artist: string; bpm: number | null; tracks: TrackSummary[] }

export class ScoreParseError extends Error {
  constructor(cause?: unknown) {
    super('Не удалось прочитать файл. Поддерживаются Guitar Pro (.gp, .gp3–.gp7, .gpx) и MusicXML.');
    this.name = 'ScoreParseError';
    this.cause = cause;
  }
}

const settings = () => new alphaTab.Settings();

export function parseScore(bytes: Uint8Array): Score {
  let score: Score;
  try {
    score = alphaTab.importer.ScoreLoader.loadScoreFromBytes(bytes, settings());
  } catch (e) {
    throw new ScoreParseError(e);
  }
  if (score.tracks.length === 0) throw new ScoreParseError('no tracks');
  return score;
}

export function exportGp7(score: Score): Uint8Array {
  return new alphaTab.exporter.Gp7Exporter().export(score, settings());
}

const VOCAL_NAME = /vocal|voice|вокал|голос/i;

function trackKind(track: alphaTab.model.Track, tuning: Tuning | null): InstrumentKind {
  if (track.isPercussion) return 'drums';
  const program = track.playbackInfo.program;
  if (tuning) {
    if (program >= 32 && program <= 39) return 'bass';
    if (program >= 24 && program <= 31) return 'guitar';
    return tuning.length <= 5 && lowest(tuning) < 40 ? 'bass' : 'guitar';
  }
  if (VOCAL_NAME.test(track.name) || (program >= 52 && program <= 54)) return 'vocals';
  if (program <= 23) return 'keys';
  return 'other';
}

export function summarize(score: Score): ScoreSummary {
  return {
    title: score.title,
    artist: score.artist,
    bpm: score.tempo > 0 ? score.tempo : null,
    tracks: score.tracks.map((t) => {
      const tunings = t.staves[0]?.stringTuning.tunings ?? [];
      const tuning = !t.isPercussion && tunings.length > 0 ? [...tunings] : null;
      return { index: t.index, name: t.name, kind: trackKind(t, tuning), tuning, stringCount: tuning?.length ?? 0 };
    }),
  };
}

/** Moves every fretted staff's tuning by k semitones; frets stay, sounding pitches move. */
export function applyShift(score: Score, k: number): void {
  if (k === 0) return;
  for (const track of score.tracks) {
    if (track.isPercussion) continue;
    for (const staff of track.staves) {
      if (staff.stringTuning.tunings.length > 0) staff.stringTuning.tunings = staff.stringTuning.tunings.map((p) => p + k);
    }
  }
}
