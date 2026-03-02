import { useState } from 'react';
import { Platform } from 'react-native';
import { supabase } from '../../lib/supabase';
import type {
  DocumentPickerType,
  RNTypes,
  SQLiteType
} from '../types/database';

const isWeb = Platform.OS === 'web';
const isNative = !isWeb;

let DocumentPicker: DocumentPickerType | null = null;
let SQLite: SQLiteType | null = null;
let RN: RNTypes | null = null;
let FSLegacy: any = null;

if (isNative) {
  DocumentPicker = require('expo-document-picker');
  SQLite = require('expo-sqlite');
  RN = require('react-native');
  // Use the legacy export to avoid the getInfoAsync deprecation warning.
  // Migrate fully to the class-based API once expo-sqlite stabilises its
  // directory helpers.
  FSLegacy = require('expo-file-system/legacy');
}

export const useDatabase = () => {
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

  const getAutoExemptColumns = (cols: string[]) =>
    cols.filter(col => /id|token|created_at|updated_at/i.test(col));

  const logDBActivity = async (action: string, details: string) => {
    if (!supabase) return;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) return;
      await supabase.from('activity_logs').insert({
        user_id: user.id,
        email: user.email,
        action,
        details,
        device_type: Platform.OS === 'web' ? 'desktop' : 'mobile',
        created_at: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Logging failed:', err);
    }
  };

  const fetchAllTableData = async (tableName: string): Promise<any[]> => {
    if (!db) return [];
    try {
      if (isNative) {
        return await db.getAllAsync(`SELECT * FROM "${tableName}"`);
      } else {
        const result = db.exec(`SELECT * FROM "${tableName}"`);
        if (result.length > 0) {
          const { columns: cols, values } = result[0];
          return values.map((row: any[]) =>
            Object.fromEntries(cols.map((c: string, i: number) => [c, row[i]]))
          );
        }
      }
    } catch (err) {
      console.error(`Fetch all failed for ${tableName}:`, err);
    }
    return [];
  };

  const processFileNative = async (uri: string, name: string) => {
    if (!FSLegacy || !SQLite) return;
    setIsLoading(true);
    setError('');
    setFileName(name);
    try {
      const sqliteDir = `${FSLegacy.documentDirectory}SQLite/`;
      const dirInfo = await FSLegacy.getInfoAsync(sqliteDir);
      if (!dirInfo.exists) {
        await FSLegacy.makeDirectoryAsync(sqliteDir, { intermediates: true });
      }

      const dbName = `temp_db_${Date.now()}.db`;
      await FSLegacy.copyAsync({ from: uri, to: `${sqliteDir}${dbName}` });

      const database = await SQLite.openDatabaseAsync(dbName);
      setDb(database);

      const result = await database.getAllAsync<{ name: string }>(
        `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'`
      );
      setTables(result.map((row: { name: string }) => row.name));
    } catch (err) {
      setError(`Native Load Error: ${(err as Error).message}`);
    } finally {
      setIsLoading(false);
    }
    logDBActivity('DB_LOADED', `File: ${name}`);
  };

  const processFileWeb = async (file: File) => {
    setIsLoading(true);
    setFileName(file.name);
    try {
      const uint8Array = new Uint8Array(await file.arrayBuffer());
      if (!(window as any).initSqlJs) {
        await new Promise<void>((resolve) => {
          const script = document.createElement('script');
          script.src = 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/sql-wasm.js';
          script.onload = () => resolve();
          document.head.appendChild(script);
        });
      }
      const SQL = await (window as any).initSqlJs({
        locateFile: (f: string) => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/${f}`,
      });
      const database = new SQL.Database(uint8Array);
      setDb(database);
      const tableQuery = database.exec(
        `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'`
      );
      if (tableQuery.length > 0) {
        setTables(tableQuery[0].values.map((v: any[]) => v[0]));
      }
    } catch (err) {
      setError('Web Load Error: Failed to process database.');
    } finally {
      setIsLoading(false);
    }
    logDBActivity('DB_LOADED', `File: ${file.name}`);
  };

  const fetchRowsNative = async (tableName: string, currentPage: number) => {
    if (!db) return;
    setIsLoading(true);
    try {
      const offset = currentPage * PAGE_SIZE;
      const result = await db.getAllAsync(
        `SELECT * FROM "${tableName}" LIMIT ${PAGE_SIZE} OFFSET ${offset}`
      );
      if (result.length > 0) {
        if (currentPage === 0) {
          const detectedColumns = Object.keys(result[0]);
          setColumns(detectedColumns);
          setExemptColumns(getAutoExemptColumns(detectedColumns));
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

  const handleTableSelect = (tableName: string) => {
    setSelectedTable(tableName);
    setShowTablePicker(false);
    setPage(0);
    setTableData([]);
    if (isNative) {
      fetchRowsNative(tableName, 0);
    } else {
      const result = db.exec(`SELECT * FROM "${tableName}" LIMIT 500`);
      if (result.length > 0) {
        const detectedColumns: string[] = result[0].columns;
        setColumns(detectedColumns);
        setExemptColumns(getAutoExemptColumns(detectedColumns));
        setTableData(
          result[0].values.map((row: any[]) =>
            Object.fromEntries(detectedColumns.map((c, i) => [c, row[i]]))
          )
        );
      }
    }
    logDBActivity('TABLE_VIEWED', `Table: ${tableName}`);
  };

  const toggleExemptColumn = (col: string) =>
    setTempExemptColumns(prev =>
      prev.includes(col) ? prev.filter(c => c !== col) : [...prev, col]
    );

  const applyExemptions = () => {
    setExemptColumns(tempExemptColumns);
    setShowExemptModal(false);
  };

  const openExemptModal = () => {
    setTempExemptColumns(exemptColumns);
    setShowExemptModal(true);
  };

  const selectAllColumns = () => setTempExemptColumns([...columns]);
  const deselectAllColumns = () => setTempExemptColumns([]);

  return {
    db, fileName, tables, selectedTable, tableData, columns, page, hasMore, isLoading,
    error, isDragging, showTablePicker, exemptColumns, showExemptModal, tempExemptColumns,
    setIsDragging, setShowTablePicker, setShowExemptModal, setPage, processFileNative,
    processFileWeb, handlePickDocument, handleTableSelect, fetchRowsNative, toggleExemptColumn,
    applyExemptions, openExemptModal, selectAllColumns, deselectAllColumns, fetchAllTableData,
  };
};