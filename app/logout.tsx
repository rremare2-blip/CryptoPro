import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { supabase } from '../lib/supabase';

export default function Logout() {
  const router = useRouter();
  const logoutStarted = useRef(false);

  useEffect(() => {
    const performLogout = async () => {
      if (logoutStarted.current) return;
      logoutStarted.current = true;

      try {
        await supabase.auth.signOut();

        if (Platform.OS === 'web') {
          // Full reload avoids router race condition
          window.location.href = '/';
        } else {
          // Wait until Root Layout is mounted
          requestAnimationFrame(() => {
            router.replace('/');
          });
        }
      } catch (error) {
        console.error('Logout Error:', error);

        requestAnimationFrame(() => {
          router.replace('/');
        });
      }
    };

    performLogout();
  }, []);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#14b8a6" />
      <Text style={styles.text}>Logging you out safely...</Text>
    </View>
  );
}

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
