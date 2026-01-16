import { createClient } from '@supabase/supabase-js';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';

// --- CONFIG (Matches your Login) ---
const isWeb = Platform.OS === 'web';
const supabaseUrl = 'https://nechgjdusqhnqoxqjkkh.supabase.co'; 
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5lY2hnamR1c3FobnFveHFqa2toIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc1OTUyOTEsImV4cCI6MjA4MzE3MTI5MX0.9-mwiFgeBpNVOHk5xnErVNm-ZzIEFL-vWPUa6-c7Xd4';

const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: isWeb ? undefined : require('@react-native-async-storage/async-storage').default,
  },
});

export default function Logout() {
  const router = useRouter();

  useEffect(() => {
    let isMounted = true;

    const handleLogout = async () => {
      try {
        // 1. Invalidate session
        await supabase.auth.signOut();
        
        if (isMounted) {
          // 2. Redirect to root (Login) 
          // Works perfectly on Web, iOS, and Android
          router.replace('/'); 
        }
      } catch (error) {
        console.error('Logout Error:', error);
        router.replace('/');
      }
    };

    handleLogout();

    return () => { isMounted = false; };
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
    gap: 20
  },
  text: {
    color: '#f1f5f9',
    fontSize: 16,
    fontWeight: '500'
  }
});