import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Text as RNText,
  View as RNView,
  StyleSheet,
  TextInput,
  TouchableOpacity
} from 'react-native';
import { supabase } from '../lib/supabase';

const isWeb = Platform.OS === 'web';
const Icons = isWeb ? require('lucide-react') : require('lucide-react-native');

export default function HybridLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    setLoading(true);
    setError('');

    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: password,
      });

      if (authError) throw authError;
      if (!authData?.user) throw new Error('No user found');

      // Profile Check (The Bouncer)
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('role, status')
        .eq('id', authData.user.id)
        .single();

      if (profileError || !profileData) {
        await supabase.auth.signOut();
        throw new Error('Verification failed. No profile found.');
      }

      if (profileData.status?.toLowerCase() !== 'active') {
        await supabase.auth.signOut();
        const msg = "Your account is inactive. Please contact support.";
        isWeb ? alert(msg) : Alert.alert("Access Denied", msg);
        return;
      }

      const targetRoute = profileData.role === 'admin' ? '/(admin)' : '/(user)';
      router.replace(targetRoute);

    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const { ShieldCheck } = Icons;

  // --- WEB RENDER ---
  if (isWeb) {
    return (
      <div style={webStyles.page}>
        <form style={webStyles.card} onSubmit={(e) => { e.preventDefault(); handleLogin(); }}>
          <div style={webStyles.header}>
            <ShieldCheck color="#14b8a6" size={48} style={{ margin: '0 auto' }} />
            <h2 style={webStyles.title}>System Login</h2>
          </div>
          
          <input 
            type="email"
            style={webStyles.input} 
            placeholder="Email" 
            value={email}
            onChange={(e) => setEmail(e.target.value.replace(/\s/g, ''))} 
            required
          />

          <input 
            type="password"
            style={webStyles.input} 
            placeholder="Password" 
            value={password}
            onChange={(e) => setPassword(e.target.value)} 
            required
          />

          {error ? <p style={webStyles.error}>{error}</p> : null}
          
          <button type="submit" style={webStyles.button} disabled={loading}>
            {loading ? 'Processing...' : 'Login'}
          </button>
        </form>
      </div>
    );
  }

  // --- NATIVE RENDER ---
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
            autoCorrect={false}
            keyboardType="email-address"
          />

          <TextInput 
            style={nativeStyles.input} 
            placeholder="Password" 
            placeholderTextColor="#64748b"
            secureTextEntry 
            value={password}
            onChangeText={setPassword}
            textContentType="password"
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