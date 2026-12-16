import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { registerSW } from 'virtual:pwa-register';
import { supabase } from './data/supabase';
import { shouldApplyUpdateNow } from './offline/updatePolicy';

// New versions are applied when the user is not in concert mode (applying reloads the page).
const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    const apply = () => {
      if (!shouldApplyUpdateNow(window.location.hash)) return false;
      window.removeEventListener('hashchange', apply);
      updateSW(true);
      return true;
    };
    if (!apply()) window.addEventListener('hashchange', apply);
  },
});
import './styles.css';

// Let supabase-js read auth tokens from the URL fragment before the hash router touches it.
supabase.auth.getSession().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
