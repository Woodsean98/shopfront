import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { supabase } from '@/lib/supabase';
import type { Business, Profile } from '@/lib/types';

type AuthState = {
  loading: boolean;
  session: Session | null;
  // Null until the signed-in user has finished setting up.
  profile: Profile | null;
  // The business this person owns, if they have a business account.
  business: Business | null;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAccount = useCallback(async (userId: string) => {
    const [profileResult, businessResult] = await Promise.all([
      supabase.from('profiles').select('id, display_name, town, is_admin').eq('id', userId).maybeSingle(),
      supabase
        .from('businesses')
        .select('id, owner_id, name, category, town, description, website, button_label')
        .eq('owner_id', userId)
        .maybeSingle(),
    ]);
    // A failure here would otherwise look exactly like "no profile yet", so make it visible.
    if (profileResult.error) console.warn('Could not load profile:', profileResult.error.message);
    if (businessResult.error) console.warn('Could not load business:', businessResult.error.message);
    setProfile((profileResult.data as Profile | null) ?? null);
    setBusiness((businessResult.data as Business | null) ?? null);
  }, []);

  const refresh = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) await loadAccount(user.id);
  }, [loadAccount]);

  useEffect(() => {
    const load = async (next: Session | null) => {
      setSession(next);
      if (next) {
        await loadAccount(next.user.id);
      } else {
        setProfile(null);
        setBusiness(null);
      }
      setLoading(false);
    };

    supabase.auth.getSession().then(({ data }) => load(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      load(next);
    });
    return () => listener.subscription.unsubscribe();
  }, [loadAccount]);

  return (
    <AuthContext.Provider value={{ loading, session, profile, business, refresh }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
