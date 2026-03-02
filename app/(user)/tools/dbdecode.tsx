import { ArrowLeft } from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, ScrollView as RNScrollView } from 'react-native';
import { useDatabase } from '../../../src/hooks/useDatabase';
import { getStyles, getWebStyles } from '../../../src/styles/GlobalStyles';
import { getColors } from '../../../src/styles/theme';
import Encryptor from '../../../src/utils/Encryptor';

const isWeb = Platform.OS === 'web';
const RN = !isWeb ? require('react-native') : null;
const LucideNative = !isWeb ? require('lucide-react-native') : null;

// ─── Persistent file cache (survives navigation unmount/remount) ──────────────
const _dbFileCache: {
  file: File | null;
  fileName: string | null;
  nativeUri: string | null;
} = { file: null, fileName: null, nativeUri: null };

// ─── Types ────────────────────────────────────────────────────────────────────
type ToastType = 'success' | 'error' | 'info';
interface Toast { id: number; message: string; type: ToastType }

// Per-table column availability + selection for the sync modal
interface TableSyncState {
  available: string[];
  selected: Set<string>;
  loaded: boolean;
  loading: boolean;
}

// ─── Toast hook ───────────────────────────────────────────────────────────────
const useToast = () => {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);
  const show = useCallback((message: string, type: ToastType = 'info') => {
    const id = ++counter.current;
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3200);
  }, []);
  return { toasts, show };
};

// ─── Web-only helpers ─────────────────────────────────────────────────────────
const WebSpinner = ({ size = 15, color }: { size?: number; color?: string }) => (
  <span style={{
    width: size, height: size,
    border: `2px solid ${color ? color + '55' : 'rgba(255,255,255,0.35)'}`,
    borderTopColor: color ?? '#fff',
    borderRadius: '50%',
    display: 'inline-block',
    animation: 'db-spin 0.65s linear infinite',
    flexShrink: 0,
  }} />
);

const WebToastContainer = ({ toasts }: { toasts: Toast[] }) => (
  <div style={{ position: 'fixed', bottom: '32px', right: '32px', zIndex: 9999, display: 'flex', flexDirection: 'column', gap: '10px', pointerEvents: 'none' }}>
    {toasts.map(t => (
      <div key={t.id} style={{
        padding: '14px 20px', borderRadius: '12px', fontSize: '14px', fontWeight: '600',
        display: 'flex', alignItems: 'center', gap: '10px',
        backdropFilter: 'blur(12px)', boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
        animation: 'db-toast-in 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
        background: t.type === 'success' ? 'rgba(16,185,129,0.92)' : t.type === 'error' ? 'rgba(239,68,68,0.92)' : 'rgba(30,41,59,0.92)',
        color: '#fff',
        border: `1px solid ${t.type === 'success' ? 'rgba(52,211,153,0.4)' : t.type === 'error' ? 'rgba(252,165,165,0.4)' : 'rgba(100,116,139,0.4)'}`,
        minWidth: '240px',
      }}>
        <span style={{ fontSize: '18px' }}>{t.type === 'success' ? '✓' : t.type === 'error' ? '✕' : 'ℹ'}</span>
        {t.message}
      </div>
    ))}
  </div>
);

// ─── Props ────────────────────────────────────────────────────────────────────
interface DbDecodeProps {
  isDark: boolean;
  goBack: () => void;
  onExportJson: (data: any) => void;
}

