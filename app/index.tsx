import { createClient } from '@supabase/supabase-js';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Text as RNText, View as RNView, StyleSheet, TextInput, TouchableOpacity } from 'react-native';

// --- PLATFORM DETECTION ---
const isWeb = Platform.OS === 'web';

// --- DYNAMIC IMPORTS & CONFIG ---
const supabaseUrl = 'https://nechgjdusqhnqoxqjkkh.supabase.co'; 
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5lY2hnamR1c3FobnFveHFqa2toIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc1OTUyOTEsImV4cCI6MjA4MzE3MTI5MX0.9-mwiFgeBpNVOHk5xnErVNm-ZzIEFL-vWPUa6-c7Xd4';

// Initialize Supabase based on platform requirements
const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    // Only require AsyncStorage on Mobile
    storage: isWeb ? undefined : require('@react-native-async-storage/async-storage').default,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Load icons conditionally to avoid "SVG Native" errors on Web
const Icons = isWeb ? require('lucide-react') : require('lucide-react-native');

export default function HybridLogin() {
  const [view, setView] = useState<'landing' | 'login'>('landing');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

 const handleLogin = async () => {
  setLoading(true);
  setError('');

  try {
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({ 
      email, 
      password 
    });
    
    if (authError) throw authError;
    if (!authData.user) throw new Error('No user found');

    const { data: profileData, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', authData.user.id)
      .single();

    if (profileError) {
      console.error('Error fetching profile:', profileError);
      router.replace('/user');
      return;
    }

    const targetRoute = profileData?.role === 'admin' ? '/admin' : '/user';
    router.replace(targetRoute);

  } catch (err: any) {
    setError(err.message || 'Login failed');
  } finally {
    setLoading(false);
  }
};
  // RENDER WEB VIEW
  if (isWeb) {
    const { ShieldCheck } = Icons;
    return (
      <div style={webStyles.page}>
        <div style={webStyles.card}>
           <div style={webStyles.header}>
             <ShieldCheck color="#14b8a6" size={48} />
             <h2 style={webStyles.title}>System Login</h2>
           </div>
           <input 
             style={webStyles.input} 
             placeholder="Email" 
             onChange={(e) => setEmail(e.target.value)} 
           />
           <input 
             style={webStyles.input} 
             type="password" 
             placeholder="Password" 
             onChange={(e) => setPassword(e.target.value)} 
           />
           {error ? <p style={webStyles.error}>{error}</p> : null}
           <button style={webStyles.button} onClick={handleLogin} disabled={loading}>
             {loading ? 'Processing...' : 'Login'}
           </button>
        </div>
      </div>
    );
  }

  // --- RENDER NATIVE VIEW ---
  const { ShieldCheck, LogIn } = Icons;
  return (
    <RNView style={nativeStyles.page}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={nativeStyles.container}>
        <RNView style={nativeStyles.card}>
          <ShieldCheck color="#14b8a6" size={48} />
          <RNText style={nativeStyles.title}>System Login</RNText>
          
          <TextInput 
            style={nativeStyles.input} 
            placeholder="Email" 
            placeholderTextColor="#64748b"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
          />
          <TextInput 
            style={nativeStyles.input} 
            placeholder="Password" 
            placeholderTextColor="#64748b"
            secureTextEntry 
            value={password}
            onChangeText={setPassword}
          />

          {error ? <RNText style={nativeStyles.error}>{error}</RNText> : null}

          <TouchableOpacity style={nativeStyles.button} onPress={handleLogin} disabled={loading}>
            {loading ? <ActivityIndicator color="#0f172a" /> : <RNText style={nativeStyles.buttonText}>Login</RNText>}
          </TouchableOpacity>
        </RNView>
      </KeyboardAvoidingView>
    </RNView>
  );
}

// --- STYLING ---
const webStyles: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#0f172a' },
  card: { padding: '40px', background: '#1e293b', borderRadius: '12px', width: '350px', border: '1px solid #334155' },
  header: { textAlign: 'center', marginBottom: '20px' },
  title: { color: '#f1f5f9', marginBottom: '20px' },
  input: { width: '100%', padding: '12px', marginBottom: '15px', background: '#0f172a', border: '1px solid #334155', borderRadius: '6px', color: '#fff', boxSizing: 'border-box' },
  button: { width: '100%', padding: '12px', background: '#14b8a6', color: '#0f172a', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' },
  error: { color: '#f87171', fontSize: '14px' }
};

const nativeStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#0f172a' },
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  card: { width: '100%', padding: 30, backgroundColor: '#1e293b', borderRadius: 16, alignItems: 'center', borderWidth: 1, borderColor: '#334155' },
  title: { color: '#f1f5f9', fontSize: 24, fontWeight: 'bold', marginVertical: 20 },
  input: { width: '100%', height: 50, backgroundColor: '#0f172a', borderRadius: 8, paddingHorizontal: 15, color: '#fff', marginBottom: 15, borderWidth: 1, borderColor: '#334155' },
  button: { width: '100%', height: 50, backgroundColor: '#14b8a6', borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  buttonText: { color: '#0f172a', fontWeight: 'bold', fontSize: 16 },
  error: { color: '#f87171', marginBottom: 10 }
});