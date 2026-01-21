import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import 'react-native-url-polyfill/auto';

const supabaseUrl = 'https://nechgjdusqhnqoxqjkkh.supabase.co'; 
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5lY2hnamR1c3FobnFveHFqa2toIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc1OTUyOTEsImV4cCI6MjA4MzE3MTI5MX0.9-mwiFgeBpNVOHk5xnErVNm-ZzIEFL-vWPUa6-c7Xd4';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    // Platform.OS is the standard Expo way to check environment
    storage: Platform.OS === 'web' ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});