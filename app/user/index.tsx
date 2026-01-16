import { createClient } from '@supabase/supabase-js';
import { router } from 'expo-router';
import { ArrowBigRightDashIcon, Upload } from 'lucide-react-native';
import React, { useState } from 'react';
import { Platform, Pressable, ScrollView as RNScrollView, TextStyle, ViewStyle } from 'react-native';

const supabaseUrl = 'https://nechgjdusqhnqoxqjkkh.supabase.co'; 
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5lY2hnamR1c3FobnFveHFqa2toIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc1OTUyOTEsImV4cCI6MjA4MzE3MTI5MX0.9-mwiFgeBpNVOHk5xnErVNm-ZzIEFL-vWPUa6-c7Xd4';
const supabase = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

const isWeb = Platform.OS === 'web';
const isNative = !isWeb;

type DocumentPickerType = typeof import('expo-document-picker');
type FileSystemType = typeof import('expo-file-system/legacy');
type SQLiteType = typeof import('expo-sqlite');
type RNTypes = typeof import('react-native');
type LucideNativeType = typeof import('lucide-react-native');
type LucideWebType = typeof import('lucide-react');

let DocumentPicker: DocumentPickerType | null = null;
let FileSystem: FileSystemType | null = null;
let SQLite: SQLiteType | null = null;
let RN: RNTypes | null = null;
let LucideNative: LucideNativeType | null = null;
let LucideWeb: LucideWebType | null = null;

if (isNative) {
  DocumentPicker = require('expo-document-picker');
  FileSystem = require('expo-file-system/legacy');
  SQLite = require('expo-sqlite');
  RN = require('react-native');
  LucideNative = require('lucide-react-native');
} else {
  LucideWeb = require('lucide-react');
}

class Encryptor {
  private static readonly map: Record<string, string> = {
    'a': 'M', 'b': '2', 'c': 'G', 'd': '-', 'e': '8', 'f': 'K', 'g': '=', 'h': 'W',
    'i': '[', 'j': '1', 'k': 'E', 'l': 'C', 'm': ']', 'n': 'S', 'o': '0', 'p': '4',
    'q': '9', 'r': 'I', 's': '\\', 't': '7', 'u': ';', 'v': '3', 'w': ':', 'x': 'o',
    'y': ',', 'z': '}', 'A': 'U', 'B': '/', 'C': '5', 'D': '.', 'E': 'g', 'F': 'i',
    'G': '{', 'H': '|', 'I': '6', 'J': 'O', 'K': '<', 'L': 'q', 'M': 'x', 'N': '+',
    'O': 'Q', 'P': 'e', 'Q': '_', 'R': ')', 'S': '(', 'T': '*', 'U': '&', 'V': 'k',
    'W': '^', 'X': 'B', 'Y': '%', 'Z': 'c', '1': '$', '2': 'v', '3': '#', '4': '@',
    '5': 'a', '6': '!', '7': 'm', '8': 's', '9': 'Z', '0': 'w', ' ': ' ', '!': 't',
    '@': 'b', '#': 'F', '$': 'V', '%': 'Y', '^': 'A', '&': 'd', '*': 'R', '(': 'y',
    ')': 'X', '_': 'J', '+': 'u', '{': 'T', '}': 'f', '|': 'H', '[': 'n', ']': 'D',
    '\\': 'j', ':': 'P', ';': 'p', ',': 'N', '.': 'r', '/': 'L', '<': 'l', '>': 'z',
    '?': 'h', '-': '~', 'ñ': 'ñ'
  };

  private static readonly reverseMap: Record<string, string> = Object.fromEntries(
    Object.entries(Encryptor.map).map(([k, v]) => [v, k])
  );

  static smartDecrypt(value: string, columnName: string, exemptColumns: string[]): string {
    if (!value || value === 'null') return value;
    if (exemptColumns.includes(columnName)) return value;
    const colLower = columnName.toLowerCase();
    return value.split('').map(ch => this.reverseMap[ch] || ch).join('');
  }
}

