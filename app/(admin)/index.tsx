import { router } from 'expo-router';
import { ArrowBigRightDashIcon, Edit2Icon, Eye, Monitor, Moon, Shield, Smartphone, Sun, Trash2, UserCheck, UserPlus, Users } from 'lucide-react-native';
import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';

import { supabase } from '../../lib/supabase';

const isWeb = Platform.OS === 'web';

// --- THEME CONTEXT ---
const ThemeContext = createContext<{
  isDark: boolean;
  toggleTheme: () => void;
}>({
  isDark: true,
  toggleTheme: () => { },
});

const useTheme = () => useContext(ThemeContext);

// --- TYPES ---
interface User {
  id: string;
  email: string;
  role: 'admin' | 'user';
  created_at: string;
  status: 'active' | 'inactive';
}

interface ActivityLog {
  id: string;
  user_id: string;
  email?: string;
  action: string;
  details?: string;
  created_at: string;
  device_type: 'mobile' | 'desktop' | string;
}

function HybridUserMonitor() {
  const { isDark, toggleTheme } = useTheme();

  // --- STATES ---
  const [users, setUsers] = useState<User[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'users' | 'activity'>('users');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newUser, setNewUser] = useState({ email: '', password: '', role: 'user' as 'admin' | 'user' });
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [processing, setProcessing] = useState(false);

  // --- PAGINATION STATE ---
  const [page, setPage] = useState(0);
  const [totalLogs, setTotalLogs] = useState(0);
  const ITEMS_PER_PAGE = 20;

  // --- CUSTOM ALERT STATE ---
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState({
    title: '',
    message: '',
    onConfirm: () => { },
    isDanger: false,
    showCancel: true,
  });

  const sharedStyles = getSharedStyles(isDark);
  const webStyles = getWebStyles(isDark);
  const nativeStyles = getNativeStyles(isDark);

  const showAlert = (title: string, message: string, onConfirm: () => void, isDanger = false, showCancel = true) => {
    setAlertConfig({ title, message, onConfirm, isDanger, showCancel });
    setAlertVisible(true);
  };

  useEffect(() => {
    checkAuth();
    fetchUsers();
  }, []);

  // Fetch logs whenever the page changes
  useEffect(() => {
    if (activeTab === 'activity') {
      fetchActivityLogs(page);
    }
  }, [page, activeTab]);

  const checkAuth = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.replace('/');
      return;
    }
    setCurrentUser(user);
  };

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setUsers(data || []);
    } catch (error: any) {
      showAlert('Error', error.message, () => setAlertVisible(false), true, false);
    } finally {
      setLoading(false);
    }
  };

  const fetchActivityLogs = async (currentPage: number) => {
    try {
      setProcessing(true);
      const from = currentPage * ITEMS_PER_PAGE;
      const to = from + ITEMS_PER_PAGE - 1;

      const { data, error, count } = await supabase
        .from('activity_logs')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, to);

      if (error) throw error;
      setActivityLogs(data || []);
      setTotalLogs(count || 0);
    } catch (error: any) {
      console.error('Logs error:', error.message);
    } finally {
      setProcessing(false);
    }
  };

  // --- USER ACTIONS (Status, Delete, Add) ---
  const toggleUserStatus = async (id: string) => {
    if (currentUser && id === currentUser.id) {
      showAlert("Action Denied", "Safety Block: You cannot deactivate your own account.", () => setAlertVisible(false), true, false);
      return;
    }
    const user = users.find(u => u.id === id);
    if (!user) return;
    const newStatus = user.status === 'active' ? 'inactive' : 'active';
    showAlert("Confirm Status", `Make ${user.email} ${newStatus}?`, async () => {
      setAlertVisible(false);
      try {
        setProcessing(true);
        const { error } = await supabase.from('profiles').update({ status: newStatus }).eq('id', id);
        if (error) throw error;
        setUsers(users.map(u => u.id === id ? { ...u, status: newStatus as any } : u));
      } catch (error: any) {
        showAlert('Error', error.message, () => setAlertVisible(false), true, false);
      } finally { 
        setProcessing(false); 
      }
    }, user.status === 'active');
  };

  const confirmDelete = (id: string) => {
    showAlert("Delete User", "This is permanent.", async () => {
      setAlertVisible(false);
      try {
        setProcessing(true);
        const { error } = await supabase.from('profiles').delete().eq('id', id);
        if (error) throw error;
        setUsers(users.filter(u => u.id !== id));
      } catch (error: any) {
        showAlert('Error', error.message, () => setAlertVisible(false), true, false);
      } finally { 
        setProcessing(false); 
      }
    }, true);
  };

  const handleAddUser = async () => {
    if (!newUser.email || !newUser.password) {
      showAlert('Validation Error', 'Email and password are required', () => setAlertVisible(false), true, false);
      return;
    }
    try {
      setProcessing(true);
      const { data, error: authError } = await supabase.auth.signUp({
        email: newUser.email,
        password: newUser.password,
      });
      if (authError) throw authError;

      const { error: dbError } = await supabase.from('profiles').upsert({
        id: data.user?.id,
        email: newUser.email.toLowerCase(),
        role: newUser.role,
        status: 'active'
      });
      if (dbError) throw dbError;

      await fetchUsers();
      closeModal();
      showAlert('Success', 'User created successfully', () => setAlertVisible(false), false, false);
    } catch (error: any) {
      showAlert('Error', error.message, () => setAlertVisible(false), true, false);
    } finally {
      setProcessing(false);
    }
  };

  const handleEditUser = (user: User) => {
    setEditingUser(user);
    setNewUser({ email: user.email, password: '', role: user.role });
    setShowAddModal(true);
  };

  const handleUpdateUser = async () => {
    if (!editingUser || !newUser.email) {
      showAlert('Validation Error', 'Email is required', () => setAlertVisible(false), true, false);
      return;
    }
    try {
      setProcessing(true);
      const { error } = await supabase.from('profiles').update({
        email: newUser.email,
        role: newUser.role
      }).eq('id', editingUser.id);
      if (error) throw error;
      await fetchUsers();
      closeModal();
      showAlert('Success', 'User updated successfully', () => setAlertVisible(false), false, false);
    } catch (error: any) {
      showAlert('Error', error.message, () => setAlertVisible(false), true, false);
    } finally {
      setProcessing(false);
    }
  };

  const closeModal = () => {
    setShowAddModal(false);
    setEditingUser(null);
    setNewUser({ email: '', password: '', role: 'user' });
  };

  const renderHeader = () => (
    <View style={sharedStyles.header}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Shield size={32} color={isDark ? "#14b8a6" : "#0d9488"} />
        <View>
          <Text style={sharedStyles.title}>Admin Panel</Text>
          <Text style={sharedStyles.subtitle}>User Monitor</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <TouchableOpacity onPress={toggleTheme}>
          {isDark ? <Sun color="#face60" size={30} /> : <Moon color='#0f172a' size={26} />}
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.push('/logout')}>
          <ArrowBigRightDashIcon color="#ef4444" size={30} />
        </TouchableOpacity>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={[sharedStyles.page, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={isDark ? "#14b8a6" : "#0d9488"} />
      </View>
    );
  }

  return (
    <View style={sharedStyles.page}>
      <View style={{ paddingHorizontal: 20, paddingTop: 20 }}>
        {renderHeader()}
        <View style={(isWeb ? webStyles.statsGrid : nativeStyles.statsList) as any}>
          <StatCard isDark={isDark} icon={<Users color={isDark ? "#14b8a6" : "#0d9488"} />} label="Total" value={users.length} />
          <StatCard isDark={isDark} icon={<UserCheck color="#22c55e" />} label="Active" value={users.filter(u => u.status === 'active').length} />
        </View>

        <View style={sharedStyles.tabsContainer}>
          {(['users', 'activity'] as const).map(tab => (
            <TouchableOpacity
              key={tab}
              onPress={() => { setActiveTab(tab); setPage(0); }}
              style={[sharedStyles.tab, activeTab === tab && sharedStyles.tabActive]}
            >
              <Text style={{ color: activeTab === tab ? (isDark ? '#14b8a6' : '#0d9488') : (isDark ? '#94a3b8' : '#64748b'), fontWeight: 'bold' }}>
                {tab.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}>
        {activeTab === 'users' ? (
          <View>
            <TouchableOpacity style={sharedStyles.addButton} onPress={() => setShowAddModal(true)}>
              <UserPlus size={20} color={isDark ? "#0f172a" : "#ffffff"} />
              <Text style={sharedStyles.addButtonText}>Add User</Text>
            </TouchableOpacity>
            {users.map(user => (
              <View key={user.id} style={sharedStyles.userCard}>
                <View style={{ flex: 1 }}>
                  <Text style={sharedStyles.userEmail}>{user.email}</Text>
                  <Text style={sharedStyles.userRole}>{user.role.toUpperCase()} • {user.status}</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 15 }}>
                  <TouchableOpacity onPress={() => toggleUserStatus(user.id)}><Eye size={20} color={user.status === 'active' ? "#22c55e" : "#94a3b8"} /></TouchableOpacity>
                  <TouchableOpacity onPress={() => handleEditUser(user)}><Edit2Icon size={20} color="#8b5cf6" /></TouchableOpacity>
                  <TouchableOpacity onPress={() => confirmDelete(user.id)}><Trash2 size={20} color="#ef4444" /></TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <View>
            {processing && page > 0 ? <ActivityIndicator style={{ marginBottom: 10 }} /> : null}
            {activityLogs.map(log => (
              <View key={log.id} style={sharedStyles.userCard}>
                <View style={{ flex: 1 }}>
                  <Text style={sharedStyles.userEmail}>{log.action}</Text>
                  <Text style={[sharedStyles.userEmail, { color: isDark ? '#64748b' : '#94a3b8', fontSize: 12 }]}>{log.email}</Text>
                  <Text style={sharedStyles.userRole}>{log.details || 'No details'}</Text>
                  <Text style={[sharedStyles.userRole, { fontSize: 10, marginTop: 4 }]}>{new Date(log.created_at).toLocaleString()}</Text>
                </View>
                {log.device_type === 'mobile' ? <Smartphone size={18} color={isDark ? "#14b8a6" : "#0d9488"} /> : <Monitor size={18} color={isDark ? "#14b8a6" : "#0d9488"} />}
              </View>
            ))}

            {/* PAGINATION CONTROLS */}
            <View style={sharedStyles.paginationContainer}>
              <TouchableOpacity
                onPress={() => setPage(p => Math.max(0, p - 1))}
                disabled={page === 0 || processing}
                style={[sharedStyles.pageButton, (page === 0 || processing) && sharedStyles.disabledButton]}
              >
                <Text style={sharedStyles.buttonText}>Previous</Text>
              </TouchableOpacity>

              <View style={{ alignItems: 'center' }}>
                <Text style={{ color: isDark ? '#f1f5f9' : '#0f172a', fontWeight: '600' }}>
                  Page {page + 1} of {Math.max(1, Math.ceil(totalLogs / ITEMS_PER_PAGE))}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setPage(p => p + 1)}
                disabled={(page + 1) * ITEMS_PER_PAGE >= totalLogs || processing}
                style={[sharedStyles.pageButton, ((page + 1) * ITEMS_PER_PAGE >= totalLogs || processing) && sharedStyles.disabledButton]}
              >
                <Text style={sharedStyles.buttonText}>Next</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      {/* ADD/EDIT USER MODAL */}
      <Modal visible={showAddModal} transparent animationType="fade" onRequestClose={closeModal}>
        <View style={sharedStyles.modalOverlay}>
          <View style={sharedStyles.modalContent}>
            <Text style={sharedStyles.modalTitle}>{editingUser ? 'Edit User' : 'Add New User'}</Text>
            
            <View style={{ gap: 15, marginVertical: 20 }}>
              <View>
                <Text style={sharedStyles.inputLabel}>Email</Text>
                <TextInput
                  style={sharedStyles.input}
                  value={newUser.email}
                  onChangeText={(text) => setNewUser({ ...newUser, email: text })}
                  placeholder="user@example.com"
                  placeholderTextColor={isDark ? '#64748b' : '#94a3b8'}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
              </View>

              {!editingUser && (
                <View>
                  <Text style={sharedStyles.inputLabel}>Password</Text>
                  <TextInput
                    style={sharedStyles.input}
                    value={newUser.password}
                    onChangeText={(text) => setNewUser({ ...newUser, password: text })}
                    placeholder="••••••••"
                    placeholderTextColor={isDark ? '#64748b' : '#94a3b8'}
                    secureTextEntry
                  />
                </View>
              )}

              <View>
                <Text style={sharedStyles.inputLabel}>Role</Text>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  {(['user', 'admin'] as const).map(role => (
                    <TouchableOpacity
                      key={role}
                      onPress={() => setNewUser({ ...newUser, role })}
                      style={[
                        sharedStyles.roleButton,
                        newUser.role === role && sharedStyles.roleButtonActive
                      ]}
                    >
                      <Text style={[
                        sharedStyles.roleButtonText,
                        newUser.role === role && sharedStyles.roleButtonTextActive
                      ]}>
                        {role.toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity style={sharedStyles.cancelBtn} onPress={closeModal} disabled={processing}>
                <Text style={sharedStyles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={sharedStyles.submitBtn} 
                onPress={editingUser ? handleUpdateUser : handleAddUser}
                disabled={processing}
              >
                {processing ? (
                  <ActivityIndicator color={isDark ? "#0f172a" : "#ffffff"} />
                ) : (
                  <Text style={sharedStyles.submitBtnText}>{editingUser ? 'Update' : 'Create'}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ALERT MODAL */}
      <Modal visible={alertVisible} transparent animationType="fade" onRequestClose={() => setAlertVisible(false)}>
        <View style={sharedStyles.modalOverlay}>
          <View style={[sharedStyles.modalContent, { maxWidth: 350 }]}>
            <Text style={[sharedStyles.modalTitle, { marginBottom: 10 }]}>{alertConfig.title}</Text>
            <Text style={sharedStyles.alertMessage}>{alertConfig.message}</Text>
            
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
              {alertConfig.showCancel && (
                <TouchableOpacity style={sharedStyles.cancelBtn} onPress={() => setAlertVisible(false)}>
                  <Text style={sharedStyles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity 
                style={[
                  sharedStyles.submitBtn, 
                  alertConfig.isDanger && sharedStyles.dangerBtn,
                  !alertConfig.showCancel && { flex: 1 }
                ]} 
                onPress={alertConfig.onConfirm}
              >
                <Text style={sharedStyles.submitBtnText}>
                  {alertConfig.isDanger ? 'OK' : 'Confirm'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// --- SHARED COMPONENTS ---
const StatCard = ({ icon, label, value, isDark }: any) => {
  const colors = isDark ? { bg: '#1e293b', border: '#334155', text: '#f1f5f9', subtext: '#94a3b8' } : { bg: '#ffffff', border: '#e2e8f0', text: '#0f172a', subtext: '#64748b' };
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 15, padding: 20, backgroundColor: colors.bg, borderRadius: 12, borderWidth: 1, borderColor: colors.border }}>
      {icon}
      <View>
        <Text style={{ fontSize: 20, fontWeight: 'bold', color: colors.text }}>{value}</Text>
        <Text style={{ fontSize: 12, color: colors.subtext }}>{label}</Text>
      </View>
    </View>
  );
};

// --- THEME-AWARE STYLES ---
const getSharedStyles = (isDark: boolean) => {
  const colors = isDark ? {
    bg: '#0f172a', bgSecondary: '#1e293b', border: '#334155', text: '#f1f5f9', textSecondary: '#94a3b8', accent: '#14b8a6', inputBg: '#1e293b',
  } : {
    bg: '#f8fafc', bgSecondary: '#ffffff', border: '#e2e8f0', text: '#0f172a', textSecondary: '#475569', accent: '#0d9488', inputBg: '#f1f5f9',
  };

  return StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.bg },
    header: { flexDirection: 'row', alignItems: 'center', marginBottom: 30, justifyContent: 'space-between' },
    title: { fontSize: 24, fontWeight: 'bold', color: colors.text },
    subtitle: { color: colors.textSecondary, fontSize: 14 },
    tabsContainer: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border, marginBottom: 20 },
    tab: { paddingVertical: 10, paddingHorizontal: 15, marginRight: 10 },
    tabActive: { borderBottomWidth: 2, borderBottomColor: colors.accent },
    addButton: { flexDirection: 'row', backgroundColor: colors.accent, padding: 12, borderRadius: 8, justifyContent: 'center', alignItems: 'center', gap: 10, marginBottom: 20 },
    addButtonText: { color: isDark ? '#0f172a' : '#ffffff', fontWeight: 'bold' },
    userCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.bgSecondary, padding: 15, borderRadius: 10, marginBottom: 10, borderWidth: 1, borderColor: colors.border },
    userEmail: { color: colors.text, fontWeight: '600' },
    userRole: { color: colors.textSecondary, fontSize: 12 },
    paginationContainer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 20, borderTopWidth: 1, borderTopColor: colors.border, marginTop: 15 },
    pageButton: { backgroundColor: colors.accent, paddingVertical: 10, paddingHorizontal: 20, borderRadius: 8, minWidth: 100, alignItems: 'center' },
    disabledButton: { backgroundColor: isDark ? '#334155' : '#e2e8f0', opacity: 0.5 },
    buttonText: { color: isDark ? '#0f172a' : '#ffffff', fontWeight: 'bold' },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    modalContent: { width: '100%', maxWidth: 400, backgroundColor: colors.bgSecondary, borderRadius: 15, padding: 25, borderWidth: 1, borderColor: colors.border },
    modalTitle: { color: colors.text, fontSize: 20, fontWeight: 'bold' },
    inputLabel: { color: colors.text, fontSize: 14, fontWeight: '600', marginBottom: 6 },
    input: { backgroundColor: colors.inputBg, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 12, color: colors.text, fontSize: 16 },
    roleButton: { flex: 1, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: colors.border, alignItems: 'center', backgroundColor: colors.inputBg },
    roleButtonActive: { backgroundColor: colors.accent, borderColor: colors.accent },
    roleButtonText: { color: colors.textSecondary, fontWeight: '600' },
    roleButtonTextActive: { color: isDark ? '#0f172a' : '#ffffff' },
    submitBtn: { flex: 1, padding: 12, alignItems: 'center', backgroundColor: colors.accent, borderRadius: 8 },
    submitBtnText: { color: isDark ? '#0f172a' : '#ffffff', fontWeight: 'bold' },
    cancelBtn: { flex: 1, padding: 12, alignItems: 'center', backgroundColor: isDark ? '#334155' : '#e2e8f0', borderRadius: 8 },
    cancelBtnText: { color: isDark ? '#f1f5f9' : '#0f172a', fontWeight: '600' },
    dangerBtn: { backgroundColor: '#ef4444' },
    alertMessage: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
  });
};

const getWebStyles = (isDark: boolean) => ({
  statsGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 15, marginBottom: 25 }
});

const getNativeStyles = (isDark: boolean) => StyleSheet.create({
  statsList: { flexDirection: 'row', gap: 15, marginBottom: 25 }
});

export default function App() {
  const [isDark, setIsDark] = useState(true);
  const toggleTheme = () => setIsDark(prev => !prev);
  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme }}>
      <HybridUserMonitor />
    </ThemeContext.Provider>
  );
}