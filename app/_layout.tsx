import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
<<<<<<< Updated upstream
          <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="(user)/dbdecoder" options={{ headerShown: false }} />
             <Stack.Screen name="(admin)/admin" options={{ headerShown: false }} />
=======
        {/* Main entry point */}
        <Stack.Screen name="index" options={{ headerShown: false }} />

        <Stack.Screen name="user/index" options={{ headerShown: false }} />
        <Stack.Screen name="admin/index" options={{ headerShown: false }} />

        <Stack.Screen name="logout" options={{ headerShown: false }} />
>>>>>>> Stashed changes
      </Stack>
      
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}