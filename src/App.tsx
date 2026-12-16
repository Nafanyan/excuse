import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthProvider';
import LoginPage from './auth/LoginPage';
import RequireAuth from './auth/RequireAuth';
import SetPasswordPage from './auth/SetPasswordPage';
import Layout from './layout/Layout';
import GroupPage from './group/GroupPage';
import SongListPage from './songs/SongListPage';
import SongPage from './songs/SongPage';
import CheckPage from './check/CheckPage';
import SetlistsPage from './setlists/SetlistsPage';
import SetlistPage from './setlists/SetlistPage';

function Placeholder({ title }: { title: string }) {
  return <h1>{title}</h1>;
}

/** Invite links come back as ?invite=1; send the new member to choose a password. */
function InviteRedirect() {
  const { user } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (user && new URLSearchParams(window.location.search).get('invite') === '1') {
      window.history.replaceState(null, '', window.location.pathname + window.location.hash);
      navigate('/set-password');
    }
  }, [user, navigate]);
  return null;
}

export default function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <InviteRedirect />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/set-password" element={<RequireAuth><SetPasswordPage /></RequireAuth>} />
          <Route element={<RequireAuth><Layout /></RequireAuth>}>
            <Route path="/songs" element={<SongListPage />} />
            <Route path="/songs/:id" element={<SongPage />} />
            <Route path="/check" element={<CheckPage />} />
            <Route path="/setlists" element={<SetlistsPage />} />
            <Route path="/setlists/:id" element={<SetlistPage />} />
            <Route path="/group" element={<GroupPage />} />
          </Route>
          <Route path="/concert/:setlistId/:position" element={<RequireAuth><Placeholder title="Концерт" /></RequireAuth>} />
          <Route path="*" element={<Navigate to="/songs" replace />} />
        </Routes>
      </HashRouter>
    </AuthProvider>
  );
}
