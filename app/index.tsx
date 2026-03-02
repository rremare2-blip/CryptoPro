import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useAuth } from '../context/auth';

export default function Index() {
  const { session, initialized } = useAuth();
  const router = useRouter();
  const hasNavigated = useRef(false);

  useEffect(() => {
    if (!initialized || hasNavigated.current) return;

    hasNavigated.current = true;

   requestAnimationFrame(() => {
      if (!session) {
        router.replace('/login');
        return;
      } 

      const role = session.user?.role;

      if (role === 'admin') {
        router.replace('/(admin)');
      } else {
        router.replace('/(user)');
      }
    });
  }, [initialized, session]);

  return null;
}

