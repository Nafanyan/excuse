import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { appUrl, supabase } from '../data/supabase';

/** The quick way is a temporary password from the admin; the emailed link depends on the project's mail limits. */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null); setSentTo(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: appUrl() });
    setBusy(false);
    if (error) setError('Письмо сейчас не отправить. Попросите админа сбросить пароль.'); else setSentTo(email);
  }

  return (
    <main className="narrow">
      <h1>Забыли пароль?</h1>
      <p>Быстрее всего попросить админа: на странице «Группа» он нажмёт «Сбросить пароль» и пришлёт вам временный.</p>
      <p className="muted">Или получите ссылку на почту.</p>
      <form onSubmit={submit} className="stack">
        <label>
          Почта
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        {error && <p role="alert" className="error">{error}</p>}
        {sentTo && <p role="status">Письмо отправлено на {sentTo}. Если его нет, проверьте спам.</p>}
        <button type="submit" disabled={busy}>Получить письмо</button>
      </form>
      <p><Link to="/login">← Вход</Link></p>
    </main>
  );
}
