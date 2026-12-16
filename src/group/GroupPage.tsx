import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { deleteInstrument, listInstruments, listMembers, renameMember, saveInstrument, TUNED_KINDS, validateInstrument, type InstrumentInput } from '../data/group';
import { KIND_LABELS, type Instrument, type InstrumentKind, type Profile } from '../data/types';
import { tuningName, type TunedKind } from '../tuning/tunings';
import MembersAdmin from './MembersAdmin';
import TuningPicker from './TuningPicker';

const isTuned = (k: InstrumentKind): k is TunedKind => (TUNED_KINDS as readonly string[]).includes(k);

function InstrumentForm({ initial, onSaved, onCancel }: { initial: InstrumentInput; onSaved: () => void; onCancel: () => void }) {
  const [i, setI] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<InstrumentInput>) => setI({ ...i, ...patch });

  async function save() {
    const problem = validateInstrument(i);
    if (problem) { setError(problem); return; }
    try { await saveInstrument(i); onSaved(); } catch (e) { setError((e as Error).message); }
  }

  return (
    <div className="card stack">
      <label>Название<input value={i.label} onChange={(e) => set({ label: e.target.value })} placeholder="Гитара, бас, ритм-гитара…" /></label>
      <label>
        Инструмент
        <select value={i.kind} onChange={(e) => {
          const kind = e.target.value as InstrumentKind;
          set({ kind, string_count: kind === 'bass' ? 4 : 6, low_tuning: null, high_tuning: null });
        }}>
          {Object.entries(KIND_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      {isTuned(i.kind) && (
        <>
          <label>
            Струн
            <select value={i.string_count} onChange={(e) => set({ string_count: Number(e.target.value), low_tuning: null, high_tuning: null })}>
              {(i.kind === 'bass' ? [4, 5, 6] : [6, 7, 8]).map((n) => <option key={n}>{n}</option>)}
            </select>
          </label>
          <TuningPicker label="Ниже этого строя не опускаемся" kind={i.kind} stringCount={i.string_count} value={i.low_tuning} onChange={(t) => set({ low_tuning: t })} />
          <TuningPicker label="Выше этого строя не поднимаемся" kind={i.kind} stringCount={i.string_count} value={i.high_tuning} onChange={(t) => set({ high_tuning: t })} />
        </>
      )}
      {error && <p role="alert" className="error">{error}</p>}
      <div className="row">
        <button onClick={save}>Сохранить</button>
        <button className="secondary" onClick={onCancel}>Отмена</button>
      </div>
    </div>
  );
}

function NameEditor({ initial, onSave, onCancel }: { initial: string; onSave: (name: string) => Promise<void>; onCancel: () => void }) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const trimmed = name.trim();
    if (!trimmed) { setError('Укажите имя'); return; }
    try { await onSave(trimmed); } catch (e) { setError((e as Error).message); }
  }

  return (
    <div className="stack">
      <label>Имя<input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></label>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="row">
        <button onClick={save}>Сохранить имя</button>
        <button className="secondary" onClick={onCancel}>Отмена</button>
      </div>
    </div>
  );
}

export default function GroupPage() {
  const { profile } = useAuth();
  const [members, setMembers] = useState<Profile[]>([]);
  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const [editing, setEditing] = useState<InstrumentInput | null>(null);
  const [renaming, setRenaming] = useState(false);

  const load = () => Promise.all([listMembers(), listInstruments()]).then(([m, i]) => { setMembers(m); setInstruments(i); });
  useEffect(() => { load(); }, []);

  const isAdmin = profile?.role === 'admin';
  const canEdit = (memberId: string) => isAdmin || memberId === profile?.id;

  return (
    <div className="stack">
      <h1>Группа Excuse</h1>
      {members.map((m) => (
        <section key={m.id} className="card stack">
          {renaming && m.id === profile?.id ? (
            <NameEditor
              initial={m.display_name}
              onCancel={() => setRenaming(false)}
              onSave={async (name) => { await renameMember(m.id, name); setRenaming(false); await load(); }}
            />
          ) : (
            <div className="row between">
              <h2>{m.display_name || 'Без имени'}</h2>
              {m.id === profile?.id && <button className="link" onClick={() => setRenaming(true)}>Изменить имя</button>}
            </div>
          )}
          {instruments.filter((i) => i.member_id === m.id).map((i) => (
            <div key={i.id} className="row between">
              <span>
                {i.label} <small className="muted">{KIND_LABELS[i.kind]}{isTuned(i.kind) && `, ${i.string_count} стр.`}</small>
                {isTuned(i.kind) && (
                  <div className="muted">
                    {i.low_tuning && i.high_tuning ? `от ${tuningName(i.low_tuning)} до ${tuningName(i.high_tuning)}` : 'пределы строя не заданы'}
                  </div>
                )}
              </span>
              {canEdit(m.id) && (
                <span className="row">
                  <button className="link" onClick={() => setEditing(i)}>Изменить</button>
                  <button className="link danger" onClick={() => confirm('Удалить инструмент?') && deleteInstrument(i.id).then(load)}>Удалить</button>
                </span>
              )}
            </div>
          ))}
          {editing && editing.member_id === m.id && (
            <InstrumentForm initial={editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
          )}
          {canEdit(m.id) && !editing && (
            <button className="secondary" onClick={() => setEditing({ member_id: m.id, kind: 'guitar', label: '', string_count: 6, low_tuning: null, high_tuning: null })}>
              + Инструмент
            </button>
          )}
        </section>
      ))}
      {isAdmin && profile && <MembersAdmin selfId={profile.id} />}
    </div>
  );
}
