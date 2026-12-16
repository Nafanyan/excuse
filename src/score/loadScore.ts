import * as alphaTab from '@coderline/alphatab';
import type { InstrumentKind } from '../data/types';
import type { Tuning } from '../tuning/tunings';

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
const GUITAR_NAME = /guitar|гитар/i;
const BASS_NAME = /bass|бас/i;

/**
 * The MIDI program decides the kind: GP3–5 files give every non-drum track a string tuning,
 * so a tuning alone does not mean a guitar.
 */
function trackKind(track: alphaTab.model.Track): InstrumentKind {
  if (track.isPercussion) return 'drums';
  const program = track.playbackInfo.program;
  if (program >= 24 && program <= 31) return 'guitar';
  if (program >= 32 && program <= 39) return 'bass';
  if (VOCAL_NAME.test(track.name) || (program >= 52 && program <= 54)) return 'vocals';
  if (BASS_NAME.test(track.name)) return 'bass';
  if (GUITAR_NAME.test(track.name)) return 'guitar';
  if (program <= 23) return 'keys';
  return 'other';
}

export function summarize(score: Score): ScoreSummary {
  return {
    title: score.title,
    artist: score.artist,
    bpm: score.tempo > 0 ? score.tempo : null,
    tracks: score.tracks.map((t) => {
      const kind = trackKind(t);
      const tunings = t.staves[0]?.stringTuning.tunings ?? [];
      // Only guitars and basses have a tuning that matters for the check.
      const tuning = (kind === 'guitar' || kind === 'bass') && tunings.length > 0 ? [...tunings] : null;
      return { index: t.index, name: t.name, kind, tuning, stringCount: tuning?.length ?? 0 };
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
