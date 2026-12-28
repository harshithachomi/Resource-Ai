import React, { useCallback, useEffect, useState } from 'react';
import { ClipboardList, RefreshCw } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import NoticeBanner from '../components/NoticeBanner';
import StatusBadge from '../components/StatusBadge';

export default function ActivityLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterText, setFilterText] = useState('');
  const [error, setError] = useState('');

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/users/activity-logs');
      setLogs(res.data.logs || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const filtered = logs.filter((l) => {
    if (!filterText.trim()) return true;
    const q = filterText.toLowerCase();
    return (
      String(l.action || '').toLowerCase().includes(q) ||
      String(l.description || '').toLowerCase().includes(q) ||
      String(l.user_email || '').toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <div className="page-header">
        <div className="page-title-wrap">
          <ClipboardList size={26} style={{ color: 'var(--primary)' }} />
          <div>
            <h1 className="page-title">Activity Logs</h1>
            <p className="page-subtitle">System audit trail from resourcetwin_db.activity_logs</p>
          </div>
        </div>
        <button type="button" className="btn btn-secondary" onClick={fetchLogs} disabled={loading}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {error && <NoticeBanner variant="error" title="Audit Log Error" message={error} />}

      <div className="card control-bar" style={{ marginBottom: 18 }}>
        <div className="field-group" style={{ flex: 1 }}>
          <label className="field-label">Search Logs</label>
          <input
            className="input"
            placeholder="Filter by action, user email, or description..."
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
          />
        </div>
      </div>

      <div className="card">
        <h2 className="section-title">Recent Audit Events ({filtered.length})</h2>
        {loading ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-secondary)' }}>
            Loading activity logs...
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-secondary)' }}>
            No matching activity logs found.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                  <th style={{ padding: '10px 8px' }}>ID</th>
                  <th style={{ padding: '10px 8px' }}>Action</th>
                  <th style={{ padding: '10px 8px' }}>User</th>
                  <th style={{ padding: '10px 8px' }}>Description</th>
                  <th style={{ padding: '10px 8px' }}>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((log) => (
                  <tr key={log.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '10px 8px' }}>#{log.id}</td>
                    <td style={{ padding: '10px 8px' }}>
                      <StatusBadge label={log.action} tone="info" />
                    </td>
                    <td style={{ padding: '10px 8px' }}>{log.user_email || 'System'}</td>
                    <td style={{ padding: '10px 8px', color: 'var(--text-secondary)' }}>
                      {log.description || 'Not available'}
                    </td>
                    <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>
                      {log.created_at ? new Date(log.created_at).toLocaleString() : 'Not available'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