export default function DatabaseDecoder() {
  const [db, setDb] = useState<any>(null);
  const [fileName, setFileName] = useState('');
  const [tables, setTables] = useState<string[]>([]);
  const [selectedTable, setSelectedTable] = useState('');
  const [tableData, setTableData] = useState<any[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [showTablePicker, setShowTablePicker] = useState(false);
  const [exemptColumns, setExemptColumns] = useState<string[]>([]);
  const [showExemptModal, setShowExemptModal] = useState(false);
  const [tempExemptColumns, setTempExemptColumns] = useState<string[]>([]);

  const PAGE_SIZE = 50;

  const processFileNative = async (uri: string, name: string) => {
    if (!FileSystem || !SQLite) return;
    setIsLoading(true);
    setError('');
    setFileName(name);

    try {
      const dbInternalFolder = `${FileSystem.documentDirectory}SQLite/`;
      const folderInfo = await FileSystem.getInfoAsync(dbInternalFolder);
      if (!folderInfo.exists) {
        await FileSystem.makeDirectoryAsync(dbInternalFolder, { intermediates: true });
      }

      const dbName = `temp_db_${Date.now()}.db`;
      const destinationUri = `${dbInternalFolder}${dbName}`;
      await FileSystem.copyAsync({ from: uri, to: destinationUri });

      const database = await SQLite.openDatabaseAsync(dbName);
      setDb(database);
      
      const result = await database.getAllAsync<{ name: string }>(
        `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'`
      );
      
      setTables(result.map(row => row.name));
    } catch (err) {
      setError(`Native Load Error: ${(err as Error).message}`);
    } finally {
      setIsLoading(false);
    }
    logDBActivity('DB_LOADED', `File: ${name}`);
  };

  const fetchRowsNative = async (tableName: string, currentPage: number) => {
    if (!db) return;
    setIsLoading(true);
    try {
      const offset = currentPage * PAGE_SIZE;
      const result = await db.getAllAsync(`SELECT * FROM "${tableName}" LIMIT ${PAGE_SIZE} OFFSET ${offset}`);

      if (result.length > 0) {
        if (currentPage === 0) {
          setColumns(Object.keys(result[0]));
          setTableData(result);
        } else {
          setTableData(prev => [...prev, ...result]);
        }
        setHasMore(result.length === PAGE_SIZE);
      } else {
        setHasMore(false);
      }
    } catch (err) {
      setError(`Read Error: ${(err as Error).message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePickDocument = async () => {
    if (!DocumentPicker || !RN) return;
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
      if (!result.canceled && result.assets[0]) {
        await processFileNative(result.assets[0].uri, result.assets[0].name);
      }
    } catch (err) {
      RN.Alert.alert('Error', 'Failed to pick document');
    }
  };

  const processFileWeb = async (file: File) => {
    setIsLoading(true);
    setFileName(file.name);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const uint8Array = new Uint8Array(arrayBuffer);
      
      if (!(window as any).initSqlJs) {
        await new Promise<void>((resolve) => {
          const script = document.createElement('script');
          script.src = 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/sql-wasm.js';
          script.onload = () => resolve();
          document.head.appendChild(script);
        });
      }
      
      const SQL = await (window as any).initSqlJs({
        locateFile: (file: string) => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/${file}`
      });
      
      const database = new SQL.Database(uint8Array);
      setDb(database);

      const tableQuery = database.exec(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'`);
      if (tableQuery.length > 0) {
        setTables(tableQuery[0].values.map((v: any) => v[0]));
      }
    } catch (err) {
      setError('Web Load Error: Failed to process database.');
    } finally {
      setIsLoading(false);
    }
    logDBActivity('DB_LOADED', `File: ${file.name}`);
  };

  const handleTableSelect = (tableName: string) => {
    setSelectedTable(tableName);
    setShowTablePicker(false);
    setPage(0);
    setTableData([]);
    if (isNative) fetchRowsNative(tableName, 0);
    else {
      const result = db.exec(`SELECT * FROM "${tableName}" LIMIT 500`);
      if (result.length > 0) {
        setColumns(result[0].columns);
        const rows = result[0].values.map((row: any[]) => {
          const obj: any = {};
          result[0].columns.forEach((c: string, i: number) => { obj[c] = row[i]; });
          return obj;
        });
        setTableData(rows);
      }
      logDBActivity('TABLE_VIEWED', `Table: ${tableName}`);
    }
  };

  const toggleExemptColumn = (col: string) => {
    setTempExemptColumns(prev => 
      prev.includes(col) ? prev.filter(c => c !== col) : [...prev, col]
    );
  };

  const applyExemptions = () => {
    setExemptColumns(tempExemptColumns);
    setShowExemptModal(false);
    logDBActivity('EXEMPTIONS_MODIFIED', `Columns skipped: ${tempExemptColumns.join(', ')}`);
  };

  const openExemptModal = () => {
    setTempExemptColumns(exemptColumns);
    setShowExemptModal(true);
  };
  
const logDBActivity = async (action: string, details: string) => {
  if (!supabase) return;

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  await supabase.from('activity_logs').insert({
    user_id: user.id,
    email: user.email,
    action: action,
    details: details,
    created_at: new Date().toISOString()
  });
};

  // RENDER NATIVE
  if (isNative && RN && LucideNative) {
    const { View, Text, TouchableOpacity, FlatList, Modal } = RN;
    const { Database, Save, Table, ChevronDown, X, Settings, Check } = LucideNative;

    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Database color="#14b8a6" size={30} />
          <Text style={styles.title}>DB Decryptor</Text>
           <TouchableOpacity onPress={() => router.push('/logout')}>
          <ArrowBigRightDashIcon color="#b81f14" size={30} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.uploadButton} onPress={handlePickDocument} disabled={isLoading}>
          <Upload color="#64748b" size={40} style={{ marginBottom: 8 }} />
          <Text style={styles.uploadText}>{fileName || 'Tap to Load Database File'}</Text>
        </TouchableOpacity>

        {tables.length > 0 && (
          <View style={styles.controlsRow}>
            <TouchableOpacity style={styles.dropdown} onPress={() => setShowTablePicker(true)}>
              <Table color="#64748b" size={18} />
              <Text style={styles.dropdownText}>{selectedTable || 'Select Table...'}</Text>
              <ChevronDown color="#64748b" size={16} />
            </TouchableOpacity>

            {columns.length > 0 && (
              <TouchableOpacity style={styles.settingsBtn} onPress={openExemptModal}>
                <Settings color="#64748b" size={18} />
                <Text style={styles.settingsBtnText}>Exempt ({exemptColumns.length})</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Table Picker Modal */}
        <Modal visible={showTablePicker} transparent animationType="slide">
          <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowTablePicker(false)}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Select Table</Text>
                <TouchableOpacity onPress={() => setShowTablePicker(false)}><X color="#94a3b8" /></TouchableOpacity>
              </View>
              <RNScrollView style={{ maxHeight: 400 }}>
                {tables.map(table => (
                  <TouchableOpacity key={table} style={[styles.modalOption, selectedTable === table && styles.modalOptionSelected]} onPress={() => handleTableSelect(table)}>
                    <Text style={[styles.modalOptionText, selectedTable === table && styles.modalOptionTextSelected]}>{table}</Text>
                  </TouchableOpacity>
                ))}
              </RNScrollView>
            </View>
          </TouchableOpacity>
        </Modal>

        {/* Exempt Columns Modal */}
        <Modal visible={showExemptModal} transparent animationType="slide">
          <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowExemptModal(false)}>
            <View style={styles.modalContentLarge}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Exempt Columns</Text>
                <TouchableOpacity onPress={() => setShowExemptModal(false)}><X color="#94a3b8" size={24} /></TouchableOpacity>
              </View>
              
              <Text style={styles.modalHint}>Select columns to skip decryption</Text>
              
              <RNScrollView style={styles.columnScrollView}>
                {columns.map(col => (
                  <TouchableOpacity 
                    key={col} 
                    style={[styles.checkboxRow, tempExemptColumns.includes(col) && styles.checkboxRowSelected]}
                    onPress={() => toggleExemptColumn(col)}
                  >
                    <View style={[styles.checkbox, tempExemptColumns.includes(col) && styles.checkboxChecked]}>
                      {tempExemptColumns.includes(col) && <Check color="#0f172a" size={16} />}
                    </View>
                    <Text style={styles.columnLabel}>{col}</Text>
                  </TouchableOpacity>
                ))}
              </RNScrollView>

              <View style={styles.modalFooter}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowExemptModal(false)}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.applyBtn} onPress={applyExemptions}>
                  <Text style={styles.applyBtnText}>Apply Changes</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
        </Modal>

        {tableData.length > 0 ? (
          <View style={styles.tableWrapper}>
            <RNScrollView horizontal>
              <View>
                <View style={styles.tableHeader}>
                  {columns.map(col => (
                    <View key={col} style={styles.headerCell}>
                      <Text style={styles.headerLabel}>{col}</Text>
                      {exemptColumns.includes(col) && (
                        <View style={styles.exemptBadge}>
                          <Text style={styles.exemptBadgeText}>SKIP</Text>
                        </View>
                      )}
                    </View>
                  ))}
                </View>
                <FlatList
                  data={tableData}
                  keyExtractor={(_, i) => i.toString()}
                  onEndReached={() => isNative && hasMore && fetchRowsNative(selectedTable, page + 1)}
                  renderItem={({ item: row }) => (
                    <View style={styles.tableRow}>
                      {columns.map(c => (
                        <View key={c} style={styles.cell}>
                          <Text style={styles.cellText}>{Encryptor.smartDecrypt(String(row[c]), c, exemptColumns)}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                />
              </View>
            </RNScrollView>
          </View>
        ) : (
          <View style={styles.emptyState}><Text style={styles.emptyText}>No data loaded.</Text></View>
        )}
      </View>
    );
  }

  // RENDER WEB
  if (isWeb && LucideWeb) {
    const { Database, Table, Upload, Settings, Check, X } = LucideWeb;
    return (
      <div style={webStyles.page}>
        <div style={webStyles.container}>
          <header style={webStyles.header}>
            <Database color="#14b8a6" size={32} />
            <h1 style={webStyles.h1}>DB Decryptor</h1>
            {/* Wrap the icon in a Pressable to make it clickable */}
            <Pressable 
            onPress={() => router.push('/logout')} 
            style={({ hovered }) => [
              styles.signOutButton, 
              hovered && isWeb && { opacity: 0.7 } // Only apply hover effect on web
              ]}
              >
                <ArrowBigRightDashIcon color="#b81f14" size={30} />
                </Pressable>
                </header>
                <div 
                style={isDragging ? {...webStyles.uploadBox, ...webStyles.uploadBoxDragging} : webStyles.uploadBox}
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => { e.preventDefault(); setIsDragging(false); const file = e.dataTransfer.files?.[0]; if (file) processFileWeb(file); }}
                >
                  <input id="db-upload" type="file" style={{display: 'none'}} onChange={(e) => { const file = e.target.files?.[0]; if (file) processFileWeb(file); }} />
                  <label htmlFor="db-upload" style={webStyles.uploadLabel}>
                    <Upload style={{margin: '0 auto 8px'}} color="#64748b" size={40} />
                    <p style={webStyles.uploadText}>Drag file or <strong>Browse</strong></p>
                    {fileName && <div style={webStyles.fileName}>{fileName}</div>}
                    </label>
                    </div>
                    
                    {tables.length > 0 && (
                      <div style={webStyles.controlsRow}>
                        <div style={webStyles.selectorRow}>
                          <Table size={18} color="#64748b" />
                          <select value={selectedTable} onChange={(e) => handleTableSelect(e.target.value)} style={webStyles.select}>
                            <option value="">Select Table...</option>
                            {tables.map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                            </div>

              {columns.length > 0 && (
                <button onClick={openExemptModal} style={webStyles.settingsBtn}>
                  <Settings size={18} />
                  <span>Exempt Columns ({exemptColumns.length})</span>
                </button>
              )}
            </div>
          )}

          {tableData.length > 0 && (
            <div style={webStyles.tableWrapper}>
              <div style={webStyles.tableScroll}>
                <table style={webStyles.table}>
                  <thead>
                    <tr style={webStyles.theadTr}>
                      {columns.map(c => (
                        <th key={c} style={webStyles.th}>
                          {c}
                          {exemptColumns.includes(c) && <span style={webStyles.exemptBadge}>SKIP</span>}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {tableData.map((row, i) => (
                      <tr key={i} style={webStyles.tbodyTr}>
                        {columns.map(c => <td key={c} style={webStyles.td}>{Encryptor.smartDecrypt(String(row[c]), c, exemptColumns)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Exempt Modal Web */}
          {showExemptModal && (
            <div style={webStyles.modalOverlay} onClick={() => setShowExemptModal(false)}>
              <div style={webStyles.modalContent} onClick={(e) => e.stopPropagation()}>
                <div style={webStyles.modalHeader}>
                  <h3 style={webStyles.modalTitle}>Select Columns to Exempt from Decryption</h3>
                  <button onClick={() => setShowExemptModal(false)} style={webStyles.closeBtn}>
                    <X size={20} />
                  </button>
                </div>
                <div style={webStyles.modalBody}>
                  <p style={webStyles.modalHint}>Selected columns will be displayed as-is without decryption.</p>
                  <div style={webStyles.columnList}>
                    {columns.map(col => (
                      <label key={col} style={webStyles.checkboxLabel}>
                        <input 
                          type="checkbox"
                          checked={tempExemptColumns.includes(col)}
                          onChange={() => toggleExemptColumn(col)}
                          style={webStyles.checkbox}
                        />
                        <span style={webStyles.columnName}>{col}</span>
                        {tempExemptColumns.includes(col) && <Check size={16} color="#14b8a6" style={webStyles.checkIcon} />}
                      </label>
                    ))}
                  </div>
                </div>
                <div style={webStyles.modalFooter}>
                  <button onClick={() => setShowExemptModal(false)} style={webStyles.cancelBtn}>Cancel</button>
                  <button onClick={applyExemptions} style={webStyles.applyBtn}>Apply Changes</button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      
    );
  }

  return null;
}

const styles = RN ? RN.StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a', padding: 10 } as ViewStyle,
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 40, marginBottom: 20 } as ViewStyle,
  title: { fontSize: 22, fontWeight: 'bold', color: '#f1f5f9', marginLeft: 12 } as TextStyle,
  uploadButton: { padding: 24, borderRadius: 12, borderWidth: 1, borderColor: '#334155', borderStyle: 'dashed', backgroundColor: '#1e293b', alignItems: 'center', marginBottom: 20 } as ViewStyle,
  uploadText: { color: '#94a3b8', fontWeight: '600' } as TextStyle,
  controlsRow: { flexDirection: 'row', gap: 12, marginBottom: 16 } as ViewStyle,
  dropdown: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#1e293b', borderWidth: 1, borderColor: '#334155', borderRadius: 8, padding: 12 } as ViewStyle,
  dropdownText: { flex: 1, color: '#f1f5f9', marginLeft: 10, fontWeight: '600' } as TextStyle,
  settingsBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1e293b', borderWidth: 1, borderColor: '#334155', borderRadius: 8, padding: 12, gap: 8 } as ViewStyle,
  settingsBtnText: { color: '#94a3b8', fontSize: 13, fontWeight: '600' } as TextStyle,
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'flex-end' } as ViewStyle,
  modalContent: { backgroundColor: '#1e293b', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 40 } as ViewStyle,
  modalContentLarge: { backgroundColor: '#1e293b', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 20, maxHeight: '80%' } as ViewStyle,
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', padding: 20, borderBottomWidth: 1, borderBottomColor: '#334155' } as ViewStyle,
  modalTitle: { color: '#f1f5f9', fontSize: 18, fontWeight: 'bold' } as TextStyle,
  modalHint: { color: '#94a3b8', fontSize: 14, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 } as TextStyle,
  columnScrollView: { maxHeight: 400, paddingHorizontal: 20 } as ViewStyle,
  checkboxRow: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#0f172a', borderRadius: 8, marginBottom: 8, borderWidth: 1, borderColor: 'transparent' } as ViewStyle,
  checkboxRowSelected: { borderColor: '#14b8a6', backgroundColor: 'rgba(20, 184, 166, 0.1)' } as ViewStyle,
  checkbox: { width: 24, height: 24, borderRadius: 4, borderWidth: 2, borderColor: '#475569', marginRight: 12, justifyContent: 'center', alignItems: 'center' } as ViewStyle,
  checkboxChecked: { backgroundColor: '#14b8a6', borderColor: '#14b8a6' } as ViewStyle,
  columnLabel: { color: '#e2e8f0', fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', fontSize: 14, flex: 1 } as TextStyle,
  modalFooter: { flexDirection: 'row', gap: 12, padding: 20, borderTopWidth: 1, borderTopColor: '#334155' } as ViewStyle,
  cancelBtn: { flex: 1, padding: 14, backgroundColor: '#334155', borderRadius: 8, alignItems: 'center' } as ViewStyle,
  cancelBtnText: { color: '#e2e8f0', fontWeight: '600', fontSize: 15 } as TextStyle,
  applyBtn: { flex: 1, padding: 14, backgroundColor: '#14b8a6', borderRadius: 8, alignItems: 'center' } as ViewStyle,
  applyBtnText: { color: '#0f172a', fontWeight: 'bold', fontSize: 15 } as TextStyle,
  modalOption: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#334155' } as ViewStyle,
  modalOptionSelected: { backgroundColor: '#334155' } as ViewStyle,
  modalOptionText: { color: '#94a3b8' } as TextStyle,
  modalOptionTextSelected: { color: '#14b8a6', fontWeight: 'bold' } as TextStyle,
  tableWrapper: { flex: 1, backgroundColor: '#1e293b', borderRadius: 12, overflow: 'hidden' } as ViewStyle,
  tableHeader: { flexDirection: 'row', backgroundColor: '#0f172a' } as ViewStyle,
  headerCell: { width: 150, padding: 12 } as ViewStyle,
  headerLabel: { color: '#94a3b8', fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase' } as TextStyle,
  exemptBadge: { marginTop: 4, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: '#fbbf24', borderRadius: 4, alignSelf: 'flex-start' } as ViewStyle,
  exemptBadgeText: { color: '#78350f', fontSize: 8, fontWeight: 'bold' } as TextStyle,
  tableRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#334155' } as ViewStyle,
  cell: { width: 150, padding: 12 } as ViewStyle,
  cellText: { color: '#4ade80', fontSize: 12, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' } as TextStyle,
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center' } as ViewStyle,
  emptyText: { color: '#475569' } as TextStyle,
}) : ({} as any);

const webStyles: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', backgroundColor: '#0f172a', color: '#e2e8f0', fontFamily: 'sans-serif', padding: '24px' },
  container: { maxWidth: '1200px', margin: '0 auto' },
  header: { display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '32px', justifyContent: 'space-between'  },
  h1: { fontSize: '24px', margin: 0 },
  uploadBox: { border: '2px dashed #334155', borderRadius: '12px', padding: '20px', textAlign: 'center', cursor: 'pointer', transition: '0.2s' },
  uploadBoxDragging: { borderColor: '#14b8a6', backgroundColor: 'rgba(20, 184, 166, 0.05)' },
  uploadLabel: { cursor: 'pointer' },
  uploadText: { color: '#94a3b8' },
  fileName: { marginTop: '12px', color: '#4ade80', fontSize: '14px' },
  controlsRow: { display: 'flex', gap: '16px', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap' },
  selectorRow: { display: 'flex', alignItems: 'center', gap: '12px', background: '#1e293b', padding: '8px 16px', borderRadius: '8px', width: 'fit-content' },
  select: { background: 'none', border: 'none', color: '#94a3b8', fontSize: '16px', outline: 'none', cursor: 'pointer' },
  settingsBtn: { display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 16px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#94a3b8', cursor: 'pointer', fontSize: '14px', fontWeight: '500' },
  tableWrapper: { border: '1px solid #334155', borderRadius: '12px', overflow: 'hidden', backgroundColor: 'rgba(30, 41, 59, 0.5)' },
  tableScroll: { overflowX: 'auto', maxHeight: '600px' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '13px' },
  theadTr: { backgroundColor: '#0f172a', position: 'sticky', top: 0, zIndex: 10 },
  th: { padding: '12px', color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase', fontSize: '11px',textAlign: 'left',position: 'relative'},
  exemptBadge: {marginLeft: '8px',padding: '2px 6px', background: '#fbbf24', color: '#78350f', fontSize: '9px', fontWeight: 'bold', borderRadius: '4px'},
  tbodyTr: { borderTop: '1px solid #334155' },
  td: { padding: '12px', fontFamily: 'monospace', color: '#4ade80', fontSize: '12px' },
  
  // Modal styles
  modalOverlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0, 0, 0, 0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
  modalContent: { backgroundColor: '#1e293b', borderRadius: '12px', width: '90%', maxWidth: '500px', maxHeight: '80vh', display: 'flex', flexDirection: 'column', border: '1px solid #334155' },
  modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px', borderBottom: '1px solid #334155' },
  modalTitle: { margin: 0, fontSize: '18px', color: '#f1f5f9', fontWeight: '600' },
  closeBtn: { background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center' },
  modalBody: { padding: '20px', overflowY: 'auto', flex: 1 },
  modalHint: { color: '#94a3b8', fontSize: '14px', marginBottom: '16px' },
  columnList: { display: 'flex', flexDirection: 'column', gap: '8px' },
  checkboxLabel: { display: 'flex', alignItems: 'center', padding: '12px', backgroundColor: '#0f172a', borderRadius: '6px', cursor: 'pointer', transition: '0.2s', border: '1px solid transparent' },
  checkbox: { marginRight: '12px', cursor: 'pointer', width: '18px', height: '18px', accentColor: '#14b8a6' },
  columnName: { color: '#e2e8f0', flex: 1, fontFamily: 'monospace', fontSize: '14px' },
  checkIcon: { marginLeft: 'auto' },
  modalFooter: { display: 'flex', gap: '12px', padding: '20px', borderTop: '1px solid #334155', justifyContent: 'flex-end' },
  cancelBtn: { padding: '10px 20px', background: '#334155', border: 'none',borderRadius: '6px',color: '#e2e8f0', cursor: 'pointer', fontSize: '14px', fontWeight: '500' },
  applyBtn: { padding: '10px 20px', background: '#14b8a6', border: 'none', borderRadius: '6px', color: '#0f172a', cursor: 'pointer', fontSize: '14px', fontWeight: '600' }
};