import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createSetlist, listSetlists } from '../data/setlists';
import type { Setlist } from '../data/types';

export default function SetlistsPage() {
  const navigate = useNavigate();
  const [setlists, setSetlists] = useState<Setlist[]>([]);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');

  useEffect(() => { listSetlists().then(setSetlists).catch(() => {}); }, []);

  async function create(e: FormEvent) {
    e.preventDefault();
    const s = await createSetlist({ name: name.trim() || 'Концерт', date: date || null });
    navigate(`/setlists/${s.id}`);
  }

  return (
    <div className="stack">
      <h1>Программы концертов</h1>
      <ul className="list">
        {setlists.map((s) => (
          <li key={s.id}>
            <Link to={`/setlists/${s.id}`} className="song-row">
              <strong className="grow">{s.name}</strong>
              {s.date && <span className="muted">{new Date(s.date).toLocaleDateString('ru-RU')}</span>}
            </Link>
          </li>
        ))}
      </ul>
      <form onSubmit={create} className="card row wrap">
        <label>Название<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Клуб, 20 декабря" /></label>
        <label>Дата<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <button type="submit">Создать программу</button>
      </form>
    </div>
  );
}
