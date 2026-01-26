import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useAuth } from '../context/auth';

export default function Index() {
  const { session, initialized } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!initialized) {
      router.replace('/loading');
      return;
    }

    if (!session) {
      // stay on index → login screen
      return;
    }

    const role = session.user?.role;

    if (role === 'admin') {
      router.replace('/(admin)');
    } else {
      router.replace('/(user)');
    }
  }, [initialized, session]);

  return null;
}
