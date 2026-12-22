import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { appUrl, supabase } from '../data/supabase';

const TEXT = {
  register: { title: 'Регистрация', hint: 'Зарегистрироваться может только тот, чью почту админ добавил в группу.' },
  forgot: { title: 'Забыли пароль?', hint: 'Введите почту, с которой вы регистрировались.' },
};

function explain(error: { status?: number; code?: string; message?: string }): string {
  // The database refuses emails that no admin added, and Auth reports it either as is or as a generic error.
  if (/email_not_allowed|Database error saving new user/.test(error.message ?? '')) return 'Этой почты нет в списке участников. Попросите админа добавить её.';
  if (error.status === 429) return 'Слишком много писем за короткое время. Попробуйте позже.';
  return 'Не удалось отправить письмо. Попробуйте позже или напишите админу.';
}

/** Registration and forgotten password: an emailed link proves the address, then the person chooses a password. */
export default function EmailLinkPage({ mode }: { mode: 'register' | 'forgot' }) {
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null); setSentTo(null);
    const { error } = mode === 'register'
      ? await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: appUrl() } })
      : await supabase.auth.resetPasswordForEmail(email, { redirectTo: appUrl() });
    setBusy(false);
    if (error) setError(explain(error)); else setSentTo(email);
  }

  return (
    <main className="narrow">
      <h1>{TEXT[mode].title}</h1>
      <p className="muted">{TEXT[mode].hint} Мы пришлём ссылку, по ней вы придумаете пароль.</p>
      <form onSubmit={submit} className="stack">
        <label>
          Почта
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        {error && <p role="alert" className="error">{error}</p>}
        {sentTo && <p role="status">Письмо отправлено на {sentTo}. Откройте ссылку из него. Если письма нет, проверьте спам.</p>}
        <button type="submit" disabled={busy}>Получить письмо</button>
      </form>
      <p><Link to="/login">← Вход</Link></p>
    </main>
  );
}
