import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Text as RNText, View as RNView, StyleSheet, TextInput, TouchableOpacity } from 'react-native';
import { supabase } from '../lib/supabase';

const isWeb = Platform.OS === 'web';
const isNative = !isWeb;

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

  const sanitizedEmail = email.trim();
  const rawPassword = password;

  try {
    // 1. Authenticate credentials
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: sanitizedEmail,
      password: rawPassword,
    });

    if (authError) throw authError;
    if (!authData?.user) throw new Error('No user found');

    // 2. Fetch profile details (Role and Status)
    const { data: profileData, error: profileError } = await supabase
      .from('profiles')
      .select('role, status')
      .eq('id', authData.user.id)
      .single();

    // 3. Handle missing profiles immediately
    if (profileError || !profileData) {
      console.error('[Profile Error]', profileError);
      await supabase.auth.signOut(); // Clear mobile session
      throw new Error('Verification failed. No profile found.');
    }

    // 4. THE BOUNCER: Block inactive users
    // We use .toLowerCase() and .trim() to prevent bypasses via accidental spaces or caps
    const status = profileData.status?.toLowerCase().trim();

    if (status !== 'active') {
      console.warn('[Auth Blocked] Inactive user attempted login:', authData.user.email);
      
      // CRITICAL: Clear the session from mobile storage before showing the alert
      await supabase.auth.signOut();
      
      const msg = "Your account has been deactivated by an admin. Please contact support.";
      
      if (Platform.OS === 'web') {
        alert(msg);
      } else {
        // Ensure Alert is imported from 'react-native'
        Alert.alert("Access Denied", msg, [{ text: "OK" }]);
      }
      return; // Stop execution - do not allow navigation
    }

    // 5. Success - Navigate based on role
    const targetRoute = profileData.role === 'admin' ? '/admin' : '/user';
    console.log(`[Auth Success] Role: ${profileData.role}, Route: ${targetRoute}`);
    
    router.replace(targetRoute);

  } catch (err: any) {
    console.error('[Login Catch Error]', err.message);
    setError(err.message || 'Login failed');
  } finally {
    setLoading(false);
  }
};
 
  // RENDER WEB VIEW
  if (isWeb) {
    const { ShieldCheck, Login } = Icons;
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
        value={email}
        onChange={(e) => setEmail(e.target.value.replace(/\s/g, ''))} 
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
           onChangeText={(text) => setEmail(text.replace(/\s/g, ''))}
           autoCapitalize="none"
           keyboardType="email-address"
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