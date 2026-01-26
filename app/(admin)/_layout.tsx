import { useAuth } from '@/context/auth';
import { Stack, useRouter } from 'expo-router';
import { useEffect } from 'react';

export default function AdminLayout() {
  const { session, role, initialized } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!initialized) return;

    // Not logged in or not admin → bounce out
    if (!session || role !== 'admin') {
      router.replace('/login');
    }
  }, [initialized, session, role]);

  return <Stack screenOptions={{ headerShown: false }} />;
}
