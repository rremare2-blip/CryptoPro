import { Session, User } from '@supabase/supabase-js';
import { useRouter, useSegments } from 'expo-router';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

type AuthContextType = {
  session: Session | null;
  user: User | null;
  role: 'admin' | 'user' | null;
  initialized: boolean;
};

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  role: null,
  initialized: false,
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<'admin' | 'user' | null>(null);
  const [initialized, setInitialized] = useState(false);

  const segments = useSegments();
  const router = useRouter();

  // 1️⃣ Fetch initial session immediately
  useEffect(() => {
    const initAuth = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      setSession(currentSession ?? null);
      setUser(currentSession?.user ?? null);

      if (currentSession?.user) {
        const { data } = await supabase
          .from('profiles')
          .select('role, status')
          .eq('id', currentSession.user.id)
          .single();

        if (data?.status !== 'active') {
          await supabase.auth.signOut();
          setRole(null);
        } else {
          setRole(data?.role || 'user');
        }
      } else {
        setRole(null);
      }

      setInitialized(true);
    };

    initAuth();

    // 2️⃣ Listen for changes after initial fetch
    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, currentSession) => {
      setSession(currentSession ?? null);
      setUser(currentSession?.user ?? null);

      if (currentSession?.user) {
        const { data } = await supabase
          .from('profiles')
          .select('role, status')
          .eq('id', currentSession.user.id)
          .single();

        if (data?.status !== 'active') {
          await supabase.auth.signOut();
          setRole(null);
        } else {
          setRole(data?.role || 'user');
        }
      } else {
        setRole(null);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  // 3️⃣ Layout redirect logic
  useEffect(() => {
    if (!initialized) return;

    const inAuthGroup = segments[0] === '(admin)' || segments[0] === '(user)';

    if (!session && inAuthGroup) {
      router.replace('/'); // redirect to public
    } else if (session && role) {
      const targetGroup = role === 'admin' ? '(admin)' : '(user)';
      if (segments[0] !== targetGroup) {
        router.replace(`/${targetGroup}`);
      }
    }
  }, [session, role, initialized, segments]);

  return (
    <AuthContext.Provider value={{ session, user, role, initialized }}>
      {children}
    </AuthContext.Provider>
  );
};
