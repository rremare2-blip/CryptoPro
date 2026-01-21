import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
// Ensure this path matches your file name exactly (Uppercase C)
import { Colors } from '../constants/colors';

type ThemeType = 'light' | 'dark';

interface ThemeContextType {
  theme: ThemeType;
  colors: typeof Colors.dark;
  isDark: boolean;
  toggleTheme: () => void;
}

// Create the Context
const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const systemScheme = useColorScheme();
  const [theme, setTheme] = useState<ThemeType>('dark');

  useEffect(() => {
    const loadTheme = async () => {
      const saved = await AsyncStorage.getItem('user-theme');
      if (saved) {
        setTheme(saved as ThemeType);
      } else if (systemScheme) {
        setTheme(systemScheme);
      }
    };
    loadTheme();
  }, [systemScheme]);

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    AsyncStorage.setItem('user-theme', newTheme);
  };

  return (
    <ThemeContext.Provider value={{ 
      theme, 
      colors: Colors[theme], 
      isDark: theme === 'dark', 
      toggleTheme 
    }}>
      {children}
    </ThemeContext.Provider>
  );
};

// The custom hook for your components
export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};