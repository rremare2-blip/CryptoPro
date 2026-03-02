import * as Clipboard from 'expo-clipboard';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import {
  Activity,
  AlertTriangle,
  ArrowDown, ArrowLeft, ArrowUp,
  Check, ChevronDown,
  Clock, Copy,
  Database, Eye, EyeOff, FileJson, FileSpreadsheet, FileText,
  Info, Layers, Link, Lock,
  Search, Settings,
  Upload, Wifi, WifiOff, X
} from 'lucide-react-native';
import React, {
  ReactNode, useCallback, useEffect, useRef, useState,
} from 'react';
import {
  ActivityIndicator, Alert, Animated,
  Easing, Modal, Platform, Pressable,
  ScrollView, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// ─── Types ────────────────────────────────────────────────────────────────────
interface JsonViewerProps {
  isDark: boolean;
  goBack: () => void;
  jsonData: any;
  tableName?: string;
  onSync?: () => Promise<void> | void;
}

type Token = {
  type: 'key' | 'string' | 'number' | 'boolean' | 'null' | 'punct' | 'space';
  value: string;
};

type SyncStatus = 'idle' | 'connecting' | 'syncing' | 'success' | 'error';

interface SyncLogEntry {
  id: string;
  status: SyncStatus;
  timestamp: number;
  message: string;
  bytesTransferred?: number;
  durationMs?: number;
}

interface SyncConfig {
  endpoint: string;
  token: string;
  autoSyncInterval: number;
  pushMethod: 'POST' | 'PUT' | 'PATCH';
  dataKey: string;
  verifySsl: boolean;
}

// A hidden path is stored as a dot-joined string for fast Set lookup
// e.g. "tables.users.0" or "info"
type HiddenPaths = Set<string>;
type JsonPath = (string | number)[];

const pathKey = (path: JsonPath): string => path.join('.');

// ─── Strip hidden nodes from data before push ─────────────────────────────────
// Walks the data tree; any node whose path (or any ancestor path) is hidden
// gets omitted. Returns a new deep clone without the hidden nodes.
const stripHidden = (data: any, hidden: HiddenPaths, path: JsonPath = []): any => {
  if (Array.isArray(data)) {
    const result: any[] = [];
    data.forEach((item, i) => {
      const childPath = [...path, i];
      if (!hidden.has(pathKey(childPath))) {
        result.push(stripHidden(item, hidden, childPath));
      }
    });
    return result;
  }
  if (data !== null && typeof data === 'object') {
    const result: Record<string, any> = {};
    Object.keys(data).forEach(key => {
      const childPath = [...path, key];
      if (!hidden.has(pathKey(childPath))) {
        result[key] = stripHidden(data[key], hidden, childPath);
      }
    });
    return result;
  }
  return data;
};

// Check if any ancestor of this path is hidden (node is implicitly hidden)
const isAncestorHidden = (path: JsonPath, hidden: HiddenPaths): boolean => {
  for (let i = 1; i < path.length; i++) {
    if (hidden.has(pathKey(path.slice(0, i)))) return true;
  }
  return false;
};

// Count total hidden nodes (not counting children of hidden parents twice)
const countHiddenTopLevel = (hidden: HiddenPaths): number => {
  const keys = [...hidden];
  return keys.filter(k => !keys.some(other => other !== k && k.startsWith(other + '.'))).length;
};

// ─── Palette ──────────────────────────────────────────────────────────────────
const DARK = {
  bg: '#060d1a', surface: '#0d1b2e', surfaceHigh: '#122038', surfaceEl: '#0a1628',
  border: '#1a2d45', borderBright: '#2a4060',
  text: '#e2eaf5', textMuted: '#4a6380', textDim: '#2a3d55',
  accent: '#00d4ff', accentDim: '#00182a', accentGlow: 'rgba(0,212,255,0.12)',
  green: '#00e5a0', greenDim: '#001e14', amber: '#ffb830', amberDim: '#1a1000',
  pink: '#ff5fa0', purple: '#a78bfa', red: '#ff4d6a', redDim: '#1a0010', teal: '#00b8a9',
};

const LIGHT = {
  bg: '#eef2f7', surface: '#ffffff', surfaceHigh: '#f8fafc', surfaceEl: '#f1f5f9',
  border: '#dde4ee', borderBright: '#c5d0e0',
  text: '#0f1f33', textMuted: '#6b82a0', textDim: '#a0b0c5',
  accent: '#0070cc', accentDim: '#ddeeff', accentGlow: 'rgba(0,112,204,0.08)',
  green: '#00875a', greenDim: '#e6f7f0', amber: '#c07800', amberDim: '#fff8e6',
  pink: '#cc2070', purple: '#6d4ccc', red: '#cc2233', redDim: '#ffeef0', teal: '#009e8a',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
const MONO = Platform.OS === 'ios' ? 'Menlo' : 'monospace';
const MAX_HIGHLIGHT = 800;

const extractRows = (d: any, t?: string): any[] => {
  if (Array.isArray(d)) return d;
  if (d?.tables) {
    if (t && d.tables[t]) return d.tables[t];
    return (Object.values(d.tables) as any[]).filter(Array.isArray).flat();
  }
  return d?.data ?? d?.records ?? [];
};

const rowsToCSV = (rows: any[]): string => {
  if (!rows.length) return '';
  const ks = Object.keys(rows[0]);
  const e = (v: any) => {
    const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    return `"${s.replace(/"/g, '""')}"`;
  };
  return [ks.join(','), ...rows.map(r => ks.map(k => e(r[k])).join(','))].join('\n');
};

const recordCount = (d: any): number => {
  if (Array.isArray(d)) return d.length;
  if (d?.tables) return (Object.values(d.tables) as any[]).filter(Array.isArray).reduce((a, t) => a + t.length, 0);
  return d?.totalRecords ?? d?.data?.length ?? 0;
};

const fmtBytes = (s: string | number): string => {
  const b = typeof s === 'number' ? s : new TextEncoder().encode(s).length;
  return b < 1024 ? `${b}B` : b < 1048576 ? `${(b / 1024).toFixed(1)}KB` : `${(b / 1048576).toFixed(2)}MB`;
};

const fmtDur = (ms: number): string => ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(1)}s`;

const timeAgo = (ts: number): string => {
  const s = ((Date.now() - ts) / 1000) | 0;
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${(s / 60) | 0}m ago`;
  if (s < 86400) return `${(s / 3600) | 0}h ago`;
  return `${(s / 86400) | 0}d ago`;
};

// ─── JSON Tokenizer ───────────────────────────────────────────────────────────
const tokenize = (json: string): Token[] => {
  const tokens: Token[] = [];
  let i = 0;
  while (i < json.length) {
    if (/\s/.test(json[i])) {
      let ws = ''; while (i < json.length && /\s/.test(json[i])) ws += json[i++];
      tokens.push({ type: 'space', value: ws }); continue;
    }
    if (json[i] === '"') {
      let s = '"'; i++;
      while (i < json.length) {
        if (json[i] === '\\') { s += json[i] + (json[i + 1] ?? ''); i += 2; continue; }
        s += json[i]; if (json[i++] === '"') break;
      }
      let j = i; while (j < json.length && json[j] === ' ') j++;
      tokens.push({ type: json[j] === ':' ? 'key' : 'string', value: s }); continue;
    }
    if (/[-\d]/.test(json[i])) {
      let n = ''; while (i < json.length && /[-\d.eE+]/.test(json[i])) n += json[i++];
      tokens.push({ type: 'number', value: n }); continue;
    }
    if (json.startsWith('true', i)) { tokens.push({ type: 'boolean', value: 'true' }); i += 4; continue; }
    if (json.startsWith('false', i)) { tokens.push({ type: 'boolean', value: 'false' }); i += 5; continue; }
    if (json.startsWith('null', i)) { tokens.push({ type: 'null', value: 'null' }); i += 4; continue; }
    tokens.push({ type: 'punct', value: json[i++] });
  }
  return tokens;
};

