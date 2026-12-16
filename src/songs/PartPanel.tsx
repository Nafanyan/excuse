import { useEffect, useState } from 'react';
import { downloadName, fetchPartFile, listVersions, loadPartScore, restoreVersion, updatePart, uploadNewVersion, type PartWithVersion } from '../data/parts';
import type { Instrument, PartFile, PartVersion } from '../data/types';
import type { Score } from '../score/loadScore';
import ScoreView, { type ViewMode } from '../score/ScoreView';

interface Props { part: PartWithVersion; songTitle: string; shift: number; instruments: Instrument[]; onChanged: () => void }

export default function PartPanel({ part, songTitle, shift, instruments, onChanged }: Props) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<ViewMode>('tab');
  const [score, setScore] = useState<Score | null>(null);
  const [versions, setVersions] = useState<(PartVersion & { file: PartFile })[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setScore(null);
    loadPartScore(part.file, shift).then(setScore).catch(() => setError('Не удалось загрузить партию'));
  }, [open, part.file, shift]);

  async function download() {
    const bytes = await fetchPartFile(part.file);
    const url = URL.createObjectURL(new Blob([bytes as BlobPart]));
    const a = Object.assign(document.createElement('a'), { href: url, download: downloadName(songTitle, part) });
    a.click();
    URL.revokeObjectURL(url);
  }

  async function upload(file: File) {
    setError(null);
    try { await uploadNewVersion(part, new Uint8Array(await file.arrayBuffer()), file.name); onChanged(); }
    catch (e) { setError((e as Error).message); }
  }

  return (
    <section className="card stack">
      <div className="row between wrap">
        <strong>{part.label}</strong>
        <select aria-label="Чья партия" value={part.instrument_id ?? ''} onChange={(e) => updatePart(part.id, { instrument_id: e.target.value || null }).then(onChanged)}>
          <option value="">ничья</option>
          {instruments.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}
        </select>
      </div>
      <div className="row wrap">
        <button className="secondary" onClick={() => setOpen(!open)}>{open ? 'Скрыть' : 'Показать'}</button>
        {open && (['tab', 'notation', 'both'] as ViewMode[]).map((m) => (
          <button key={m} className={m === mode ? '' : 'secondary'} onClick={() => setMode(m)}>
            {{ tab: 'Табы', notation: 'Ноты', both: 'Оба' }[m]}
          </button>
        ))}
        <button className="link" onClick={download}>Скачать .gp</button>
        <label className="link">
          Загрузить новую версию
          <input type="file" hidden accept=".gp,.gp3,.gp4,.gp5,.gpx,.gp7,.musicxml,.xml,.mxl" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </label>
        <button className="link" onClick={() => listVersions(part.id).then(setVersions)}>История</button>
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      {versions && (
        <ul className="list small">
          {versions.map((v) => (
            <li key={v.id} className="row between">
              <span>{new Date(v.created_at).toLocaleString('ru-RU')} · {v.file.source === 'songsterr' ? 'Songsterr' : 'файл'}</span>
              {v.id === part.current_version_id ? <span className="muted">текущая</span> : (
                <button className="link" onClick={() => restoreVersion(part.id, v.id).then(() => { setVersions(null); onChanged(); })}>Вернуть</button>
              )}
            </li>
          ))}
        </ul>
      )}
      {open && score && <ScoreView score={score} trackIndex={part.version.track_index} mode={mode} />}
      {open && !score && !error && <p className="muted">Загрузка…</p>}
    </section>
  );
}
