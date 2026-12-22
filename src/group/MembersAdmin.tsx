import { useEffect, useState, type FormEvent } from 'react';
import { appUrl, supabase } from '../data/supabase';
import type { Profile } from '../data/types';

interface Pending { email: string; display_name: string }

/** Admin-only: choose whose email may register and block former members. */
export default function MembersAdmin({ selfId }: { selfId: string }) {
  const [members, setMembers] = useState<Profile[]>([]);
  const [pending, setPending] = useState<Pending[]>([]);
  const [email, setEmail] = useState('');
  const [share, setShare] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = () => {
    supabase.from('profiles').select('*').order('created_at').then(({ data }) => setMembers((data ?? []) as Profile[]));
    supabase.from('allowed_emails').select('email, display_name').order('created_at').then(({ data }) => setPending((data ?? []) as Pending[]));
  };
  const say = (text: string | null, toShare: string | null = null) => { setMessage(text); setShare(toShare); setCopied(false); };
  const registerLink = (address: string) => `${appUrl()}#/register?email=${encodeURIComponent(address.trim())}`;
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
    say(null);
    const { data, error } = await supabase.rpc('add_member', { p_email: email, p_name: '' });
    if (error) { say('Не удалось добавить участника'); return; }
    if (data === 'activated') say(`У ${email} уже есть аккаунт, доступ открыт`);
    else say('Готово. Отправьте человеку ссылку, дальше он сам:', registerLink(email));
    setEmail('');
    load();
  }

  async function resetPassword(p: Profile) {
    if (!confirm(`Сбросить пароль: ${p.display_name}? Старый перестанет работать.`)) return;
    const { data, error } = await supabase.rpc('reset_member_password', { p_user_id: p.id });
    if (error) { say('Не удалось сбросить пароль'); return; }
    say(`Временный пароль для ${p.display_name}. После входа сайт попросит придумать свой:`, data as string);
  }

  async function copy() {
    await navigator.clipboard.writeText(share ?? '').then(() => setCopied(true)).catch(() => {});
  }

  async function cancel(p: Pending) {
    const { error } = await supabase.from('allowed_emails').delete().eq('email', p.email);
    if (error) say(error.message); else load();
  }

  async function remove(p: Profile) {
    if (!confirm(`Убрать ${p.display_name} из группы? Войти он больше не сможет, его песни останутся.`)) return;
    try { await call({ op: 'remove', userId: p.id }); load(); } catch (err) { say((err as Error).message); }
  }

  async function admit(p: Profile) {
    const { error } = await supabase.from('profiles').update({ active: true }).eq('id', p.id);
    if (error) say(error.message); else load();
  }

  return (
    <section className="stack">
      <h2>Участники</h2>
      <ul className="list">
        {members.filter((p) => p.active).map((p) => (
          <li key={p.id} className="row">
            <span>{p.display_name || 'Без имени'} {p.role === 'admin' && <small className="muted">админ</small>}</span>
            {p.id !== selfId && p.role !== 'admin' && <button className="link" onClick={() => resetPassword(p)} aria-label={`Сбросить пароль ${p.display_name}`}>Сбросить пароль</button>}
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
                <button className="link" onClick={() => say(`Ссылка для ${p.email}:`, registerLink(p.email))} aria-label={`Ссылка для ${p.email}`}>Ссылка</button>
                <button className="link danger" onClick={() => cancel(p)} aria-label={`Отменить ${p.email}`}>Отменить</button>
              </li>
            ))}
          </ul>
        </>
      )}
      <form onSubmit={add} className="stack">
        <h3>Добавить участника</h3>
        <p className="muted small">Имя, инструмент и пароль человек выберет сам.</p>
        <label>Почта<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <button type="submit">Добавить</button>
      </form>
      {message && (
        <div role="status" className="card stack">
          <span>{message}</span>
          {share && <><code className="share">{share}</code><button type="button" onClick={copy}>{copied ? 'Скопировано' : 'Скопировать'}</button></>}
        </div>
      )}
    </section>
  );
}
