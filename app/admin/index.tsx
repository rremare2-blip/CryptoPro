import { router } from 'expo-router';
import { ArrowBigRightDashIcon, Moon, Sun, UserCheck } from 'lucide-react-native';
import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Modal as RNModal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';

import { supabase } from '../../lib/supabase';

const isWeb = Platform.OS === 'web';

const isNative = !isWeb;

const Icons = isWeb ? require('lucide-react') : require('lucide-react-native');
const { 
  Activity: Edit2, Edit2Icon,
  Eye, EyeOff, Lock, Mail, Monitor, Smartphone, Shield, Trash2, 
  UserPlus, Users, X 
} = Icons;

// --- THEME CONTEXT ---
const ThemeContext = createContext<{
  isDark: boolean;
  toggleTheme: () => void;
}>({
  isDark: true,
  toggleTheme: () => {},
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
  const [showPassword, setShowPassword] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [processing, setProcessing] = useState(false);

  // --- CUSTOM ALERT STATE ---
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState({
    title: '',
    message: '',
    onConfirm: () => {},
    isDanger: false,
    showCancel: true,
  });

  // Get theme-aware styles
  const sharedStyles = getSharedStyles(isDark);
  const webStyles = getWebStyles(isDark);
  const nativeStyles = getNativeStyles(isDark);

  // --- HELPERS ---
  const showAlert = (title: string, message: string, onConfirm: () => void, isDanger = false, showCancel = true) => {
    setAlertConfig({ title, message, onConfirm, isDanger, showCancel });
    setAlertVisible(true);
  };

  useEffect(() => {
    checkAuth();
    fetchUsers();
    fetchActivityLogs();
  }, []);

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

  const fetchActivityLogs = async () => {
    try {
      const { data, error } = await supabase
        .from('activity_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      setActivityLogs(data || []);
    } catch (error: any) {
      console.error('Logs error:', error.message);
    }
  };

  // --- USER ACTIONS ---
  const toggleUserStatus = async (id: string) => {
    if (currentUser && id === currentUser.id) {
      showAlert(
        "Action Denied",
        "Safety Block: You cannot deactivate your own admin account to prevent being locked out.",
        () => setAlertVisible(false),
        true,
        false
      );
      return;
    }

    const user = users.find(u => u.id === id);
    if (!user) return;

    const newStatus = user.status === 'active' ? 'inactive' : 'active';
    
    showAlert(
      "Confirm Status Change",
      `Are you sure you want to make ${user.email} ${newStatus}?`,
      async () => {
        setAlertVisible(false);
        await performUpdate(id, user.status);
      },
      user.status === 'active'
    );
  };

  const performUpdate = async (id: string, currentStatus: string) => {
    try {
      setProcessing(true);
      const newStatus = currentStatus === 'active' ? 'inactive' : 'active';
      const { error } = await supabase.from('profiles').update({ status: newStatus }).eq('id', id);
      if (error) throw error;
      setUsers(users.map(u => u.id === id ? { ...u, status: newStatus as any } : u));
    } catch (error: any) {
      showAlert('Error', error.message, () => setAlertVisible(false), true, false);
    } finally {
      setProcessing(false);
    }
  };

  const confirmDelete = (id: string) => {
    showAlert(
      "Delete User",
      "Are you sure? This will permanently remove their profile.",
      async () => {
        setAlertVisible(false);
        await performDelete(id);
      },
      true
    );
  };

  const performDelete = async (id: string) => {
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
  };

  const handleAddUser = async () => {
    if (!newUser.email || !newUser.password) return;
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
    if (!editingUser) return;
    try {
      setProcessing(true);
      const { error } = await supabase.from('profiles').update({
        email: newUser.email,
        role: newUser.role
      }).eq('id', editingUser.id);
      if (error) throw error;
      await fetchUsers();
      closeModal();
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

  // --- RENDER HELPERS ---
  const renderHeader = () => (
    <View style={sharedStyles.header}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Shield size={32} color={isDark ? "#14b8a6" : "#0d9488"} />
        <View>
          <Text style={sharedStyles.title}>Admin Panel</Text>
          <Text style={sharedStyles.subtitle}>User Management System</Text>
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
  // 1. Outermost container is now a static View
  <View style={sharedStyles.page}>
    {/* These items remain FIXED at the top */}
    <View style={{ paddingHorizontal: 20, paddingTop: 20 }}>
      {renderHeader()}
      
      {/* STATS */}
      <View style={(isWeb ? webStyles.statsGrid : nativeStyles.statsList) as any}>
        <StatCard isDark={isDark} icon={<Users color={isDark ? "#14b8a6" : "#0d9488"}/>} label="Total Users" value={users.length} />
        <StatCard isDark={isDark} icon={<UserCheck color="#22c55e"/>} label="Active" value={users.filter(u=>u.status === 'active').length} />
      </View>

      {/* TABS */}
      <View style={sharedStyles.tabsContainer}>
        {(['users', 'activity'] as const).map(tab => (
          <TouchableOpacity 
            key={tab} 
            onPress={() => setActiveTab(tab)}
            style={[sharedStyles.tab, activeTab === tab && sharedStyles.tabActive]}
          >
            <Text style={{ color: activeTab === tab ? (isDark ? '#14b8a6' : '#0d9488') : (isDark ? '#94a3b8' : '#64748b'), fontWeight: 'bold' }}>
              {tab.toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>

    {/* 2. ONLY the content area is now Scrollable */}
    <ScrollView 
      style={{ flex: 1 }} 
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
    >
      {activeTab === 'users' ? (
        <View>
          <TouchableOpacity style={sharedStyles.addButton} onPress={() => setShowAddModal(true)}>
            <UserPlus size={20} color={isDark ? "#0f172a" : "#0c0808"} />
            <Text style={sharedStyles.addButtonText}>Add User</Text>
          </TouchableOpacity>
          {users.map(user => (
            <View key={user.id} style={sharedStyles.userCard}>
               {/* ... User Card Content ... */}
               <View style={{ flex: 1 }}>
                <Text style={sharedStyles.userEmail}>{user.email}</Text>
                <Text style={sharedStyles.userRole}>{user.role.toUpperCase()} • {user.status}</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 15 }}>
                <TouchableOpacity onPress={() => toggleUserStatus(user.id)}>
                  {user.status === 'active' ? <Eye size={20} color="#22c55e" /> : <EyeOff size={20} color={isDark ? "#64748b" : "#94a3b8"} />}
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleEditUser(user)}>
                  <Edit2Icon size={20} color="#8b5cf6" />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => confirmDelete(user.id)}>
                  <Trash2 size={20} color="#ef4444" />
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      ) : (
        <View>
          {activityLogs.map(log => (
            <View key={log.id} style={sharedStyles.userCard}>
              {/* ... Activity Log Content ... */}
              <View style={{ flex: 1 }}>
                <Text style={sharedStyles.userEmail}>{log.action}</Text>
                <Text style={[sharedStyles.userEmail, { color: isDark ? '#64748b' : '#94a3b8', fontSize: 12 }]}>{log.email}</Text>
                <Text style={sharedStyles.userRole}>{log.details || 'No details'}</Text>
                <Text style={[sharedStyles.userRole, { fontSize: 10, marginTop: 4 }]}>{new Date(log.created_at).toLocaleString()}</Text>
              </View>
              {log.device_type === 'mobile' ? <Smartphone size={18} color={isDark ? "#14b8a6" : "#0d9488"} /> : <Monitor size={18} color={isDark ? "#14b8a6" : "#0d9488"} />}
            </View>
          ))}
        </View>
      )}
    </ScrollView>
    
      {/* --- CUSTOM ALERT MODAL --- */}
      <Modal transparent visible={alertVisible} animationType="fade">
        <View style={sharedStyles.modalOverlay}>
          <View style={[sharedStyles.modalContent, { maxWidth: 350, alignItems: 'center' }]}>
            <View style={{ 
              width: 50, height: 50, borderRadius: 25, 
              backgroundColor: alertConfig.isDanger ? '#ef444420' : (isDark ? '#14b8a620' : '#0d948820'),
              justifyContent: 'center', alignItems: 'center', marginBottom: 15 
            }}>
              <Text style={{ color: alertConfig.isDanger ? '#ef4444' : (isDark ? '#14b8a6' : '#0d9488'), fontSize: 24, fontWeight: 'bold' }}>
                {alertConfig.isDanger ? '!' : '?'}
              </Text>
            </View>
            <Text style={sharedStyles.modalTitle}>{alertConfig.title}</Text>
            <Text style={[sharedStyles.subtitle, { textAlign: 'center', marginTop: 10, marginBottom: 25 }]}>
              {alertConfig.message}
            </Text>
            <View style={{ flexDirection: 'row', gap: 12, width: '100%' }}>
              {alertConfig.showCancel && (
                <TouchableOpacity style={sharedStyles.cancelBtn} onPress={() => setAlertVisible(false)}>
                  <Text style={sharedStyles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity 
                style={[sharedStyles.submitBtn, { backgroundColor: alertConfig.isDanger ? '#ef4444' : (isDark ? '#14b8a6' : '#0d9488') }]} 
                onPress={alertConfig.onConfirm}
              >
                <Text style={sharedStyles.submitBtnText}>{alertConfig.isDanger && alertConfig.showCancel ? 'Confirm' : 'OK'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* --- ADD/EDIT MODAL --- */}
      <RNModal visible={showAddModal} transparent animationType="slide">
        <View style={sharedStyles.modalOverlay}>
          <View style={sharedStyles.modalContent}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 }}>
              <Text style={sharedStyles.modalTitle}>{editingUser ? 'Edit User' : 'New User'}</Text>
              <TouchableOpacity onPress={closeModal}><X size={24} color={isDark ? "#94a3b8" : "#64748b"} /></TouchableOpacity>
            </View>
            <TextInput 
              style={[sharedStyles.input, { marginBottom: 15 }]} 
              placeholder="Email" 
              placeholderTextColor={isDark ? "#64748b" : "#94a3b8"}
              value={newUser.email}
              onChangeText={t => setNewUser({...newUser, email: t})}
            />
            {!editingUser && (
              <TextInput 
                style={[sharedStyles.input, { marginBottom: 20 }]} 
                placeholder="Password" 
                placeholderTextColor={isDark ? "#64748b" : "#94a3b8"}
                secureTextEntry
                value={newUser.password}
                onChangeText={t => setNewUser({...newUser, password: t})}
              />
            )}
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 25 }}>
              <TouchableOpacity 
                style={[sharedStyles.roleButton, newUser.role === 'user' && sharedStyles.roleButtonActive]}
                onPress={() => setNewUser({...newUser, role: 'user'})}
              >
                <Text style={{ color: newUser.role === 'user' ? (isDark ? '#0f172a' : '#ffffff') : (isDark ? '#94a3b8' : '#64748b') }}>User</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[sharedStyles.roleButton, newUser.role === 'admin' && sharedStyles.roleButtonActive]}
                onPress={() => setNewUser({...newUser, role: 'admin'})}
              >
                <Text style={{ color: newUser.role === 'admin' ? (isDark ? '#0f172a' : '#ffffff') : (isDark ? '#94a3b8' : '#64748b') }}>Admin</Text>
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity style={sharedStyles.cancelBtn} onPress={closeModal}>
                <Text style={sharedStyles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={sharedStyles.submitBtn} onPress={editingUser ? handleUpdateUser : handleAddUser}>
                <Text style={sharedStyles.submitBtnText}>{editingUser ? 'Update' : 'Create'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </RNModal>
    </View>
  );
}

// --- SHARED COMPONENTS ---
const StatCard = ({ icon, label, value, isDark }: any) => {
  const colors = isDark ? {
    bg: '#1e293b',
    border: '#334155',
    text: '#f1f5f9',
    subtext: '#94a3b8'
  } : {
    bg: '#ffffff',
    border: '#e2e8f0',
    text: '#0f172a',
    subtext: '#64748b'
  };

  return (
    <View style={{
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 15,
      padding: 20,
      backgroundColor: colors.bg,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border
    }}>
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
    bg: '#0f172a',
    bgSecondary: '#1e293b',
    bgTertiary: '#0f172a',
    border: '#334155',
    text: '#f1f5f9',
    textSecondary: '#94a3b8',
    textTertiary: '#64748b',
    accent: '#14b8a6',
    inputBg: '#0f172a',
  } : {
    bg: '#f8fafc',
    bgSecondary: '#ffffff',
    bgTertiary: '#f1f5f9',
    border: '#e2e8f0',
    text: '#0f172a',
    textSecondary: '#475569',
    textTertiary: '#64748b',
    accent: '#0d9488',
    inputBg: '#f1f5f9',
  };

  return StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.bg },
    header: { flexDirection: 'row', alignItems: 'center', marginBottom: 30, justifyContent: 'space-between' },
    title: { fontSize: 24, fontWeight: 'bold', color: colors.text },
    subtitle: { color: colors.textSecondary, fontSize: 14 },
    statCard: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 15, padding: 20, backgroundColor: colors.bgSecondary, borderRadius: 12, borderWidth: 1, borderColor: colors.border },
    statValue: { fontSize: 20, fontWeight: 'bold', color: colors.text },
    statLabel: { fontSize: 12, color: colors.textSecondary },
    tabsContainer: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border, marginBottom: 20 },
    tab: { paddingVertical: 10, paddingHorizontal: 15, marginRight: 10 },
    tabActive: { borderBottomWidth: 2, borderBottomColor: colors.accent },
    addButton: { flexDirection: 'row', backgroundColor: colors.accent, padding: 12, borderRadius: 8, justifyContent: 'center', alignItems: 'center', gap: 10, marginBottom: 20 },
    addButtonText: { color: isDark ? '#0f172a' : '#0f172a', fontWeight: 'bold' },
    userCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.bgSecondary, padding: 15, borderRadius: 10, marginBottom: 10, borderWidth: 1, borderColor: colors.border },
    userEmail: { color: colors.text, fontWeight: '600' },
    userRole: { color: colors.textSecondary, fontSize: 12 },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    modalContent: { width: '100%', maxWidth: 400, backgroundColor: colors.bgSecondary, borderRadius: 15, padding: 25, borderWidth: 1, borderColor: colors.border },
    modalTitle: { color: colors.text, fontSize: 20, fontWeight: 'bold' },
    inputLabel: { color: colors.textSecondary, fontSize: 14, fontWeight: '500' },
    input: { backgroundColor: colors.inputBg, color: colors.text, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
    roleButton: { flex: 1, padding: 12, alignItems: 'center', backgroundColor: colors.inputBg, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
    roleButtonActive: { backgroundColor: colors.accent, borderColor: colors.accent },
    cancelBtn: { flex: 1, padding: 12, alignItems: 'center', backgroundColor: isDark ? '#334155' : '#e2e8f0', borderRadius: 8 },
    cancelBtnText: { color: isDark ? '#f1f5f9' : '#0f172a', fontWeight: '600' },
    submitBtn: { flex: 1, padding: 12, alignItems: 'center', backgroundColor: colors.accent, borderRadius: 8 },
    submitBtnText: { color: isDark ? '#0f172a' : '#ffffff', fontWeight: 'bold' }
  });
};

const getWebStyles = (isDark: boolean) => ({ 
  statsGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 15, marginBottom: 25 } 
});

const getNativeStyles = (isDark: boolean) => StyleSheet.create({ 
  statsList: { flexDirection: 'row', gap: 15, marginBottom: 25 } 
});

// --- EXPORT WITH THEME PROVIDER ---
export default function App() {
  const [isDark, setIsDark] = useState(true);

  const toggleTheme = () => setIsDark(prev => !prev);

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme }}>
      <HybridUserMonitor />
    </ThemeContext.Provider>
  );
}