// app/(user)/index.tsx

import { router } from 'expo-router';
import { ArrowBigRightDashIcon, Braces, ChevronRight, Database, FileText, Moon, Sparkles, Sun } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Platform, ScrollView, StatusBar, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getStyles } from '../../src/styles/GlobalStyles';
import { ThemeContext } from '../../src/styles/theme';

// Import portal screens
import DbDecode from './tools/dbdecode';
import CryptoTxt from './tools/encryptor';
import JsonViewer from './tools/json';
import JsonConverter from './tools/jsonconverter';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type PortalState = 'selection' | 'dbdecode' | 'cryptotxt' | 'jsonconverter' | 'jsonviewer';

interface PortalCardProps {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  color: string;
  index: number;
  onPress: () => void;
  isDark: boolean;
  fadeAnim: Animated.Value;
  slideAnim: Animated.Value;
}

const PortalCard = ({ title, subtitle, icon, color, index, onPress, isDark, fadeAnim, slideAnim }: PortalCardProps) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  
  const isLargeScreen = SCREEN_WIDTH > 768;

  const handlePressIn = () => {
    Animated.spring(scaleAnim, { toValue: 0.96, useNativeDriver: true, tension: 100, friction: 7 }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, { toValue: 1, tension: 100, friction: 8, useNativeDriver: true }).start();
  };

  return (
    <Animated.View style={{ 
      opacity: fadeAnim, 
      width: isLargeScreen ? '48%' : '100%',
      transform: [{ translateY: slideAnim }, { scale: scaleAnim }] 
    }}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={1}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          padding: 20,
          minHeight: 110,
          borderRadius: 24,
          backgroundColor: isDark ? '#1e293b' : '#ffffff',
          marginBottom: 16,
          borderWidth: 1,
          borderColor: isDark ? '#334155' : '#f1f5f9',
          ...Platform.select({
            ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 12 },
            android: { elevation: 3 },
            web: { cursor: 'pointer', transition: 'all 0.2s ease' }
          })
        }}
      >
        <View style={{ position: 'absolute', left: 0, top: 20, bottom: 20, width: 4, backgroundColor: color, borderTopRightRadius: 4, borderBottomRightRadius: 4 }} />

        <View style={{
          width: 56, height: 56, borderRadius: 18,
          backgroundColor: isDark ? `${color}15` : `${color}08`,
          justifyContent: 'center', alignItems: 'center', marginRight: 16,
          borderWidth: 1, borderColor: isDark ? `${color}30` : `${color}20`,
        }}>
          {icon}
        </View>

        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: isDark ? '#f8fafc' : '#0f172a', letterSpacing: -0.5, marginBottom: 4 }}>
            {title}
          </Text>
          <Text style={{ fontSize: 13, color: isDark ? '#94a3b8' : '#64748b', lineHeight: 18, fontWeight: '500' }}>
            {subtitle}
          </Text>
        </View>

        <View style={{ backgroundColor: isDark ? '#0f172a' : '#f8fafc', padding: 8, borderRadius: 12 }}>
          <ChevronRight color={color} size={18} strokeWidth={3} />
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

