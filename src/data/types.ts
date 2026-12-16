import type { Tuning } from '../tuning/tunings';

export type Role = 'admin' | 'member';
export type SongStatus = 'proposed' | 'learning' | 'repertoire' | 'shelved';
export type InstrumentKind = 'guitar' | 'bass' | 'keys' | 'drums' | 'vocals' | 'other';
export type PartSource = 'file' | 'songsterr';

export const STATUS_LABELS: Record<SongStatus, string> = {
  proposed: 'Предложена',
  learning: 'Учим',
  repertoire: 'В репертуаре',
  shelved: 'Отложена',
};

export const KIND_LABELS: Record<InstrumentKind, string> = {
  guitar: 'Гитара',
  bass: 'Бас',
  keys: 'Клавиши',
  drums: 'Барабаны',
  vocals: 'Вокал',
  other: 'Другое',
};

export interface Profile { id: string; display_name: string; role: Role; active: boolean; created_at: string }

export interface Instrument {
  id: string;
  member_id: string;
  kind: InstrumentKind;
  label: string;
  string_count: number;
  low_tuning: Tuning | null;
  high_tuning: Tuning | null;
}

export interface Song {
  id: string;
  title: string;
  artist: string;
  songsterr_url: string | null;
  bpm: number | null;
  duration_sec: number | null;
  shift: number;
  status: SongStatus;
  notes: string;
  lyrics: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface Tag { id: string; name: string }

export interface PartFile { id: string; song_id: string; storage_path: string; source: PartSource; uploaded_by: string; created_at: string }

export interface Part { id: string; song_id: string; label: string; instrument_id: string | null; current_version_id: string | null; created_at: string }

export interface PartVersion { id: string; part_id: string; file_id: string; track_index: number; tuning: Tuning | null; uploaded_by: string; created_at: string }

export interface Setlist { id: string; name: string; date: string | null; created_by: string; created_at: string }
