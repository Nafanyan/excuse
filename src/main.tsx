import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { registerSW } from 'virtual:pwa-register';
import { supabase } from './data/supabase';

registerSW({ immediate: true });
import './styles.css';

// Let supabase-js read auth tokens from the URL fragment before the hash router touches it.
supabase.auth.getSession().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
