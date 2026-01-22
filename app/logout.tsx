import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react'; // FIXED: Added useRef here
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { supabase } from '../lib/supabase';

export default function Logout() {
  const router = useRouter();
  const logoutStarted = useRef(false); // FIXED: useRef is now available

  useEffect(() => {
    const performLogout = async () => {
      if (logoutStarted.current) return;
      logoutStarted.current = true;

      try {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
      } catch (error: unknown) {
        if (error instanceof Error) {
          console.error('Logout Error:', error.message);
        }
      } finally {
        if (Platform.OS === 'web') {
          window.location.href = '/';
        } else {
          router.replace('/');
        }
      }
    };

    performLogout();
  }, [router]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#14b8a6" />
      <Text style={styles.text}>Logging you out safely...</Text>
    </View>
  );
}

// FIXED: Ensure styles is defined at the bottom, 
// outside the function, to avoid "used before declaration" errors.
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 20,
  },
  text: {
    color: '#f1f5f9',
    fontSize: 16,
    fontWeight: '500',
  },
});