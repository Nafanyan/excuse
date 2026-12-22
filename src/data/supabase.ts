import { createClient } from '@supabase/supabase-js';
import { captureEmailLink } from '../auth/emailLink';

const url = import.meta.env.VITE_SUPABASE_URL ?? 'http://127.0.0.1:54321';
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY ?? 'missing-anon-key';

captureEmailLink(window.location.hash);

export const supabase = createClient(url, anonKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

/** URL of the app root, used for auth redirects (invites, OAuth). */
export const appUrl = () => `${window.location.origin}${import.meta.env.BASE_URL}`;
