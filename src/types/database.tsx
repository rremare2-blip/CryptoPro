export type DocumentPickerType = typeof import('expo-document-picker');
export type FileSystemType = typeof import('expo-file-system/legacy');
export type SQLiteType = typeof import('expo-sqlite');
export type RNTypes = typeof import('react-native');
export type LucideNativeType = typeof import('lucide-react-native');
export type LucideWebType = typeof import('lucide-react');

export interface TableRow {
  [key: string]: any;
}

export interface DatabaseState {
  db: any;
  fileName: string;
  tables: string[];
  selectedTable: string;
  tableData: TableRow[];
  columns: string[];
  page: number;
  hasMore: boolean;
  isLoading: boolean;
  error: string;
  isDragging: boolean;
  showTablePicker: boolean;
  exemptColumns: string[];
  showExemptModal: boolean;
  tempExemptColumns: string[];
}
