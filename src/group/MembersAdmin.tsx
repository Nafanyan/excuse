import { useEffect, useState, type FormEvent } from 'react';
import { appUrl, supabase } from '../data/supabase';
import type { Profile } from '../data/types';

interface Pending { email: string; display_name: string }

/** Admin-only: choose whose email may register and block former members. */
export default function MembersAdmin({ selfId }: { selfId: string }) {
  const [members, setMembers] = useState<Profile[]>([]);
  const [pending, setPending] = useState<Pending[]>([]);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const load = () => {
    supabase.from('profiles').select('*').order('created_at').then(({ data }) => setMembers((data ?? []) as Profile[]));
    supabase.from('allowed_emails').select('email, display_name').order('created_at').then(({ data }) => setPending((data ?? []) as Pending[]));
  };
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

  async function add(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    const { data, error } = await supabase.rpc('add_member', { p_email: email, p_name: name });
    if (error) { setMessage('Не удалось добавить участника'); return; }
    setMessage(data === 'activated'
      ? `У ${email} уже есть аккаунт, доступ открыт`
      : `${email} теперь может зарегистрироваться. Отправьте ссылку: ${appUrl()}#/register`);
    setEmail(''); setName('');
    load();
  }

  async function cancel(p: Pending) {
    const { error } = await supabase.from('allowed_emails').delete().eq('email', p.email);
    if (error) setMessage(error.message); else load();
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
          <p className="muted small">Аккаунт есть, но доступ закрыт. Пока вы их не пустите, они ничего не видят.</p>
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
      {pending.length > 0 && (
        <>
          <h3>Ещё не зарегистрировались</h3>
          <ul className="list">
            {pending.map((p) => (
              <li key={p.email} className="row">
                <span>{p.display_name} <small className="muted">{p.email}</small></span>
                <button className="link danger" onClick={() => cancel(p)} aria-label={`Отменить ${p.email}`}>Отменить</button>
              </li>
            ))}
          </ul>
        </>
      )}
      <form onSubmit={add} className="stack">
        <h3>Добавить участника</h3>
        <label>Имя<input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>Почта<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <button type="submit">Добавить</button>
        {message && <p role="status">{message}</p>}
      </form>
    </section>
  );
}
