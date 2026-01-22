import AsyncStorage from '@react-native-async-storage/async-storage'
import { createClient } from '@supabase/supabase-js'
import Constants from 'expo-constants'
import { Platform } from 'react-native'
import 'react-native-url-polyfill/auto'

const supabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL ??
  Constants.expoConfig?.extra?.supabaseUrl

const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
  Constants.expoConfig?.extra?.supabaseAnonKey

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Supabase environment variables are missing. Check .env and app.config.js'
  )
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage:
      Platform.OS === 'web'
        ? {
            getItem: (key: string) =>
              Promise.resolve(localStorage.getItem(key)),
            setItem: (key: string, value: string) => {
              localStorage.setItem(key, value)
              return Promise.resolve()
            },
            removeItem: (key: string) => {
              localStorage.removeItem(key)
              return Promise.resolve()
            },
          }
        : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
})

console.log('Supabase loaded:', {
  url: supabaseUrl,
  hasKey: !!supabaseAnonKey,
})
