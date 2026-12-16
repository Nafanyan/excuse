import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listMembers } from '../data/group';
import { listSongs, listTags, type SongFilter, type SongListItem } from '../data/songs';
import { STATUS_LABELS, type Profile, type SongStatus, type Tag } from '../data/types';
import StatusBadge from './StatusBadge';

const norm = (t: string) => t.toLowerCase().replace(/ё/g, 'е');

export default function SongListPage() {
  const [filter, setFilter] = useState<SongFilter>({});
  const [songs, setSongs] = useState<SongListItem[] | null>(null);
  const [tags, setTags] = useState<Tag[]>([]);
  const [members, setMembers] = useState<Profile[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => { listTags().then(setTags).catch(() => {}); listMembers().then(setMembers).catch(() => {}); }, []);
  useEffect(() => {
    listSongs(filter).then(setSongs).catch(() => setError('Не удалось загрузить песни'));
  }, [filter]);

  const set = (patch: SongFilter) => setFilter((f) => ({ ...f, ...patch }));
  const q = norm(query.trim());
  const shown = songs?.filter((s) => !q || norm(`${s.title} ${s.artist}`).includes(q)) ?? null;
  const author = (id: string) => members.find((m) => m.id === id)?.display_name ?? '';

  return (
    <div className="stack">
      <div className="row between">
        <h1>Песни</h1>
        <Link className="button" to="/check">+ Добавить / проверить</Link>
      </div>
      <input type="search" aria-label="Поиск" placeholder="Поиск по названию или исполнителю" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="row wrap filters">
        <label>
          Статус
          <select value={filter.status ?? ''} onChange={(e) => set({ status: (e.target.value || undefined) as SongStatus | undefined })}>
            <option value="">все</option>
            {Object.entries(STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label>
          Тег
          <select value={filter.tagId ?? ''} onChange={(e) => set({ tagId: e.target.value || undefined })}>
            <option value="">все</option>
            {tags.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
        <label>
          Добавил
          <select value={filter.createdBy ?? ''} onChange={(e) => set({ createdBy: e.target.value || undefined })}>
            <option value="">все</option>
            {members.map((m) => <option key={m.id} value={m.id}>{m.display_name}</option>)}
          </select>
        </label>
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      {shown && shown.length === 0 && <p className="muted">Песен не найдено.</p>}
      <ul className="list">
        {shown?.map((s) => (
          <li key={s.id}>
            <Link to={`/songs/${s.id}`} className="song-row">
              {s.isNew && <span className="dot" aria-label="новое" />}
              <span className="grow">
                <strong>{s.title}</strong> <span className="muted">{s.artist}</span>
                <div className="row wrap small">
                  <StatusBadge status={s.status} />
                  {s.tags.map((t) => <span key={t.id} className="tag">{t.name}</span>)}
                  {author(s.created_by) && <span className="muted">добавил {author(s.created_by)}</span>}
                </div>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
