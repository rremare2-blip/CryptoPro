import { Platform, StyleSheet, TextStyle, ViewStyle } from 'react-native';
import { getColors } from './theme';

export const getStyles = (isDark: boolean) => {
  const c = getColors(isDark);

  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: c.bg,
    } as ViewStyle,

    container: {
      flex: 1,
      backgroundColor: c.bg,
      paddingHorizontal: 12,
      paddingTop: 8,
      paddingBottom: 10,
    } as ViewStyle,

    //  Header 
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 16,
      marginTop: 16,
      paddingVertical: 8,
      gap: 8,
    } as ViewStyle,

    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      gap: 10,
    } as ViewStyle,

    backButton: {
      padding: 4,
    } as ViewStyle,

    title: {
      fontSize: 20,
      fontWeight: 'bold',
      color: c.text,
      flex: 1,
    } as TextStyle,

    exportButton: {
      flexDirection: 'row',
      backgroundColor: c.accent,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 10,
      justifyContent: 'center',
      alignItems: 'center',
      gap: 6,
      minHeight: 48,
    } as ViewStyle,

    exportButtonText: {
      color: c.accentOnBg,
      fontSize: 14,
      fontWeight: 'bold',
    } as TextStyle,

    //  Upload
    uploadButton: {
      padding: 20,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.border,
      borderStyle: 'dashed',
      backgroundColor: c.bgSecondary,
      alignItems: 'center',
      marginBottom: 16,
    } as ViewStyle,

    uploadText: {
      color: c.textSecondary,
      fontWeight: '600',
      fontSize: 14,
    } as TextStyle,

    //  Controls 
    controlsRow: {
      flexDirection: 'row',
      gap: 12,
      marginBottom: 8,
    } as ViewStyle,

    dropdown: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.bgSecondary,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 8,
      padding: 12,
    } as ViewStyle,

    dropdownText: {
      flex: 1,
      color: c.text,
      marginLeft: 10,
      fontWeight: '600',
      fontSize: 14,
    } as TextStyle,

    settingsBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.bgSecondary,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 8,
      padding: 12,
      gap: 8,
    } as ViewStyle,

    settingsBtnText: {
      color: c.textSecondary,
      fontSize: 13,
      fontWeight: '600',
    } as TextStyle,

    //  Search 
    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.bgSecondary,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 8,
      gap: 8,
      marginBottom: 6,
    } as ViewStyle,

    searchInput: {
      flex: 1,
      color: c.text,
      fontSize: 14,
      fontWeight: '500',
    } as TextStyle,

    rowCountText: {
      color: c.textTertiary,
      fontSize: 12,
      fontWeight: '500',
      marginBottom: 10,
      paddingHorizontal: 2,
    } as TextStyle,

    //  Column search (in exempt modal) 
    columnSearchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.bgCode,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 8,
      gap: 8,
      marginHorizontal: 20,
      marginTop: 12,
      marginBottom: 4,
    } as ViewStyle,

    columnSearchInput: {
      flex: 1,
      color: c.text,
      fontSize: 14,
    } as TextStyle,

    //  Modals 
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.8)',
      justifyContent: 'flex-end',
    } as ViewStyle,

    modalContent: {
      backgroundColor: c.modalBg,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      paddingBottom: 40,
    } as ViewStyle,

    modalContentLarge: {
      backgroundColor: c.modalBg,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      paddingBottom: 20,
      maxHeight: '85%',
    } as ViewStyle,

    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      padding: 20,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    } as ViewStyle,

    modalTitle: {
      color: c.text,
      fontSize: 18,
      fontWeight: 'bold',
    } as TextStyle,

    modalSubHeader: {
      paddingHorizontal: 20,
      paddingTop: 16,
      paddingBottom: 12,
    } as ViewStyle,

    modalHint: {
      color: c.textSecondary,
      fontSize: 14,
      marginBottom: 12,
    } as TextStyle,

    //  Exempt column picker 
    selectAllRow: {
      flexDirection: 'row',
      gap: 8,
      paddingHorizontal: 20,
      marginTop: 12,
      marginBottom: 12,
    } as ViewStyle,

    selectAllBtn: {
      paddingVertical: 8,
      paddingHorizontal: 14,
      backgroundColor: c.bgElevated,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: c.border,
    } as ViewStyle,

    selectAllText: {
      color: c.accent,
      fontSize: 13,
      fontWeight: '600',
    } as TextStyle,

    columnScrollView: {
      maxHeight: 400,
      paddingHorizontal: 20,
    } as ViewStyle,

    checkboxRow: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 14,
      backgroundColor: c.bgCode,
      borderRadius: 8,
      marginBottom: 8,
      borderWidth: 1,
      borderColor: 'transparent',
    } as ViewStyle,

    checkboxRowSelected: {
      borderColor: c.accent,
      backgroundColor: c.accentSubtle,
    } as ViewStyle,

    checkbox: {
      width: 24,
      height: 24,
      borderRadius: 4,
      borderWidth: 2,
      borderColor: c.textTertiary,
      marginRight: 12,
      justifyContent: 'center',
      alignItems: 'center',
    } as ViewStyle,

    checkboxChecked: {
      backgroundColor: c.accent,
      borderColor: c.accent,
    } as ViewStyle,

    columnLabel: {
      color: c.text,
      fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
      fontSize: 14,
      flex: 1,
    } as TextStyle,

    //  Modal footer 
    modalFooter: {
      flexDirection: 'row',
      gap: 12,
      padding: 20,
      borderTopWidth: 1,
      borderTopColor: c.border,
    } as ViewStyle,

    cancelBtn: {
      flex: 1,
      padding: 14,
      backgroundColor: c.bgElevated,
      borderRadius: 8,
      alignItems: 'center',
    } as ViewStyle,

    cancelBtnText: {
      color: c.text,
      fontWeight: '600',
      fontSize: 15,
    } as TextStyle,

    applyBtn: {
      padding: 14,
      backgroundColor: c.accent,
      borderRadius: 8,
      alignItems: 'center',
      marginHorizontal: 20,
      marginTop: 12,
    } as ViewStyle,

    applyBtnText: {
      color: c.accentOnBg,
      fontWeight: 'bold',
      fontSize: 15,
    } as TextStyle,

    modalOption: {
      backgroundColor: c.bgSecondary,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      padding: 14,
    } as ViewStyle,

    modalOptionSelected: {
      backgroundColor: c.accentSubtle,
      borderLeftWidth: 3,
      borderLeftColor: c.accent,
    } as ViewStyle,

    modalOptionText: {
      color: c.textSecondary,
      fontSize: 14,
      fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
    } as TextStyle,

    modalOptionTextSelected: {
      color: c.accent,
      fontWeight: 'bold',
      fontSize: 14,
    } as TextStyle,

    // Table 
    outerScroll: {
      flex: 1,
    } as ViewStyle,

    tableWrapper: {
      backgroundColor: c.bgSecondary,
      borderRadius: 12,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: c.border,
      marginBottom: 16,
    } as ViewStyle,

    tableHeader: {
      flexDirection: 'row',
      backgroundColor: c.bgDeep,
      borderBottomWidth: 2,
      borderBottomColor: c.border,
      paddingVertical: 4,
    } as ViewStyle,

    headerCell: {
      width: 150,
      padding: 12,
      justifyContent: 'center',
    } as ViewStyle,

    headerLabel: {
      color: c.textTertiary,
      fontSize: 11,
      fontWeight: 'bold',
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    } as TextStyle,

    exemptBadge: {
      marginTop: 4,
      paddingHorizontal: 6,
      paddingVertical: 2,
      backgroundColor: c.exempt,
      borderRadius: 4,
      alignSelf: 'flex-start',
    } as ViewStyle,

    exemptBadgeText: {
      color: c.exemptText,
      fontSize: 8,
      fontWeight: 'bold',
    } as TextStyle,

    horizontalScroll: { flex: 1 } as ViewStyle,

    tableRow: {
      flexDirection: 'row',
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      minHeight: 44,
    } as ViewStyle,

    cell: {
      width: 150,
      padding: 12,
      justifyContent: 'center',
    } as ViewStyle,

    cellText: {
      color: c.cellText,
      fontSize: 13,
      fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
      lineHeight: 18,
    } as TextStyle,

    // ── Empty State ───────────────────────────────────────────────────────────
    emptyStateContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      minHeight: 300,
    } as ViewStyle,

    emptyStateContent: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 40,
      gap: 16,
    } as ViewStyle,

    emptyText: {
      color: c.textSecondary,
      fontSize: 16,
      textAlign: 'center',
      fontWeight: '500',
      lineHeight: 24,
    } as TextStyle,

    // ── Export button (outline variant) ───────────────────────────────────────
    exportBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.bgSecondary,
      borderWidth: 1,
      borderColor: c.accent,
      borderRadius: 8,
      padding: 12,
      gap: 8,
    } as ViewStyle,

    exportBtnText: {
      color: c.accent,
      fontSize: 13,
      fontWeight: '600',
    } as TextStyle,
  });
};


