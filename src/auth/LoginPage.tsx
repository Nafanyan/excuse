import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { appUrl, supabase } from '../data/supabase';
import { clearMustSetPassword, linkFailed } from './emailLink';

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(linkFailed() ? 'Ссылка из письма устарела или уже использована. Запросите новую.' : null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setError('Неверная почта или пароль');
    else { clearMustSetPassword(); navigate('/songs'); }
  }

  async function google() {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: appUrl() } });
    if (error) setError('Не удалось войти через Google');
  }

  return (
    <main className="narrow">
      <h1>Вход</h1>
      <form onSubmit={submit} className="stack">
        <label>
          Почта
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Пароль
          <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p role="alert" className="error">{error}</p>}
        <button type="submit" disabled={busy}>Войти</button>
      </form>
      <button type="button" className="secondary" onClick={google}>Войти через Google</button>
      <p className="row between"><Link to="/register">Регистрация</Link><Link to="/forgot">Забыли пароль?</Link></p>
      <p className="muted">Доступ только для участников Excuse. Попросите админа добавить вас.</p>
    </main>
  );
}
