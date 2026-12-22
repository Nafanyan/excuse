import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../data/supabase';
import { clearMustSetPassword } from './emailLink';

/** People land here from an emailed link or with a temporary password from the admin, and choose their own. */
export default function SetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) { setError('Минимум 8 символов'); return; }
    if (password !== repeat) { setError('Пароли не совпадают'); return; }
    const { error } = await supabase.auth.updateUser({ password, data: { temp_password: false } });
    if (error?.code === 'same_password') setError('Это ваш прежний пароль. Придумайте другой.');
    else if (error) setError('Не удалось сохранить пароль. Запросите новую ссылку на странице входа.');
    else { clearMustSetPassword(); navigate('/songs'); }
  }

  return (
    <main className="narrow">
      <h1>Придумайте пароль</h1>
      <form onSubmit={submit} className="stack">
        <label>
          Новый пароль
          <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <label>
          Повторите пароль
          <input type="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} />
        </label>
        {error && <p role="alert" className="error">{error}</p>}
        <button type="submit">Сохранить</button>
      </form>
    </main>
  );
}
