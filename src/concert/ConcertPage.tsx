import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { listInstruments } from '../data/group';
import { listParts, loadPartScore, type PartWithVersion } from '../data/parts';
import { getSetlist, type SetlistItem, type SetlistWithSongs } from '../data/setlists';
import type { Instrument } from '../data/types';
import type { Score } from '../score/loadScore';
import ScoreView, { type ScoreViewHandle, type ViewMode } from '../score/ScoreView';
import { shiftTuning, tuningName } from '../tuning/tunings';
import { blockTitleForSong, isBlockStart } from '../setlists/blocks';
import LyricsScroller from './LyricsScroller';
import { pickPart, usePartPreference } from './usePartPreference';
import { useWakeLock } from './useWakeLock';

const MODE_KEY = 'excuse.concertMode';

/** Select of every song in the setlist, grouped by block, to jump straight to one. */
function SongPicker({ items, pos, onPick }: { items: SetlistItem[]; pos: number; onPick: (p: number) => void }) {
  const groups: { title: string | null; songs: { index: number; title: string }[] }[] = [];
  let n = 0;
  for (const it of items) {
    if (it.kind === 'block') groups.push({ title: it.title, songs: [] });
    else {
      if (groups.length === 0) groups.push({ title: null, songs: [] });
      groups[groups.length - 1].songs.push({ index: n++, title: it.song.title });
    }
  }
  const option = (s: { index: number; title: string }) => <option key={s.index} value={s.index}>{s.index + 1}. {s.title}</option>;
  return (
    <select className="song-picker" aria-label="Перейти к песне" value={pos} onChange={(e) => onPick(Number(e.target.value))}>
      {groups.map((g, i) => (g.title === null ? g.songs.map(option) : <optgroup key={i} label={g.title}>{g.songs.map(option)}</optgroup>))}
    </select>
  );
}

export default function ConcertPage() {
  const { setlistId = '', position = '0' } = useParams();
  const pos = Number(position);
  const navigate = useNavigate();
  const [data, setData] = useState<SetlistWithSongs | null>(null);
  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const [parts, setParts] = useState<PartWithVersion[] | null>(null);
  const [partsError, setPartsError] = useState(false);
  const [score, setScore] = useState<Score | null>(null);
  const [scoreError, setScoreError] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [lyricsSpeed, setLyricsSpeed] = useState(30);
  const [mode, setMode] = useState<ViewMode>(() => (localStorage.getItem(MODE_KEY) as ViewMode) || 'tab');
  const { preferred, set: setPreferred } = usePartPreference();
  const view = useRef<ScoreViewHandle>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  useWakeLock(playing);

  useEffect(() => { getSetlist(setlistId).then(setData).catch(() => {}); listInstruments().then(setInstruments).catch(() => {}); }, [setlistId]);

  const song = data?.songs[pos];
  const total = data?.songs.length ?? 0;

  useEffect(() => {
    setParts(null); setPartsError(false); setPlaying(false);
    if (song) listParts(song.id).then(setParts).catch(() => { setPartsError(true); setParts([]); });
  }, [song?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const choice = useMemo(() => (parts ? pickPart(parts, preferred) : null), [parts, preferred]);
  const part = choice?.kind === 'part' ? choice.part : null;

  useEffect(() => {
    setScore(null); setScoreError(false); setPlaying(false);
    if (part && song) loadPartScore(part.file, song.shift).then(setScore).catch(() => setScoreError(true));
  }, [part?.id, part?.file.id, song?.shift]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (p: number) => { if (p >= 0 && p < total) navigate(`/concert/${setlistId}/${p}`, { replace: true }); };
  const labelOf = (p: PartWithVersion) => instruments.find((i) => i.id === p.instrument_id)?.label ?? p.label;
  const showLyrics = !part || scoreError;

  function togglePlay() {
    if (part && score && !scoreError) view.current?.playPause();
    setPlaying(!playing);
  }

  function onTouchEnd(e: React.TouchEvent) {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x, dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 80 && Math.abs(dx) > 2 * Math.abs(dy)) go(dx < 0 ? pos + 1 : pos - 1);
  }

  if (!data) return <div className="concert"><p>Загрузка…</p></div>;
  if (!song) return <div className="concert"><p>В программе нет песни №{pos + 1}.</p><Link to={`/setlists/${setlistId}`}>К программе</Link></div>;

  const block = blockTitleForSong(data.items, pos);
  const tuning = part?.version.tuning ? tuningName(shiftTuning(part.version.tuning, song.shift)) : null;

  return (
    <div className="concert" onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }} onTouchEnd={onTouchEnd}>
      <header className="concert-head">
        <Link to={`/setlists/${setlistId}`} aria-label="К программе">✕</Link>
        <span>{pos + 1}/{total}</span>
        <SongPicker items={data.items} pos={pos} onPick={go} />
        {block && <span className={`block-name${isBlockStart(data.items, pos) ? ' block-start' : ''}`}>{block}</span>}
        <strong className="grow">{song.title}</strong>
        {tuning && <span>{tuning}</span>}
        {song.bpm && <span>{song.bpm} bpm</span>}
      </header>

      <nav className="concert-tabs">
        {parts?.map((p) => (
          <button key={p.id} className={part?.id === p.id ? 'active' : ''} onClick={() => setPreferred({ instrumentId: p.instrument_id ?? undefined, label: p.label })}>
            {labelOf(p)}
          </button>
        ))}
        <button className={choice?.kind === 'lyrics' ? 'active' : ''} onClick={() => setPreferred({ ...preferred, lyrics: true })}>Текст</button>
        {part && !scoreError && (['tab', 'notation', 'both'] as ViewMode[]).map((m) => (
          <button key={m} className={`mode ${m === mode ? 'active' : ''}`} onClick={() => { setMode(m); localStorage.setItem(MODE_KEY, m); }}>
            {{ tab: 'Табы', notation: 'Ноты', both: 'Оба' }[m]}
          </button>
        ))}
      </nav>

      <div className="concert-body" ref={scroller}>
        {partsError && <p className="warn">Партии не скачаны</p>}
        {part && scoreError && <p className="warn">Партия не скачана</p>}
        {part && !scoreError && score && (
          <ScoreView ref={view} score={score} trackIndex={part.version.track_index} mode={mode} dark
            player={{ speed, scrollElement: scroller.current, onFinished: () => setPlaying(false) }} />
        )}
        {part && !scoreError && !score && <p className="muted">Загрузка партии…</p>}
        {showLyrics && <LyricsScroller text={song.lyrics} playing={playing} speed={lyricsSpeed} />}
      </div>

      <footer className="concert-foot">
        <button onClick={() => go(pos - 1)} disabled={pos === 0} aria-label="Предыдущая">◀</button>
        <button className="play" onClick={togglePlay} aria-label={playing ? 'Пауза' : 'Старт'}>{playing ? '⏸' : '▶'}</button>
        <label className="speed">
          {showLyrics ? 'Скорость текста' : `Темп ${Math.round(speed * 100)}%`}
          {showLyrics
            ? <input type="range" min={5} max={120} value={lyricsSpeed} onChange={(e) => setLyricsSpeed(Number(e.target.value))} />
            : <input type="range" min={0.5} max={1.5} step={0.05} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} />}
        </label>
        <button onClick={() => go(pos + 1)} disabled={pos >= total - 1} aria-label="Следующая">▶▶</button>
      </footer>
    </div>
  );
}
