import { useAuth } from '@/context/auth';
import { Redirect, Stack } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

export default function UserLayout() {
  // Use 'initialized' and 'role' from your AuthProvider
  const { session, role, initialized } = useAuth();

  // 1. Show loader while the app is still figuring out if a session exists
  if (!initialized) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' }}>
        <ActivityIndicator size="large" color="#14b8a6" />
      </View>
    );
  }

  // 2. If no session, or if an admin accidentally tries to enter the (user) group
  // This is a "Double-Lock" security measure.
  if (!session || role !== 'user') {
    return <Redirect href="/" />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}