export default function App() {
  const [isDark, setIsDark] = useState(true);
  const [portal, setPortal] = useState<PortalState>('selection');
  const [jsonData, setJsonData] = useState<any>(null);
  
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnims = useRef([new Animated.Value(30), new Animated.Value(30), new Animated.Value(30)]).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const headerScale = useRef(new Animated.Value(0.98)).current;

  const styles = getStyles(isDark);
  const isLargeScreen = SCREEN_WIDTH > 768;

  useEffect(() => {
    if (portal === 'selection') {
      fadeAnim.setValue(0);
      slideAnims.forEach(anim => anim.setValue(30));
      headerScale.setValue(0.98);

      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.spring(headerScale, { toValue: 1, tension: 50, friction: 8, useNativeDriver: true }),
        Animated.stagger(100, slideAnims.map(anim => 
          Animated.spring(anim, { toValue: 0, tension: 40, friction: 8, useNativeDriver: true })
        ))
      ]).start();

      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.2, duration: 1500, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 1500, useNativeDriver: true })
        ])
      ).start();
    }
  }, [portal]);

  const toggleTheme = () => setIsDark(prev => !prev);
  const handleLogout = () => router.replace('/logout');

  const renderSelection = () => (
    <View style={{ flex: 1, backgroundColor: isDark ? '#0f172a' : '#f8fafc' }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      
      <SafeAreaView style={{ zIndex: 100 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 24, paddingTop: Platform.OS === 'android' ? 35 : 20, gap: 12 }}>
          <TouchableOpacity onPress={toggleTheme} style={{ backgroundColor: isDark ? '#1e293b' : '#fff', borderColor: isDark ? '#334155' : '#e2e8f0', borderWidth: 1, padding: 12, borderRadius: 16 }}>
            {isDark ? <Sun color="#fbbf24" size={20} /> : <Moon color="#1e293b" size={20} />}
          </TouchableOpacity>
          <TouchableOpacity onPress={handleLogout} style={{ backgroundColor: isDark ? 'rgba(239, 68, 68, 0.1)' : '#fee2e2', padding: 12, borderRadius: 16, borderWidth: 1, borderColor: isDark ? 'rgba(239, 68, 68, 0.2)' : '#fecaca' }}>
            <ArrowBigRightDashIcon color="#ef4444" size={20} />
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <ScrollView 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ 
          paddingHorizontal: 20, 
          paddingBottom: 40, 
          paddingTop: 20,
          alignItems: 'center' 
        }}
      >
  
        <Animated.View style={{ 
          opacity: fadeAnim, 
          alignItems: 'center', 
          marginBottom: 38, 
          transform: [{ scale: headerScale }],
          width: '100%',
          maxWidth: 800 
        }}>
          <View style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, backgroundColor: isDark ? 'rgba(16, 185, 129, 0.1)' : 'rgba(16, 185, 129, 0.05)', marginBottom: 16, borderWidth: 1, borderColor: 'rgba(16, 185, 129, 0.2)', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Sparkles size={12} color="#10b981" />
            <Text style={{ color: '#10b981', fontSize: 10, fontWeight: '900', letterSpacing: 1.2 }}>NEXUS v2.4.0</Text>
          </View>

          <Text style={{ fontSize: SCREEN_WIDTH < 380 ? 36 : 48, fontWeight: '900', color: isDark ? '#fff' : '#0f172a', letterSpacing: -1.5, textAlign: 'center' }}>
            Nexus Portal
          </Text>
          <Text style={{ fontSize: 17, color: isDark ? '#64748b' : '#94a3b8', fontWeight: '500', textAlign: 'center', marginTop: 6 }}>
            Secure Data Management Suite
          </Text>
        </Animated.View>

        <View style={{ 
          flexDirection: 'row', 
          flexWrap: 'wrap', 
          justifyContent: 'space-between', 
          width: '100%',
          maxWidth: 900, 
        }}>
          <PortalCard 
            index={0} 
            isDark={isDark} 
            fadeAnim={fadeAnim} 
            slideAnim={slideAnims[0]} 
            title="Database" 
            subtitle="Analyze SQLite tables" 
            icon={<Database color="#14b8a6" size={28} />} 
            color="#14b8a6" 
            onPress={() => setPortal('dbdecode')} 
          />
          <PortalCard 
            index={1} 
            isDark={isDark} 
            fadeAnim={fadeAnim} 
            slideAnim={slideAnims[1]} 
            title="CryptoTxt" 
            subtitle="AES Text Encryption" 
            icon={<FileText color="#8b5cf6" size={28} />} 
            color="#8b5cf6" 
            onPress={() => setPortal('cryptotxt')} 
          />
          <PortalCard 
            index={2} 
            isDark={isDark} 
            fadeAnim={fadeAnim} 
            slideAnim={slideAnims[2]} 
            title="JSON Studio" 
            subtitle="Format & Validate data" 
            icon={<Braces color="#f59e0b" size={28} />} 
            color="#f59e0b" 
            onPress={() => setPortal('jsonconverter')} 
          />
        </View>

        <Animated.View style={{ opacity: fadeAnim, marginTop: 40, alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: isDark ? 'rgba(16, 185, 129, 0.05)' : '#f0fdf4', borderWidth: 1, borderColor: isDark ? 'rgba(16, 185, 129, 0.1)' : '#dcfce7' }}>
            <Animated.View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#10b981', transform: [{ scale: pulseAnim }] }} />
            <Text style={{ color: isDark ? '#10b981' : '#166534', fontSize: 10, fontWeight: '900', letterSpacing: 1 }}>GATEWAY ONLINE</Text>
          </View>
        </Animated.View>
      </ScrollView>
    </View>
  );

  const renderPortal = () => {
    switch (portal) {
      case 'dbdecode': return <DbDecode isDark={isDark} goBack={() => setPortal('selection')} onExportJson={(data: any) => { setJsonData(data); setPortal('jsonviewer'); }} />;
      case 'cryptotxt': return <CryptoTxt isDark={isDark} goBack={() => setPortal('selection')} />;
      case 'jsonconverter': return <JsonConverter isDark={isDark} goBack={() => setPortal('selection')} initialData={jsonData ? JSON.stringify(jsonData, null, 2) : undefined} />;
      case 'jsonviewer': return <JsonViewer isDark={isDark} goBack={() => setPortal('dbdecode')} jsonData={jsonData} tableName={jsonData?.table} />;
      default: return renderSelection();
    }
  };

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme }}>
      {renderPortal()}
    </ThemeContext.Provider>
  );
}