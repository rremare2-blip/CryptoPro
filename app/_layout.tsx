import { useColorScheme } from '@/hooks/use-color-scheme';
import { DarkTheme, DefaultTheme, ThemeProvider as NavigationProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { AuthProvider, useAuth } from '../context/auth'; // <--- IMPORT BOTH HERE
import { ThemeProvider as CustomThemeProvider } from '../context/ThemeContext';

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    // Wrap everything in AuthProvider first
    <AuthProvider>
      <CustomThemeProvider>
        <NavigationProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <InitialLayout />
          <StatusBar style="auto" />
        </NavigationProvider>
      </CustomThemeProvider>
    </AuthProvider>
  );
}

// Separate component to safely use the useAuth hook
function InitialLayout() {
  const { initialized } = useAuth();

  // This handles the 1-second flicker by waiting for Supabase
  if (!initialized) {
    return (
      <View style={{ flex: 1, backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#14b8a6" />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="(user)" />
      <Stack.Screen name="(admin)" />
      <Stack.Screen name="logout" />
    </Stack>
  );
}