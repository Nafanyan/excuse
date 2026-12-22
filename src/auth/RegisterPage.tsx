import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { saveInstrument } from '../data/group';
import { supabase } from '../data/supabase';
import { KIND_LABELS, type InstrumentKind } from '../data/types';

function explain(error: { code?: string; message?: string }): string {
  // The database refuses emails that no admin added, and Auth reports it either as is or as a generic error.
  if (/email_not_allowed|Database error saving new user/.test(error.message ?? '')) return 'Этой почты нет в списке участников. Попросите админа добавить её.';
  if (error.code === 'user_already_exists' || error.code === 'email_exists') return 'С этой почтой уже есть аккаунт. Войдите или попросите админа сбросить пароль.';
  return 'Не удалось зарегистрироваться. Попробуйте ещё раз.';
}

/** One form, no emails: the person says who they are and is let in at once. */
export default function RegisterPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [name, setName] = useState('');
  const [kinds, setKinds] = useState<InstrumentKind[]>([]);
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const toggle = (k: InstrumentKind) => setKinds((ks) => (ks.includes(k) ? ks.filter((x) => x !== k) : [...ks, k]));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) { setError('Напишите, как вас зовут'); return; }
    if (password.length < 8) { setError('Пароль: минимум 8 символов'); return; }
    setBusy(true); setError(null);
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { display_name: name.trim() } } });
    if (error || !data.user) { setBusy(false); setError(explain(error ?? {})); return; }
    if (!data.session) { setBusy(false); setError('Аккаунт создан, но сайт ждёт подтверждения почты. Напишите админу.'); return; }
    const member_id = data.user.id;
    // The account already exists here; a missed instrument can be added on the group page.
    await Promise.allSettled(kinds.map((kind) => saveInstrument({
      member_id, kind, label: KIND_LABELS[kind], string_count: kind === 'bass' ? 4 : 6, low_tuning: null, high_tuning: null,
    })));
    navigate('/songs');
  }

  return (
    <main className="narrow">
      <h1>Регистрация</h1>
      <form onSubmit={submit} className="stack">
        <label>
          Как вас зовут
          <input autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <fieldset className="chips">
          <legend>На чём играете</legend>
          {(Object.keys(KIND_LABELS) as InstrumentKind[]).map((k) => (
            <label key={k} className="chip">
              <input type="checkbox" checked={kinds.includes(k)} onChange={() => toggle(k)} />
              {KIND_LABELS[k]}
            </label>
          ))}
        </fieldset>
        <label>
          Почта
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Придумайте пароль
          <input type={visible ? 'text' : 'password'} autoComplete="new-password" required placeholder="минимум 8 символов" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button type="button" className="link" onClick={() => setVisible(!visible)}>{visible ? 'Скрыть пароль' : 'Показать пароль'}</button>
        {error && <p role="alert" className="error">{error}</p>}
        <button type="submit" disabled={busy}>Зарегистрироваться</button>
      </form>
      <p>Уже есть аккаунт? <Link to="/login">Войти</Link></p>
    </main>
  );
}
