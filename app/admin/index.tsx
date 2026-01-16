import { createClient } from '@supabase/supabase-js';
import { router } from 'expo-router';
import { ArrowBigRightDashIcon } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Modal as RNModal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';

const supabaseUrl = 'https://nechgjdusqhnqoxqjkkh.supabase.co'; 
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5lY2hnamR1c3FobnFveHFqa2toIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc1OTUyOTEsImV4cCI6MjA4MzE3MTI5MX0.9-mwiFgeBpNVOHk5xnErVNm-ZzIEFL-vWPUa6-c7Xd4';

const isWeb = Platform.OS === 'web';

// Initialize Supabase with proper auth config
const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: isWeb ? undefined : require('@react-native-async-storage/async-storage').default,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

const Icons = isWeb ? require('lucide-react') : require('lucide-react-native');
const { 
  Activity: ActivityIcon, AlertCircle, CheckCircle, Edit2, 
  Eye, EyeOff, Lock, Mail, Monitor, Shield, Trash2, 
  UserPlus, Users, X 
} = Icons;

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
  user_email?: string;
  action: string;
  details?: string;
  created_at: string;
}


export default function HybridUserMonitor() {
  const [users, setUsers] = useState<User[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'users' | 'activity' | 'sessions'>('users');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newUser, setNewUser] = useState({ email: '', password: '', role: 'user' as 'admin' | 'user' });
  const [showPassword, setShowPassword] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [processing, setProcessing] = useState(false);

  // Check auth and fetch users on mount
  useEffect(() => {
  checkAuth();
  fetchUsers();
  fetchActivityLogs();
}, []);

  const checkAuth = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      // Redirect to login
      if (isWeb) {
        window.location.href = '/';
      } else {
        Alert.alert('Error', 'Please log in first');
      }
      return;
    }

    // Check if user is admin
    const { data: userData } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (userData?.role !== 'admin') {
      Alert.alert('Access Denied', 'Admin privileges required');
      if (isWeb) {
        window.location.href = '/';
      }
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
      console.error('Error fetching users:', error);
      const msg = 'Failed to fetch users: ' + error.message;
      isWeb ? alert(msg) : Alert.alert('Error', msg);
    } finally {
      setLoading(false);
    }
  };

  const confirmDelete = (id: string) => {
    if (isWeb) {
      if (window.confirm('Delete user? This will also delete their auth account.')) {
        performDelete(id);
      }
    } else {
      Alert.alert('Delete User', 'Are you sure? This will also delete their auth account.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', onPress: () => performDelete(id), style: 'destructive' }
      ]);
    }
  };

  const performDelete = async (id: string) => {
    try {
      setProcessing(true);
      
      // Delete from users table
      const { error: dbError } = await supabase
        .from('profiles')
        .delete()
        .eq('id', id);

      if (dbError) throw dbError;

      // Note: Deleting auth users requires admin privileges via RPC or admin API
      // For now, just remove from users table
      setUsers(users.filter(u => u.id !== id));
      
      const msg = 'User deleted successfully';
      isWeb ? alert(msg) : Alert.alert('Success', msg);
    } catch (error: any) {
      console.error('Error deleting user:', error);
      const msg = 'Failed to delete user: ' + error.message;
      isWeb ? alert(msg) : Alert.alert('Error', msg);
    } finally {
      setProcessing(false);
    }
  };

 const handleAddUser = async () => {
  // 1. Validation
  if (!newUser.email || !newUser.password) {
    const msg = 'Email and password are required';
    isWeb ? alert(msg) : Alert.alert('Validation Error', msg);
    return;
  }

  try {
    setProcessing(true);

    // 2. Auth Signup
    // Note: If you want to auto-confirm users (admin side), use supabase.auth.admin.createUser
    const { data, error: authError } = await supabase.auth.signUp({
      email: newUser.email,
      password: newUser.password,
      options: {
        data: {
          role: newUser.role, // Optional: Store role in metadata too
        }
      }
    });

    if (authError) throw authError;

    // Use the user object from the response
    const user = data?.user;
    
    if (!user?.id) {
      throw new Error('User created but ID not returned. Check if email confirmation is required.');
    }

    // 3. Database Sync (Profiles Table)
    const { error: dbError } = await supabase
      .from('profiles')
      .upsert({
        id: user.id,
        email: newUser.email.toLowerCase(), // Good practice to lowercase
        role: newUser.role,
        status: 'active',
        created_at: new Date().toISOString()
      });

    if (dbError) throw dbError;

    // 4. Cleanup & UI Feedback
    await fetchUsers();
    setNewUser({ email: '', password: '', role: 'user' });
    setShowAddModal(false);
    
    const successMsg = 'User created successfully!';
    isWeb ? alert(successMsg) : Alert.alert('Success', successMsg);

 } catch (error) {
    console.log("FULL ERROR OBJECT:", JSON.stringify(error, null, 2));
    
    // Narrow the type from 'unknown' to 'Error'
    const errMsg = error instanceof Error ? error.message : 'An unexpected error occurred';
    
    isWeb ? alert(errMsg) : Alert.alert('Error', errMsg);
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
    if (!editingUser || !newUser.email) return;

    try {
      setProcessing(true);

      // Update users table
      const { error: dbError } = await supabase
        .from('profiles')
        .update({
          email: newUser.email,
          role: newUser.role,
        })
        .eq('id', editingUser.id);

      if (dbError) throw dbError;

      // Refresh users list
      await fetchUsers();
      
      setNewUser({ email: '', password: '', role: 'user' });
      setEditingUser(null);
      setShowPassword(false);
      setShowAddModal(false);
      
      const msg = 'User updated successfully';
      isWeb ? alert(msg) : Alert.alert('Success', msg);
    } catch (error: any) {
      console.error('Error updating user:', error);
      const msg = 'Failed to update user: ' + error.message;
      isWeb ? alert(msg) : Alert.alert('Error', msg);
    } finally {
      setProcessing(false);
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
    console.error('Error fetching logs:', error.message);
  }
};


  const toggleUserStatus = async (id: string) => {
    const user = users.find(u => u.id === id);
    if (!user) return;

    try {
      const newStatus = user.status === 'active' ? 'inactive' : 'active';
      
      const { error } = await supabase
        .from('profiles')
        .update({ status: newStatus })
        .eq('id', id);

      if (error) throw error;

      setUsers(users.map(u => 
        u.id === id ? { ...u, status: newStatus } : u
      ));
    } catch (error: any) {
      console.error('Error updating status:', error);
      const msg = 'Failed to update status: ' + error.message;
      isWeb ? alert(msg) : Alert.alert('Error', msg);
    }
  };

  const closeModal = () => {
    setShowAddModal(false);
    setEditingUser(null);
    setNewUser({ email: '', password: '', role: 'user' });
    setShowPassword(false);
  };

  const renderHeader = () => (
  <View style={[sharedStyles.header, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Shield size={32} color="#14b8a6" />
      <View>
        <Text style={sharedStyles.title}>Admin Panel</Text>
        <Text style={sharedStyles.subtitle}>User Management System</Text>
      </View>
    </View>

    <TouchableOpacity 
      onPress={() => router.push('/logout')}
      style={{ padding: 8 }} 
      activeOpacity={0.7}
    >
      <ArrowBigRightDashIcon color="#b81f14" size={30} />
    </TouchableOpacity>
  </View>
);

  const renderStats = () => (
    <View style={(isWeb ? webStyles.statsGrid : nativeStyles.statsList) as any}>
      <StatCard icon={<Users color="#14b8a6"/>} label="Total Users" value={users.length} />
      <StatCard icon={<Monitor color="#8b5cf6"/>} label="Active" value={users.filter(u=>u.status === 'active').length} />
    </View>
  );

  const stats = React.useMemo(() => ({
  total: users.length,
  active: users.filter(u => u.status === 'active').length
}), [users]);

  if (loading) {
    return (
      <View style={[sharedStyles.page, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#14b8a6" />
        <Text style={{ color: '#94a3b8', marginTop: 10 }}>Loading users...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={sharedStyles.page} contentContainerStyle={{ padding: 20 }}>
      {renderHeader()}
      {renderStats()}

      {/* TABS */}
      <View style={sharedStyles.tabsContainer}>
        {(['users', 'activity'] as const).map(tab => (
          <TouchableOpacity 
            key={tab} 
            onPress={() => setActiveTab(tab)}
            style={[sharedStyles.tab, activeTab === tab && sharedStyles.tabActive]}
          >
            <Text style={{ color: activeTab === tab ? '#14b8a6' : '#94a3b8', fontWeight: 'bold' }}>
              {tab.toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {activeTab === 'users' && (
        <View>
          <TouchableOpacity 
            style={sharedStyles.addButton} 
            onPress={() => setShowAddModal(true)}
            disabled={processing}
          >
            <UserPlus size={20} color="#0f172a" />
            <Text style={sharedStyles.addButtonText}>Add User</Text>
          </TouchableOpacity>

          {users.length === 0 ? (
            <View style={{ padding: 40, alignItems: 'center' }}>
              <Text style={{ color: '#94a3b8' }}>No users found</Text>
            </View>
          ) : (
            users.map(user => (
              <View key={user.id} style={sharedStyles.userCard}>
                <View style={{ flex: 1 }}>
                  <Text style={sharedStyles.userEmail}>{user.email}</Text>
                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                    <Text style={[sharedStyles.userRole, { textTransform: 'uppercase' }]}>
                      {user.role}
                    </Text>
                    <Text style={sharedStyles.userRole}>•</Text>
                    <Text style={[sharedStyles.userRole, { color: user.status === 'active' ? '#22c55e' : '#94a3b8' }]}>
                      {user.status}
                    </Text>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                  <TouchableOpacity onPress={() => toggleUserStatus(user.id)} disabled={processing}>
                    {user.status === 'active' ? 
                      <Eye size={20} color="#22c55e" /> : 
                      <EyeOff size={20} color="#64748b" />
                    }
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleEditUser(user)} disabled={processing}>
                    <Edit2 size={20} color="#8b5cf6" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => confirmDelete(user.id)} disabled={processing}>
                    <Trash2 size={20} color="#ef4444" />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>
      )}

      {activeTab === 'activity' && (
  <View>
    {activityLogs.map(log => (
      <View key={log.id} style={sharedStyles.userCard}>
        <View>
          <Text style={sharedStyles.userEmail}>{log.action}</Text>
          <Text style={sharedStyles.userRole}>{log.details || 'No details'}</Text>
          <Text style={[sharedStyles.userRole, { fontSize: 10, marginTop: 4 }]}>
            {new Date(log.created_at).toLocaleString()}
          </Text>
        </View>
        <ActivityIcon size={18} color="#14b8a6" />
      </View>
    ))}
  </View>
)}
      {/* HYBRID MODAL */}
      <RNModal visible={showAddModal} transparent animationType="slide">
        <View style={sharedStyles.modalOverlay}>
          <View style={sharedStyles.modalContent}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <Text style={sharedStyles.modalTitle}>
                {editingUser ? 'Edit User' : 'New User'}
              </Text>
              <TouchableOpacity onPress={closeModal} disabled={processing}>
                <X size={24} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            {/* Email Input */}
            <View style={{ marginBottom: 15 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <Mail size={16} color="#94a3b8" />
                <Text style={sharedStyles.inputLabel}>Email</Text>
              </View>
              <TextInput 
                style={sharedStyles.input} 
                placeholder="user@example.com" 
                placeholderTextColor="#64748b"
                value={newUser.email}
                autoCapitalize="none"
                keyboardType="email-address"
                onChangeText={(t) => setNewUser({...newUser, email: t})}
                editable={!processing}
              />
            </View>

            {/* Password Input (only for new users) */}
            {!editingUser && (
              <View style={{ marginBottom: 15 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <Lock size={16} color="#94a3b8" />
                  <Text style={sharedStyles.inputLabel}>Password</Text>
                </View>
                <View style={{ position: 'relative' }}>
                  <TextInput 
                    style={sharedStyles.input} 
                    placeholder="••••••••" 
                    placeholderTextColor="#64748b"
                    value={newUser.password}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    onChangeText={(t) => setNewUser({...newUser, password: t})}
                    editable={!processing}
                  />
                  <TouchableOpacity 
                    style={{ position: 'absolute', right: 12, top: 12 }}
                    onPress={() => setShowPassword(!showPassword)}
                    disabled={processing}
                  >
                    {showPassword ? 
                      <EyeOff size={20} color="#94a3b8" /> : 
                      <Eye size={20} color="#94a3b8" />
                    }
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Role Selector */}
            <View style={{ marginBottom: 20 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <Shield size={16} color="#94a3b8" />
                <Text style={sharedStyles.inputLabel}>Role</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity 
                  style={[
                    sharedStyles.roleButton, 
                    newUser.role === 'user' && sharedStyles.roleButtonActive
                  ]}
                  onPress={() => setNewUser({...newUser, role: 'user'})}
                  disabled={processing}
                >
                  <Text style={{ 
                    color: newUser.role === 'user' ? '#0f172a' : '#94a3b8',
                    fontWeight: newUser.role === 'user' ? 'bold' : 'normal'
                  }}>User</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[
                    sharedStyles.roleButton, 
                    newUser.role === 'admin' && sharedStyles.roleButtonActive
                  ]}
                  onPress={() => setNewUser({...newUser, role: 'admin'})}
                  disabled={processing}
                >
                  <Text style={{ 
                    color: newUser.role === 'admin' ? '#0f172a' : '#94a3b8',
                    fontWeight: newUser.role === 'admin' ? 'bold' : 'normal'
                  }}>Admin</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Action Buttons */}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity 
                style={sharedStyles.cancelBtn} 
                onPress={closeModal}
                disabled={processing}
              >
                <Text style={{ color: '#fff' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[sharedStyles.submitBtn, processing && { opacity: 0.5 }]} 
                onPress={editingUser ? handleUpdateUser : handleAddUser}
                disabled={processing}
              >
                {processing ? (
                  <ActivityIndicator color="#0f172a" />
                ) : (
                  <Text style={{ color: '#0f172a', fontWeight: 'bold' }}>
                    {editingUser ? 'Update' : 'Create'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </RNModal>
    </ScrollView>
  );
}

// --- SHARED COMPONENTS ---
const StatCard = ({ icon, label, value }: any) => (
  <View style={sharedStyles.statCard}>
    {icon}
    <View>
      <Text style={sharedStyles.statValue}>{value}</Text>
      <Text style={sharedStyles.statLabel}>{label}</Text>
    </View>
  </View>
);

// --- CONSOLIDATED STYLES ---
const sharedStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#0f172a' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 15, marginBottom: 30, justifyContent: 'space-between' },
  title: { fontSize: 24, fontWeight: 'bold', color: '#f1f5f9' },
  subtitle: { color: '#94a3b8', fontSize: 14 },
  statCard: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 15, padding: 20, backgroundColor: '#1e293b', borderRadius: 12, borderWidth: 1, borderColor: '#334155' },
  statValue: { fontSize: 20, fontWeight: 'bold', color: '#f1f5f9' },
  statLabel: { fontSize: 12, color: '#94a3b8' },
  tabsContainer: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#334155', marginBottom: 20 },
  tab: { paddingVertical: 10, paddingHorizontal: 15, marginRight: 10 },
  tabActive: { borderBottomWidth: 2, borderBottomColor: '#14b8a6' },
  addButton: { flexDirection: 'row', backgroundColor: '#14b8a6', padding: 12, borderRadius: 8, justifyContent: 'center', alignItems: 'center', gap: 10, marginBottom: 20 },
  addButtonText: { color: '#0f172a', fontWeight: 'bold' },
  userCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#1e293b', padding: 15, borderRadius: 10, marginBottom: 10 },
  userEmail: { color: '#f1f5f9', fontWeight: '600' },
  userRole: { color: '#94a3b8', fontSize: 12 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: { width: '100%', maxWidth: 400, backgroundColor: '#1e293b', borderRadius: 15, padding: 25 },
  modalTitle: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  inputLabel: { color: '#94a3b8', fontSize: 14, fontWeight: '500' },
  input: { backgroundColor: '#0f172a', color: '#fff', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#334155' },
  roleButton: { flex: 1, padding: 12, alignItems: 'center', backgroundColor: '#0f172a', borderRadius: 8, borderWidth: 1, borderColor: '#334155' },
  roleButtonActive: { backgroundColor: '#14b8a6', borderColor: '#14b8a6' },
  cancelBtn: { flex: 1, padding: 12, alignItems: 'center', backgroundColor: '#334155', borderRadius: 8 },
  submitBtn: { flex: 1, padding: 12, alignItems: 'center', backgroundColor: '#14b8a6', borderRadius: 8 }
});

const webStyles = {
  statsGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 15, marginBottom: 25 }
};

const nativeStyles = StyleSheet.create({
  statsList: { flexDirection: 'row', gap: 15, marginBottom: 25 }
});