const tokenColor = (type: Token['type'], pal: typeof DARK): string => ({
  key: pal.amber, string: pal.green, number: pal.accent,
  boolean: pal.purple, null: pal.pink, punct: pal.textMuted, space: pal.text,
}[type]);

// ─── Animation hooks ──────────────────────────────────────────────────────────
const useFadeSlide = (delay = 0) => {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, delay, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, []);
  return { opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] };
};

const usePulse = () => {
  const s = useRef(new Animated.Value(1)).current;
  return {
    scale: s,
    trigger: () => Animated.sequence([
      Animated.timing(s, { toValue: 0.88, duration: 80, useNativeDriver: true }),
      Animated.spring(s, { toValue: 1, useNativeDriver: true }),
    ]).start(),
  };
};

const DEFAULT_CONFIG: SyncConfig = {
  endpoint: 'https://api.yourcompany.com/v1/data',
  token: '', autoSyncInterval: 0, pushMethod: 'POST', dataKey: 'data', verifySsl: true,
};

// ─── Interactive JSON tree node ───────────────────────────────────────────────
interface JsonNodeProps {
  data: any;
  path: JsonPath;
  depth: number;
  hiddenPaths: HiddenPaths;
  onToggleHide: (path: JsonPath) => void;
  pal: typeof DARK;
  isDark: boolean;
  editMode: boolean;
}

