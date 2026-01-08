import { createClient } from '@supabase/supabase-js';
import { ArrowRight, ChevronLeft, Database, Loader, Lock, LogIn, ShieldCheck, User } from 'lucide-react';
import React, { useState } from 'react';

// Credentials
const supabaseUrl = 'https://nechgjdusqhnqoxqjkkh.supabase.co'; 
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5lY2hnamR1c3FobnFveHFqa2toIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc1OTUyOTEsImV4cCI6MjA4MzE3MTI5MX0.9-mwiFgeBpNVOHk5xnErVNm-ZzIEFL-vWPUa6-c7Xd4';
const supabase = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

export default function App() {
  // 'landing' is the welcome page, 'login' is the login card
  const [view, setView] = useState<'landing' | 'login'>('landing');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    if (!supabase) return setError('Supabase not configured.');
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      alert('Logged in successfully!');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // --- WELCOME PAGE VIEW ---
  if (view === 'landing') {
    return (
      <div style={styles.page}>
        <nav style={styles.nav}>
          <div style={styles.logo}><Database size={24} /> DB_DECODER</div>
          <button onClick={() => setView('login')} style={styles.navButton}>Login</button>
        </nav>
        
        <div style={styles.heroSection}>
          <h1 style={styles.heroTitle}>
            Secure Database <span style={{ color: '#14b8a6' }}>Management.</span>
          </h1>
          <p style={styles.heroSubtitle}>
            Decentralized decryption tools for modern developers.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            {/* UPDATED BUTTON TO OPEN LOGIN */}
            <button 
              style={styles.button}
              onClick={() => setView('login')}
            >
              Get Started <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- LOGIN PAGE VIEW ---
  return (
    <div style={styles.page}>
      <div style={styles.loginCard}>
        <button onClick={() => setView('landing')} style={styles.backButton}>
          <ChevronLeft size={16}/> Back
        </button>
        <div style={styles.header}>
          <ShieldCheck size={48} color="#14b8a6" />
          <h2 style={styles.h2}>System Login</h2>
        </div>
        <div style={styles.form}>
          <div style={styles.inputContainer}>
            <User size={18} style={styles.icon} />
            <input 
              type="email" placeholder="Email" style={styles.input} 
              value={email} onChange={(e) => setEmail(e.target.value)} 
            />
          </div>
          <div style={styles.inputContainer}>
            <Lock size={18} style={styles.icon} />
            <input 
              type="password" placeholder="Password" style={styles.input} 
              value={password} onChange={(e) => setPassword(e.target.value)} 
            />
          </div>
          {error && <div style={styles.error}>{error}</div>}
          <button onClick={handleLogin} style={styles.button} disabled={loading}>
            {loading ? <Loader className="animate-spin" size={18} /> : <><LogIn size={18} /> Login</>}
          </button>
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: { 
    minHeight: '100vh', backgroundColor: '#0f172a', display: 'flex', 
    alignItems: 'center', justifyContent: 'center', fontFamily: 'sans-serif' 
  },
  nav: { 
    position: 'absolute', top: 0, width: '100%', padding: '20px 40px', 
    display: 'flex', justifyContent: 'space-between', boxSizing: 'border-box' 
  },
  logo: { color: '#14b8a6', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '8px' },
  heroSection: { textAlign: 'center', maxWidth: '800px' },
  heroTitle: { color: '#f1f5f9', fontSize: '3.5rem', marginBottom: '1rem' },
  heroSubtitle: { color: '#94a3b8', fontSize: '1.2rem', marginBottom: '2.5rem' },
  loginCard: { 
    backgroundColor: '#1e293b', padding: '40px', borderRadius: '16px', 
    width: '100%', maxWidth: '400px', border: '1px solid #334155' 
  },
  inputContainer: { position: 'relative', display: 'flex', alignItems: 'center', marginBottom: '15px' },
  icon: { position: 'absolute', left: '12px', color: '#64748b' },
  input: { 
    width: '100%', padding: '12px 12px 12px 40px', backgroundColor: '#0f172a', 
    border: '1px solid #334155', borderRadius: '8px', color: '#f1f5f9' 
  },
  button: { 
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', 
    padding: '14px 24px', backgroundColor: '#14b8a6', color: '#0f172a', 
    border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600' 
  },
  navButton: { background: 'none', border: '1px solid #14b8a6', color: '#14b8a6', padding: '8px 20px', borderRadius: '8px', cursor: 'pointer' },
  backButton: { background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', display: 'flex', alignItems: 'center', marginBottom: '10px' },
  header: { textAlign: 'center', marginBottom: '30px', color: '#f1f5f9' },
  h2: { margin: '10px 0' },
  error: { color: '#f87171', marginBottom: '10px', fontSize: '14px' }
};