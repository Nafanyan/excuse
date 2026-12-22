import { useEffect, type ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthProvider';
import ForgotPasswordPage from './auth/ForgotPasswordPage';
import LoginPage from './auth/LoginPage';
import RegisterPage from './auth/RegisterPage';
import RequireAuth from './auth/RequireAuth';
import SetPasswordPage from './auth/SetPasswordPage';
import Layout from './layout/Layout';
import GroupPage from './group/GroupPage';
import SongListPage from './songs/SongListPage';
import SongPage from './songs/SongPage';
import CheckPage from './check/CheckPage';
import SetlistsPage from './setlists/SetlistsPage';
import SetlistPage from './setlists/SetlistPage';
import ConcertPage from './concert/ConcertPage';

/**
 * supabase-js reads the emailed link's token from the hash while loading; the router would overwrite it,
 * so routes start only afterwards. RequireAuth then holds the person on /set-password.
 */
function Router({ children }: { children: ReactNode }) {
  const { loading } = useAuth();
  useEffect(() => {
    if (!loading && window.location.search) window.history.replaceState(null, '', window.location.pathname + window.location.hash);
  }, [loading]);
  return loading ? <p className="muted">Загрузка…</p> : <HashRouter>{children}</HashRouter>;
}

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot" element={<ForgotPasswordPage />} />
          <Route path="/set-password" element={<RequireAuth><SetPasswordPage /></RequireAuth>} />
          <Route element={<RequireAuth><Layout /></RequireAuth>}>
            <Route path="/songs" element={<SongListPage />} />
            <Route path="/songs/:id" element={<SongPage />} />
            <Route path="/check" element={<CheckPage />} />
            <Route path="/setlists" element={<SetlistsPage />} />
            <Route path="/setlists/:id" element={<SetlistPage />} />
            <Route path="/group" element={<GroupPage />} />
          </Route>
          <Route path="/concert/:setlistId/:position" element={<RequireAuth><ConcertPage /></RequireAuth>} />
          <Route path="*" element={<Navigate to="/songs" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}
