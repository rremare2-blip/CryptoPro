import { useAuth } from '@/context/auth';
import { Stack, useRouter } from 'expo-router';
import { useEffect } from 'react';

export default function UserLayout() {
  const { session, role, initialized } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!initialized) return;

    // Bounce to login if session missing or wrong role
    if (!session || role !== 'user') {
      router.replace('/login');
    }
  }, [initialized, session, role]);

  return <Stack screenOptions={{ headerShown: false }} />;
}
