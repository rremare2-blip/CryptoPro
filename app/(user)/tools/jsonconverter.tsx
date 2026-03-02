import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Clock,
  CloudDownload,
  CloudUpload,
  Copy,
  FileJson,
  Hash,
  Layers,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Platform,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const API_CONFIG = {
  endpoint: 'https://api.yourcompany.com/v1/data',
  token: 'YOUR_BEARER_TOKEN',
};

const HISTORY_MAX = 8;

interface JsonConverterPortalProps {
  isDark: boolean;
  goBack: () => void;
  initialData?: string;
}

type FormatMode = 'beautify' | 'minify' | 'validate' | 'yaml';
type ActivePanel = 'input' | 'output' | 'tree' | 'history';

interface HistoryItem {
  id: string;
  snippet: string;
  full: string;
  timestamp: number;
  mode: FormatMode;
}

interface JsonStats {
  keys: number;
  depth: number;
  arrays: number;
  strings: number;
  numbers: number;
  bytes: number;
  nulls: number;
}

function computeStats(obj: any, depth = 0): JsonStats {
  const stats: JsonStats = { keys: 0, depth, arrays: 0, strings: 0, numbers: 0, bytes: 0, nulls: 0 };

  function walk(val: any, d: number) {
    if (d > stats.depth) stats.depth = d;
    if (Array.isArray(val)) {
      stats.arrays++;
      val.forEach((v) => walk(v, d + 1));
    } else if (val !== null && typeof val === 'object') {
      const keys = Object.keys(val);
      stats.keys += keys.length;
      keys.forEach((k) => walk(val[k], d + 1));
    } else if (typeof val === 'string') {
      stats.strings++;
    } else if (typeof val === 'number') {
      stats.numbers++;
    } else if (val === null) {
      stats.nulls++;
    }
  }

  walk(obj, 0);
  return stats;
}

function getByteSize(str: string): number {
  let size = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code < 0x0080) size += 1;
    else if (code < 0x0800) size += 2;
    else size += 3;
  }
  return size;
}

function extractErrorPosition(errMsg: string): { line?: number; col?: number } {
  const lineColMatch = errMsg.match(/line (\d+) column (\d+)/i);
  const posMatch = errMsg.match(/position (\d+)/i);
  if (lineColMatch) return { line: parseInt(lineColMatch[1]), col: parseInt(lineColMatch[2]) };
  if (posMatch) return { line: undefined, col: parseInt(posMatch[1]) };
  return {};
}

