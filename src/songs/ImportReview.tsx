import type { ReactNode } from 'react';
import { KIND_LABELS, type Instrument } from '../data/types';
import type { TrackSummary } from '../score/loadScore';
import { tuningName } from '../tuning/tunings';
import type { TrackMapping } from './matchTracks';

interface Props {
  tracks: TrackSummary[];
  instruments: Instrument[];
  mapping: TrackMapping[];
  onChange: (m: TrackMapping[]) => void;
  children?: ReactNode;
}

/** Track → band instrument mapping, editable before import. */
export default function ImportReview({ tracks, instruments, mapping, onChange, children }: Props) {
  const setFor = (trackIndex: number, instrumentId: string | null) =>
    onChange(mapping.map((m) => (m.trackIndex === trackIndex ? { ...m, instrumentId } : m)));

  return (
    <div className="stack">
      <table className="tracks">
        <thead><tr><th>Дорожка</th><th>Строй</th><th>Чья партия</th></tr></thead>
        <tbody>
          {tracks.map((t) => (
            <tr key={t.index}>
              <td>{t.name || `Дорожка ${t.index + 1}`} <small className="muted">{KIND_LABELS[t.kind]}</small></td>
              <td>{t.tuning ? tuningName(t.tuning) : '—'}</td>
              <td>
                <select
                  aria-label={`Инструмент для ${t.name}`}
                  value={mapping.find((m) => m.trackIndex === t.index)?.instrumentId ?? ''}
                  onChange={(e) => setFor(t.index, e.target.value || null)}
                >
                  <option value="">ничья</option>
                  {instruments.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {children}
    </div>
  );
}
