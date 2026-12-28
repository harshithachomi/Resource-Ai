import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, Check } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import NoticeBanner from '../components/NoticeBanner';
import StatusBadge from '../components/StatusBadge';

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [category, setCategory] = useState('');
  const [severity, setSeverity] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [error, setError] = useState('');

  const loadNotifications = useCallback(async () => {
    setError('');
    try {
      const res = await api.get('/notifications', {
        params: {
          category: category || undefined,
          severity: severity || undefined,
          unread_only: unreadOnly || undefined,
        },
      });
      setNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unread_count || 0);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }, [category, severity, unreadOnly]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      loadNotifications();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const markAllRead = async () => {
    try {
      await api.post('/notifications/read-all');
      loadNotifications();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const sevTone = (sev) => {
    if (sev === 'CRITICAL') return 'High';
    if (sev === 'WARNING') return 'Warning';
    if (sev === 'SAFE') return 'Loaded';
    return 'info';
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title-wrap">
          <Bell size={26} style={{ color: 'var(--primary)' }} />
          <div>
            <h1 className="page-title">Notifications Center</h1>
            <p className="page-subtitle">
              Centralized alerts for shortages, danger threshold crossings, anomalies, predictions &amp; dataset refreshes ({unreadCount} unread)
            </p>
          </div>
        </div>
        <button type="button" className="btn btn-primary" onClick={markAllRead} disabled={unreadCount === 0}>
          <CheckCheck size={15} /> Mark All Read
        </button>
      </div>

      {error && <NoticeBanner variant="error" title="Notifications Error" message={error} />}

      <div className="card control-bar" style={{ marginBottom: 18 }}>
        <div className="field-group">
          <label className="field-label">Category</label>
          <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All Categories</option>
            <option value="danger">Danger Thresholds</option>
            <option value="shortage">Shortages</option>
            <option value="anomaly">Anomalies</option>
            <option value="prediction">Predictions</option>
            <option value="dataset">Dataset Updates</option>
            <option value="system">System</option>
          </select>
        </div>
        <div className="field-group">
          <label className="field-label">Severity</label>
          <select className="select" value={severity} onChange={(e) => setSeverity(e.target.value)}>
            <option value="">All Severities</option>
            <option value="CRITICAL">CRITICAL</option>
            <option value="WARNING">WARNING</option>
            <option value="INFO">INFO</option>
            <option value="SAFE">SAFE</option>
          </select>
        </div>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, height: 38, cursor: 'pointer', fontSize: 13 }}>
          <input type="checkbox" checked={unreadOnly} onChange={(e) => setUnreadOnly(e.target.checked)} />
          Unread only
        </label>
      </div>

      <div className="card">
        {notifications.length === 0 ? (
          <div style={{ padding: 36, textAlign: 'center', color: 'var(--text-secondary)' }}>
            No notifications match your filters.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {notifications.map((n) => (
              <div
                key={n.id}
                style={{
                  padding: '12px 14px',
                  borderRadius: 10,
                  border: `1px solid ${n.is_read ? 'var(--border)' : 'var(--primary)'}`,
                  background: n.is_read ? 'transparent' : 'var(--bg-badge-subtle)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: 1, minWidth: 240 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                    <StatusBadge label={n.severity} tone={sevTone(n.severity)} />
                    <span className="badge badge-neutral" style={{ textTransform: 'capitalize' }}>{n.category}</span>
                    {n.resource_type && <span className="badge badge-info" style={{ textTransform: 'capitalize' }}>{n.resource_type}</span>}
                    {n.region && <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{n.region}</span>}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{n.title}</div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>{n.message}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                    {n.created_at ? new Date(n.created_at).toLocaleString() : ''}
                  </div>
                </div>
                {!n.is_read && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ height: 32, padding: '0 10px', fontSize: 12 }}
                    onClick={() => markRead(n.id)}
                  >
                    <Check size={14} /> Mark Read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
