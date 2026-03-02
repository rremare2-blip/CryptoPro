// app/(user)/encryptor.tsx
import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { Platform, Pressable } from 'react-native';
import { getStyles, getWebStyles } from '../../../src/styles/GlobalStyles';
import Encryptor from '../../../src/utils/Encryptor';

const isWeb = Platform.OS === 'web';
const isNative = !isWeb;

let RN: typeof import('react-native') | null = null;
let LucideNative: typeof import('lucide-react-native') | null = null;
let LucideWeb: typeof import('lucide-react') | null = null;

if (isNative) {
  RN = require('react-native');
  LucideNative = require('lucide-react-native');
} else {
  LucideWeb = require('lucide-react');
}

interface CryptoTxtProps {
  isDark: boolean;
  goBack: () => void;
}

// --- CRYPTOTXT COMPONENT ---
function CryptoTxtPortal({ isDark, goBack }: CryptoTxtProps) {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [mode, setMode] = useState<'encrypt' | 'decrypt'>('encrypt');
  const [copied, setCopied] = useState(false);
  const styles = getStyles(isDark);
  const webStyles = getWebStyles(isDark);

  const handleProcess = () => {
    if (!input.trim()) return;
    setOutput(mode === 'encrypt' ? Encryptor.encrypt(input) : Encryptor.decrypt(input));
  };

  const handleCopy = async () => {
    await Clipboard.setStringAsync(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // RENDER NATIVE
  if (isNative && RN && LucideNative) {
    const { View, Text, TouchableOpacity, ScrollView, TextInput } = RN;
    const { ArrowLeft, FileText, Check, Copy } = LucideNative;

    return (
      <View style={styles.container}>
        {/* Header */}
        <View style={[styles.header, { paddingHorizontal: 20 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <TouchableOpacity onPress={goBack}>
              <ArrowLeft color={isDark ? "#8b5cf6" : "#7c3aed"} size={30} />
            </TouchableOpacity>
            <FileText color="#8b5cf6" size={28} />
            <Text style={styles.title}>CryptoTxt</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={{ padding: 20, gap: 20 }}>
          {/* Mode Toggle */}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {['encrypt', 'decrypt'].map(m => (
              <TouchableOpacity
                key={m}
                onPress={() => setMode(m as 'encrypt' | 'decrypt')}
                activeOpacity={0.7}
                style={{
                  flex: 1,
                  backgroundColor: mode === m ? '#8b5cf6' : isDark ? '#475569' : '#cbd5e1',
                  padding: 12,
                  borderRadius: 10,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#fff', fontWeight: '700', textTransform: 'capitalize' }}>
                  {m}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Input */}
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={mode === 'encrypt' ? "Enter plain text..." : "Enter encrypted text..."}
            placeholderTextColor={isDark ? '#94a3b8' : '#64748b'}
            multiline
            style={{
              backgroundColor: isDark ? '#1e293b' : '#f1f5f9',
              color: isDark ? '#f8fafc' : '#0f172a',
              padding: 16,
              borderRadius: 12,
              minHeight: 120,
              textAlignVertical: 'top',
              fontSize: 16,
            }}
          />

          {/* Process Button */}
          <TouchableOpacity
            onPress={handleProcess}
            activeOpacity={0.8}
            style={{
              backgroundColor: '#8b5cf6',
              padding: 16,
              borderRadius: 12,
              alignItems: 'center',
              elevation: 2,
            }}
          >
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>
              {mode === 'encrypt' ? 'Secure Text' : 'Reveal Text'}
            </Text>
          </TouchableOpacity>

          {/* Output */}
          {output ? (
            <View
              style={{
                marginTop: 10,
                padding: 16,
                backgroundColor: isDark ? '#0f172a' : '#f8fafc',
                borderRadius: 12,
                borderLeftWidth: 4,
                borderLeftColor: '#8b5cf6',
                gap: 10,
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: isDark ? '#94a3b8' : '#64748b', fontWeight: '700' }}>Result:</Text>
                <TouchableOpacity onPress={handleCopy} activeOpacity={0.7}>
                  {copied ? <Check color="#10b981" size={20} /> : <Copy color="#8b5cf6" size={20} />}
                </TouchableOpacity>
              </View>
              <Text selectable style={{ color: isDark ? '#f8fafc' : '#0f172a', fontSize: 16 }}>
                {output}
              </Text>
            </View>
          ) : null}
        </ScrollView>
      </View>
    );
  }

  // RENDER WEB
  if (isWeb && LucideWeb) {
    const { ArrowLeft, FileText, Check, Copy } = LucideWeb;

    return (
      <div style={webStyles.page}>
        <div style={webStyles.container}>
          <header style={webStyles.header}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <Pressable 
                onPress={goBack}
                style={({ pressed }: any) => ({
                  cursor: 'pointer',
                  opacity: pressed ? 0.7 : 1, 
                  transition: 'opacity 0.2s',
                  display: 'flex',
                  alignItems: 'center'
                })}
              >
                <ArrowLeft color={isDark ? "#8b5cf6" : "#7c3aed"} size={32} />
              </Pressable>
              <FileText color="#8b5cf6" size={32} />
              <h1 style={webStyles.h1}>CryptoTxt</h1>
            </div>
          </header>

          <div style={{ 
            padding: '20px', 
            display: 'flex', 
            flexDirection: 'column', 
            gap: '20px',
            maxWidth: '700px',
            margin: '0 auto',
            width: '100%'
          }}>
            {/* Mode Toggle */}
            <div style={{ display: 'flex', gap: '10px' }}>
              {['encrypt', 'decrypt'].map(m => (
                <button
                  key={m}
                  onClick={() => setMode(m as 'encrypt' | 'decrypt')}
                  style={{
                    flex: 1,
                    backgroundColor: mode === m ? '#8b5cf6' : isDark ? '#475569' : '#cbd5e1',
                    color: '#fff',
                    padding: '12px',
                    borderRadius: '10px',
                    border: 'none',
                    fontWeight: '700',
                    textTransform: 'capitalize',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                >
                  {m}
                </button>
              ))}
            </div>

            {/* Input */}
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={mode === 'encrypt' ? "Enter plain text..." : "Enter encrypted text..."}
              style={{
                backgroundColor: isDark ? '#1e293b' : '#f1f5f9',
                color: isDark ? '#f8fafc' : '#0f172a',
                padding: '16px',
                borderRadius: '12px',
                minHeight: '120px',
                fontSize: '16px',
                border: 'none',
                outline: 'none',
                fontFamily: 'inherit',
                resize: 'vertical',
              }}
            />

            {/* Process Button */}
            <button
              onClick={handleProcess}
              style={{
                backgroundColor: '#8b5cf6',
                color: '#fff',
                padding: '16px',
                borderRadius: '12px',
                border: 'none',
                fontWeight: '700',
                fontSize: '16px',
                cursor: 'pointer',
                transition: 'all 0.2s',
              }}
            >
              {mode === 'encrypt' ? 'Secure Text' : 'Reveal Text'}
            </button>

            {/* Output */}
            {output && (
              <div
                style={{
                  marginTop: '10px',
                  padding: '16px',
                  backgroundColor: isDark ? '#0f172a' : '#f8fafc',
                  borderRadius: '12px',
                  borderLeft: '4px solid #8b5cf6',
                }}
              >
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center',
                  marginBottom: '10px'
                }}>
                  <span style={{ 
                    color: isDark ? '#94a3b8' : '#64748b', 
                    fontWeight: '700' 
                  }}>
                    Result:
                  </span>
                  <button
                    onClick={handleCopy}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      padding: '4px',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    {copied ? <Check color="#10b981" size={20} /> : <Copy color="#8b5cf6" size={20} />}
                  </button>
                </div>
                <div style={{ 
                  color: isDark ? '#f8fafc' : '#0f172a', 
                  fontSize: '16px',
                  wordBreak: 'break-word'
                }}>
                  {output}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return null;
}

export default CryptoTxtPortal;