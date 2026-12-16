import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../data/supabase';

/** Invitees land here from the invite email and choose a password. */
export default function SetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) { setError('Минимум 8 символов'); return; }
    const { error } = await supabase.auth.updateUser({ password });
    if (error) setError('Не удалось сохранить пароль. Откройте ссылку из письма ещё раз.');
    else navigate('/songs');
  }

  return (
    <main className="narrow">
      <h1>Придумайте пароль</h1>
      <form onSubmit={submit} className="stack">
        <label>
          Новый пароль
          <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p role="alert" className="error">{error}</p>}
        <button type="submit">Сохранить</button>
      </form>
    </main>
  );
}
