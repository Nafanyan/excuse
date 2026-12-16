import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { deleteSetlist, getSetlist, setSetlistSongs, updateSetlist } from '../data/setlists';
import { listSongs, type SongListItem } from '../data/songs';
import type { Setlist, Song } from '../data/types';
import StatusBadge from '../songs/StatusBadge';
import OfflineStatus from '../offline/OfflineStatus';
import { useOfflineStatus } from '../offline/useOfflineStatus';

function Row({ song, index, onRemove, marker }: { song: Song; index: number; onRemove: () => void; marker?: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: song.id });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className="song-row sortable">
      <span className="handle" {...attributes} {...listeners} aria-label="Перетащить">⠿</span>
      <span className="muted">{index + 1}.</span>
      <span className="grow">
        <Link to={`/songs/${song.id}`}>{song.title}</Link> {song.status !== 'repertoire' && <StatusBadge status={song.status} />} {marker}
      </span>
      <button className="link danger" onClick={onRemove} aria-label={`Убрать ${song.title}`}>✕</button>
    </li>
  );
}

export default function SetlistPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [setlist, setSetlist] = useState<Setlist | null>(null);
  const [songs, setSongs] = useState<Song[]>([]);
  const [library, setLibrary] = useState<SongListItem[]>([]);
  const [adding, setAdding] = useState('');
  const report = useOfflineStatus(id, songs.map((s) => s.id).join());
  const missingSongs = new Set(report?.missing.map((m) => m.songId));
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const load = useCallback(() => getSetlist(id).then(({ setlist, songs }) => { setSetlist(setlist); setSongs(songs); }), [id]);
  useEffect(() => { load(); listSongs().then(setLibrary).catch(() => {}); }, [load]);

  const save = (next: Song[]) => { setSongs(next); setSetlistSongs(id, next.map((s) => s.id)).catch(load); };

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const from = songs.findIndex((s) => s.id === active.id), to = songs.findIndex((s) => s.id === over.id);
    save(arrayMove(songs, from, to));
  }

  if (!setlist) return <p className="muted">Загрузка…</p>;
  const available = library.filter((s) => !songs.some((x) => x.id === s.id))
    .sort((a, b) => Number(b.status === 'repertoire') - Number(a.status === 'repertoire') || a.title.localeCompare(b.title));

  return (
    <div className="stack">
      <Link to="/setlists">← Программы</Link>
      <div className="row wrap">
        <input className="title-input" aria-label="Название программы" defaultValue={setlist.name} onBlur={(e) => updateSetlist(id, { name: e.target.value })} />
        <input type="date" aria-label="Дата" defaultValue={setlist.date ?? ''} onChange={(e) => updateSetlist(id, { date: e.target.value || null })} />
      </div>
      <OfflineStatus report={report} />
      {songs.length > 0 && <Link className="button big" to={`/concert/${id}/0`}>▶ Концертный режим</Link>}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={songs.map((s) => s.id)} strategy={verticalListSortingStrategy}>
          <ol className="list">
            {songs.map((s, i) => <Row key={s.id} song={s} index={i} onRemove={() => save(songs.filter((x) => x.id !== s.id))}
              marker={missingSongs.has(s.id) ? <span className="badge warn">не скачано</span> : undefined} />)}
          </ol>
        </SortableContext>
      </DndContext>
      <div className="row wrap">
        <select aria-label="Добавить песню" value={adding} onChange={(e) => setAdding(e.target.value)}>
          <option value="">— выберите песню —</option>
          {available.map((s) => <option key={s.id} value={s.id}>{s.title}{s.status !== 'repertoire' ? ' (не в репертуаре)' : ''}</option>)}
        </select>
        <button disabled={!adding} onClick={() => { const s = library.find((x) => x.id === adding); if (s) save([...songs, s]); setAdding(''); }}>Добавить</button>
      </div>
      <button className="link danger" onClick={() => confirm('Удалить программу?') && deleteSetlist(id).then(() => navigate('/setlists'))}>Удалить программу</button>
    </div>
  );
}
