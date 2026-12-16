import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listInstruments, toCheckInstrument, TUNED_KINDS } from '../data/group';
import { importScoreFile } from '../data/parts';
import { createSong } from '../data/songs';
import type { Instrument } from '../data/types';
import TuningPicker from '../group/TuningPicker';
import { parseScore, summarize, type ScoreSummary } from '../score/loadScore';
import ImportReview from '../songs/ImportReview';
import { assignmentsFor, matchTracks, type TrackMapping } from '../songs/matchTracks';
import { parseSongsterrUrl } from '../songsterr/url';
import { checkSong, type Assignment } from '../tuning/check';
import type { TunedKind, Tuning } from '../tuning/tunings';
import VerdictCard from './VerdictCard';

type Mode = 'link' | 'file';
interface Loaded { bytes: Uint8Array; name: string; summary: ScoreSummary; mapping: TrackMapping[] }

const isTuned = (i: Instrument): i is Instrument & { kind: TunedKind } => (TUNED_KINDS as readonly string[]).includes(i.kind);

export default function CheckPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>('link');
  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [songTunings, setSongTunings] = useState<Record<string, Tuning | null>>({});
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Kept after a failed part import, so a retry imports into the same song instead of creating another.
  const [savedSongId, setSavedSongId] = useState<string | null>(null);

  useEffect(() => { listInstruments().then(setInstruments).catch(() => setError('Не удалось загрузить инструменты группы')); }, []);

  const tuned = instruments.filter(isTuned);
  const ref = url.trim() ? parseSongsterrUrl(url) : null;
  const badLink = mode === 'link' && url.trim() !== '' && !ref;

  useEffect(() => { if (ref && !title) setTitle(ref.slugTitle); }, [ref?.songId]); // eslint-disable-line react-hooks/exhaustive-deps

  const assignments: Assignment[] = useMemo(() => {
    if (mode === 'file') return loaded ? assignmentsFor(loaded.summary.tracks, loaded.mapping, instruments) : [];
    return tuned.flatMap((i, n) => {
      const t = songTunings[i.id];
      return t ? [{ instrument: toCheckInstrument(i), track: { index: n, name: i.label, tuning: t } }] : [];
    });
  }, [mode, loaded, instruments, tuned, songTunings]);

  const ready = mode === 'file' ? !!loaded : !!ref && assignments.length > 0;
  const result = ready ? checkSong(assignments) : null;
  const mainTuning = (assignments.find((a) => a.track.tuning.length >= 6) ?? assignments[0])?.track.tuning ?? null;
  const shift = result?.verdict.kind === 'shift' ? result.verdict.semitones : 0;

  async function pickFile(file: File) {
    setError(null);
    const bytes = new Uint8Array(await file.arrayBuffer());
    try {
      const summary = summarize(parseScore(bytes));
      setLoaded({ bytes, name: file.name, summary, mapping: matchTracks(summary.tracks, instruments) });
      setTitle(summary.title || file.name.replace(/\.[^.]+$/, ''));
      setArtist(summary.artist);
    } catch (e) {
      setLoaded(null);
      setError((e as Error).message);
    }
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      let songId = savedSongId;
      if (!songId) {
        const song = await createSong({
          title: title.trim() || 'Без названия',
          artist: artist.trim(),
          status: 'proposed',
          shift,
          songsterr_url: ref?.url ?? null,
          bpm: mode === 'file' ? loaded?.summary.bpm ?? null : null,
        });
        songId = song.id;
        setSavedSongId(songId);
      }
      if (mode === 'file' && loaded) await importScoreFile(songId, loaded.bytes, 'file', loaded.mapping, loaded.name);
      navigate(`/songs/${songId}`);
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <div className="stack">
      <h1>Проверить песню</h1>
      <div role="tablist" className="row">
        <button role="tab" aria-selected={mode === 'link'} className={mode === 'link' ? '' : 'secondary'} onClick={() => setMode('link')}>Ссылка</button>
        <button role="tab" aria-selected={mode === 'file'} className={mode === 'file' ? '' : 'secondary'} onClick={() => setMode('file')}>Файл</button>
      </div>

      {mode === 'link' ? (
        <section className="stack">
          <label>Ссылка на Songsterr<input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.songsterr.com/a/wsa/…" /></label>
          {badLink && <p role="alert" className="error">Ссылка не похожа на песню с Songsterr</p>}
          {ref && (
            <>
              <p className="muted">
                Откройте песню на Songsterr: строй каждой дорожки написан над табами (например «Drop D» или «D A D G B E»).
                Выберите его для каждого инструмента.{' '}
                <a href={ref.url} target="_blank" rel="noreferrer">Открыть Songsterr</a>
              </p>
              {tuned.length === 0 && <p className="muted">В карточке группы нет гитар и басов с пределами строя.</p>}
              {tuned.map((i) => (
                <TuningPicker key={i.id} label={`${i.label}: строй в песне`} kind={i.kind} stringCount={i.string_count}
                  value={songTunings[i.id] ?? null} onChange={(t) => setSongTunings({ ...songTunings, [i.id]: t })} />
              ))}
            </>
          )}
        </section>
      ) : (
        <section className="stack">
          <label>
            Файл Guitar Pro или MusicXML
            <input type="file" accept=".gp,.gp3,.gp4,.gp5,.gpx,.gp7,.musicxml,.xml,.mxl" onChange={(e) => e.target.files?.[0] && pickFile(e.target.files[0])} />
          </label>
          {loaded && (
            <ImportReview tracks={loaded.summary.tracks} instruments={instruments} mapping={loaded.mapping} onChange={(mapping) => setLoaded({ ...loaded, mapping })} />
          )}
        </section>
      )}

      {result && <VerdictCard result={result} songTuning={mainTuning} />}
      {error && <p role="alert" className="error">{error}</p>}

      {(ready || (mode === 'link' && ref)) && (
        <section className="card stack">
          <div className="row wrap">
            <label>Название<input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
            <label>Исполнитель<input value={artist} onChange={(e) => setArtist(e.target.value)} /></label>
          </div>
          <p className="muted small">Песня сохранится со статусом «Предложена»{shift !== 0 && ' и сдвигом из проверки'}. Все участники увидят её в списке.</p>
          <button onClick={save} disabled={saving}>Сохранить в библиотеку</button>
        </section>
      )}
    </div>
  );
}
