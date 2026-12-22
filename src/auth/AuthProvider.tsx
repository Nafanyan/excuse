import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../data/supabase';
import type { Profile } from '../data/types';
import { clearMustSetPassword } from './emailLink';

interface AuthState {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

/**
 * The user of the session stored by supabase-js. Offline, an expired access token cannot be refreshed and
 * getSession() returns null although the session is still stored; the app then works read-only from cache.
 * An explicit sign-out removes the stored session, so this returns null after it.
 */
export function storedUser(): User | null {
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !/^sb-.+-auth-token$/.test(key)) continue;
    try {
      const user = JSON.parse(localStorage.getItem(key) ?? 'null')?.user;
      if (user?.id) return user as User;
    } catch { /* ignore broken entries */ }
  }
  return null;
}

const AuthContext = createContext<AuthState>({ user: null, profile: null, loading: true, signOut: async () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession()
      .then(({ data }) => setUser(data.session?.user ?? storedUser()))
      .catch(() => setUser(storedUser()))
      .finally(() => setLoading(false));
    const { data } = supabase.auth.onAuthStateChange((event, session) =>
      setUser(session?.user ?? (event === 'SIGNED_OUT' ? null : storedUser())));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) { setProfile(null); return; }
    supabase.from('profiles').select('*').eq('id', user.id).single().then(({ data }) => {
      if (data) {
        setProfile(data as Profile);
        localStorage.setItem('excuse.profile', JSON.stringify(data));
      } else {
        const cached = localStorage.getItem('excuse.profile');
        if (cached) setProfile(JSON.parse(cached));
      }
    });
  }, [user]);

  const signOut = async () => { await supabase.auth.signOut(); clearMustSetPassword(); };
  return <AuthContext.Provider value={{ user, profile, loading, signOut }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