function JsonNode({ data, path, depth, hiddenPaths, onToggleHide, pal, isDark, editMode }: JsonNodeProps) {
  const [collapsed, setCollapsed] = useState(depth > 1);

  const pk = pathKey(path);
  const isSelfHidden = hiddenPaths.has(pk);
  const isImplicitlyHidden = path.length > 0 && isAncestorHidden(path, hiddenPaths);
  const effectivelyHidden = isSelfHidden || isImplicitlyHidden;

  const indent = depth * 14;
  const isArray = Array.isArray(data);
  const isObject = data !== null && typeof data === 'object' && !isArray;
  const isPrimitive = !isArray && !isObject;
  const nodeLabel = path.length > 0 ? String(path[path.length - 1]) : 'root';

  const primitiveColor = (v: any): string => {
    if (v === null) return pal.pink;
    if (typeof v === 'boolean') return pal.purple;
    if (typeof v === 'number') return pal.accent;
    return pal.green;
  };

  // Shared eye/eyeoff toggle button
  const VisibilityBtn = ({ canHide }: { canHide: boolean }) => {
    if (!editMode || !canHide) return null;
    const isHidden = hiddenPaths.has(pathKey(path));
    return (
      <TouchableOpacity
        onPress={() => onToggleHide(path)}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        style={{
          marginLeft: 8, flexDirection: 'row', alignItems: 'center', gap: 4,
          backgroundColor: isHidden
            ? (isDark ? pal.amberDim : '#fff8e6')
            : (isDark ? '#0a1e0a' : '#f0fdf4'),
          borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3,
          borderWidth: 1,
          borderColor: isHidden ? pal.amber + '70' : pal.green + '60',
        }}
      >
        {isHidden
          ? <EyeOff size={10} color={pal.amber} />
          : <Eye size={10} color={pal.green} />
        }
        <Text style={{ fontSize: 9, fontWeight: '800', fontFamily: MONO, color: isHidden ? pal.amber : pal.green }}>
          {isHidden ? 'HIDDEN' : 'VISIBLE'}
        </Text>
      </TouchableOpacity>
    );
  };

  // Dim all content when this node is hidden (but still show it in edit mode so user can un-hide)
  const dimStyle = effectivelyHidden ? { opacity: 0.35 } : {};

  if (isPrimitive) {
    return (
      <View style={[{ flexDirection: 'row', alignItems: 'center', paddingLeft: indent, paddingVertical: 2 }, dimStyle]}>
        {path.length > 0 && (
          <Text style={{ color: pal.amber, fontFamily: MONO, fontSize: 12 }}>
            {isNaN(Number(nodeLabel)) ? `"${nodeLabel}"` : nodeLabel}
            <Text style={{ color: pal.textMuted }}>: </Text>
          </Text>
        )}
        <Text style={{ color: primitiveColor(data), fontFamily: MONO, fontSize: 12, flex: 1 }}>
          {data === null ? 'null' : typeof data === 'string' ? `"${data}"` : String(data)}
        </Text>
        {path.length > 0 && <VisibilityBtn canHide={!isImplicitlyHidden} />}
      </View>
    );
  }

  const entries = isArray
    ? data.map((v: any, i: number) => [i, v] as [number, any])
    : Object.entries(data);

  const bracketOpen = isArray ? '[' : '{';
  const bracketClose = isArray ? ']' : '}';
  const count = entries.length;

  return (
    <View>
      {/* Node header row */}
      <View style={[{ flexDirection: 'row', alignItems: 'center', paddingLeft: indent, paddingVertical: 2 }, dimStyle]}>
        {/* Key label */}
        {path.length > 0 && (
          <Text style={{ color: pal.amber, fontFamily: MONO, fontSize: 12 }}>
            {isNaN(Number(nodeLabel)) ? `"${nodeLabel}"` : nodeLabel}
            <Text style={{ color: pal.textMuted }}>: </Text>
          </Text>
        )}

        {/* Collapse toggle */}
        <TouchableOpacity onPress={() => setCollapsed(c => !c)} style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ color: pal.textMuted, fontFamily: MONO, fontSize: 12 }}>{bracketOpen}</Text>
          {collapsed && (
            <Text style={{
              color: pal.textDim, fontFamily: MONO, fontSize: 10,
              marginHorizontal: 4, backgroundColor: isDark ? '#1a2d45' : '#e8eef5',
              paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4,
            }}>
              {count} {isArray ? (count === 1 ? 'item' : 'items') : (count === 1 ? 'key' : 'keys')}
            </Text>
          )}
          {collapsed && <Text style={{ color: pal.textMuted, fontFamily: MONO, fontSize: 12 }}>{bracketClose}</Text>}
        </TouchableOpacity>

        {/* Visibility toggle — only arrays/objects get it (most impactful) */}
        {path.length > 0 && <VisibilityBtn canHide={!isImplicitlyHidden} />}
      </View>

      {/* Children (shown even if hidden so user can inspect/un-hide in edit mode) */}
      {!collapsed && (
        <>
          {entries.map(([key, val]: [any, any]) => (
            <JsonNode
              key={String(key)}
              data={val}
              path={[...path, key]}
              depth={depth + 1}
              hiddenPaths={hiddenPaths}
              onToggleHide={onToggleHide}
              pal={pal}
              isDark={isDark}
              editMode={editMode}
            />
          ))}
          <View style={[{ paddingLeft: indent }, dimStyle]}>
            <Text style={{ color: pal.textMuted, fontFamily: MONO, fontSize: 12 }}>{bracketClose}</Text>
          </View>
        </>
      )}
    </View>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function JsonViewerPortal({ isDark, goBack, jsonData, tableName, onSync }: JsonViewerProps) {
  const pal = isDark ? DARK : LIGHT;
  const insets = useSafeAreaInsets();

  // Display
  const [formattedJson, setFormattedJson] = useState('');
  const [isStringifying, setIsStringifying] = useState(true);
  const [tokens, setTokens] = useState<Token[] | null>(null);
  const [jsonSize, setJsonSize] = useState('');
  const [copied, setCopied] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // View mode
  const [viewMode, setViewMode] = useState<'raw' | 'tree'>('raw');
  const [editMode, setEditMode] = useState(false);

  // Visibility / sync filtering
  const [hiddenPaths, setHiddenPaths] = useState<HiddenPaths>(new Set());
  // The "visible-only" snapshot used for sync preview badge
  const visibleData = hiddenPaths.size > 0 ? stripHidden(jsonData, hiddenPaths) : jsonData;
  const hiddenCount = countHiddenTopLevel(hiddenPaths);

  // Sync
  const [syncConfig, setSyncConfig] = useState<SyncConfig>(DEFAULT_CONFIG);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [syncLog, setSyncLog] = useState<SyncLogEntry[]>([]);
  const [lastSynced, setLastSynced] = useState<number | null>(null);
  const [showSyncPanel, setShowSyncPanel] = useState(false);
  const [showSyncConfig, setShowSyncConfig] = useState(false);
  const [showSyncLog, setShowSyncLog] = useState(false);
  const autoSyncRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const syncStartRef = useRef<number>(0);

  // Scroll
  const [jsonScrollY, setJsonScrollY] = useState(0);
  const [jsonContentHeight, setJsonContentHeight] = useState(0);
  const [jsonViewHeight, setJsonViewHeight] = useState(0);
  const jsonScrollRef = useRef<ScrollView>(null);

  // Animations
  const spinAnim = useRef(new Animated.Value(0)).current;
  const spinLoopRef = useRef<Animated.CompositeAnimation | null>(null);
  const menuAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const headerAnim = useFadeSlide(0);
  const copyPulse = usePulse();

  const syncRotate = spinAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const menuHeight = menuAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 190] });
  const menuOpacity = menuAnim.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0, 1] });

  // ── Stringify (full data for raw view, filtered for preview) ─────────────────
  useEffect(() => {
    setIsStringifying(true);
    const t = setTimeout(() => {
      try {
        const s = JSON.stringify(jsonData, null, 2);
        setFormattedJson(s);
        setJsonSize(fmtBytes(s));
        setTokens(s.split('\n').length <= MAX_HIGHLIGHT ? tokenize(s) : null);
      } catch {
        setFormattedJson('// Too large to display inline.\n// Use "Export As…" to download.');
        setTokens(null);
      } finally { setIsStringifying(false); }
    }, 50);
    return () => clearTimeout(t);
  }, [jsonData]);

  useEffect(() => {
    Animated.timing(menuAnim, { toValue: showExportMenu ? 1 : 0, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [showExportMenu]);

  useEffect(() => {
    if (autoSyncRef.current) clearInterval(autoSyncRef.current);
    if (syncConfig.autoSyncInterval > 0) {
      autoSyncRef.current = setInterval(performSync, syncConfig.autoSyncInterval * 60 * 1000);
    }
    return () => { if (autoSyncRef.current) clearInterval(autoSyncRef.current); };
  }, [syncConfig.autoSyncInterval]);

  const startSpin = () => {
    spinAnim.setValue(0);
    spinLoopRef.current = Animated.loop(Animated.timing(spinAnim, { toValue: 1, duration: 700, easing: Easing.linear, useNativeDriver: true }));
    spinLoopRef.current.start();
  };
  const stopSpin = () => { spinLoopRef.current?.stop(); spinAnim.setValue(0); };

  const startPulse = () => {
    Animated.loop(Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 0.3, duration: 600, useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
    ])).start();
  };
  const stopPulse = () => { pulseAnim.stopAnimation(); pulseAnim.setValue(1); };

  const appendLog = (entry: Omit<SyncLogEntry, 'id'>) => {
    setSyncLog(prev => [{ id: String(Date.now()), ...entry }, ...prev].slice(0, 50));
  };

  // ── Toggle hide/show for a path ───────────────────────────────────────────────
  const toggleHide = useCallback((path: JsonPath) => {
    const key = pathKey(path);
    setHiddenPaths(prev => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        // When hiding a parent, remove any child paths already hidden
        // (they'll be implicitly hidden now, no need to track individually)
        [...next].forEach(k => { if (k.startsWith(key + '.')) next.delete(k); });
        next.add(key);
      }
      return next;
    });
  }, []);

  const clearAllHidden = () => setHiddenPaths(new Set());

  // ── Push-only sync (sends visibleData, not full jsonData) ─────────────────────
  const performSync = useCallback(async () => {
    if (syncStatus === 'syncing' || syncStatus === 'connecting') return;

    const payload = hiddenPaths.size > 0 ? stripHidden(jsonData, hiddenPaths) : jsonData;

    if (onSync) {
      setSyncStatus('syncing'); startSpin(); startPulse();
      try {
        await onSync();
        setSyncStatus('success'); setLastSynced(Date.now());
        appendLog({ status: 'success', timestamp: Date.now(), message: 'Pushed via callback.' });
      } catch (e: any) {
        setSyncStatus('error');
        appendLog({ status: 'error', timestamp: Date.now(), message: e.message || 'Sync failed.' });
      } finally { stopSpin(); stopPulse(); setTimeout(() => setSyncStatus('idle'), 2500); }
      return;
    }

    if (!syncConfig.endpoint || syncConfig.endpoint.includes('yourcompany')) {
      Alert.alert('Configure Push', 'Set your endpoint in Push Settings first.', [
        { text: 'Open Settings', onPress: () => { setShowSyncPanel(true); setShowSyncConfig(true); } },
        { text: 'Cancel' },
      ]);
      return;
    }

    syncStartRef.current = Date.now();
    setSyncStatus('connecting'); startSpin(); startPulse();

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (syncConfig.token) headers['Authorization'] = `Bearer ${syncConfig.token}`;
      setSyncStatus('syncing');
      const body = syncConfig.dataKey
        ? JSON.stringify({ [syncConfig.dataKey]: payload, syncedAt: new Date().toISOString(), hiddenNodes: hiddenPaths.size })
        : JSON.stringify(payload);
      const response = await fetch(syncConfig.endpoint, { method: syncConfig.pushMethod, headers, body });
      if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      setLastSynced(Date.now());
      const dur = Date.now() - syncStartRef.current;
      appendLog({
        status: 'success', timestamp: Date.now(),
        message: `Pushed${hiddenPaths.size > 0 ? ` (${hiddenCount} node${hiddenCount !== 1 ? 's' : ''} hidden)` : ''} via ${syncConfig.pushMethod}.`,
        durationMs: dur, bytesTransferred: new TextEncoder().encode(body).length,
      });
      setSyncStatus('success');
    } catch (e: any) {
      const dur = Date.now() - syncStartRef.current;
      setSyncStatus('error');
      appendLog({ status: 'error', timestamp: Date.now(), message: e.message || 'Unknown error', durationMs: dur });
    } finally {
      stopSpin(); stopPulse();
      setTimeout(() => setSyncStatus('idle'), 3000);
    }
  }, [syncConfig, jsonData, hiddenPaths, onSync, syncStatus]);

  // ── Scroll helpers ────────────────────────────────────────────────────────────
  const scrollTop = () => jsonScrollRef.current?.scrollTo({ y: 0, animated: true });
  const scrollBottom = () => jsonScrollRef.current?.scrollToEnd({ animated: true });
  const isAtTop = jsonScrollY <= 10;
  const isAtBottom = jsonContentHeight - jsonScrollY - jsonViewHeight <= 10;
  const lineCount = formattedJson.split('\n').length;
  const displayedJson = searchQuery
    ? formattedJson.split('\n').filter(l => l.toLowerCase().includes(searchQuery.toLowerCase())).join('\n') || '// No matches.'
    : formattedJson;
  const matchCount = searchQuery
    ? formattedJson.split('\n').filter(l => l.toLowerCase().includes(searchQuery.toLowerCase())).length
    : 0;

  const handleCopy = async () => {
    if (isStringifying) return;
    copyPulse.trigger();
    await Clipboard.setStringAsync(formattedJson);
    setCopied(true); setTimeout(() => setCopied(false), 2200);
  };

  const downloadFile = useCallback(async (content: string, type: 'csv' | 'json' | 'txt') => {
    const name = `${tableName || 'export'}_${Date.now()}.${type}`;
    setIsExporting(true);
    if (Platform.OS === 'web') {
      const mime = { csv: 'text/csv', json: 'application/json', txt: 'text/plain' }[type];
      const url = URL.createObjectURL(new Blob([content], { type: mime }));
      Object.assign(document.createElement('a'), { href: url, download: name }).click();
      URL.revokeObjectURL(url); setIsExporting(false); setShowExportMenu(false); return;
    }
    try {
      const uri = FileSystem.cacheDirectory + name;
      await FileSystem.writeAsStringAsync(uri, content, { encoding: FileSystem.EncodingType.UTF8 });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: type === 'csv' ? 'text/csv' : type === 'json' ? 'application/json' : 'text/plain',
          dialogTitle: `Export ${type.toUpperCase()}`,
        });
      }
    } catch { Alert.alert('Export Failed', 'Could not generate file.'); }
    finally { setIsExporting(false); setShowExportMenu(false); }
  }, [tableName]);

  // Export uses visible-only data
  const handleExportCsv = () => {
    const rows = extractRows(visibleData, tableName);
    if (!rows.length) { Alert.alert('No visible data to export'); return; }
    downloadFile(rowsToCSV(rows), 'csv');
  };
  const handleExportJson = () => {
    downloadFile(JSON.stringify(visibleData, null, 2), 'json');
  };
  const handleExportTxt = () => {
    downloadFile(JSON.stringify(visibleData, null, 2), 'txt');
  };

  const statusColor = { idle: pal.textDim, connecting: pal.accent, syncing: pal.accent, success: pal.green, error: pal.red }[syncStatus];
  const statusLabel = {
    idle: lastSynced ? `Pushed ${timeAgo(lastSynced)}` : 'Not synced',
    connecting: 'Connecting…', syncing: 'Pushing…', success: 'Push complete', error: 'Push failed',
  }[syncStatus];

  const visibleSize = hiddenPaths.size > 0 ? fmtBytes(JSON.stringify(visibleData)) : jsonSize;

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <View style={{ flex: 1, backgroundColor: pal.bg }}>

      {/* ── Sync Config Modal ── */}
      <Modal transparent animationType="fade" visible={showSyncConfig} onRequestClose={() => setShowSyncConfig(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' }} onPress={() => setShowSyncConfig(false)}>
          <Pressable onPress={e => e.stopPropagation()}>
            <View style={{ backgroundColor: pal.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, borderTopWidth: 1, borderColor: pal.border, paddingBottom: insets.bottom + 20 }}>
              <View style={{ width: 36, height: 3.5, borderRadius: 2, backgroundColor: pal.border, alignSelf: 'center', marginBottom: 20 }} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 20 }}>
                <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: pal.accentDim, alignItems: 'center', justifyContent: 'center' }}>
                  <Settings size={14} color={pal.accent} />
                </View>
                <Text style={{ fontSize: 14, fontWeight: '800', color: pal.text, fontFamily: MONO, letterSpacing: 0.3 }}>PUSH CONFIGURATION</Text>
              </View>

              <Label text="ENDPOINT URL" pal={pal} icon={<Link size={10} color={pal.textMuted} />} />
              <ConfigInput value={syncConfig.endpoint} onChangeText={v => setSyncConfig(c => ({ ...c, endpoint: v }))} placeholder="https://api.example.com/v1/data" pal={pal} isDark={isDark} />

              <Label text="BEARER TOKEN" pal={pal} icon={<Lock size={10} color={pal.textMuted} />} />
              <ConfigInput value={syncConfig.token} onChangeText={v => setSyncConfig(c => ({ ...c, token: v }))} placeholder="sk-…" pal={pal} isDark={isDark} secureTextEntry />

              <Label text="PAYLOAD KEY (leave empty for raw)" pal={pal} icon={<Database size={10} color={pal.textMuted} />} />
              <ConfigInput value={syncConfig.dataKey} onChangeText={v => setSyncConfig(c => ({ ...c, dataKey: v }))} placeholder="data" pal={pal} isDark={isDark} />

              <Label text="HTTP METHOD" pal={pal} />
              <View style={{ flexDirection: 'row', gap: 6, marginBottom: 14 }}>
                {(['POST', 'PUT', 'PATCH'] as const).map(m => (
                  <TouchableOpacity key={m} onPress={() => setSyncConfig(c => ({ ...c, pushMethod: m }))}
                    style={{ flex: 1, paddingVertical: 7, borderRadius: 10, alignItems: 'center', backgroundColor: syncConfig.pushMethod === m ? pal.accent : pal.surfaceEl, borderWidth: 1, borderColor: syncConfig.pushMethod === m ? pal.accent : pal.border }}>
                    <Text style={{ fontSize: 10, fontWeight: '800', color: syncConfig.pushMethod === m ? '#000' : pal.textMuted, fontFamily: MONO }}>{m}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Label text="AUTO-PUSH INTERVAL" pal={pal} icon={<Clock size={10} color={pal.textMuted} />} />
              <View style={{ flexDirection: 'row', gap: 6, marginBottom: 20 }}>
                {([0, 1, 5, 15, 30] as const).map(n => (
                  <TouchableOpacity key={n} onPress={() => setSyncConfig(c => ({ ...c, autoSyncInterval: n }))}
                    style={{ flex: 1, paddingVertical: 7, borderRadius: 10, alignItems: 'center', backgroundColor: syncConfig.autoSyncInterval === n ? pal.amber : pal.surfaceEl, borderWidth: 1, borderColor: syncConfig.autoSyncInterval === n ? pal.amber : pal.border }}>
                    <Text style={{ fontSize: 9.5, fontWeight: '800', color: syncConfig.autoSyncInterval === n ? '#000' : pal.textMuted, fontFamily: MONO }}>{n === 0 ? 'OFF' : `${n}m`}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity onPress={() => setShowSyncConfig(false)}
                style={{ backgroundColor: pal.accent, padding: 14, borderRadius: 14, alignItems: 'center' }}>
                <Text style={{ fontWeight: '900', color: '#000', fontSize: 12, fontFamily: MONO, letterSpacing: 1 }}>SAVE & CLOSE</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* ── Header ── */}
      <Animated.View style={[{
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingTop: insets.top + 10, paddingHorizontal: 18, paddingBottom: 12,
        backgroundColor: pal.surface, borderBottomWidth: 1, borderBottomColor: pal.border, zIndex: 10,
      }, headerAnim]}>
        <TouchableOpacity onPress={goBack} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: pal.surfaceEl, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: pal.border }}>
          <ArrowLeft color={pal.accent} size={18} />
        </TouchableOpacity>

        <View style={{ alignItems: 'center', flex: 1, marginHorizontal: 10 }}>
          <Text style={{ fontSize: 13, fontWeight: '800', color: pal.text, letterSpacing: 1.5, fontFamily: MONO }}>DATA INSPECTOR</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 }}>
            <Animated.View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: statusColor, opacity: syncStatus === 'syncing' || syncStatus === 'connecting' ? pulseAnim : 1 }} />
            <Text style={{ fontSize: 9, color: statusColor, fontFamily: MONO, fontWeight: '700' }}>{statusLabel.toUpperCase()}</Text>
            {/* Hidden nodes badge in header */}
            {hiddenCount > 0 && (
              <View style={{ backgroundColor: isDark ? pal.amberDim : '#fff8e6', borderRadius: 5, paddingHorizontal: 5, paddingVertical: 1, borderWidth: 1, borderColor: pal.amber + '50', marginLeft: 2 }}>
                <Text style={{ fontSize: 8, color: pal.amber, fontWeight: '800', fontFamily: MONO }}>{hiddenCount} HIDDEN</Text>
              </View>
            )}
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 7 }}>
          <TouchableOpacity onPress={() => { setShowSearch(s => !s); setSearchQuery(''); }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: showSearch ? pal.accentDim : pal.surfaceEl, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: showSearch ? pal.accent : pal.border }}>
            {showSearch ? <X color={pal.accent} size={16} /> : <Search color={pal.textMuted} size={16} />}
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setShowSyncPanel(s => !s)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: showSyncPanel ? pal.accentDim : pal.surfaceEl, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: showSyncPanel ? pal.accent : pal.border }}>
            <Animated.View style={{ transform: [{ rotate: syncRotate }] }}>
              <Upload size={16} color={syncStatus !== 'idle' ? pal.accent : pal.textMuted} />
            </Animated.View>
          </TouchableOpacity>
        </View>
      </Animated.View>

      {/* ── Search bar ── */}
      {showSearch && (
        <View style={{ paddingHorizontal: 18, paddingVertical: 9, backgroundColor: pal.surface, borderBottomWidth: 1, borderBottomColor: pal.border }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: pal.bg, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, borderWidth: 1, borderColor: searchQuery ? pal.accent : pal.border }}>
            <Search size={13} color={pal.textMuted} />
            <TextInput value={searchQuery} onChangeText={setSearchQuery} placeholder="Filter lines…" placeholderTextColor={pal.textMuted} autoFocus
              style={{ flex: 1, color: pal.text, fontSize: 12.5, fontFamily: MONO }} />
            {!!searchQuery && <Text style={{ color: pal.textMuted, fontSize: 10, fontFamily: MONO }}>{matchCount}L</Text>}
          </View>
        </View>
      )}

      {/* ── Push Panel ── */}
      {showSyncPanel && (
        <View style={{ backgroundColor: pal.surface, borderBottomWidth: 1, borderBottomColor: pal.border, paddingHorizontal: 18, paddingVertical: 14 }}>
          {/* Status row */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <Activity size={13} color={statusColor} />
              <Text style={{ fontSize: 10, fontWeight: '800', color: statusColor, fontFamily: MONO, letterSpacing: 0.8 }}>
                {syncStatus.toUpperCase()}
              </Text>
              {lastSynced && <Text style={{ fontSize: 9, color: pal.textDim, fontFamily: MONO }}>· {timeAgo(lastSynced)}</Text>}
              {syncConfig.autoSyncInterval > 0 && (
                <View style={{ backgroundColor: isDark ? pal.amberDim : '#fff8e6', borderRadius: 5, paddingHorizontal: 5, paddingVertical: 2, borderWidth: 1, borderColor: pal.amber + '40' }}>
                  <Text style={{ fontSize: 8, color: pal.amber, fontWeight: '800', fontFamily: MONO }}>AUTO {syncConfig.autoSyncInterval}m</Text>
                </View>
              )}
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TouchableOpacity onPress={() => setShowSyncLog(s => !s)}
                style={{ padding: 5, borderRadius: 8, backgroundColor: showSyncLog ? pal.accentDim : pal.surfaceEl, borderWidth: 1, borderColor: showSyncLog ? pal.accent : pal.border }}>
                <Clock size={12} color={showSyncLog ? pal.accent : pal.textMuted} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setShowSyncConfig(true)}
                style={{ padding: 5, borderRadius: 8, backgroundColor: pal.surfaceEl, borderWidth: 1, borderColor: pal.border }}>
                <Settings size={12} color={pal.textMuted} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Endpoint preview */}
          <View style={{ backgroundColor: pal.bg, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 7, borderWidth: 1, borderColor: pal.border, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            {syncConfig.endpoint.startsWith('https') ? <Wifi size={11} color={pal.green} /> : <WifiOff size={11} color={pal.amber} />}
            <Text numberOfLines={1} style={{ flex: 1, fontSize: 10, color: pal.textMuted, fontFamily: MONO }}>
              {syncConfig.endpoint.includes('yourcompany') ? 'No endpoint configured' : syncConfig.endpoint}
            </Text>
            {syncConfig.token ? <Lock size={10} color={pal.green} /> : <AlertTriangle size={10} color={pal.amber} />}
          </View>

          {/* Visible-data summary banner */}
          <View style={{
            backgroundColor: hiddenCount > 0 ? (isDark ? pal.amberDim : '#fff8e6') : (isDark ? pal.greenDim : '#f0fdf4'),
            borderRadius: 9, paddingHorizontal: 12, paddingVertical: 9,
            borderWidth: 1, borderColor: hiddenCount > 0 ? pal.amber + '50' : pal.green + '50',
            flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12,
          }}>
            {hiddenCount > 0 ? <EyeOff size={13} color={pal.amber} /> : <Eye size={13} color={pal.green} />}
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 10, fontWeight: '800', color: hiddenCount > 0 ? pal.amber : pal.green, fontFamily: MONO }}>
                {hiddenCount > 0
                  ? `${hiddenCount} node${hiddenCount !== 1 ? 's' : ''} hidden — push will exclude them`
                  : 'All nodes visible — full data will be pushed'}
              </Text>
              <Text style={{ fontSize: 9, color: pal.textMuted, fontFamily: MONO, marginTop: 1 }}>
                Payload size: {visibleSize}
              </Text>
            </View>
            {hiddenCount > 0 && (
              <TouchableOpacity onPress={clearAllHidden}
                style={{ backgroundColor: pal.amber + '20', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, borderWidth: 1, borderColor: pal.amber + '40' }}>
                <Text style={{ fontSize: 9, fontWeight: '800', color: pal.amber, fontFamily: MONO }}>SHOW ALL</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Push button */}
          <TouchableOpacity
            onPress={performSync}
            disabled={syncStatus === 'syncing' || syncStatus === 'connecting'}
            style={{
              flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
              paddingVertical: 13, borderRadius: 12, backgroundColor: pal.accent,
              opacity: (syncStatus === 'syncing' || syncStatus === 'connecting') ? 0.5 : 1,
            }}
          >
            {(syncStatus === 'syncing' || syncStatus === 'connecting')
              ? <ActivityIndicator size="small" color="#000" />
              : <Upload size={14} color="#000" />
            }
            <Text style={{ fontSize: 12, fontWeight: '900', color: '#000', fontFamily: MONO, letterSpacing: 1 }}>
              {syncStatus === 'connecting' ? 'CONNECTING…' : syncStatus === 'syncing' ? 'PUSHING…' : 'PUSH VISIBLE DATA'}
            </Text>
          </TouchableOpacity>

          {/* Log */}
          {showSyncLog && (
            <View style={{ marginTop: 12 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 7 }}>
                <Text style={{ fontSize: 9, fontWeight: '800', color: pal.textMuted, fontFamily: MONO, letterSpacing: 1 }}>PUSH LOG</Text>
                {syncLog.length > 0 && (
                  <TouchableOpacity onPress={() => setSyncLog([])}>
                    <Text style={{ fontSize: 9, color: pal.red, fontFamily: MONO }}>CLEAR</Text>
                  </TouchableOpacity>
                )}
              </View>
              {syncLog.length === 0
                ? <Text style={{ fontSize: 10, color: pal.textDim, fontFamily: MONO, textAlign: 'center', padding: 12 }}>No push history.</Text>
                : syncLog.slice(0, 5).map(entry => (
                  <View key={entry.id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: pal.border }}>
                    <View style={{ width: 5, height: 5, borderRadius: 2.5, marginTop: 4, backgroundColor: { success: pal.green, error: pal.red, idle: pal.textDim, connecting: pal.accent, syncing: pal.accent }[entry.status] }} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 9.5, color: pal.text, fontFamily: MONO }}>{entry.message}</Text>
                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 2 }}>
                        <Text style={{ fontSize: 8.5, color: pal.textDim, fontFamily: MONO }}>{timeAgo(entry.timestamp)}</Text>
                        {entry.durationMs != null && <Text style={{ fontSize: 8.5, color: pal.textDim, fontFamily: MONO }}>{fmtDur(entry.durationMs)}</Text>}
                        {entry.bytesTransferred != null && <Text style={{ fontSize: 8.5, color: pal.textDim, fontFamily: MONO }}>{fmtBytes(entry.bytesTransferred)}</Text>}
                      </View>
                    </View>
                    <View style={{ backgroundColor: pal.accentDim, borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2 }}>
                      <Text style={{ fontSize: 8, fontWeight: '800', color: pal.accent, fontFamily: MONO }}>PUSH</Text>
                    </View>
                  </View>
                ))
              }
            </View>
          )}
        </View>
      )}

      {/* ── Body ── */}
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 110 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

        {/* Info tiles */}
        <View style={{ flexDirection: 'row', gap: 9, marginBottom: 18 }}>
          {[
            { icon: <Database size={12} color={pal.accent} />, label: 'Table', value: tableName || 'System', delay: 40 },
            { icon: <Layers size={12} color={pal.green} />, label: 'Records', value: String(recordCount(jsonData)), delay: 100 },
            { icon: <Info size={12} color={pal.amber} />, label: 'Visible', value: visibleSize || '…', delay: 160 },
            { icon: <EyeOff size={12} color={hiddenCount > 0 ? pal.amber : pal.textDim} />, label: 'Hidden', value: hiddenCount > 0 ? `${hiddenCount} node${hiddenCount !== 1 ? 's' : ''}` : 'None', delay: 220 },
          ].map(t => <InfoTile key={t.label} {...t} isDark={isDark} pal={pal} />)}
        </View>

        {/* ── View mode toolbar ── */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          {/* RAW / TREE */}
          <View style={{ flexDirection: 'row', backgroundColor: pal.surfaceEl, borderRadius: 10, borderWidth: 1, borderColor: pal.border, overflow: 'hidden' }}>
            {(['raw', 'tree'] as const).map(mode => (
              <TouchableOpacity
                key={mode}
                onPress={() => { setViewMode(mode); if (mode === 'raw') setEditMode(false); }}
                style={{ paddingHorizontal: 14, paddingVertical: 7, backgroundColor: viewMode === mode ? pal.accent : 'transparent' }}
              >
                <Text style={{ fontSize: 10, fontWeight: '800', fontFamily: MONO, color: viewMode === mode ? '#000' : pal.textMuted, letterSpacing: 0.5 }}>
                  {mode === 'raw' ? 'RAW' : 'TREE'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Visibility mode toggle (tree only) */}
          {viewMode === 'tree' && (
            <TouchableOpacity
              onPress={() => setEditMode(e => !e)}
              style={{
                flexDirection: 'row', alignItems: 'center', gap: 5,
                paddingHorizontal: 12, paddingVertical: 7,
                backgroundColor: editMode ? (isDark ? pal.amberDim : '#fff8e6') : pal.surfaceEl,
                borderRadius: 10, borderWidth: 1,
                borderColor: editMode ? pal.amber + '70' : pal.border,
              }}
            >
              <EyeOff size={11} color={editMode ? pal.amber : pal.textMuted} />
              <Text style={{ fontSize: 10, fontWeight: '800', fontFamily: MONO, color: editMode ? pal.amber : pal.textMuted }}>
                {editMode ? 'VISIBILITY ON' : 'VISIBILITY'}
              </Text>
            </TouchableOpacity>
          )}

          {/* Clear all hidden */}
          {hiddenCount > 0 && (
            <TouchableOpacity
              onPress={clearAllHidden}
              style={{
                flexDirection: 'row', alignItems: 'center', gap: 5,
                paddingHorizontal: 12, paddingVertical: 7,
                backgroundColor: isDark ? pal.accentDim : '#ddeeff',
                borderRadius: 10, borderWidth: 1, borderColor: pal.accent + '50',
              }}
            >
              <Eye size={11} color={pal.accent} />
              <Text style={{ fontSize: 10, fontWeight: '800', fontFamily: MONO, color: pal.accent }}>
                SHOW ALL ({hiddenCount})
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* ── RAW viewer ── */}
        {viewMode === 'raw' && (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 9 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                {['#ff4d6a', '#ffb830', '#00e5a0'].map((c, i) => <View key={i} style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: c }} />)}
                <Text style={{ color: pal.textMuted, fontWeight: '700', fontSize: 9.5, letterSpacing: 1.5, textTransform: 'uppercase', marginLeft: 3, fontFamily: MONO }}>Raw Structure</Text>
              </View>
              {!isStringifying && (
                <Text style={{ color: pal.textDim, fontSize: 9.5, fontFamily: MONO }}>{lineCount.toLocaleString()}L · {jsonSize}</Text>
              )}
            </View>

            <View style={{ backgroundColor: isDark ? '#030810' : '#fafbfc', borderRadius: 16, borderWidth: 1, borderColor: pal.border, overflow: 'hidden', height: 420 }}>
              {isStringifying ? <LoadingPane pal={pal} /> : (
                <>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 8, backgroundColor: isDark ? '#060f1c' : '#f1f5f9', borderBottomWidth: 1, borderBottomColor: pal.border }}>
                    <Text style={{ color: pal.textMuted, fontSize: 10, fontFamily: MONO }}>
                      {searchQuery ? `${matchCount} matches` : `${tableName || 'export'}.json`}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 5, alignItems: 'center' }}>
                      {[
                        { press: scrollTop, disabled: isAtTop, icon: <ArrowUp size={11} color={isAtTop ? pal.textDim : pal.accent} /> },
                        { press: scrollBottom, disabled: isAtBottom, icon: <ArrowDown size={11} color={isAtBottom ? pal.textDim : pal.accent} /> },
                      ].map((b, i) => (
                        <TouchableOpacity key={i} onPress={b.press} disabled={b.disabled}
                          style={{ width: 24, height: 24, borderRadius: 6, backgroundColor: b.disabled ? pal.surfaceHigh : pal.accentDim, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: b.disabled ? 'transparent' : pal.accent + '50' }}>
                          {b.icon}
                        </TouchableOpacity>
                      ))}
                      <View style={{ width: 1, height: 14, backgroundColor: pal.border }} />
                      <Animated.View style={{ transform: [{ scale: copyPulse.scale }] }}>
                        <TouchableOpacity onPress={handleCopy} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                          style={{ width: 24, height: 24, borderRadius: 6, backgroundColor: copied ? (isDark ? '#003322' : '#d4f5e9') : pal.surfaceEl, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: copied ? pal.green + '70' : pal.border }}>
                          {copied ? <Check size={11} color={pal.green} /> : <Copy size={11} color={pal.textMuted} />}
                        </TouchableOpacity>
                      </Animated.View>
                    </View>
                  </View>

                  <ScrollView ref={jsonScrollRef} nestedScrollEnabled showsVerticalScrollIndicator indicatorStyle={isDark ? 'white' : 'black'} scrollEventThrottle={16}
                    onScroll={e => setJsonScrollY(e.nativeEvent.contentOffset.y)}
                    onLayout={e => setJsonViewHeight(e.nativeEvent.layout.height)}
                    onContentSizeChange={(_w, h) => setJsonContentHeight(h)}
                    style={{ flex: 1 }} contentContainerStyle={{ paddingVertical: 12 }}>
                    <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator contentContainerStyle={{ paddingHorizontal: 14 }}>
                      {tokens && !searchQuery
                        ? <HighlightedJson tokens={tokens} pal={pal} isDark={isDark} />
                        : <Text selectable style={{ color: pal.textMuted, fontSize: 12, lineHeight: 20, fontFamily: MONO }}>{displayedJson}</Text>
                      }
                    </ScrollView>
                  </ScrollView>

                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 5, backgroundColor: isDark ? '#060f1c' : '#f1f5f9', borderTopWidth: 1, borderTopColor: pal.border }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                      <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: tokens ? pal.green : pal.textDim }} />
                      <Text style={{ color: pal.textDim, fontSize: 9, fontFamily: MONO }}>{tokens ? 'syntax highlighted' : 'plain text'}</Text>
                    </View>
                    <Text style={{ color: pal.textDim, fontSize: 9, fontFamily: MONO }}>UTF-8 · JSON</Text>
                  </View>
                </>
              )}
            </View>
          </>
        )}

        {/* ── TREE viewer ── */}
        {viewMode === 'tree' && (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 9 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                {['#ff4d6a', '#ffb830', '#00e5a0'].map((c, i) => <View key={i} style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: c }} />)}
                <Text style={{ color: editMode ? pal.amber : pal.textMuted, fontWeight: '700', fontSize: 9.5, letterSpacing: 1.5, textTransform: 'uppercase', marginLeft: 3, fontFamily: MONO }}>
                  {editMode ? '👁 tap nodes to toggle visibility' : 'Interactive Tree'}
                </Text>
              </View>
            </View>

            <View style={{ backgroundColor: isDark ? '#030810' : '#fafbfc', borderRadius: 16, borderWidth: 1, borderColor: editMode ? pal.amber + '60' : pal.border, overflow: 'hidden', minHeight: 280 }}>
              {/* Titlebar */}
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 8, backgroundColor: isDark ? '#060f1c' : '#f1f5f9', borderBottomWidth: 1, borderBottomColor: pal.border }}>
                <Text style={{ color: editMode ? pal.amber : pal.textMuted, fontSize: 10, fontFamily: MONO }}>
                  {editMode ? 'visibility mode' : `${tableName || 'export'}.json`}
                </Text>
                <Text style={{ color: pal.textDim, fontSize: 9.5, fontFamily: MONO }}>
                  {hiddenCount > 0 ? `${hiddenCount} hidden · ` : ''}{lineCount.toLocaleString()}L · {jsonSize}
                </Text>
              </View>

              {/* Tree */}
              <ScrollView nestedScrollEnabled showsVerticalScrollIndicator style={{ maxHeight: 500 }} contentContainerStyle={{ padding: 14 }}>
                <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator>
                  {isStringifying ? <LoadingPane pal={pal} /> : (
                    <JsonNode
                      data={jsonData}
                      path={[]}
                      depth={0}
                      hiddenPaths={hiddenPaths}
                      onToggleHide={toggleHide}
                      pal={pal}
                      isDark={isDark}
                      editMode={editMode}
                    />
                  )}
                </ScrollView>
              </ScrollView>

              {/* Status bar */}
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 5, backgroundColor: isDark ? '#060f1c' : '#f1f5f9', borderTopWidth: 1, borderTopColor: pal.border }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: editMode ? pal.amber : pal.green }} />
                  <Text style={{ color: pal.textDim, fontSize: 9, fontFamily: MONO }}>
                    {editMode ? 'tap VISIBLE/HIDDEN to toggle · push excludes hidden nodes' : 'read-only · tap bracket/key to collapse'}
                  </Text>
                </View>
              </View>
            </View>
          </>
        )}
      </ScrollView>

      {/* ── Export FAB ── */}
      {showExportMenu && (
        <TouchableOpacity activeOpacity={1} onPress={() => !isExporting && setShowExportMenu(false)}
          style={{ position: 'absolute', inset: 0, zIndex: 90 }} />
      )}

      <View style={{ position: 'absolute', bottom: insets.bottom + 22, right: 18, zIndex: 100, alignItems: 'flex-end' }}>
        <Animated.View style={{ overflow: 'hidden', height: menuHeight, marginBottom: 10, borderRadius: 16, borderWidth: 1, borderColor: isDark ? '#0d5a5a' : '#99ddd8', backgroundColor: isDark ? '#071a1a' : '#f0fafa', width: 260 }}>
          <Animated.View style={{ opacity: menuOpacity }}>
            {[
              { press: handleExportCsv, icon: <FileSpreadsheet size={16} color="#22c55e" />, label: 'CSV Spreadsheet', desc: hiddenCount > 0 ? `Visible rows only (${hiddenCount} hidden)` : 'Tabular rows, Excel-ready' },
              { press: handleExportJson, icon: <FileJson size={16} color={pal.accent} />, label: 'JSON Format', desc: hiddenCount > 0 ? `Filtered JSON (${hiddenCount} node${hiddenCount !== 1 ? 's' : ''} hidden)` : 'Pretty-printed file' },
              { press: handleExportTxt, icon: <FileText size={16} color={pal.textMuted} />, label: 'Plain Text', desc: 'Visible data as .txt' },
            ].map((item, i, arr) => (
              <React.Fragment key={item.label}>
                <DropdownItem onPress={item.press} icon={item.icon} label={item.label} description={item.desc} isDark={isDark} pal={pal} />
                {i < arr.length - 1 && <View style={{ height: 1, backgroundColor: isDark ? '#0d3535' : '#c5e8e5', marginHorizontal: 12 }} />}
              </React.Fragment>
            ))}
          </Animated.View>
        </Animated.View>

        <TouchableOpacity onPress={() => !isExporting && setShowExportMenu(p => !p)} disabled={isExporting}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: isExporting ? pal.textDim : showExportMenu ? '#009e91' : pal.teal, paddingVertical: 13, paddingHorizontal: 20, borderRadius: 50, elevation: 12, borderWidth: 1.5, borderColor: showExportMenu ? '#00c8bb' : '#33cfc3' }}>
          {isExporting ? <ActivityIndicator size="small" color="#fff" /> : <FileSpreadsheet size={18} color="#fff" />}
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>{isExporting ? 'PREPARING…' : 'Export As…'}</Text>
          {hiddenCount > 0 && !isExporting && (
            <View style={{ backgroundColor: 'rgba(0,0,0,0.25)', borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2 }}>
              <Text style={{ color: '#fff', fontSize: 9, fontWeight: '800', fontFamily: MONO }}>{hiddenCount} HIDDEN</Text>
            </View>
          )}
          {!isExporting && (
            <Animated.View style={{ transform: [{ rotate: menuAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }] }}>
              <ChevronDown size={15} color="rgba(255,255,255,0.7)" />
            </Animated.View>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

//  Highlighted JSON 
function HighlightedJson({ tokens, pal, isDark }: { tokens: Token[]; pal: typeof DARK; isDark: boolean }) {
  const lines: Token[][] = [[]];
  for (const tok of tokens) {
    if (tok.type === 'space' && tok.value.includes('\n')) {
      const parts = tok.value.split('\n');
      if (parts[0]) lines[lines.length - 1].push({ type: 'space', value: parts[0] });
      for (let i = 1; i < parts.length; i++) lines.push(parts[i] ? [{ type: 'space', value: parts[i] }] : []);
    } else { lines[lines.length - 1].push(tok); }
  }
  const lnW = String(lines.length).length * 9 + 12;
  return (
    <View style={{ flexDirection: 'row' }}>
      <View style={{ width: lnW, alignItems: 'flex-end', paddingRight: 12, borderRightWidth: 1, borderRightColor: isDark ? '#1a2d45' : '#e2e8f0', marginRight: 14 }}>
        {lines.map((_, i) => <Text key={i} style={{ color: pal.textDim, fontSize: 12, lineHeight: 20, fontFamily: MONO }}>{i + 1}</Text>)}
      </View>
      <View>
        {lines.map((lt, i) => (
          <Text key={i} style={{ fontSize: 12, lineHeight: 20, fontFamily: MONO }}>
            {lt.map((t, j) => <Text key={j} style={{ color: tokenColor(t.type, pal) }}>{t.value}</Text>)}
          </Text>
        ))}
      </View>
    </View>
  );
}

//  Loading Pane 
function LoadingPane({ pal }: { pal: typeof DARK }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(a, { toValue: 1, duration: 900, useNativeDriver: true }),
      Animated.timing(a, { toValue: 0.3, duration: 900, useNativeDriver: true }),
    ])).start();
  }, []);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 }}>
      {[80, 130, 55, 100, 45].map((w, i) => (
        <Animated.View key={i} style={{ width: w, height: 9, borderRadius: 5, backgroundColor: pal.accentDim, opacity: a }} />
      ))}
      <Text style={{ color: pal.textMuted, fontSize: 10, marginTop: 10, fontFamily: MONO, letterSpacing: 1.5 }}>PARSING…</Text>
    </View>
  );
}

