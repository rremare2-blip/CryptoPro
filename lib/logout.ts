import { router } from 'expo-router';
import { Platform } from 'react-native';
import { supabase } from './supabase';

export async function logout() {
  try {
    await supabase.auth.signOut();
  } catch (err) {
    console.error('Logout error:', err);
  } finally {
    if (Platform.OS === 'web') {
      window.location.replace('/');
    } else {
      router.replace('/');
    }
  }
}
