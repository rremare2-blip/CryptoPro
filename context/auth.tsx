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

  useEffect(() => {
    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, currentSession) => {
      setSession(currentSession);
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
    });

    return () => authListener.subscription.unsubscribe();
  }, []);

  // Prevents infinite reirect loop
  useEffect(() => {
    if (!initialized) return;

    const inAuthGroup = segments[0] === '(admin)' || segments[0] === '(user)';

    if (!session && inAuthGroup) {
      // User is in a protected route but not logged in
      router.replace('/');
    } else if (session && role) {
      // User is logged in, ensure they are in the right section
      const targetGroup = role === 'admin' ? '(admin)' : '(user)';
      
      // Only redirect if they are at the login screen or in the wrong group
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