// ─── InfoTile ─────────────────────────────────────────────────────────────────
function InfoTile({ icon, label, value, delay, isDark, pal }: { icon: ReactNode; label: string; value: string; delay: number; isDark: boolean; pal: typeof DARK }) {
  const a = useFadeSlide(delay);
  return (
    <Animated.View style={[{ flex: 1, padding: 10, borderRadius: 12, backgroundColor: pal.surface, borderWidth: 1, borderColor: pal.border }, a]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 5 }}>
        {icon}
        <Text style={{ fontSize: 7.5, color: pal.textMuted, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8, fontFamily: MONO }}>{label}</Text>
      </View>
      <Text numberOfLines={1} style={{ color: pal.text, fontWeight: '700', fontSize: 11.5, fontFamily: MONO }}>{value}</Text>
    </Animated.View>
  );
}

// ─── Form helpers ─────────────────────────────────────────────────────────────
function Label({ text, pal, icon }: { text: string; pal: typeof DARK; icon?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 5 }}>
      {icon}
      <Text style={{ fontSize: 9, fontWeight: '800', color: pal.textMuted, letterSpacing: 1, fontFamily: MONO }}>{text}</Text>
    </View>
  );
}

function ConfigInput({ value, onChangeText, placeholder, pal, isDark, secureTextEntry }: {
  value: string; onChangeText: (v: string) => void; placeholder: string;
  pal: typeof DARK; isDark: boolean; secureTextEntry?: boolean;
}) {
  return (
    <TextInput
      value={value} onChangeText={onChangeText} placeholder={placeholder}
      placeholderTextColor={pal.textDim} secureTextEntry={secureTextEntry}
      autoCapitalize="none" autoCorrect={false} spellCheck={false}
      style={{ backgroundColor: pal.bg, borderRadius: 10, borderWidth: 1, borderColor: pal.border, paddingHorizontal: 12, paddingVertical: 10, fontSize: 12, color: pal.text, fontFamily: MONO, marginBottom: 12 }}
    />
  );
}

function DropdownItem({ onPress, icon, label, description, isDark, pal }: {
  onPress: () => void; icon: ReactNode; label: string; description?: string; isDark: boolean; pal: typeof DARK;
}) {
  return (
    <TouchableOpacity onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 14, paddingVertical: 11 }}>
      <View style={{ width: 33, height: 33, borderRadius: 9, backgroundColor: isDark ? pal.surfaceHigh : pal.bg, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: pal.border }}>
        {icon}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: pal.text, fontWeight: '700', fontSize: 12.5 }}>{label}</Text>
        {description && <Text style={{ color: pal.textMuted, fontSize: 10.5, marginTop: 1 }}>{description}</Text>}
      </View>
    </TouchableOpacity>
  );
}