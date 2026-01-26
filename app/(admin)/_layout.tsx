import { useAuth } from '@/context/auth';
import { Redirect, Stack } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

export default function AdminLayout() {
  const { session, role, initialized } = useAuth();

  // Wait for Supabase to finish checking the session
  if (!initialized) {
    return (
      <View style={{ 
        flex: 1, 
        justifyContent: 'center', 
        alignItems: 'center', 
        backgroundColor: '#0f172a' 
      }}>
        <ActivityIndicator size="large" color="#FF3B30" /> 
      </View>
    );
  }

  if (!session || role !== 'admin') {
    console.warn("[Security] Unauthorized attempt to access AdminLayout");
    return <Redirect href="/" />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}