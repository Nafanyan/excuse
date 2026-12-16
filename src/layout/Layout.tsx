import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import InstallHint from '../offline/InstallHint';

export default function Layout() {
  const { signOut } = useAuth();
  return (
    <>
      <nav className="topnav">
        <strong>Excuse</strong>
        <NavLink to="/songs">Песни</NavLink>
        <NavLink to="/check">Проверить</NavLink>
        <NavLink to="/setlists">Программы</NavLink>
        <NavLink to="/group">Группа</NavLink>
        <button className="link" onClick={signOut}>Выйти</button>
      </nav>
      <InstallHint />
      <main className="page"><Outlet /></main>
    </>
  );
}