function toYaml(obj: any, indent = 0): string {
  const pad = '  '.repeat(indent);
  if (Array.isArray(obj)) {
    if (obj.length === 0) return '[]';
    return obj
      .map((item) => {
        const val = toYaml(item, indent + 1);
        if (typeof item === 'object' && item !== null) return `${pad}- \n${val}`;
        return `${pad}- ${val}`;
      })
      .join('\n');
  }
  if (obj !== null && typeof obj === 'object') {
    const keys = Object.keys(obj);
    if (keys.length === 0) return '{}';
    return keys
      .map((k) => {
        const v = obj[k];
        if (typeof v === 'object' && v !== null) return `${pad}${k}:\n${toYaml(v, indent + 1)}`;
        return `${pad}${k}: ${toYaml(v, indent)}`;
      })
      .join('\n');
  }
  if (typeof obj === 'string') return `"${obj.replace(/"/g, '\\"')}"`;
  if (obj === null) return 'null';
  return String(obj);
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function timeAgo(ts: number): string {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  return `${Math.floor(s / 3600)}h ago`;
}

interface TreeNodeProps {
  keyName?: string | number;
  value: any;
  depth: number;
  isDark: boolean;
  accent: string;
  isLast?: boolean;
  searchQuery?: string;
}

const TreeNode: React.FC<TreeNodeProps> = ({
  keyName,
  value,
  depth,
  isDark,
  accent,
  isLast = true,
  searchQuery = '',
}) => {
  const [collapsed, setCollapsed] = useState(depth > 2);
  const isObject = value !== null && typeof value === 'object';
  const isArray = Array.isArray(value);
  const childCount = isArray ? value.length : isObject ? Object.keys(value).length : 0;
  const mono = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

  const colors = {
    key: isDark ? '#93c5fd' : '#2563eb',
    string: isDark ? '#4ade80' : '#16a34a',
    number: '#fb923c',
    boolean: '#f472b6',
    null: isDark ? '#64748b' : '#94a3b8',
    bracket: accent,
    meta: isDark ? '#475569' : '#94a3b8',
  };

  const renderValue = () => {
    if (typeof value === 'string') {
      const display =
        searchQuery && value.toLowerCase().includes(searchQuery.toLowerCase())
          ? value
          : value.length > 60
          ? value.slice(0, 60) + '…'
          : value;
      return (
        <Text style={{ color: colors.string, fontFamily: mono, fontSize: 12 }}>"{display}"</Text>
      );
    }
    if (typeof value === 'number')
      return <Text style={{ color: colors.number, fontFamily: mono, fontSize: 12 }}>{value}</Text>;
    if (typeof value === 'boolean')
      return (
        <Text style={{ color: colors.boolean, fontFamily: mono, fontSize: 12 }}>
          {String(value)}
        </Text>
      );
    if (value === null)
      return <Text style={{ color: colors.null, fontFamily: mono, fontSize: 12 }}>null</Text>;
    return null;
  };

  return (
    <View style={{ marginLeft: depth * 16 }}>
      <TouchableOpacity
        activeOpacity={isObject ? 0.6 : 1}
        onPress={isObject ? () => setCollapsed((c) => !c) : undefined}
        style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 2 }}
      >
        {isObject ? (
          collapsed ? (
            <ChevronRight size={11} color={colors.meta} style={{ marginRight: 2 }} />
          ) : (
            <ChevronDown size={11} color={colors.meta} style={{ marginRight: 2 }} />
          )
        ) : (
          <View style={{ width: 13 }} />
        )}

        {keyName !== undefined && (
          <Text style={{ color: colors.key, fontFamily: mono, fontSize: 12 }}>
            {typeof keyName === 'string' ? `"${keyName}"` : keyName}
            <Text style={{ color: isDark ? '#475569' : '#94a3b8' }}>: </Text>
          </Text>
        )}

        {isObject ? (
          <Text style={{ color: colors.bracket, fontFamily: mono, fontSize: 12 }}>
            {isArray ? '[' : '{'}
            {collapsed && (
              <Text style={{ color: colors.meta, fontSize: 11 }}>
                {' '}
                {childCount} {isArray ? 'items' : 'keys'} {isArray ? ']' : '}'}
              </Text>
            )}
          </Text>
        ) : (
          renderValue()
        )}
      </TouchableOpacity>

      {isObject && !collapsed && (
        <View>
          {(isArray ? value : Object.entries(value)).map((item: any, i: number) => {
            const childKey = isArray ? i : item[0];
            const childVal = isArray ? item : item[1];
            return (
              <TreeNode
                key={`${childKey}-${i}`}
                keyName={childKey}
                value={childVal}
                depth={depth + 1}
                isDark={isDark}
                accent={accent}
                isLast={i === (isArray ? value.length : Object.keys(value).length) - 1}
                searchQuery={searchQuery}
              />
            );
          })}
          <Text style={{ color: colors.bracket, fontFamily: mono, fontSize: 12, paddingVertical: 2 }}>
            {isArray ? ']' : '}'}
          </Text>
        </View>
      )}
    </View>
  );
};

