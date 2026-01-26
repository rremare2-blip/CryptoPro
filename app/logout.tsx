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
        
        // Web: Hard refresh to clear all context state
        if (Platform.OS === 'web') {
          window.location.href = '/';
        } 
        // Native: AuthProvider useEffect will catch the SIGNED_OUT event 
        // and handle the redirect automatically. 
        // But a fallback here doesn't hurt:
        else {
           router.replace('/');
        }
      } catch (error) {
        console.error('Logout Error:', error);
        router.replace('/'); // Exit even if there's an error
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