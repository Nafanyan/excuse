import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { deleteSetlist, getSetlist, setSetlistItems, updateSetlist, type SetlistItem } from '../data/setlists';
import { listSongs, type SongListItem } from '../data/songs';
import type { Setlist, Song } from '../data/types';
import StatusBadge from '../songs/StatusBadge';
import OfflineStatus from '../offline/OfflineStatus';
import { useOfflineStatus } from '../offline/useOfflineStatus';
import { formatDuration } from '../util/duration';
import { songsCount } from '../util/ru';
import { blockTotals, songIndexAt, type BlockTotal } from './blocks';

const itemId = (it: SetlistItem, i: number) => (it.kind === 'song' ? it.song.id : `block:${i}`);

function sumText(t: BlockTotal): string {
  return formatDuration(t.sec) + (t.missing ? ` (+${t.missing} без длительности)` : '');
}

function BlockRow({ id, title, total, onRename, onRemove }:
  { id: string; title: string; total: BlockTotal; onRename: (t: string) => void; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });
  const [editing, setEditing] = useState(false);
  function finish(value: string) {
    setEditing(false);
    if (value.trim() && value.trim() !== title) onRename(value.trim());
  }
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className="song-row sortable block-row">
      <span className="handle" {...attributes} {...listeners} aria-label="Перетащить">⠿</span>
      {editing
        ? <input autoFocus aria-label="Название блока" defaultValue={title} className="grow"
            onKeyDown={(e) => { if (e.key === 'Enter') finish(e.currentTarget.value); if (e.key === 'Escape') setEditing(false); }}
            onBlur={(e) => finish(e.target.value)} />
        : <strong className="grow">{title}</strong>}
      <span className="muted">{sumText(total)}</span>
      {!editing && <button className="link" onClick={() => setEditing(true)} aria-label={`Переименовать ${title}`}>✎</button>}
      <button className="link danger" onClick={onRemove} aria-label={`Убрать блок ${title}`}>✕</button>
    </li>
  );
}

function Row({ song, index, setlistId, onRemove, marker }: { song: Song; index: number; setlistId: string; onRemove: () => void; marker?: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: song.id });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className="song-row sortable">
      <span className="handle" {...attributes} {...listeners} aria-label="Перетащить">⠿</span>
      <span className="muted">{index + 1}.</span>
      <span className="grow">
        <Link to={`/songs/${song.id}`}>{song.title}</Link> {song.status !== 'repertoire' && <StatusBadge status={song.status} />} {marker}
      </span>
      <span className="muted">{song.duration_sec ? formatDuration(song.duration_sec) : '—'}</span>
      <Link className="link" to={`/concert/${setlistId}/${index}`} aria-label={`Концертный режим с ${song.title}`}>▶</Link>
      <button className="link danger" onClick={onRemove} aria-label={`Убрать ${song.title}`}>✕</button>
    </li>
  );
}

export default function SetlistPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [setlist, setSetlist] = useState<Setlist | null>(null);
  const [items, setItems] = useState<SetlistItem[]>([]);
  const songs = items.flatMap((i) => (i.kind === 'song' ? [i.song] : []));
  const [library, setLibrary] = useState<SongListItem[]>([]);
  const [adding, setAdding] = useState('');
  const report = useOfflineStatus(id, songs.map((s) => s.id).join());
  const missingSongs = new Set(report?.missing.map((m) => m.songId));
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const load = useCallback(() => getSetlist(id).then(({ setlist, items }) => { setSetlist(setlist); setItems(items); }), [id]);
  useEffect(() => { load(); listSongs().then(setLibrary).catch(() => {}); }, [load]);

  const save = (next: SetlistItem[]) => { setItems(next); setSetlistItems(id, next).catch(load); };
  const ids = items.map(itemId);

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    save(arrayMove(items, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
  }

  if (!setlist) return <p className="muted">Загрузка…</p>;
  const totals = blockTotals(items);
  let blockNo = -1;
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
      <p>Всего {formatDuration(totals.total.sec)} · {songsCount(totals.total.songs)}{totals.total.missing ? ` (+${totals.total.missing} без длительности)` : ''}</p>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ol className="list">
            {items.map((it, i) => {
              const without = () => save(items.filter((_, j) => j !== i));
              if (it.kind === 'block') {
                blockNo++;
                return <BlockRow key={ids[i]} id={ids[i]} title={it.title} total={totals.blocks[blockNo]} onRemove={without}
                  onRename={(title) => save(items.map((x, j) => (j === i ? { kind: 'block', title } : x)))} />;
              }
              const s = it.song;
              return <Row key={s.id} song={s} index={songIndexAt(items, i)} setlistId={id} onRemove={without}
                marker={missingSongs.has(s.id) ? <span className="badge warn">не скачано</span> : undefined} />;
            })}
          </ol>
        </SortableContext>
      </DndContext>
      <div className="row wrap">
        <select aria-label="Добавить песню" value={adding} onChange={(e) => setAdding(e.target.value)}>
          <option value="">— выберите песню —</option>
          {available.map((s) => <option key={s.id} value={s.id}>{s.title}{s.status !== 'repertoire' ? ' (не в репертуаре)' : ''}</option>)}
        </select>
        <button disabled={!adding} onClick={() => { const s = library.find((x) => x.id === adding); if (s) save([...items, { kind: 'song', song: s }]); setAdding(''); }}>Добавить</button>
        <button className="secondary" onClick={() => save([...items, { kind: 'block', title: `Блок ${totals.blocks.length + 1}` }])}>Добавить блок</button>
      </div>
      <button className="link danger" onClick={() => confirm('Удалить программу?') && deleteSetlist(id).then(() => navigate('/setlists'))}>Удалить программу</button>
    </div>
  );
}
