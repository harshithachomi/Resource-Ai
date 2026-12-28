import React, { useCallback, useEffect, useState } from 'react';
import { Users, Plus, Trash2, RefreshCw } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import NoticeBanner from '../components/NoticeBanner';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';

export default function UserManagementPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'analyst' });

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/users');
      setUsers(res.data.users || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/users', form);
      setCreateOpen(false);
      setForm({ name: '', email: '', password: '', role: 'analyst' });
      fetchUsers();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleToggleStatus = async (u) => {
    setError('');
    const nextStatus = u.account_status === 'active' ? 'inactive' : 'active';
    try {
      await api.patch(`/users/${u.id}`, { account_status: nextStatus });
      fetchUsers();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleRoleChange = async (u, nextRole) => {
    setError('');
    try {
      await api.patch(`/users/${u.id}`, { role: nextRole });
      fetchUsers();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleDelete = async (u) => {
    setError('');
    try {
      await api.delete(`/users/${u.id}`);
      fetchUsers();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title-wrap">
          <Users size={26} style={{ color: 'var(--primary)' }} />
          <div>
            <h1 className="page-title">User Management</h1>
            <p className="page-subtitle">Manage ResourceTwin accounts, roles, and access status</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-secondary" onClick={fetchUsers} disabled={loading}>
            <RefreshCw size={15} /> Refresh
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            <Plus size={16} /> Add User
          </button>
        </div>
      </div>

      {error && <NoticeBanner variant="error" title="User Management Error" message={error} />}

      <div className="card">
        <h2 className="section-title">System Users ({users.length})</h2>
        {loading ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-secondary)' }}>
            Loading users...
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                  <th style={{ padding: '10px 8px' }}>Name</th>
                  <th style={{ padding: '10px 8px' }}>Email</th>
                  <th style={{ padding: '10px 8px' }}>Role</th>
                  <th style={{ padding: '10px 8px' }}>Status</th>
                  <th style={{ padding: '10px 8px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '10px 8px', fontWeight: 600 }}>{u.name || u.full_name}</td>
                    <td style={{ padding: '10px 8px' }}>{u.email}</td>
                    <td style={{ padding: '10px 8px' }}>
                      <select
                        className="select"
                        style={{ height: 32, fontSize: 12.5 }}
                        value={u.role}
                        onChange={(e) => handleRoleChange(u, e.target.value)}
                      >
                        <option value="admin">admin</option>
                        <option value="analyst">analyst</option>
                        <option value="authority">authority</option>
                        <option value="citizen">citizen</option>
                      </select>
                    </td>
                    <td style={{ padding: '10px 8px' }}>
                      <StatusBadge label={u.account_status || 'active'} />
                    </td>
                    <td style={{ padding: '10px 8px', display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ padding: '5px 10px', fontSize: 12 }}
                        onClick={() => handleToggleStatus(u)}
                      >
                        {u.account_status === 'active' ? 'Deactivate' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ padding: '5px 10px', fontSize: 12, color: 'var(--danger)' }}
                        onClick={() => handleDelete(u)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={createOpen} title="Create New User" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="field-group">
            <label className="field-label">Full Name</label>
            <input
              className="input"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>
          <div className="field-group">
            <label className="field-label">Email</label>
            <input
              type="email"
              className="input"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>
          <div className="grid-2">
            <div className="field-group">
              <label className="field-label">Password</label>
              <input
                type="password"
                className="input"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                minLength={6}
                required
              />
            </div>
            <div className="field-group">
              <label className="field-label">Role</label>
              <select
                className="select"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                <option value="admin">Admin</option>
                <option value="analyst">Analyst</option>
                <option value="authority">Authority</option>
                <option value="citizen">Citizen</option>
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Create User
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
