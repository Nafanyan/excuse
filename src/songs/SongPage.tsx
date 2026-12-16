import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { listInstruments, listMembers } from '../data/group';
import { importScoreFile, listParts, type PartWithVersion } from '../data/parts';
import { getSong, markViewed, setTags, updateSong, type SongListItem } from '../data/songs';
import { STATUS_LABELS, type Instrument, type Profile, type SongStatus } from '../data/types';
import { parseScore, summarize, type ScoreSummary } from '../score/loadScore';
import { shiftTuning, tuningName } from '../tuning/tunings';
import { formatDuration, parseDuration } from '../util/duration';
import { semitones } from '../util/ru';
import ImportReview from './ImportReview';
import { matchTracks, type TrackMapping } from './matchTracks';
import PartPanel from './PartPanel';
import { cacheSong } from '../offline/cache';

interface PendingImport { bytes: Uint8Array; name: string; summary: ScoreSummary; mapping: TrackMapping[] }

export function shiftLabel(shift: number): string {
  if (shift === 0) return 'как в оригинале';
  return `${shift > 0 ? 'выше' : 'ниже'} на ${semitones(shift)}`;
}

export default function SongPage() {
  const { id = '' } = useParams();
  const [song, setSong] = useState<SongListItem | null>(null);
  const [draft, setDraft] = useState<Partial<SongListItem> & { tagText?: string; durationText?: string }>({});
  const [parts, setParts] = useState<PartWithVersion[]>([]);
  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const [members, setMembers] = useState<Profile[]>([]);
  const [pending, setPending] = useState<PendingImport | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const s = await getSong(id);
    setSong(s);
    setDraft({ ...s, tagText: s.tags.map((t) => t.name).join(', '), durationText: s.duration_sec ? formatDuration(s.duration_sec) : '' });
    setParts(await listParts(id));
  }, [id]);

  useEffect(() => {
    cacheSong(id).catch(() => {});
    load().then(() => markViewed(id)).catch(() => setMessage('Песня не найдена'));
    listInstruments().then(setInstruments).catch(() => {});
    listMembers().then(setMembers).catch(() => {});
  }, [id, load]);

  if (!song) return <p className="muted">{message ?? 'Загрузка…'}</p>;

  const firstTuned = parts.find((p) => p.version.tuning && p.version.tuning.length >= 6) ?? parts.find((p) => p.version.tuning);
  const author = members.find((m) => m.id === song.created_by)?.display_name;

  async function save() {
    const { tagText, durationText, tags: _t, isNew: _n, ...rest } = draft;
    const duration = parseDuration(durationText ?? '');
    if (duration === 'invalid') { setMessage('Длительность в формате м:сс'); return; }
    setBusy(true);
    setMessage(null);
    try {
      await updateSong(id, {
        title: rest.title, artist: rest.artist, status: rest.status, notes: rest.notes, lyrics: rest.lyrics,
        bpm: rest.bpm || null, duration_sec: duration, shift: rest.shift ?? 0, songsterr_url: rest.songsterr_url || null,
      });
      await setTags(id, (tagText ?? '').split(','));
      await markViewed(id);
      setMessage('Сохранено');
      await load();
    } catch (e) {
      setMessage(`Не удалось сохранить: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  async function pickFile(file: File) {
    setMessage(null);
    const bytes = new Uint8Array(await file.arrayBuffer());
    try {
      const summary = summarize(parseScore(bytes));
      setPending({ bytes, name: file.name, summary, mapping: matchTracks(summary.tracks, instruments) });
    } catch (e) {
      setMessage((e as Error).message);
    }
  }

  async function confirmImport() {
    if (!pending || busy) return;
    setBusy(true);
    try {
      await importScoreFile(id, pending.bytes, 'file', pending.mapping, pending.name);
      if (!song!.bpm && pending.summary.bpm) await updateSong(id, { bpm: pending.summary.bpm });
      setPending(null);
      await load();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const set = (patch: Partial<typeof draft>) => setDraft({ ...draft, ...patch });

  return (
    <div className="stack">
      <Link to="/songs">← Песни</Link>
      <h1>{song.title} <small className="muted">{song.artist}</small></h1>
      <p className="muted">
        {firstTuned?.version.tuning && <>Строй: <strong>{tuningName(shiftTuning(firstTuned.version.tuning, song.shift))}</strong> ({shiftLabel(song.shift)}) · </>}
        {song.duration_sec && <>{formatDuration(song.duration_sec)} · </>}
        {song.bpm && <>{song.bpm} bpm · </>}
        {author && <>добавил {author}, </>}{new Date(song.created_at).toLocaleDateString('ru-RU')}
        {song.songsterr_url && <> · <a href={song.songsterr_url} target="_blank" rel="noreferrer">Songsterr</a></>}
      </p>

      <section className="card stack">
        <div className="row wrap">
          <label>Название<input value={draft.title ?? ''} onChange={(e) => set({ title: e.target.value })} /></label>
          <label>Исполнитель<input value={draft.artist ?? ''} onChange={(e) => set({ artist: e.target.value })} /></label>
          <label>
            Статус
            <select value={draft.status} onChange={(e) => set({ status: e.target.value as SongStatus })}>
              {Object.entries(STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label>Длительность<input value={draft.durationText ?? ''} placeholder="м:сс" onChange={(e) => set({ durationText: e.target.value })} /></label>
          <label>BPM<input type="number" min={20} max={400} value={draft.bpm ?? ''} onChange={(e) => set({ bpm: Number(e.target.value) || null })} /></label>
          <label>
            Сдвиг, полутоны
            <input type="number" min={-12} max={12} value={draft.shift ?? 0} onChange={(e) => set({ shift: Number(e.target.value) })} />
          </label>
        </div>
        <label>Теги через запятую<input value={draft.tagText ?? ''} onChange={(e) => set({ tagText: e.target.value })} placeholder="кавер, медляк" /></label>
        <label>Заметки<textarea rows={3} value={draft.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} /></label>
        <label>
          Текст
          <textarea className="mono" rows={12} value={draft.lyrics ?? ''} onChange={(e) => set({ lyrics: e.target.value })} />
        </label>
        <div className="row wrap">
          <button onClick={save} disabled={busy}>Сохранить</button>
          <label className="link">
            Загрузить текст из .txt
            <input type="file" hidden accept=".txt,text/plain" onChange={async (e) => { const f = e.target.files?.[0]; if (f) set({ lyrics: await f.text() }); }} />
          </label>
          {message && <span role="status">{message}</span>}
        </div>
      </section>

      <h2>Партии</h2>
      {parts.length === 0 && <p className="muted">Партий пока нет.</p>}
      {parts.map((p) => (
        <PartPanel key={p.id} part={p} songTitle={song.title} shift={song.shift} instruments={instruments} onChanged={load} />
      ))}
      <label className="button secondary">
        Загрузить файл партий (Guitar Pro, MusicXML)
        <input type="file" hidden accept=".gp,.gp3,.gp4,.gp5,.gpx,.gp7,.musicxml,.xml,.mxl" onChange={(e) => e.target.files?.[0] && pickFile(e.target.files[0])} />
      </label>
      {pending && (
        <section className="card stack">
          <h3>{pending.name}</h3>
          <ImportReview tracks={pending.summary.tracks} instruments={instruments} mapping={pending.mapping} onChange={(mapping) => setPending({ ...pending, mapping })} />
          <div className="row">
            <button onClick={confirmImport} disabled={busy}>Добавить партии</button>
            <button className="secondary" onClick={() => setPending(null)}>Отмена</button>
          </div>
        </section>
      )}
    </div>
  );
}
