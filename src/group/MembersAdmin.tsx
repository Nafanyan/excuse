import { useEffect, useState, type FormEvent } from 'react';
import { appUrl, supabase } from '../data/supabase';
import type { Profile } from '../data/types';

/** Admin-only: invite members by email and block former members. */
export default function MembersAdmin({ selfId }: { selfId: string }) {
  const [members, setMembers] = useState<Profile[]>([]);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const load = () =>
    supabase.from('profiles').select('*').order('created_at').then(({ data }) => setMembers((data ?? []) as Profile[]));
  const waiting = members.filter((p) => !p.active);
  useEffect(() => { load(); }, []);

  async function call(body: Record<string, unknown>) {
    const { data, error } = await supabase.functions.invoke('invite-member', { body });
    if (error) {
      const ctx = (error as { context?: Response }).context;
      const detail = ctx ? await ctx.json().catch(() => null) : null;
      throw new Error(detail?.error ?? 'Ошибка запроса');
    }
    return data;
  }

  async function invite(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      await call({ op: 'invite', email, displayName: name, redirectTo: `${appUrl()}?invite=1` });
      setMessage(`Приглашение отправлено на ${email}`);
      setEmail(''); setName('');
      load();
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  async function remove(p: Profile) {
    if (!confirm(`Убрать ${p.display_name} из группы? Войти он больше не сможет, его песни останутся.`)) return;
    try { await call({ op: 'remove', userId: p.id }); load(); } catch (err) { setMessage((err as Error).message); }
  }

  async function admit(p: Profile) {
    const { error } = await supabase.from('profiles').update({ active: true }).eq('id', p.id);
    if (error) setMessage(error.message); else load();
  }

  return (
    <section className="stack">
      <h2>Участники</h2>
      <ul className="list">
        {members.filter((p) => p.active).map((p) => (
          <li key={p.id} className="row">
            <span>{p.display_name || 'Без имени'} {p.role === 'admin' && <small className="muted">админ</small>}</span>
            {p.id !== selfId && <button className="link danger" onClick={() => remove(p)}>Убрать</button>}
          </li>
        ))}
      </ul>
      {waiting.length > 0 && (
        <>
          <h3>Без доступа</h3>
          <p className="muted small">Вошли на сайт сами, без приглашения. Пока вы их не пустите, они ничего не видят.</p>
          <ul className="list">
            {waiting.map((p) => (
              <li key={p.id} className="row">
                <span>{p.display_name || 'Без имени'}</span>
                <button className="link" onClick={() => admit(p)} aria-label={`Пустить в группу ${p.display_name}`}>Пустить в группу</button>
              </li>
            ))}
          </ul>
        </>
      )}
      <form onSubmit={invite} className="stack">
        <h3>Добавить участника</h3>
        <label>Имя<input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>Почта<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <button type="submit">Пригласить</button>
        {message && <p role="status">{message}</p>}
      </form>
    </section>
  );
}