export const getWebStyles = (isDark: boolean): Record<string, React.CSSProperties> => {
  const c = getColors(isDark);

  return {
    // ── Layout ────────────────────────────────────────────────────────────────
    page: {
      minHeight: '100vh',
      backgroundColor: c.bg,
      color: c.text,
      fontFamily: 'system-ui, -apple-system, sans-serif',
      padding: '24px',
    },
    container: {
      maxWidth: '1400px',
      margin: '0 auto',
    },

    // ── Header ────────────────────────────────────────────────────────────────
    header: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: '28px',
    },
    h1: {
      fontSize: '22px',
      margin: 0,
      color: c.text,
      fontWeight: '800',
      letterSpacing: '-0.3px',
    },

    // ── Upload ────────────────────────────────────────────────────────────────
    uploadBox: {
      border: `2px dashed ${c.border}`,
      borderRadius: '12px',
      padding: '16px 10px',
      textAlign: 'center',
      cursor: 'pointer',
      transition: 'all 0.2s ease',
      backgroundColor: c.bgSecondary,
      marginBottom: '16px',
    },
    uploadBoxDragging: {
      borderColor: c.accent,
      backgroundColor: c.accentGlow,
      transform: 'scale(1.005)',
    },
    uploadLabel: { cursor: 'pointer', display: 'block', textAlign: 'center' as const },
    uploadText: { color: c.textSecondary, fontSize: '14px', marginTop: '6px', marginBottom: '2px' },
    fileName: {
      marginTop: '8px',
      color: c.accent,
      fontSize: '12px',
      fontWeight: '600',
      display: 'inline-block',
      background: c.accentSubtle,
      padding: '3px 10px',
      borderRadius: '20px',
    },

    // ── Controls ──────────────────────────────────────────────────────────────
    controlsRow: {
      display: 'flex',
      gap: '10px',
      alignItems: 'center',
      marginBottom: '14px',
      flexWrap: 'wrap',
    },
    selectorRow: {
      display: 'flex',
      alignItems: 'center',
      gap: '10px',
      background: c.bgSecondary,
      padding: '9px 14px',
      borderRadius: '8px',
      border: `1px solid ${c.border}`,
    },
    select: {
      background: c.bgSecondary,
      border: 'none',
      color: c.textTertiary,
      fontSize: '14px',
      outline: 'none',
      cursor: 'pointer',
      fontWeight: '600',
    },
    settingsBtn: {
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      padding: '9px 14px',
      background: c.bgSecondary,
      border: `1px solid ${c.border}`,
      borderRadius: '8px',
      color: c.textSecondary,
      cursor: 'pointer',
      fontSize: '13px',
      fontWeight: '600',
      transition: 'border-color 0.15s',
    },

    // ── Search bar ────────────────────────────────────────────────────────────
    searchBar: {
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      background: c.bgSecondary,
      border: `1px solid ${c.border}`,
      borderRadius: '8px',
      padding: '8px 12px',
      flex: '1',
      minWidth: '180px',
      maxWidth: '320px',
    },
    searchInput: {
      background: 'transparent',
      border: 'none',
      outline: 'none',
      color: c.text,
      fontSize: '13px',
      fontWeight: '500',
      width: '100%',
    } as React.CSSProperties,

    // ── Row count badge ───────────────────────────────────────────────────────
    rowCountBadge: {
      fontSize: '12px',
      color: c.textTertiary,
      fontWeight: '500',
      padding: '6px 12px',
      background: c.bgSecondary,
      border: `1px solid ${c.border}`,
      borderRadius: '8px',
      whiteSpace: 'nowrap',
    } as React.CSSProperties,

    // ── Table ─────────────────────────────────────────────────────────────────
    tableWrapper: {
      border: `1px solid ${c.border}`,
      borderRadius: '12px',
      overflow: 'hidden',
      backgroundColor: c.bgSecondary,
      boxShadow: `0 4px 24px ${c.shadow}`,
    },
    tableScroll: {
      overflowX: 'auto',
      maxHeight: 'calc(100vh - 360px)',
      scrollbarWidth: 'thin',
      scrollbarColor: `${c.border} transparent`,
    },
    table: { width: '100%', borderCollapse: 'collapse', fontSize: '13px' },
    theadTr: {
      backgroundColor: c.bgDeep,
      position: 'sticky',
      top: 0,
      zIndex: 10,
    },
    th: {
      padding: '13px 12px',
      color: c.textTertiary,
      fontWeight: 700,
      textTransform: 'uppercase',
      fontSize: '10px',
      textAlign: 'left',
      letterSpacing: '0.7px',
      borderBottom: `2px solid ${c.border}`,
      whiteSpace: 'nowrap',
    },
    exemptBadge: {
      marginLeft: '8px',
      padding: '2px 6px',
      background: c.exempt,
      color: c.exemptText,
      fontSize: '9px',
      fontWeight: 'bold',
      borderRadius: '4px',
      letterSpacing: '0.3px',
    },
    tbodyTr: {
      borderTop: `1px solid ${c.border}`,
      transition: 'background-color 0.1s',
    },
    td: {
      padding: '11px 12px',
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
      color: c.cellText,
      fontSize: '12px',
      maxWidth: '280px',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    },

    // ── Empty state ───────────────────────────────────────────────────────────
    emptyState: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '16px',
      padding: '72px 24px',
      animation: 'db-fade-in 0.3s ease',
    },
    emptyStateText: {
      color: c.textSecondary,
      fontSize: '15px',
      fontWeight: '500',
      margin: 0,
    },

    // ── Modal ─────────────────────────────────────────────────────────────────
    modalOverlay: {
      position: 'fixed',
      top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.8)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      backdropFilter: 'blur(6px)',
    },
    modalContent: {
      backgroundColor: c.modalBg,
      borderRadius: '16px',
      width: '90%',
      maxWidth: '580px',
      maxHeight: '82vh',
      display: 'flex',
      flexDirection: 'column',
      border: `1px solid ${c.border}`,
      boxShadow: `0 25px 60px -12px ${c.shadowStrong}`,
      animation: 'db-fade-in 0.2s ease',
    },
    modalHeader: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '20px 24px',
      borderBottom: `1px solid ${c.border}`,
    },
    modalTitle: {
      margin: 0,
      fontSize: '18px',
      color: c.text,
      fontWeight: '700',
      letterSpacing: '-0.2px',
    },
    closeBtn: {
      background: 'none',
      border: 'none',
      color: c.textSecondary,
      cursor: 'pointer',
      padding: '6px',
      display: 'flex',
      alignItems: 'center',
      borderRadius: '8px',
      transition: '0.2s',
    },
    modalBody: {
      padding: '20px 24px',
      overflowY: 'auto',
      flex: 1,
    },
    modalTopRow: { marginBottom: '16px' },
    modalHint: {
      color: c.textSecondary,
      fontSize: '13px',
      lineHeight: '1.5',
      margin: 0,
    },
    selectAllButtons: { display: 'flex', gap: '8px', marginBottom: '16px' },
    selectAllBtn: {
      padding: '6px 14px',
      background: c.bgElevated,
      border: `1px solid ${c.border}`,
      borderRadius: '6px',
      color: c.accent,
      cursor: 'pointer',
      fontSize: '12px',
      fontWeight: '600',
      transition: 'opacity 0.15s',
    },
    columnList: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))',
      gap: '8px',
    },
    checkboxLabel: {
      display: 'flex',
      alignItems: 'center',
      padding: '10px 12px',
      backgroundColor: c.bgCode,
      borderRadius: '8px',
      cursor: 'pointer',
      transition: 'all 0.15s',
      border: '1px solid transparent',
      gap: '8px',
    },
    checkbox: {
      cursor: 'pointer',
      width: '16px',
      height: '16px',
      accentColor: c.accent,
      flexShrink: 0,
    },
    columnName: {
      color: c.text,
      flex: 1,
      fontFamily: 'ui-monospace, SFMono-Regular, monospace',
      fontSize: '12px',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    },
    checkIcon: { marginLeft: 'auto', flexShrink: 0 },
    modalFooter: {
      display: 'flex',
      gap: '10px',
      padding: '16px 24px',
      borderTop: `1px solid ${c.border}`,
      justifyContent: 'flex-end',
    },
    cancelBtn: {
      padding: '10px 20px',
      background: 'transparent',
      border: `1px solid ${c.border}`,
      borderRadius: '8px',
      color: c.text,
      cursor: 'pointer',
      fontSize: '14px',
      fontWeight: '600',
    },
    applyBtn: {
      padding: '10px 20px',
      background: c.accent,
      border: 'none',
      borderRadius: '8px',
      color: c.accentOnBg,
      cursor: 'pointer',
      fontSize: '14px',
      fontWeight: '700',
      transition: 'filter 0.15s',
    },

    // ── Export button (outline variant) ───────────────────────────────────────
    exportBtn: {
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      padding: '9px 16px',
      background: c.bgSecondary,
      border: `1px solid ${c.accent}`,
      borderRadius: '8px',
      color: c.accent,
      cursor: 'pointer',
      fontSize: '13px',
      fontWeight: '600',
      transition: '0.2s',
    },
  };
};