import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

// Extend the session type to include our custom role
export type AuthContextType = {
  session: (Session & { user: { role?: string } }) | null;
  loading: boolean;
};

const AuthContext = createContext<AuthContextType>({
  session: null,
  loading: true,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Helper to fetch user role from 'profiles' table
  const fetchUserRole = async (currentSession: Session | null) => {
    if (!currentSession?.user) {
      setSession(null);
      setLoading(false);
      return;
    }

    try {
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', currentSession.user.id)
        .single();

      if (error) throw error;

      // Attach the role to the session object
      setSession({
        ...currentSession,
        user: { ...currentSession.user, role: profile?.role },
      });
    } catch (err) {
      console.error("Error fetching role:", err);
      setSession(currentSession); // Fallback to basic session
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // 1. Initial Load: Check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      fetchUserRole(session);
    });

    // 2. Listen for Auth Changes
    const { data: listener } = supabase.auth.onAuthStateChange(
      async (_event, currentSession) => {
        if (currentSession) {
          await fetchUserRole(currentSession);
        } else {
          setSession(null);
          setLoading(false);
        }
      }
    );

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  return (
    <AuthContext.Provider value={{ session, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}