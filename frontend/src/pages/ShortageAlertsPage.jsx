import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Plus, CheckCircle2 } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import NoticeBanner from '../components/NoticeBanner';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';

function formatField(val) {
  if (val === null || val === undefined || String(val).trim() === '') {
    return 'Not available';
  }
  return String(val);
}

export default function ShortageAlertsPage() {
  const { permissions } = useAuth();
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [resourceFilter, setResourceFilter] = useState('');
  const [regionFilter, setRegionFilter] = useState('');
  const [riskFilter, setRiskFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    resource_type: 'water',
    risk_level: 'medium',
    region: '',
    expected_date: '',
    alert_message: '',
  });
  const [error, setError] = useState('');

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (resourceFilter) params.resource_type = resourceFilter;
      if (regionFilter.trim()) params.region = regionFilter.trim();
      if (riskFilter) params.risk_level = riskFilter;
      if (statusFilter) params.status = statusFilter;
      const res = await api.get('/alerts', { params });
      setAlerts(res.data.alerts || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [resourceFilter, regionFilter, riskFilter, statusFilter]);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  const handleStatusChange = async (alertId, newStatus) => {
    try {
      const res = await api.patch(`/alerts/${alertId}/status`, { status: newStatus });
      fetchAlerts();
      if (selectedAlert?.id === alertId) {
        setSelectedAlert(res.data.alert || { ...selectedAlert, status: newStatus });
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleCreateAlert = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.region.trim() || !form.alert_message.trim()) {
      setError('Region and alert message are required.');
      return;
    }
    try {
      await api.post('/alerts', form);
      setCreateOpen(false);
      setForm({
        resource_type: 'water',
        risk_level: 'medium',
        region: '',
        expected_date: '',
        alert_message: '',
      });
      fetchAlerts();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title-wrap">
          <AlertTriangle size={26} style={{ color: 'var(--amber)' }} />
          <div>
            <h1 className="page-title">Shortage Alerts</h1>
            <p className="page-subtitle">Monitor and manage resource shortage risks from MySQL</p>
          </div>
        </div>
        {permissions.canManageAlerts && (
          <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            <Plus size={16} /> New Alert
          </button>
        )}
      </div>

      {error && <NoticeBanner variant="error" title="Alert Action Error" message={error} />}

      <div className="card control-bar">
        <div className="field-group">
          <label className="field-label">Resource</label>
          <select
            className="select"
            value={resourceFilter}
            onChange={(e) => setResourceFilter(e.target.value)}
          >
            <option value="">All Resources</option>
            <option value="water">Water</option>
            <option value="electricity">Electricity</option>
            <option value="food">Food</option>
          </select>
        </div>

        <div className="field-group">
          <label className="field-label">Region</label>
          <input
            className="input"
            placeholder="Filter by region..."
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
          />
        </div>

        <div className="field-group">
          <label className="field-label">Risk Level</label>
          <select className="select" value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)}>
            <option value="">All Risks</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>

        <div className="field-group">
          <label className="field-label">Status</label>
          <select
            className="select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="reviewed">Reviewed</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="card" style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 32 }}>
          Loading shortage alerts...
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {alerts.map((alert) => {
            const riskLower = String(alert.risk_level || '').toLowerCase();
            const statusLower = String(alert.status || '').toLowerCase();
            const borderAccent =
              riskLower === 'high'
                ? 'var(--danger)'
                : riskLower === 'medium'
                ? 'var(--amber)'
                : 'var(--primary)';
            return (
              <div
                key={alert.id}
                className="card"
                style={{
                  borderLeft: `4px solid ${borderAccent}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: 1, minWidth: 240 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, fontSize: 15, textTransform: 'capitalize' }}>
                      {formatField(alert.resource_type)} Alert — {formatField(alert.region)}
                    </span>
                    <StatusBadge label={formatField(alert.risk_level)} />
                    <StatusBadge label={formatField(alert.status)} />
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
                    Region: {formatField(alert.region)} • Expected Date: {formatField(alert.expected_date)}
                  </div>
                  <p style={{ margin: '6px 0 0', fontSize: 13 }}>{formatField(alert.alert_message)}</p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setSelectedAlert(alert)}
                  >
                    View
                  </button>
                  {permissions.canManageAlerts && statusLower === 'active' && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => handleStatusChange(alert.id, 'reviewed')}
                    >
                      <CheckCircle2 size={15} /> Mark Reviewed
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {alerts.length === 0 && (
            <div className="card" style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 32 }}>
              No shortage alerts match the selected filters.
            </div>
          )}
        </div>
      )}

      <Modal
        open={Boolean(selectedAlert)}
        title={
          selectedAlert
            ? `${formatField(selectedAlert.resource_type).toUpperCase()} Alert — ${formatField(selectedAlert.region)}`
            : 'Alert Details'
        }
        onClose={() => setSelectedAlert(null)}
      >
        {selectedAlert && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <StatusBadge label={`Risk: ${formatField(selectedAlert.risk_level)}`} tone={selectedAlert.risk_level} />
              <StatusBadge label={`Status: ${formatField(selectedAlert.status)}`} tone={selectedAlert.status} />
              <StatusBadge label={formatField(selectedAlert.resource_type).toUpperCase()} tone="info" />
            </div>
            <div>
              <strong>Resource Type:</strong> {formatField(selectedAlert.resource_type)}
            </div>
            <div>
              <strong>Affected Region:</strong> {formatField(selectedAlert.region)}
            </div>
            <div>
              <strong>Expected Date:</strong> {formatField(selectedAlert.expected_date)}
            </div>
            <div>
              <strong>Prediction Reference ID:</strong>{' '}
              {selectedAlert.prediction_id != null ? `#${selectedAlert.prediction_id}` : 'Not available'}
            </div>
            <div>
              <strong>Alert Message:</strong>
              <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)' }}>
                {formatField(selectedAlert.alert_message)}
              </p>
            </div>
            <div>
              <strong>Created At:</strong>{' '}
              {selectedAlert.created_at
                ? new Date(selectedAlert.created_at).toLocaleString()
                : 'Not available'}
            </div>
            {permissions.canManageAlerts && (
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 8 }}>
                {String(selectedAlert.status).toLowerCase() !== 'reviewed' && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => handleStatusChange(selectedAlert.id, 'reviewed')}
                  >
                    Mark Reviewed
                  </button>
                )}
                {String(selectedAlert.status).toLowerCase() !== 'resolved' && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleStatusChange(selectedAlert.id, 'resolved')}
                  >
                    Mark Resolved
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal open={createOpen} title="Create Shortage Alert" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreateAlert} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="grid-2">
            <div className="field-group">
              <label className="field-label">Resource</label>
              <select
                className="select"
                value={form.resource_type}
                onChange={(e) => setForm({ ...form, resource_type: e.target.value })}
              >
                <option value="water">Water</option>
                <option value="electricity">Electricity</option>
                <option value="food">Food</option>
              </select>
            </div>
            <div className="field-group">
              <label className="field-label">Risk Level</label>
              <select
                className="select"
                value={form.risk_level}
                onChange={(e) => setForm({ ...form, risk_level: e.target.value })}
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>

          <div className="grid-2">
            <div className="field-group">
              <label className="field-label">Region</label>
              <input
                className="input"
                placeholder="e.g., Karnataka"
                value={form.region}
                onChange={(e) => setForm({ ...form, region: e.target.value })}
              />
            </div>
            <div className="field-group">
              <label className="field-label">Expected Date</label>
              <input
                type="date"
                className="input"
                value={form.expected_date}
                onChange={(e) => setForm({ ...form, expected_date: e.target.value })}
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label">Alert Message</label>
            <textarea
              className="input"
              rows={3}
              placeholder="Describe the shortage threshold or operational risk..."
              value={form.alert_message}
              onChange={(e) => setForm({ ...form, alert_message: e.target.value })}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save Alert
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
