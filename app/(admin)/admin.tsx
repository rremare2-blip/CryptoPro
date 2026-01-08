import { createClient } from '@supabase/supabase-js';
import { AlertCircle, CheckCircle, Edit2, Eye, EyeOff, Lock, Mail, Shield, Trash2, UserPlus, Users, X } from 'lucide-react';
import React, { useState } from 'react';

const supabaseUrl = ''; 
const supabaseAnonKey = '';
const supabase = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

// Encryptor class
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

  static encrypt(value: string): string {
    if (!value) return value;
    return value.split('').map(ch => this.map[ch] || ch).join('');
  }

  private static readonly reverseMap: Record<string, string> = Object.fromEntries(
    Object.entries(Encryptor.map).map(([k, v]) => [v, k])
  );

  static decrypt(value: string): string {
    if (!value) return value;
    return value.split('').map(ch => this.reverseMap[ch] || ch).join('');
  }
}

interface User {
  id: number;
  email: string;
  password: string;
  role: 'admin' | 'user';
  createdAt: string;
  status: 'active' | 'inactive';
}

export default function AdminUserManagement() {
  const [users, setUsers] = useState<User[]>([
    {
      id: 1,
      email: 'M-][S@8oM]4C8rG0]', // admin@example.com
      password: 'M-][S$v#@',        // admin123
      role: 'admin',
      createdAt: '2024-01-01',
      status: 'active'
    },
    {
      id: 2,
      email: '78\\7@78\\7rG0]',    // test@test.com
      password: '4M\\\\:0I-$v#@',   // password123
      role: 'user',
      createdAt: '2024-01-02',
      status: 'active'
    }
  ]);

  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [newUser, setNewUser] = useState({
    email: '',
    password: '',
    role: 'user' as 'admin' | 'user'
  });
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState<{type: 'success' | 'error', text: string} | null>(null);
  const [viewMode, setViewMode] = useState<'encrypted' | 'decrypted'>('decrypted');

  const handleAddUser = () => {
    if (!newUser.email || !newUser.password) {
      setMessage({ type: 'error', text: 'Please fill all fields' });
      return;
    }

    const encryptedUser: User = {
      id: users.length + 1,
      email: Encryptor.encrypt(newUser.email),
      password: Encryptor.encrypt(newUser.password),
      role: newUser.role,
      createdAt: new Date().toISOString().split('T')[0],
      status: 'active'
    };

    setUsers([...users, encryptedUser]);
    setMessage({ type: 'success', text: `User ${newUser.email} created successfully!` });
    setNewUser({ email: '', password: '', role: 'user' });
    setShowAddModal(false);
  };

  const handleDeleteUser = (id: number) => {
    if (window.confirm('Are you sure you want to delete this user?')) {
      setUsers(users.filter(u => u.id !== id));
      setMessage({ type: 'success', text: 'User deleted successfully' });
    }
  };

  const handleToggleStatus = (id: number) => {
    setUsers(users.map(u => 
      u.id === id 
        ? { ...u, status: u.status === 'active' ? 'inactive' : 'active' } 
        : u
    ));
  };

  const handleEditUser = (user: User) => {
    setEditingUser(user);
    setShowEditModal(true);
  };

  const handleUpdateUser = () => {
    if (!editingUser) return;

    setUsers(users.map(u => 
      u.id === editingUser.id ? editingUser : u
    ));
    setMessage({ type: 'success', text: 'User updated successfully' });
    setShowEditModal(false);
    setEditingUser(null);
  };

  const displayValue = (encrypted: string) => {
    return viewMode === 'encrypted' ? encrypted : Encryptor.decrypt(encrypted);
  };

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        {/* Header */}
        <div style={styles.header}>
          <div style={styles.headerLeft}>
            <Shield size={32} color="#14b8a6" />
            <div>
              <h1 style={styles.title}>Admin Panel</h1>
              <p style={styles.subtitle}>User Management System</p>
            </div>
          </div>
          <div style={styles.headerRight}>
            <button 
              onClick={() => setViewMode(viewMode === 'encrypted' ? 'decrypted' : 'encrypted')}
              style={styles.toggleBtn}
            >
              {viewMode === 'encrypted' ? <Eye size={18} /> : <EyeOff size={18} />}
              <span>{viewMode === 'encrypted' ? 'Show Decrypted' : 'Show Encrypted'}</span>
            </button>
          </div>
        </div>

        {/* Stats Cards */}
        <div style={styles.statsGrid}>
          <div style={styles.statCard}>
            <Users size={24} color="#14b8a6" />
            <div>
              <div style={styles.statValue}>{users.length}</div>
              <div style={styles.statLabel}>Total Users</div>
            </div>
          </div>
          <div style={styles.statCard}>
            <Shield size={24} color="#f59e0b" />
            <div>
              <div style={styles.statValue}>{users.filter(u => u.role === 'admin').length}</div>
              <div style={styles.statLabel}>Admins</div>
            </div>
          </div>
          <div style={styles.statCard}>
            <CheckCircle size={24} color="#4ade80" />
            <div>
              <div style={styles.statValue}>{users.filter(u => u.status === 'active').length}</div>
              <div style={styles.statLabel}>Active Users</div>
            </div>
          </div>
        </div>

        {/* Message */}
        {message && (
          <div style={message.type === 'success' ? styles.successMessage : styles.errorMessage}>
            {message.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
            <span>{message.text}</span>
            <button onClick={() => setMessage(null)} style={styles.closeMessageBtn}>
              <X size={16} />
            </button>
          </div>
        )}

        {/* Add User Button */}
        <button onClick={() => setShowAddModal(true)} style={styles.addButton}>
          <UserPlus size={20} />
          <span>Add New User</span>
        </button>

        {/* Users Table */}
        <div style={styles.tableWrapper}>
          <table style={styles.table}>
            <thead>
              <tr style={styles.theadTr}>
                <th style={styles.th}>ID</th>
                <th style={styles.th}>Email</th>
                <th style={styles.th}>Password</th>
                <th style={styles.th}>Role</th>
                <th style={styles.th}>Created</th>
                <th style={styles.th}>Status</th>
                <th style={styles.th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map(user => (
                <tr key={user.id} style={styles.tbodyTr}>
                  <td style={styles.td}>{user.id}</td>
                  <td style={styles.td}>{displayValue(user.email)}</td>
                  <td style={styles.tdPassword}>{displayValue(user.password)}</td>
                  <td style={styles.td}>
                    <span style={user.role === 'admin' ? styles.adminBadge : styles.userBadge}>
                      {user.role}
                    </span>
                  </td>
                  <td style={styles.td}>{user.createdAt}</td>
                  <td style={styles.td}>
                    <button 
                      onClick={() => handleToggleStatus(user.id)}
                      style={user.status === 'active' ? styles.activeStatus : styles.inactiveStatus}
                    >
                      {user.status}
                    </button>
                  </td>
                  <td style={styles.tdActions}>
                    <button 
                      onClick={() => handleEditUser(user)} 
                      style={styles.editBtn}
                      title="Edit user"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button 
                      onClick={() => handleDeleteUser(user.id)} 
                      style={styles.deleteBtn}
                      title="Delete user"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Add User Modal */}
        {showAddModal && (
          <div style={styles.modalOverlay} onClick={() => setShowAddModal(false)}>
            <div style={styles.modalContent} onClick={(e) => e.stopPropagation()}>
              <div style={styles.modalHeader}>
                <h3 style={styles.modalTitle}>Add New User</h3>
                <button onClick={() => setShowAddModal(false)} style={styles.closeBtn}>
                  <X size={20} />
                </button>
              </div>

              <div style={styles.modalBody}>
                <div style={styles.inputGroup}>
                  <label style={styles.label}>Email Address</label>
                  <div style={styles.inputWrapper}>
                    <Mail size={20} color="#64748b" style={styles.inputIcon} />
                    <input
                      type="email"
                      value={newUser.email}
                      onChange={(e) => setNewUser({...newUser, email: e.target.value})}
                      placeholder="user@example.com"
                      style={styles.input}
                    />
                  </div>
                </div>

                <div style={styles.inputGroup}>
                  <label style={styles.label}>Password</label>
                  <div style={styles.inputWrapper}>
                    <Lock size={20} color="#64748b" style={styles.inputIcon} />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={newUser.password}
                      onChange={(e) => setNewUser({...newUser, password: e.target.value})}
                      placeholder="Enter password"
                      style={styles.input}
                    />
                    <button onClick={() => setShowPassword(!showPassword)} style={styles.eyeButton}>
                      {showPassword ? <EyeOff size={20} color="#64748b" /> : <Eye size={20} color="#64748b" />}
                    </button>
                  </div>
                </div>

                <div style={styles.inputGroup}>
                  <label style={styles.label}>Role</label>
                  <select 
                    value={newUser.role}
                    onChange={(e) => setNewUser({...newUser, role: e.target.value as 'admin' | 'user'})}
                    style={styles.select}
                  >
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>

              <div style={styles.modalFooter}>
                <button onClick={() => setShowAddModal(false)} style={styles.cancelBtn}>
                  Cancel
                </button>
                <button onClick={handleAddUser} style={styles.submitBtn}>
                  <UserPlus size={18} />
                  Create User
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Edit User Modal */}
        {showEditModal && editingUser && (
          <div style={styles.modalOverlay} onClick={() => setShowEditModal(false)}>
            <div style={styles.modalContent} onClick={(e) => e.stopPropagation()}>
              <div style={styles.modalHeader}>
                <h3 style={styles.modalTitle}>Edit User</h3>
                <button onClick={() => setShowEditModal(false)} style={styles.closeBtn}>
                  <X size={20} />
                </button>
              </div>

              <div style={styles.modalBody}>
                <div style={styles.inputGroup}>
                  <label style={styles.label}>Email (Encrypted)</label>
                  <input
                    type="text"
                    value={editingUser.email}
                    onChange={(e) => setEditingUser({...editingUser, email: e.target.value})}
                    style={styles.input}
                  />
                  <p style={styles.hint}>Decrypted: {Encryptor.decrypt(editingUser.email)}</p>
                </div>

                <div style={styles.inputGroup}>
                  <label style={styles.label}>Role</label>
                  <select 
                    value={editingUser.role}
                    onChange={(e) => setEditingUser({...editingUser, role: e.target.value as 'admin' | 'user'})}
                    style={styles.select}
                  >
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>

              <div style={styles.modalFooter}>
                <button onClick={() => setShowEditModal(false)} style={styles.cancelBtn}>
                  Cancel
                </button>
                <button onClick={handleUpdateUser} style={styles.submitBtn}>
                  Update User
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', backgroundColor: '#0f172a', padding: '24px', fontFamily: 'system-ui, sans-serif' },
  container: { maxWidth: '1400px', margin: '0 auto' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' },
  headerLeft: { display: 'flex', alignItems: 'center', gap: '16px' },
  headerRight: { display: 'flex', gap: '12px' },
  title: { fontSize: '28px', fontWeight: 'bold', color: '#f1f5f9', margin: 0 },
  subtitle: { color: '#94a3b8', fontSize: '14px', margin: '4px 0 0 0' },
  toggleBtn: { display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 16px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#e2e8f0', cursor: 'pointer', fontSize: '14px' },
  statsGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '24px' },
  statCard: { display: 'flex', alignItems: 'center', gap: '16px', padding: '20px', background: '#1e293b', borderRadius: '12px', border: '1px solid #334155' },
  statValue: { fontSize: '24px', fontWeight: 'bold', color: '#f1f5f9' },
  statLabel: { fontSize: '13px', color: '#94a3b8' },
  addButton: { display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 20px', background: '#14b8a6', border: 'none', borderRadius: '8px', color: '#0f172a', cursor: 'pointer', fontSize: '15px', fontWeight: '600', marginBottom: '24px' },
  tableWrapper: { backgroundColor: '#1e293b', borderRadius: '12px', overflow: 'hidden', border: '1px solid #334155' },
  table: { width: '100%', borderCollapse: 'collapse' },
  theadTr: { backgroundColor: '#0f172a' },
  th: { padding: '16px', textAlign: 'left', color: '#94a3b8', fontWeight: '600', fontSize: '12px', textTransform: 'uppercase' },
  tbodyTr: { borderTop: '1px solid #334155' },
  td: { padding: '16px', color: '#e2e8f0', fontSize: '14px' },
  tdPassword: { padding: '16px', color: '#4ade80', fontSize: '13px', fontFamily: 'monospace' },
  tdActions: { padding: '16px', display: 'flex', gap: '8px' },
  adminBadge: { padding: '4px 12px', background: '#f59e0b', color: '#78350f', borderRadius: '12px', fontSize: '12px', fontWeight: '600' },
  userBadge: { padding: '4px 12px', background: '#3b82f6', color: '#eff6ff', borderRadius: '12px', fontSize: '12px', fontWeight: '600' },
  activeStatus: { padding: '4px 12px', background: '#4ade80', color: '#14532d', borderRadius: '12px', fontSize: '12px', fontWeight: '600', border: 'none', cursor: 'pointer' },
  inactiveStatus: { padding: '4px 12px', background: '#64748b', color: '#f1f5f9', borderRadius: '12px', fontSize: '12px', fontWeight: '600', border: 'none', cursor: 'pointer' },
  editBtn: { padding: '8px', background: '#3b82f6', border: 'none', borderRadius: '6px', color: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center' },
  deleteBtn: { padding: '8px', background: '#ef4444', border: 'none', borderRadius: '6px', color: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center' },
  modalOverlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0, 0, 0, 0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
  modalContent: { backgroundColor: '#1e293b', borderRadius: '12px', width: '90%', maxWidth: '500px', border: '1px solid #334155' },
  modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px', borderBottom: '1px solid #334155' },
  modalTitle: { margin: 0, fontSize: '18px', color: '#f1f5f9', fontWeight: '600' },
  closeBtn: { background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px', display: 'flex' },
  modalBody: { padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' },
  inputGroup: { display: 'flex', flexDirection: 'column', gap: '8px' },
  label: { color: '#e2e8f0', fontSize: '14px', fontWeight: '500' },
  inputWrapper: { position: 'relative', display: 'flex', alignItems: 'center' },
  inputIcon: { position: 'absolute', left: '14px', pointerEvents: 'none' },
  input: { width: '100%', padding: '12px 12px 12px 44px', backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: '8px', color: '#f1f5f9', fontSize: '15px', outline: 'none', boxSizing: 'border-box' },
  eyeButton: { position: 'absolute', right: '12px', background: 'none', border: 'none', cursor: 'pointer', padding: '4px', display: 'flex' },
  select: { width: '100%', padding: '12px', backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: '8px', color: '#f1f5f9', fontSize: '15px', outline: 'none' },
  hint: { fontSize: '12px', color: '#64748b', margin: '4px 0 0 0', fontStyle: 'italic' },
  modalFooter: { display: 'flex', gap: '12px', padding: '20px', borderTop: '1px solid #334155' },
  cancelBtn: { flex: 1, padding: '12px', background: '#334155', border: 'none', borderRadius: '8px', color: '#e2e8f0', cursor: 'pointer', fontSize: '14px', fontWeight: '500' },
  submitBtn: { flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '12px', background: '#14b8a6', border: 'none', borderRadius: '8px', color: '#0f172a', cursor: 'pointer', fontSize: '14px', fontWeight: '600' },
  successMessage: { display: 'flex', alignItems: 'center', gap: '8px', padding: '12px', backgroundColor: 'rgba(74, 222, 128, 0.1)', border: '1px solid #4ade80', borderRadius: '8px', color: '#4ade80', fontSize: '14px', marginBottom: '20px' },
  errorMessage: { display: 'flex', alignItems: 'center', gap: '8px', padding: '12px', backgroundColor: 'rgba(248, 113, 113, 0.1)', border: '1px solid #f87171', borderRadius: '8px', color: '#f87171', fontSize: '14px', marginBottom: '20px' },
  closeMessageBtn: { marginLeft: 'auto', background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: '4px', display: 'flex' }
};