function DatabaseDecoder({ isDark, goBack, onExportJson }: DbDecodeProps) {
  const {
    fileName, tables, selectedTable, tableData, columns,
    page, hasMore, isLoading, isDragging, exemptColumns,
    showTablePicker, showExemptModal, tempExemptColumns,
    setIsDragging, setShowTablePicker, setShowExemptModal,
    processFileWeb, handlePickDocument, handleTableSelect,
    fetchRowsNative, toggleExemptColumn, applyExemptions,
    openExemptModal, selectAllColumns, deselectAllColumns,
    fetchAllTableData,

    fetchTableSchema,
    processFileNative,
  } = useDatabase();

  const [isExporting, setIsExporting] = useState(false);
  const [columnSearch, setColumnSearch] = useState('');
  const [copiedCell, setCopiedCell] = useState<string | null>(null);
  const { toasts, show: showToast } = useToast();

  // ── Selective sync state ────────────────────────────────────────────────────
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [selectedExportTables, setSelectedExportTables] = useState<Set<string>>(new Set());
  const [tableSyncState, setTableSyncState] = useState<Record<string, TableSyncState>>({});
  const [expandedSyncTable, setExpandedSyncTable] = useState<string | null>(null);
  const [syncSearch, setSyncSearch] = useState('');

  const styles = getStyles(isDark);
  const webStyles = getWebStyles(isDark);
  const c = getColors(isDark);
  const accentColor = c.accent;
  const tealColor = c.accentAlt;

  // ── Restore persisted file on mount ────────────────────────────────────────
  useEffect(() => {
    if (fileName) return;
    if (isWeb && _dbFileCache.file) {
      processFileWeb(_dbFileCache.file);
    } else if (!isWeb && _dbFileCache.nativeUri && processFileNative) {
      processFileNative(_dbFileCache.nativeUri);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (fileName) _dbFileCache.fileName = fileName;
  }, [fileName]);

  // ── Initialise sync state when table list is available ─────────────────────
  useEffect(() => {
    if (tables.length === 0) return;
    setSelectedExportTables(prev => {
      const next = new Set(prev);
      tables.forEach(t => { if (!next.has(t)) next.add(t); });
      return next;
    });
    setTableSyncState(prev => {
      const next = { ...prev };
      tables.forEach(t => {
        if (!next[t]) next[t] = { available: [], selected: new Set(), loaded: false, loading: false };
      });
      return next;
    });
  }, [tables]);

  // ── Escape closes all modals ────────────────────────────────────────────────
  useEffect(() => {
    if (!isWeb) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowTablePicker(false);
        setShowExemptModal(false);
        setShowSyncModal(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [setShowTablePicker, setShowExemptModal]);

  // ── Lazy-load columns for a table ─────────────────────────────────────────
  const loadTableColumns = useCallback(async (tableName: string) => {
    const existing = tableSyncState[tableName];
    if (existing?.loaded || existing?.loading) return;

    setTableSyncState(prev => ({ ...prev, [tableName]: { ...prev[tableName], loading: true } }));
    try {
      let cols: string[] = [];
      if (typeof fetchTableSchema === 'function') {
        cols = await fetchTableSchema(tableName);
      } else {
        const rows = await fetchAllTableData(tableName);
        if (Array.isArray(rows) && rows.length > 0) cols = Object.keys(rows[0]);
      }
      setTableSyncState(prev => ({
        ...prev,
        [tableName]: { available: cols, selected: new Set(cols), loaded: true, loading: false },
      }));
    } catch (err) {
      console.warn(`Could not load columns for "${tableName}":`, err);
      setTableSyncState(prev => ({ ...prev, [tableName]: { ...prev[tableName], loading: false } }));
    }
  }, [tableSyncState, fetchTableSchema, fetchAllTableData]);

  const handleExpandSyncTable = (tableName: string) => {
    const next = expandedSyncTable === tableName ? null : tableName;
    setExpandedSyncTable(next);
    if (next) loadTableColumns(next);
  };

  // ── Column toggles in sync modal ───────────────────────────────────────────
  const toggleSyncColumn = (tableName: string, col: string) => {
    setTableSyncState(prev => {
      const ts = prev[tableName];
      if (!ts) return prev;
      const next = new Set(ts.selected);
      next.has(col) ? next.delete(col) : next.add(col);
      return { ...prev, [tableName]: { ...ts, selected: next } };
    });
  };

  const selectAllSyncColumns = (tableName: string) =>
    setTableSyncState(prev => {
      const ts = prev[tableName];
      if (!ts) return prev;
      return { ...prev, [tableName]: { ...ts, selected: new Set(ts.available) } };
    });

  const deselectAllSyncColumns = (tableName: string) =>
    setTableSyncState(prev => {
      const ts = prev[tableName];
      if (!ts) return prev;
      return { ...prev, [tableName]: { ...ts, selected: new Set() } };
    });

  // ── Table toggles ──────────────────────────────────────────────────────────
  const toggleExportTable = (t: string) =>
    setSelectedExportTables(prev => {
      const next = new Set(prev);
      next.has(t) ? next.delete(t) : next.add(t);
      return next;
    });

  const selectAllExportTables = () => setSelectedExportTables(new Set(tables));
  const deselectAllExportTables = () => setSelectedExportTables(new Set());

  // ── Derived ────────────────────────────────────────────────────────────────
  const exportableTables = tables.filter(t => selectedExportTables.has(t));

  const totalSelectedCols = exportableTables.reduce((acc, t) => {
    const ts = tableSyncState[t];
    return ts?.loaded ? acc + ts.selected.size : acc; // omit unloaded tables from count
  }, 0);
  const anyColsLoaded = exportableTables.some(t => tableSyncState[t]?.loaded);

  const decryptCell = (value: any, col: string) =>
    value != null ? Encryptor.smartDecrypt(String(value), col, exemptColumns) : '—';

  const filteredColumns = columnSearch.trim()
    ? columns.filter(c => c.toLowerCase().includes(columnSearch.toLowerCase()))
    : columns;

  const filteredSyncTables = syncSearch.trim()
    ? tables.filter(t => t.toLowerCase().includes(syncSearch.toLowerCase()))
    : tables;

  const copyToClipboard = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCell(key);
      showToast('Copied to clipboard', 'success');
      setTimeout(() => setCopiedCell(null), 1500);
    } catch { showToast('Copy failed', 'error'); }
  };

  const handleWebFile = (file: File) => {
    _dbFileCache.file = file;
    _dbFileCache.fileName = file.name;
    processFileWeb(file);
  };

  // ── Export (respects table + column selections) ────────────────────────────
  const exportFullDatabaseJson = async () => {
    if (!exportableTables.length) { showToast('Select at least one table to export', 'error'); return; }
    setShowSyncModal(false);
    setIsExporting(true);
    showToast(`Exporting ${exportableTables.length} table${exportableTables.length > 1 ? 's' : ''}…`, 'info');
    try {
      const dump: any = {
        info: { sourceFile: fileName, exportDate: new Date().toISOString(), totalTables: exportableTables.length, decrypted: true },
        tables: {},
      };
      for (const tableName of exportableTables) {
        try {
          const rawRows = await fetchAllTableData(tableName);
          if (!Array.isArray(rawRows) || rawRows.length === 0) { dump.tables[tableName] = []; continue; }
          const allCols = Object.keys(rawRows[0]);
          const ts = tableSyncState[tableName];
          // Use selected subset only if columns were loaded and a selection was made
          const colsToExport = ts?.loaded && ts.selected.size > 0
            ? allCols.filter(col => ts.selected.has(col))
            : allCols;
          dump.tables[tableName] = rawRows.map((row: any) =>
            Object.fromEntries(colsToExport.map(col => {
              let val = row[col];
              try { val = val != null ? Encryptor.smartDecrypt(String(val), col, exemptColumns) : null; } catch { /* leave as is */ }
              return [col, val];
            }))
          );
        } catch (tableErr) {
          console.warn(`Skipping table "${tableName}":`, tableErr);
          dump.tables[tableName] = [];
        }
      }
      onExportJson(dump);
      showToast('Export complete!', 'success');
    } catch (err) {
      console.error('Full Export Error:', err);
      showToast('Export failed. Please try again.', 'error');
      if (!isWeb) RN?.Alert.alert('Export Failed', 'Something went wrong.');
    } finally {
      setIsExporting(false);
    }
  };

  // ══════════════════════════════════════════════════════════════════════════
  //  NATIVE
  // ══════════════════════════════════════════════════════════════════════════
  if (!isWeb && RN && LucideNative) {
    const { View, Text, TouchableOpacity, Modal, ActivityIndicator, TextInput } = RN;
    const { SafeAreaView } = require('react-native-safe-area-context');
    const { Database, Upload, Table, ChevronDown, X, Settings, Check, FileJson, Search, ListChecks, ChevronRight } = LucideNative;

    return (
      <SafeAreaView style={styles.safeArea}>
        <RNScrollView
          style={styles.outerScroll}
          contentContainerStyle={{ paddingHorizontal: 12, paddingTop: 8, paddingBottom: 32 }}
          onScroll={({ nativeEvent }) => {
            const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
            if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 120 && hasMore && selectedTable)
              fetchRowsNative(selectedTable, page + 1);
          }}
          scrollEventThrottle={300}
          showsVerticalScrollIndicator
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <TouchableOpacity onPress={goBack} style={styles.backButton}>
                <ArrowLeft color={tealColor} size={28} />
              </TouchableOpacity>
              <Database color={tealColor} size={28} />
              <Text style={styles.title}>DB Decryptor</Text>
            </View>
            {tables.length > 0 && (
              <TouchableOpacity onPress={() => setShowSyncModal(true)} disabled={isExporting} style={styles.exportButton}>
                {isExporting
                  ? <><ActivityIndicator size="small" color="#fff" /><Text style={styles.exportButtonText}>…</Text></>
                  : <><FileJson color="#fff" size={18} /><Text style={styles.exportButtonText}>Export</Text></>
                }
              </TouchableOpacity>
            )}
          </View>

          {/* Upload */}
          <TouchableOpacity style={styles.uploadButton} onPress={handlePickDocument} disabled={isLoading}>
            <Upload color={c.textTertiary} size={40} style={{ marginBottom: 8 }} />
            <Text style={styles.uploadText}>{fileName || 'Tap to Load Database File'}</Text>
          </TouchableOpacity>

          {/* Controls */}
          {tables.length > 0 && (
            <View style={styles.controlsRow}>
              <TouchableOpacity style={styles.dropdown} onPress={() => setShowTablePicker(true)}>
                <Table color={c.textTertiary} size={18} />
                <Text style={styles.dropdownText}>{selectedTable || 'Select Table…'}</Text>
                <ChevronDown color={c.textTertiary} size={16} />
              </TouchableOpacity>
              {columns.length > 0 && (
                <TouchableOpacity style={styles.settingsBtn} onPress={openExemptModal}>
                  <Settings color={c.textTertiary} size={18} />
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
                  <TouchableOpacity onPress={() => setShowTablePicker(false)}><X color={c.textSecondary} /></TouchableOpacity>
                </View>
                <RNScrollView style={{ maxHeight: 300 }}>
                  {tables.map(table => (
                    <TouchableOpacity
                      key={table}
                      style={[styles.modalOption, selectedTable === table && styles.modalOptionSelected]}
                      onPress={() => handleTableSelect(table)}
                    >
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
                  <TouchableOpacity onPress={() => setShowExemptModal(false)}><X color={c.textSecondary} size={24} /></TouchableOpacity>
                </View>
                <View style={styles.columnSearchRow}>
                  <Search color={c.textTertiary} size={15} />
                  <TextInput style={styles.columnSearchInput} placeholder="Search columns…" placeholderTextColor={c.textTertiary} value={columnSearch} onChangeText={setColumnSearch} />
                  {columnSearch.length > 0 && <TouchableOpacity onPress={() => setColumnSearch('')}><X color={c.textTertiary} size={14} /></TouchableOpacity>}
                </View>
                <View style={styles.selectAllRow}>
                  <TouchableOpacity onPress={selectAllColumns} style={styles.selectAllBtn}><Text style={styles.selectAllText}>Select All</Text></TouchableOpacity>
                  <TouchableOpacity onPress={deselectAllColumns} style={styles.selectAllBtn}><Text style={styles.selectAllText}>Deselect All</Text></TouchableOpacity>
                </View>
                <RNScrollView style={styles.columnScrollView}>
                  {filteredColumns.map(col => {
                    const isChecked = tempExemptColumns.includes(col);
                    return (
                      <TouchableOpacity key={col} style={[styles.checkboxRow, isChecked && styles.checkboxRowSelected]} onPress={() => toggleExemptColumn(col)}>
                        <View style={[styles.checkbox, isChecked && styles.checkboxChecked]}>
                          {isChecked && <Check color={c.accentOnBg} size={16} />}
                        </View>
                        <Text style={styles.columnLabel}>{col}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </RNScrollView>
                <TouchableOpacity style={styles.applyBtn} onPress={applyExemptions}>
                  <Text style={styles.applyBtnText}>Apply</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </Modal>

          {/* ── Selective Sync Modal ─────────────────────────────────────── */}
          <Modal visible={showSyncModal} transparent animationType="slide">
            <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowSyncModal(false)}>
              <View style={styles.modalContentLarge} onStartShouldSetResponder={() => true}>
                {/* Header */}
                <View style={styles.modalHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <ListChecks color={accentColor} size={22} />
                    <Text style={styles.modalTitle}>Selective Sync</Text>
                  </View>
                  <TouchableOpacity onPress={() => setShowSyncModal(false)}><X color={c.textSecondary} size={24} /></TouchableOpacity>
                </View>

                {/* Search + bulk */}
                <View style={[styles.columnSearchRow, { marginTop: 12 }]}>
                  <Search color={c.textTertiary} size={15} />
                  <TextInput style={styles.columnSearchInput} placeholder="Search tables…" placeholderTextColor={c.textTertiary} value={syncSearch} onChangeText={setSyncSearch} />
                  {syncSearch.length > 0 && <TouchableOpacity onPress={() => setSyncSearch('')}><X color={c.textTertiary} size={14} /></TouchableOpacity>}
                </View>
                <View style={styles.selectAllRow}>
                  <TouchableOpacity onPress={selectAllExportTables} style={styles.selectAllBtn}><Text style={styles.selectAllText}>All Tables</Text></TouchableOpacity>
                  <TouchableOpacity onPress={deselectAllExportTables} style={styles.selectAllBtn}><Text style={styles.selectAllText}>None</Text></TouchableOpacity>
                </View>

                {/* Table + column list */}
                <RNScrollView style={[styles.columnScrollView, { maxHeight: 400 }]}>
                  {filteredSyncTables.map(t => {
                    const tableOn = selectedExportTables.has(t);
                    const isExpanded = expandedSyncTable === t;
                    const ts = tableSyncState[t];
                    const colLabel = ts?.loaded ? `${ts.selected.size}/${ts.available.length} cols` : 'all cols';

                    return (
                      <View key={t} style={{ marginBottom: 6 }}>
                        {/* Table row */}
                        <View style={[styles.checkboxRow, tableOn && styles.checkboxRowSelected, { flexDirection: 'row', alignItems: 'center' }]}>
                          {/* Table checkbox tap zone */}
                          <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }} onPress={() => toggleExportTable(t)}>
                            <View style={[styles.checkbox, tableOn && styles.checkboxChecked]}>
                              {tableOn && <Check color={c.accentOnBg} size={16} />}
                            </View>
                            <Text style={[styles.columnLabel, { flex: 1 }]}>{t}</Text>
                            <Text style={{ fontSize: 11, color: c.textTertiary, marginRight: 6 }}>{colLabel}</Text>
                          </TouchableOpacity>
                          {/* Expand columns */}
                          <TouchableOpacity onPress={() => handleExpandSyncTable(t)} style={{ padding: 8 }}>
                            <ChevronRight
                              color={isExpanded ? accentColor : c.textTertiary}
                              size={18}
                              style={{ transform: [{ rotate: isExpanded ? '90deg' : '0deg' }] }}
                            />
                          </TouchableOpacity>
                        </View>

                        {/* Expanded column picker */}
                        {isExpanded && (
                          <View style={{
                            marginLeft: 20, marginTop: 2, marginBottom: 4,
                            backgroundColor: c.bgDeep, borderRadius: 8, padding: 12,
                            borderLeftWidth: 2, borderLeftColor: accentColor,
                          }}>
                            {ts?.loading && (
                              <View style={{ alignItems: 'center', padding: 12 }}>
                                <ActivityIndicator size="small" color={accentColor} />
                                <Text style={{ color: c.textTertiary, fontSize: 12, marginTop: 6 }}>Loading columns…</Text>
                              </View>
                            )}
                            {ts?.loaded && (
                              <>
                                {/* Column quick-select */}
                                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                                  <Text style={{ flex: 1, fontSize: 11, color: c.textTertiary, alignSelf: 'center' }}>
                                    {ts.selected.size}/{ts.available.length} selected
                                  </Text>
                                  <TouchableOpacity onPress={() => selectAllSyncColumns(t)} style={[styles.selectAllBtn, { paddingHorizontal: 10, paddingVertical: 5 }]}>
                                    <Text style={[styles.selectAllText, { fontSize: 11 }]}>All</Text>
                                  </TouchableOpacity>
                                  <TouchableOpacity onPress={() => deselectAllSyncColumns(t)} style={[styles.selectAllBtn, { paddingHorizontal: 10, paddingVertical: 5 }]}>
                                    <Text style={[styles.selectAllText, { fontSize: 11 }]}>None</Text>
                                  </TouchableOpacity>
                                </View>
                                {/* Column rows */}
                                {ts.available.map(col => {
                                  const colOn = ts.selected.has(col);
                                  return (
                                    <TouchableOpacity
                                      key={col}
                                      onPress={() => toggleSyncColumn(t, col)}
                                      style={{
                                        flexDirection: 'row', alignItems: 'center',
                                        paddingVertical: 7, paddingHorizontal: 6,
                                        borderRadius: 6, marginBottom: 2,
                                        backgroundColor: colOn ? c.accentSubtle : 'transparent',
                                      }}
                                    >
                                      <View style={[styles.checkbox, { width: 18, height: 18, marginRight: 8 }, colOn && styles.checkboxChecked]}>
                                        {colOn && <Check color={c.accentOnBg} size={12} />}
                                      </View>
                                      <Text style={[styles.columnLabel, { fontSize: 12, color: colOn ? c.text : c.textSecondary }]}>{col}</Text>
                                    </TouchableOpacity>
                                  );
                                })}
                              </>
                            )}
                            {!ts?.loaded && !ts?.loading && (
                              <TouchableOpacity onPress={() => loadTableColumns(t)} style={{ padding: 8, alignItems: 'center' }}>
                                <Text style={{ color: accentColor, fontSize: 12, fontWeight: '600' }}>Tap to load columns</Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        )}
                      </View>
                    );
                  })}
                </RNScrollView>

                {/* Footer */}
                <View style={[styles.modalFooter, { gap: 10 }]}>
                  <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowSyncModal(false)}>
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.applyBtn, { flex: 1, marginHorizontal: 0, marginTop: 0, flexDirection: 'row', gap: 8, justifyContent: 'center' }]}
                    onPress={exportFullDatabaseJson}
                    disabled={isExporting || exportableTables.length === 0}
                  >
                    {isExporting ? <ActivityIndicator size="small" color="#fff" /> : <FileJson color={c.accentOnBg} size={16} />}
                    <Text style={styles.applyBtnText}>
                      {isExporting ? 'Exporting…' : `Export ${exportableTables.length} Table${exportableTables.length !== 1 ? 's' : ''}`}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableOpacity>
          </Modal>

          {/* Empty state */}
          {selectedTable && tableData.length === 0 && !isLoading && (
            <View style={styles.emptyStateContainer}>
              <View style={styles.emptyStateContent}>
                <Database color={c.textDisabled} size={52} />
                <Text style={styles.emptyText}>No rows found in "{selectedTable}"</Text>
              </View>
            </View>
          )}

          {/* Data table */}
          {tableData.length > 0 && (
            <View style={styles.tableWrapper}>
              <RNScrollView horizontal showsHorizontalScrollIndicator>
                <View>
                  <View style={styles.tableHeader}>
                    {columns.map(col => (
                      <View key={col} style={styles.headerCell}>
                        <Text style={styles.headerLabel}>{col}</Text>
                        {exemptColumns.includes(col) && (
                          <View style={styles.exemptBadge}><Text style={styles.exemptBadgeText}>SKIP</Text></View>
                        )}
                      </View>
                    ))}
                  </View>
                  {tableData.map((row: Record<string, any>, i: number) => (
                    <View key={i} style={styles.tableRow}>
                      {columns.map(col => (
                        <View key={col} style={styles.cell}>
                          <Text style={styles.cellText}>{decryptCell(row[col], col)}</Text>
                        </View>
                      ))}
                    </View>
                  ))}
                </View>
              </RNScrollView>
            </View>
          )}
        </RNScrollView>
      </SafeAreaView>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  //  WEB
  // ══════════════════════════════════════════════════════════════════════════
  if (isWeb) {
    const {
      Database, Table, Upload, Settings, X, ArrowLeft: ArrowLeftWeb,
      Check, FileJson, Search, Copy, ListChecks, ChevronRight,
    } = require('lucide-react');
    const iconColor = c.textTertiary;

    const handleFileDrop = (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) handleWebFile(file);
    };

    return (
      <div style={webStyles.page}>
        <style>{`
          @keyframes db-spin { to { transform: rotate(360deg); } }
          @keyframes db-toast-in { from { opacity:0; transform:translateX(20px) scale(0.95); } to { opacity:1; transform:translateX(0) scale(1); } }
          @keyframes db-fade-in { from { opacity:0; transform:translateY(6px); } to { opacity:1; transform:translateY(0); } }
          @keyframes db-modal-in { from { opacity:0; transform:scale(0.96) translateY(8px); } to { opacity:1; transform:scale(1) translateY(0); } }
          .db-tr:hover td { background: ${c.bgTertiary} !important; }
          .db-td { position: relative; }
          .db-td:hover .db-copy-btn { opacity: 1 !important; }
          .db-option:hover { background: ${c.accentSubtle} !important; }
          .db-checkbox-label:hover { background: ${c.bgElevated} !important; border-color: ${c.borderStrong} !important; }
          .db-select-btn:hover { opacity: 0.8; }
          .db-settings-btn:hover { border-color: ${c.borderStrong} !important; }
          .db-export-btn:hover { filter: brightness(1.1); }
          .db-upload-box:hover { border-color: ${c.accent} !important; }
          .db-upload-label { display: block; cursor: pointer; }
          .db-sync-row:hover { background: ${c.bgElevated} !important; }
          .db-col-chip:hover { background: ${c.bgElevated} !important; }
          .db-expand-btn:hover { color: ${accentColor} !important; background: ${c.accentSubtle} !important; }
          * { box-sizing: border-box; }
        `}</style>

        <div style={webStyles.container}>

          {/* Header */}
          <header style={webStyles.header}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <button onClick={goBack} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center', borderRadius: '8px', color: accentColor }}>
                <ArrowLeftWeb color={accentColor} size={28} />
              </button>
              <Database color={accentColor} size={28} />
              <h1 style={webStyles.h1}>DB Decryptor</h1>
            </div>
            {tables.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '11px', color: c.textTertiary, fontWeight: '600', background: c.bgCode, padding: '4px 10px', borderRadius: '20px', border: `1px solid ${c.border}` }}>
                  {exportableTables.length}/{tables.length} tables
                </span>
                <button
                  className="db-export-btn"
                  onClick={() => setShowSyncModal(true)}
                  disabled={isExporting}
                  style={{
                    backgroundColor: isExporting ? c.bgCode : accentColor,
                    color: c.accentOnBg, border: 'none',
                    padding: '10px 20px', borderRadius: '10px',
                    display: 'flex', alignItems: 'center', gap: '8px',
                    cursor: isExporting ? 'wait' : 'pointer', fontWeight: '700',
                    fontSize: '13px', letterSpacing: '0.3px',
                    transition: 'all 0.2s', opacity: isExporting ? 0.9 : 1,
                  }}
                >
                  {isExporting ? <WebSpinner /> : <FileJson size={15} />}
                  {isExporting ? 'PROCESSING…' : 'EXPORT DB'}
                </button>
              </div>
            )}
          </header>

          {/* Upload */}
          <div
            className="db-upload-box"
            style={isDragging ? { ...webStyles.uploadBox, ...webStyles.uploadBoxDragging } : webStyles.uploadBox}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleFileDrop}
          >
            <input id="db-upload" type="file" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) handleWebFile(f); }} />
            <label htmlFor="db-upload" className="db-upload-label" style={webStyles.uploadLabel}>
              <Upload style={{ margin: '5px auto 0', display: 'block' }} color={isDragging ? accentColor : iconColor} size={32} />
              <p style={webStyles.uploadText}>Drag file or <strong style={{ color: accentColor }}>Browse</strong></p>
              {fileName && <div style={webStyles.fileName}>{fileName}</div>}
            </label>
          </div>

          {/* Controls */}
          {tables.length > 0 && (
            <div style={webStyles.controlsRow}>
              <div style={webStyles.selectorRow}>
                <Table size={16} color={iconColor} />
                <select value={selectedTable} onChange={(e) => handleTableSelect(e.target.value)} style={webStyles.select}>
                  <option value="">Select Table…</option>
                  {tables.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              {columns.length > 0 && (
                <button className="db-settings-btn" onClick={openExemptModal} style={webStyles.settingsBtn}>
                  <Settings size={16} />
                  <span>Exempt Columns</span>
                  {exemptColumns.length > 0 && (
                    <span style={{ background: accentColor, color: c.accentOnBg, fontSize: '11px', fontWeight: '700', padding: '2px 7px', borderRadius: '99px', marginLeft: '2px' }}>
                      {exemptColumns.length}
                    </span>
                  )}
                </button>
              )}
              <button
                className="db-settings-btn"
                onClick={() => setShowSyncModal(true)}
                style={{ ...webStyles.settingsBtn, borderColor: exportableTables.length < tables.length ? accentColor : c.border }}
              >
                <ListChecks size={16} />
                <span>Sync</span>
                <span style={{
                  background: exportableTables.length < tables.length ? accentColor : c.bgElevated,
                  color: exportableTables.length < tables.length ? c.accentOnBg : c.textTertiary,
                  fontSize: '11px', fontWeight: '700', padding: '2px 7px', borderRadius: '99px',
                  border: `1px solid ${c.border}`,
                }}>{exportableTables.length}/{tables.length}</span>
              </button>
            </div>
          )}

          {/* Empty states */}
          {!selectedTable && tables.length > 0 && (
            <div style={webStyles.emptyState}>
              <Table size={44} color={c.textDisabled} />
              <p style={webStyles.emptyStateText}>Select a table to begin viewing data</p>
            </div>
          )}
          {selectedTable && tableData.length === 0 && !isLoading && (
            <div style={webStyles.emptyState}>
              <Database size={44} color={c.textDisabled} />
              <p style={webStyles.emptyStateText}>No rows found in <code style={{ color: accentColor, background: c.bgCode, padding: '2px 8px', borderRadius: '4px' }}>{selectedTable}</code></p>
            </div>
          )}

          {/* Data table */}
          {tableData.length > 0 && (
            <div style={{ ...webStyles.tableWrapper, animation: 'db-fade-in 0.25s ease' }}>
              <div style={webStyles.tableScroll}>
                <table style={webStyles.table}>
                  <thead>
                    <tr style={webStyles.theadTr}>
                      {columns.map(col => (
                        <th key={col} style={webStyles.th}>
                          {col}
                          {exemptColumns.includes(col) && <span style={webStyles.exemptBadge}>SKIP</span>}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {tableData.map((row, i) => (
                      <tr key={i} className="db-tr" style={webStyles.tbodyTr}>
                        {columns.map(col => {
                          const val = decryptCell(row[col], col);
                          const cellKey = `${i}-${col}`;
                          const isCopied = copiedCell === cellKey;
                          return (
                            <td key={col} className="db-td" title="Click to copy" style={{ ...webStyles.td, cursor: 'pointer', userSelect: 'none' }} onClick={() => copyToClipboard(String(val), cellKey)}>
                              {val}
                              <span className="db-copy-btn" style={{
                                position: 'absolute', top: '50%', right: '8px', transform: 'translateY(-50%)',
                                opacity: 0, transition: 'opacity 0.15s',
                                color: isCopied ? accentColor : iconColor,
                                fontSize: '11px', display: 'flex', alignItems: 'center', gap: '3px',
                                background: c.bgElevated, padding: '2px 6px', borderRadius: '4px',
                                boxShadow: '0 1px 4px rgba(0,0,0,0.2)',
                              }}>
                                {isCopied ? <Check size={11} /> : <Copy size={11} />}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {hasMore && (
                <div style={{ textAlign: 'center', padding: '12px', borderTop: `1px solid ${c.border}`, color: c.textTertiary, fontSize: '12px' }}>
                  Scroll down in the data table to load more rows
                </div>
              )}
            </div>
          )}

          {/* ── Exempt Columns Modal ──────────────────────────────────────── */}
          {showExemptModal && (
            <div style={webStyles.modalOverlay} onClick={() => setShowExemptModal(false)}>
              <div style={webStyles.modalContent} onClick={(e) => e.stopPropagation()}>
                <div style={webStyles.modalHeader}>
                  <h3 style={webStyles.modalTitle}>Exempt Columns</h3>
                  <button onClick={() => setShowExemptModal(false)} style={webStyles.closeBtn}><X size={20} /></button>
                </div>
                <div style={{ padding: '16px 24px', borderBottom: `1px solid ${c.border}` }}>
                  <div style={{ ...webStyles.searchBar, marginBottom: '12px' }}>
                    <Search size={14} color={iconColor} style={{ flexShrink: 0 }} />
                    <input type="text" placeholder="Search columns…" value={columnSearch} onChange={e => setColumnSearch(e.target.value)} style={webStyles.searchInput} autoFocus />
                    {columnSearch && <button onClick={() => setColumnSearch('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: iconColor, padding: '0 2px', display: 'flex' }}><X size={13} /></button>}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <p style={{ ...webStyles.modalHint, margin: 0 }}>{filteredColumns.length} col{filteredColumns.length !== 1 ? 's' : ''} · {tempExemptColumns.length} selected</p>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button className="db-select-btn" onClick={selectAllColumns} style={webStyles.selectAllBtn}>Select All</button>
                      <button className="db-select-btn" onClick={deselectAllColumns} style={webStyles.selectAllBtn}>Deselect All</button>
                    </div>
                  </div>
                </div>
                <div style={{ ...webStyles.modalBody, padding: '16px 24px' }}>
                  <div style={webStyles.columnList}>
                    {filteredColumns.map(col => {
                      const checked = tempExemptColumns.includes(col);
                      return (
                        <label key={col} className="db-checkbox-label" style={{ ...webStyles.checkboxLabel, borderColor: checked ? accentColor : 'transparent', background: checked ? c.accentSubtle : c.bgCode }}>
                          <input type="checkbox" checked={checked} onChange={() => toggleExemptColumn(col)} style={webStyles.checkbox} />
                          <span style={webStyles.columnName}>{col}</span>
                          {checked && <Check size={14} color={accentColor} style={{ marginLeft: 'auto', flexShrink: 0 }} />}
                        </label>
                      );
                    })}
                    {filteredColumns.length === 0 && (
                      <div style={{ gridColumn: '1 / -1', textAlign: 'center', color: c.textTertiary, padding: '24px', fontSize: '14px' }}>No columns match "{columnSearch}"</div>
                    )}
                  </div>
                </div>
                <div style={webStyles.modalFooter}>
                  <button onClick={() => setShowExemptModal(false)} style={webStyles.cancelBtn}>Cancel</button>
                  <button onClick={() => { applyExemptions(); showToast(`${tempExemptColumns.length} column${tempExemptColumns.length !== 1 ? 's' : ''} exempted`, 'success'); }} style={webStyles.applyBtn}>Apply Changes</button>
                </div>
              </div>
            </div>
          )}

          {/* ── Selective Sync Modal ──────────────────────────────────────── */}
          {showSyncModal && (
            <div style={webStyles.modalOverlay} onClick={() => setShowSyncModal(false)}>
              <div
                style={{ ...webStyles.modalContent, maxWidth: '620px', maxHeight: '90vh', animation: 'db-modal-in 0.2s ease' }}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Header */}
                <div style={webStyles.modalHeader}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <ListChecks size={20} color={accentColor} />
                    <h3 style={webStyles.modalTitle}>Selective Sync</h3>
                  </div>
                  <button onClick={() => setShowSyncModal(false)} style={webStyles.closeBtn}><X size={20} /></button>
                </div>

                {/* Search bar + bulk actions */}
                <div style={{ padding: '12px 24px', borderBottom: `1px solid ${c.border}`, display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ ...webStyles.searchBar, flex: 1, maxWidth: 'none', minWidth: 0, marginBottom: 0 }}>
                    <Search size={14} color={iconColor} style={{ flexShrink: 0 }} />
                    <input type="text" placeholder="Search tables…" value={syncSearch} onChange={e => setSyncSearch(e.target.value)} style={webStyles.searchInput} autoFocus />
                    {syncSearch && <button onClick={() => setSyncSearch('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: iconColor, display: 'flex' }}><X size={13} /></button>}
                  </div>
                  <button className="db-select-btn" onClick={selectAllExportTables} style={webStyles.selectAllBtn}>All</button>
                  <button className="db-select-btn" onClick={deselectAllExportTables} style={webStyles.selectAllBtn}>None</button>
                </div>

                {/* Hint */}
                <div style={{ padding: '8px 24px 0' }}>
                  <p style={{ ...webStyles.modalHint, margin: 0, fontSize: '12px' }}>
                    Toggle tables on/off · click <strong style={{ color: accentColor }}>Columns →</strong> to pick specific columns per table
                  </p>
                </div>

                {/* Accordion list */}
                <div style={{ ...webStyles.modalBody, padding: '12px 24px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {filteredSyncTables.map(t => {
                    const tableOn = selectedExportTables.has(t);
                    const isExpanded = expandedSyncTable === t;
                    const ts = tableSyncState[t];
                    const colLabel = ts?.loaded ? `${ts.selected.size}/${ts.available.length}` : 'all';

                    return (
                      <div key={t}>
                        {/* ── Table row ────────────────────────────────── */}
                        <div
                          className="db-sync-row"
                          style={{
                            display: 'flex', alignItems: 'center', gap: '10px',
                            padding: '10px 12px',
                            borderRadius: isExpanded ? '8px 8px 0 0' : '8px',
                            cursor: 'pointer', transition: 'all 0.15s',
                            border: `1px solid ${tableOn ? accentColor : c.border}`,
                            borderBottom: isExpanded ? `1px solid ${c.border}` : undefined,
                            background: tableOn ? c.accentSubtle : c.bgCode,
                          }}
                          onClick={() => toggleExportTable(t)}
                        >
                          {/* Visual checkbox */}
                          <div style={{
                            width: '16px', height: '16px', borderRadius: '4px', flexShrink: 0,
                            border: `2px solid ${tableOn ? accentColor : c.textTertiary}`,
                            background: tableOn ? accentColor : 'transparent',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s',
                          }}>
                            {tableOn && <Check size={10} color={c.accentOnBg} />}
                          </div>

                          {/* Table name */}
                          <span style={{
                            flex: 1, fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                            fontSize: '13px', fontWeight: tableOn ? '600' : '400',
                            color: tableOn ? c.text : c.textSecondary, transition: 'all 0.15s',
                          }}>{t}</span>

                          {/* Col count pill */}
                          <span style={{
                            fontSize: '11px', color: c.textTertiary, fontWeight: '500',
                            padding: '2px 8px', background: c.bgDeep, borderRadius: '99px',
                            border: `1px solid ${c.border}`, whiteSpace: 'nowrap',
                          }}>{colLabel} cols</span>

                          {/* Expand columns button */}
                          <button
                            className="db-expand-btn"
                            onClick={(e) => { e.stopPropagation(); handleExpandSyncTable(t); }}
                            style={{
                              background: isExpanded ? c.accentSubtle : 'none',
                              border: 'none', cursor: 'pointer',
                              display: 'flex', alignItems: 'center', gap: '4px',
                              color: isExpanded ? accentColor : c.textTertiary,
                              fontSize: '11px', fontWeight: '600',
                              padding: '5px 8px', borderRadius: '6px', transition: 'all 0.15s',
                            }}
                          >
                            Columns
                            <ChevronRight size={13} style={{ transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }} />
                          </button>
                        </div>

                        {/* ── Expanded column panel ─────────────────────── */}
                        {isExpanded && (
                          <div style={{
                            background: c.bgDeep,
                            border: `1px solid ${tableOn ? accentColor : c.border}`,
                            borderTop: 'none', borderRadius: '0 0 8px 8px',
                            padding: '14px 16px',
                            animation: 'db-fade-in 0.15s ease',
                          }}>
                            {/* Loading */}
                            {ts?.loading && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: c.textTertiary, fontSize: '12px', padding: '8px' }}>
                                <WebSpinner size={13} color={accentColor} />
                                Loading columns…
                              </div>
                            )}

                            {/* Columns loaded */}
                            {ts?.loaded && (
                              <>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                                  <span style={{ fontSize: '11px', color: c.textTertiary, fontWeight: '500' }}>
                                    {ts.selected.size} of {ts.available.length} columns
                                  </span>
                                  <div style={{ display: 'flex', gap: '6px' }}>
                                    <button className="db-select-btn" onClick={() => selectAllSyncColumns(t)} style={{ ...webStyles.selectAllBtn, fontSize: '11px', padding: '4px 10px' }}>All</button>
                                    <button className="db-select-btn" onClick={() => deselectAllSyncColumns(t)} style={{ ...webStyles.selectAllBtn, fontSize: '11px', padding: '4px 10px' }}>None</button>
                                  </div>
                                </div>
                                {/* Column chip grid */}
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(155px, 1fr))', gap: '4px' }}>
                                  {ts.available.map(col => {
                                    const colOn = ts.selected.has(col);
                                    return (
                                      <label
                                        key={col}
                                        className="db-col-chip"
                                        style={{
                                          display: 'flex', alignItems: 'center', gap: '7px',
                                          padding: '7px 10px', borderRadius: '6px', cursor: 'pointer',
                                          transition: 'all 0.1s',
                                          background: colOn ? c.accentSubtle : c.bgSecondary,
                                          border: `1px solid ${colOn ? accentColor : 'transparent'}`,
                                        }}
                                      >
                                        <input type="checkbox" checked={colOn} onChange={() => toggleSyncColumn(t, col)} style={{ ...webStyles.checkbox, width: '13px', height: '13px', accentColor }} />
                                        <span style={{
                                          fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                                          fontSize: '11px', color: colOn ? c.text : c.textSecondary,
                                          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                          fontWeight: colOn ? '500' : '400', flex: 1,
                                        }}>{col}</span>
                                        {colOn && <Check size={10} color={accentColor} style={{ flexShrink: 0 }} />}
                                      </label>
                                    );
                                  })}
                                </div>
                              </>
                            )}

                            {/* Not loaded yet */}
                            {!ts?.loaded && !ts?.loading && (
                              <button
                                onClick={() => loadTableColumns(t)}
                                style={{ background: 'none', border: `1px dashed ${c.border}`, borderRadius: '6px', padding: '8px 16px', color: accentColor, cursor: 'pointer', fontSize: '12px', fontWeight: '600', width: '100%' }}
                              >
                                Load columns for "{t}"
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {filteredSyncTables.length === 0 && (
                    <div style={{ textAlign: 'center', color: c.textTertiary, padding: '32px', fontSize: '14px' }}>
                      No tables match "{syncSearch}"
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div style={webStyles.modalFooter}>
                  <span style={{ marginRight: 'auto', fontSize: '12px', color: c.textTertiary, alignSelf: 'center' }}>
                    {exportableTables.length} table{exportableTables.length !== 1 ? 's' : ''}
                    {anyColsLoaded ? ` · ${totalSelectedCols} cols` : ''} selected
                  </span>
                  <button onClick={() => setShowSyncModal(false)} style={webStyles.cancelBtn}>Cancel</button>
                  <button
                    onClick={exportFullDatabaseJson}
                    disabled={isExporting || exportableTables.length === 0}
                    style={{
                      ...webStyles.applyBtn,
                      display: 'flex', alignItems: 'center', gap: '8px',
                      opacity: exportableTables.length === 0 ? 0.5 : 1,
                      cursor: exportableTables.length === 0 ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {isExporting ? <WebSpinner size={13} /> : <FileJson size={14} />}
                    {isExporting ? 'Exporting…' : `Export ${exportableTables.length} Table${exportableTables.length !== 1 ? 's' : ''}`}
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
        <WebToastContainer toasts={toasts} />
      </div>
    );
  }

  return null;
}

export default DatabaseDecoder;