export default function JsonConverterPortal({
  isDark,
  goBack,
  initialData,
}: JsonConverterPortalProps) {
  const [input, setInput] = useState(initialData ?? '');
  const [output, setOutput] = useState('');
  const [parsedJson, setParsedJson] = useState<any>(null);
  const [error, setError] = useState('');
  const [errorPos, setErrorPos] = useState<{ line?: number; col?: number }>({});
  const [mode, setMode] = useState<FormatMode>('beautify');
  const [copied, setCopied] = useState(false);
  const [activePanel, setActivePanel] = useState<ActivePanel>('input');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [stats, setStats] = useState<JsonStats | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [lineCount, setLineCount] = useState(1);

  const processAnim = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const searchAnim = useRef(new Animated.Value(0)).current;
  const { width } = useWindowDimensions();

  const accent = '#f59e0b';
  const accentDim = isDark ? '#92400e' : '#fef3c7';
  const bg = isDark ? '#060c18' : '#f0f4f8';
  const surface = isDark ? '#0d1626' : '#ffffff';
  const surfaceHigh = isDark ? '#162033' : '#f8fafc';
  const surfaceAlt = isDark ? '#0d1626' : '#f1f5f9';
  const border = isDark ? '#1e3050' : '#e2e8f0';
  const textPrimary = isDark ? '#e8f0fe' : '#0f172a';
  const textSec = isDark ? '#7a9cc0' : '#64748b';
  const textMuted = isDark ? '#334d70' : '#94a3b8';
  const codeBg = isDark ? '#030a14' : '#f9fafb';
  const mono = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

  useEffect(() => {
    if (isSyncing) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1, duration: 700, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 0.3, duration: 700, useNativeDriver: true }),
        ]),
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isSyncing]);

  useEffect(() => {
    Animated.spring(searchAnim, {
      toValue: showSearch ? 1 : 0,
      useNativeDriver: false,
      tension: 180,
      friction: 14,
    }).start();
  }, [showSearch]);

  useEffect(() => {
    if (initialData?.trim()) handleProcess(initialData, 'beautify');
  }, []);

  useEffect(() => {
    setLineCount((input.match(/\n/g) || []).length + 1);
  }, [input]);

  const handleProcess = useCallback(
    (rawInput: string, currentMode: FormatMode = mode) => {
      if (!rawInput?.trim()) {
        setError('Input is empty');
        setOutput('');
        setParsedJson(null);
        setStats(null);
        return;
      }

      setError('');
      setErrorPos({});

      try {
        const parsed = JSON.parse(rawInput);
        setParsedJson(parsed);

        const s = computeStats(parsed);
        s.bytes = getByteSize(rawInput);
        setStats(s);

        let result = '';
        if (currentMode === 'beautify') result = JSON.stringify(parsed, null, 2);
        else if (currentMode === 'minify') result = JSON.stringify(parsed);
        else if (currentMode === 'yaml') result = toYaml(parsed);
        else
          result = `✅ Valid JSON\n\nObject: well-formed\nKeys: ${s.keys}\nMax depth: ${s.depth}\nSize: ${formatBytes(s.bytes)}`;

        setOutput(result);

        if (rawInput.trim().length > 5) {
          setHistory((prev) => {
            const item: HistoryItem = {
              id: String(Date.now()),
              snippet: rawInput.trim().slice(0, 80),
              full: rawInput,
              timestamp: Date.now(),
              mode: currentMode,
            };
            return [item, ...prev.filter((h) => h.full !== rawInput)].slice(0, HISTORY_MAX);
          });
        }
      } catch (err: any) {
        const msg = err.message || 'Invalid JSON format';
        setError(msg);
        setErrorPos(extractErrorPosition(msg));
        setOutput('');
        setParsedJson(null);
        setStats(null);
      }
    },
    [mode],
  );

  const handleRun = () => {
    setIsProcessing(true);
    Animated.sequence([
      Animated.timing(processAnim, { toValue: 0.93, duration: 60, useNativeDriver: true }),
      Animated.spring(processAnim, { toValue: 1, tension: 220, friction: 8, useNativeDriver: true }),
    ]).start();
    setTimeout(() => {
      handleProcess(input);
      setIsProcessing(false);
      if (input.trim()) setActivePanel('output');
    }, 120);
  };

  const handleSystemSync = async (direction: 'fetch' | 'push') => {
    setIsSyncing(true);
    try {
      if (direction === 'push') {
        JSON.parse(input);
        const response = await fetch(API_CONFIG.endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${API_CONFIG.token}`,
          },
          body: JSON.stringify({ content: input, timestamp: new Date() }),
        });
        if (!response.ok) throw new Error('System rejected update');
        Alert.alert('Success', 'Data pushed to company system.');
      } else {
        const response = await fetch(API_CONFIG.endpoint, {
          headers: { Authorization: `Bearer ${API_CONFIG.token}` },
        });
        const data = await response.json();
        const strData = JSON.stringify(data, null, 2);
        setInput(strData);
        handleProcess(strData, 'beautify');
      }
    } catch (err: any) {
      Alert.alert('Sync Error', err.message || 'Check your connection or API config.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleFileImport = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain', 'application/octet-stream', '*/*'],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets?.length > 0) {
        const fileUri = result.assets[0].uri;
        const response = await fetch(fileUri);
        if (!response.ok) throw new Error(`Could not read file (HTTP ${response.status})`);
        const content = await response.text();

        if (!content?.trim()) {
          Alert.alert('Empty File', 'The selected file appears to be empty.');
          return;
        }

        setInput(content);
        handleProcess(content, 'beautify');
        setActivePanel('input');
      }
    } catch (err: any) {
      Alert.alert('Import Error', err?.message ?? 'Could not read file. Please try again.');
    }
  };

  const handlePaste = async () => {
    const text = await Clipboard.getStringAsync();
    if (text) {
      setInput(text);
      handleProcess(text, 'beautify');
    }
  };

  const handleCopy = async (text: string) => {
    if (!text) return;
    await Clipboard.setStringAsync(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const renderHighlightedJson = (text: string) => {
    if (!text) {
      return (
        <Text style={{ color: textMuted, fontFamily: mono, fontSize: 13 }}>
          Paste JSON or import a file to begin...
        </Text>
      );
    }
    const parts = text.split(
      /([{}[\],:]|"(?:[^"\\]|\\.)*?"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/g,
    );
    return (
      <Text style={{ fontFamily: mono, fontSize: 13, lineHeight: 22 }}>
        {parts.map((part, i) => {
          let color = isDark ? '#4a6fa5' : '#64748b';
          if (/^".*"$/.test(part)) color = isDark ? '#4ade80' : '#15803d';
          else if (/^-?\d/.test(part)) color = '#fb923c';
          else if (/^(true|false)$/.test(part)) color = '#f472b6';
          else if (/^null$/.test(part)) color = isDark ? '#475569' : '#94a3b8';
          else if (/^[{}]/.test(part)) color = accent;
          else if (/^[\[\]]/.test(part)) color = isDark ? '#60a5fa' : '#3b82f6';
          else if (part === ':') color = isDark ? '#64748b' : '#94a3b8';
          else if (part === ',') color = isDark ? '#334d70' : '#94a3b8';
          return (
            <Text key={i} style={{ color }}>
              {part}
            </Text>
          );
        })}
      </Text>
    );
  };

  const StatsBar = () => {
    if (!stats) return null;
    const items = [
      { icon: <Hash size={10} color={accent} />, label: `${stats.keys} keys` },
      { icon: <Layers size={10} color={isDark ? '#60a5fa' : '#3b82f6'} />, label: `depth ${stats.depth}` },
      { icon: <RefreshCw size={10} color={isDark ? '#a78bfa' : '#7c3aed'} />, label: `${stats.arrays} arrays` },
      { icon: null, label: formatBytes(stats.bytes) },
    ];
    return (
      <View
        style={{
          flexDirection: 'row',
          gap: 12,
          paddingHorizontal: 14,
          paddingVertical: 9,
          backgroundColor: surfaceHigh,
          borderRadius: 12,
          marginBottom: 12,
          borderWidth: 1,
          borderColor: border,
          flexWrap: 'wrap',
        }}
      >
        {items.map((item, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            {item.icon}
            <Text style={{ fontSize: 10, color: textSec, fontFamily: mono }}>{item.label}</Text>
          </View>
        ))}
      </View>
    );
  };

  const lineNumbers = useMemo(
    () => Array.from({ length: lineCount }, (_, i) => i + 1).join('\n'),
    [lineCount],
  );

  const panels: { id: ActivePanel; label: string }[] = [
    { id: 'input', label: 'INPUT' },
    { id: 'output', label: 'OUTPUT' },
    { id: 'tree', label: 'TREE' },
    { id: 'history', label: 'LOG' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <SafeAreaView style={{ flex: 1 }}>

        {/* Header */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 16,
            paddingVertical: 11,
            backgroundColor: surface,
            borderBottomWidth: 1,
            borderBottomColor: border,
          }}
        >
          <TouchableOpacity
            onPress={goBack}
            style={{ padding: 6, borderRadius: 10, backgroundColor: surfaceHigh }}
          >
            <ArrowLeft color={accent} size={18} />
          </TouchableOpacity>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                backgroundColor: accentDim,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <FileJson color={accent} size={16} />
            </View>
            <View>
              <Text style={{ fontSize: 15, fontWeight: '800', color: textPrimary, letterSpacing: 0.3 }}>
                JSON Studio
              </Text>
              <Text style={{ fontSize: 9, color: textMuted, fontWeight: '600', letterSpacing: 1.2 }}>
                {lineCount} LINES · {parsedJson ? '✓ VALID' : error ? '✗ INVALID' : 'READY'}
              </Text>
            </View>
          </View>

          <View style={{ flexDirection: 'row', gap: 6 }}>
            <TouchableOpacity
              onPress={() => setShowSearch((s) => !s)}
              style={{
                padding: 6,
                borderRadius: 10,
                backgroundColor: showSearch ? accentDim : surfaceHigh,
              }}
            >
              <Search size={16} color={showSearch ? accent : textSec} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                setInput('');
                setOutput('');
                setError('');
                setParsedJson(null);
                setStats(null);
              }}
              style={{ padding: 6, borderRadius: 10, backgroundColor: surfaceHigh }}
            >
              <Trash2 color="#ef4444" size={16} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Search Bar */}
        <Animated.View
          style={{
            maxHeight: searchAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 52] }),
            overflow: 'hidden',
            backgroundColor: surface,
            borderBottomWidth: 1,
            borderBottomColor: border,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              paddingHorizontal: 16,
              paddingVertical: 10,
            }}
          >
            <Search size={13} color={textSec} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search within JSON tree..."
              placeholderTextColor={textMuted}
              style={{ flex: 1, color: textPrimary, fontSize: 13, padding: 0 }}
              autoCapitalize="none"
            />
            {!!searchQuery && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <X size={13} color={textSec} />
              </TouchableOpacity>
            )}
          </View>
        </Animated.View>

        {/* System Sync Bar */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 16,
            paddingVertical: 8,
            backgroundColor: surface,
            borderBottomWidth: 1,
            borderBottomColor: border,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Animated.View
              style={{
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: isSyncing ? accent : isDark ? '#1e3a5f' : '#cbd5e1',
                opacity: pulseAnim,
              }}
            />
            <Text style={{ fontSize: 9, fontWeight: '700', color: textSec, letterSpacing: 1 }}>
              {isSyncing ? 'SYNCING...' : 'SYSTEM PORTAL'}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              onPress={() => handleSystemSync('fetch')}
              disabled={isSyncing}
              style={{
                padding: 6,
                paddingHorizontal: 10,
                borderRadius: 8,
                backgroundColor: surfaceHigh,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                borderWidth: 1,
                borderColor: border,
                opacity: isSyncing ? 0.5 : 1,
              }}
            >
              <CloudDownload size={12} color={accent} />
              <Text style={{ fontSize: 10, fontWeight: '700', color: textPrimary }}>FETCH</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => handleSystemSync('push')}
              disabled={isSyncing}
              style={{
                padding: 6,
                paddingHorizontal: 10,
                borderRadius: 8,
                backgroundColor: accent,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                opacity: isSyncing ? 0.5 : 1,
              }}
            >
              <CloudUpload size={12} color="#0f172a" />
              <Text style={{ fontSize: 10, fontWeight: '700', color: '#0f172a' }}>PUSH</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Panel Tabs */}
        <View
          style={{
            flexDirection: 'row',
            backgroundColor: surface,
            borderBottomWidth: 1,
            borderBottomColor: border,
            paddingHorizontal: 16,
            gap: 4,
          }}
        >
          {panels.map((p) => {
            const active = activePanel === p.id;
            return (
              <TouchableOpacity
                key={p.id}
                onPress={() => setActivePanel(p.id)}
                style={{
                  paddingVertical: 10,
                  paddingHorizontal: 12,
                  borderBottomWidth: 2,
                  borderBottomColor: active ? accent : 'transparent',
                }}
              >
                <Text
                  style={{
                    fontSize: 10,
                    fontWeight: '800',
                    color: active ? accent : textSec,
                    letterSpacing: 1,
                  }}
                >
                  {p.label}
                  {p.id === 'history' && history.length > 0 && (
                    <Text style={{ color: accent }}> {history.length}</Text>
                  )}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 14 }}>

          {/* Input Panel */}
          {activePanel === 'input' && (
            <View>
              <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
                {(['beautify', 'minify', 'yaml', 'validate'] as FormatMode[]).map((m) => (
                  <TouchableOpacity
                    key={m}
                    onPress={() => setMode(m)}
                    style={{
                      flex: 1,
                      paddingVertical: 7,
                      borderRadius: 10,
                      alignItems: 'center',
                      backgroundColor: mode === m ? accent : surfaceAlt,
                      borderWidth: 1,
                      borderColor: mode === m ? accent : border,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 9,
                        fontWeight: '800',
                        color: mode === m ? '#0f172a' : textSec,
                        letterSpacing: 0.5,
                      }}
                    >
                      {m.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 8,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <View style={{ width: 2, height: 12, borderRadius: 1, backgroundColor: accent }} />
                  <Text style={{ fontSize: 9, fontWeight: '800', color: textSec, letterSpacing: 1 }}>
                    EDITOR
                  </Text>
                  <Text style={{ fontSize: 9, color: textMuted, fontFamily: mono }}>{lineCount}L</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <TouchableOpacity
                    onPress={handlePaste}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 3,
                      backgroundColor: surfaceAlt,
                      paddingVertical: 5,
                      paddingHorizontal: 9,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: border,
                    }}
                  >
                    <Copy size={11} color={accent} />
                    <Text style={{ fontSize: 9, color: accent, fontWeight: '700' }}>PASTE</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleFileImport}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 3,
                      backgroundColor: surfaceAlt,
                      paddingVertical: 5,
                      paddingHorizontal: 9,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: border,
                    }}
                  >
                    <Plus size={11} color={accent} />
                    <Text style={{ fontSize: 9, color: accent, fontWeight: '700' }}>IMPORT</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View
                style={{
                  backgroundColor: codeBg,
                  borderRadius: 16,
                  borderWidth: 1.5,
                  borderColor: error ? '#ef444460' : border,
                  minHeight: 280,
                  flexDirection: 'row',
                  overflow: 'hidden',
                }}
              >
                <View
                  style={{
                    backgroundColor: isDark ? '#030a14' : '#f1f5f9',
                    paddingTop: 16,
                    paddingBottom: 16,
                    paddingHorizontal: 8,
                    borderRightWidth: 1,
                    borderRightColor: border,
                    minWidth: 36,
                    alignItems: 'flex-end',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: mono,
                      fontSize: 11,
                      lineHeight: 22,
                      color: textMuted,
                      textAlign: 'right',
                    }}
                  >
                    {lineNumbers}
                  </Text>
                </View>

                <View style={{ flex: 1, position: 'relative' }}>
                  <View
                    pointerEvents="none"
                    style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, padding: 16 }}
                  >
                    {renderHighlightedJson(input)}
                  </View>
                  <TextInput
                    value={input}
                    onChangeText={setInput}
                    multiline
                    scrollEnabled={false}
                    autoCapitalize="none"
                    autoCorrect={false}
                    spellCheck={false}
                    style={{
                      padding: 16,
                      minHeight: 280,
                      color: 'transparent',
                      fontFamily: mono,
                      fontSize: 13,
                      lineHeight: 22,
                    }}
                  />
                </View>
              </View>

              {!!error && (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'flex-start',
                    gap: 6,
                    backgroundColor: isDark ? '#1a0a0a' : '#fef2f2',
                    borderRadius: 10,
                    padding: 10,
                    marginTop: 8,
                    borderWidth: 1,
                    borderColor: isDark ? '#5f1a1a' : '#fecaca',
                  }}
                >
                  <Text style={{ color: '#ef4444', fontSize: 13 }}>⚠</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: '#ef4444', fontSize: 11, fontWeight: '700' }}>
                      PARSE ERROR{errorPos.line ? ` — Line ${errorPos.line}` : ''}
                      {errorPos.col ? `, Col ${errorPos.col}` : ''}
                    </Text>
                    <Text
                      style={{
                        color: isDark ? '#f87171' : '#b91c1c',
                        fontSize: 11,
                        marginTop: 2,
                        fontFamily: mono,
                      }}
                    >
                      {error}
                    </Text>
                  </View>
                </View>
              )}

              <Animated.View style={{ transform: [{ scale: processAnim }], marginTop: 14 }}>
                <TouchableOpacity
                  onPress={handleRun}
                  disabled={isProcessing}
                  style={{
                    backgroundColor: accent,
                    padding: 15,
                    borderRadius: 14,
                    alignItems: 'center',
                    opacity: isProcessing ? 0.8 : 1,
                    shadowColor: accent,
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: 0.35,
                    shadowRadius: 10,
                    elevation: 6,
                  }}
                >
                  <Text style={{ fontWeight: '900', color: '#0f172a', fontSize: 13, letterSpacing: 0.8 }}>
                    {isProcessing ? '● PROCESSING...' : `▶  RUN ${mode.toUpperCase()}`}
                  </Text>
                </TouchableOpacity>
              </Animated.View>
            </View>
          )}

          {/* Output Panel */}
          {activePanel === 'output' && (
            <View>
              <StatsBar />
              <View
                style={{
                  backgroundColor: codeBg,
                  borderRadius: 16,
                  borderWidth: 1.5,
                  borderColor: border,
                  padding: 16,
                  minHeight: 300,
                }}
              >
                <Text
                  selectable
                  style={{
                    color: output ? (isDark ? '#fbbf24' : '#92400e') : textMuted,
                    fontFamily: mono,
                    fontSize: 12,
                    lineHeight: 22,
                  }}
                >
                  {output || 'Run a transformation to see output here.'}
                </Text>
              </View>

              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <TouchableOpacity
                  onPress={() => handleCopy(output)}
                  disabled={!output}
                  style={{
                    flex: 1,
                    backgroundColor: output ? accent : surfaceAlt,
                    padding: 12,
                    borderRadius: 12,
                    alignItems: 'center',
                    opacity: output ? 1 : 0.4,
                    flexDirection: 'row',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <Copy size={13} color={output ? '#0f172a' : textSec} />
                  <Text style={{ color: output ? '#0f172a' : textSec, fontWeight: '800', fontSize: 12 }}>
                    {copied ? '✓ COPIED!' : 'COPY OUTPUT'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setInput(output);
                    setActivePanel('input');
                  }}
                  disabled={!output || mode === 'validate' || mode === 'yaml'}
                  style={{
                    padding: 12,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: border,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: !output || mode === 'validate' || mode === 'yaml' ? 0.4 : 1,
                    backgroundColor: surfaceAlt,
                  }}
                >
                  <RefreshCw size={16} color={textSec} />
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Tree Panel */}
          {activePanel === 'tree' && (
            <View>
              <StatsBar />
              {parsedJson !== null ? (
                <View
                  style={{
                    backgroundColor: codeBg,
                    borderRadius: 16,
                    borderWidth: 1.5,
                    borderColor: border,
                    padding: 14,
                    minHeight: 300,
                  }}
                >
                  <TreeNode
                    value={parsedJson}
                    depth={0}
                    isDark={isDark}
                    accent={accent}
                    searchQuery={searchQuery}
                  />
                </View>
              ) : (
                <View
                  style={{
                    backgroundColor: codeBg,
                    borderRadius: 16,
                    borderWidth: 1.5,
                    borderColor: border,
                    padding: 40,
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: 200,
                  }}
                >
                  <FileJson size={32} color={textMuted} />
                  <Text style={{ color: textMuted, fontSize: 13, marginTop: 12, textAlign: 'center' }}>
                    {error
                      ? 'Fix the JSON errors to see the tree view.'
                      : 'Run a transformation first to explore the tree.'}
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* History Panel */}
          {activePanel === 'history' && (
            <View>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 12,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Clock size={13} color={accent} />
                  <Text style={{ fontSize: 10, fontWeight: '800', color: textSec, letterSpacing: 1 }}>
                    RECENT TRANSFORMS
                  </Text>
                </View>
                {history.length > 0 && (
                  <TouchableOpacity onPress={() => setHistory([])}>
                    <Text style={{ fontSize: 10, color: '#ef4444', fontWeight: '700' }}>CLEAR ALL</Text>
                  </TouchableOpacity>
                )}
              </View>

              {history.length === 0 ? (
                <View
                  style={{
                    backgroundColor: codeBg,
                    borderRadius: 16,
                    borderWidth: 1.5,
                    borderColor: border,
                    padding: 40,
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: 200,
                  }}
                >
                  <Clock size={28} color={textMuted} />
                  <Text style={{ color: textMuted, fontSize: 13, marginTop: 10 }}>No transforms yet.</Text>
                </View>
              ) : (
                history.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => {
                      setInput(item.full);
                      handleProcess(item.full, item.mode);
                      setActivePanel('input');
                    }}
                    style={{
                      backgroundColor: surface,
                      borderRadius: 14,
                      borderWidth: 1,
                      borderColor: border,
                      padding: 12,
                      marginBottom: 8,
                    }}
                  >
                    <View
                      style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}
                    >
                      <View
                        style={{
                          backgroundColor: accentDim,
                          borderRadius: 6,
                          paddingHorizontal: 7,
                          paddingVertical: 2,
                        }}
                      >
                        <Text style={{ fontSize: 9, color: accent, fontWeight: '800' }}>
                          {item.mode.toUpperCase()}
                        </Text>
                      </View>
                      <Text style={{ fontSize: 9, color: textMuted }}>{timeAgo(item.timestamp)}</Text>
                    </View>
                    <Text
                      numberOfLines={2}
                      style={{ fontFamily: mono, fontSize: 11, color: textSec, lineHeight: 17 }}
                    >
                      {item.snippet}
                    </Text>
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}