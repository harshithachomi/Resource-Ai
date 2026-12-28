import React, { useCallback, useEffect, useState } from 'react';
import {
  Settings as SettingsIcon,
  Sun,
  Moon,
  Server,
  ShieldAlert,
  IndianRupee,
  Bot,
  Save,
  CheckCircle2,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import NoticeBanner from '../components/NoticeBanner';
import StatusBadge from '../components/StatusBadge';

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { user, permissions } = useAuth();

  const [health, setHealth] = useState(null);
  const [thresholds, setThresholds] = useState([]);
  const [tariffs, setTariffs] = useState([]);
  const [assistantStatus, setAssistantStatus] = useState(null);
  const [prefs, setPrefs] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('rt_preferences') || '{}');
    } catch {
      return {};
    }
  });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [hRes, tRes, trRes, aRes] = await Promise.all([
        api.get('/health'),
        api.get('/thresholds'),
        api.get('/cost/tariffs'),
        api.get('/assistant/status'),
      ]);
      setHealth(hRes.data);
      setThresholds(tRes.data.thresholds || []);
      setTariffs(trRes.data.tariffs || []);
      setAssistantStatus(aRes.data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleThresholdField = (idx, field, value) => {
    setThresholds((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const handleSaveThreshold = async (row) => {
    setError('');
    setMsg('');
    try {
      await api.patch('/thresholds', {
        resource_type: row.resource_type,
        metric_key: row.metric_key,
        region: row.region,
        danger_threshold: Number(row.danger_threshold),
        warning_threshold: Number(row.warning_threshold),
        direction: row.direction,
        unit: row.unit,
      });
      setMsg(`Updated danger threshold for ${row.resource_type}.${row.metric_key}.`);
      loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleSavePreferences = () => {
    localStorage.setItem('rt_preferences', JSON.stringify(prefs));
    setMsg('Regional, unit, refresh & notification preferences saved.');
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title-wrap">
          <SettingsIcon size={26} style={{ color: 'var(--primary)' }} />
          <div>
            <h1 className="page-title">Settings</h1>
            <p className="page-subtitle">
              Theme, configurable danger thresholds, resource tariffs, AI assistant status &amp; system diagnostics
            </p>
          </div>
        </div>
      </div>

      {error && <NoticeBanner variant="error" title="Settings Error" message={error} />}
      {msg && (
        <div className="notice-banner" style={{ borderColor: 'var(--green)', background: 'rgba(16,185,129,0.1)', display: 'flex', gap: 8, alignItems: 'center' }}>
          <CheckCircle2 size={16} style={{ color: 'var(--green)' }} />
          <span>{msg}</span>
        </div>
      )}

      {/* Row 1: Theme + Diagnostics */}
      <div className="grid-2" style={{ marginBottom: 18 }}>
        <div className="card">
          <h2 className="section-title">Account &amp; Theme Preference</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
            <div><span className="field-label">Name:</span> <strong>{user?.full_name || user?.name}</strong></div>
            <div><span className="field-label">Email:</span> <strong>{user?.email}</strong></div>
            <div><span className="field-label">Role:</span> <StatusBadge label={user?.role} tone="info" /></div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              className={`btn ${theme === 'light' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setTheme('light')}
            >
              <Sun size={15} /> Light Theme
            </button>
            <button
              type="button"
              className={`btn ${theme === 'dark' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setTheme('dark')}
            >
              <Moon size={15} /> Dark Theme
            </button>
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Server size={18} style={{ color: 'var(--cyan)' }} />
            <h2 className="section-title" style={{ margin: 0 }}>MySQL &amp; ML Model Diagnostics</h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Database ({health?.database?.database_name || 'resourcetwin_db'})</span>
              <StatusBadge label={health?.database?.connected ? 'Connected' : 'Disconnected'} tone={health?.database?.connected ? 'Loaded' : 'Error'} />
            </div>
            {['water', 'electricity', 'food'].map((key) => {
              const m = health?.models?.[key];
              return (
                <div key={key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ textTransform: 'capitalize' }}>{key} ML Model ({m?.model_name || 'Unavailable'})</span>
                  <StatusBadge label={m?.model_ready ? 'Loaded' : 'Pending'} tone={m?.model_ready ? 'Loaded' : 'Warning'} />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 2: AI Assistant Status + Regional/Notification Preferences */}
      <div className="grid-2" style={{ marginBottom: 18 }}>
        <div className="card">
          <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Bot size={18} style={{ color: 'var(--primary)' }} /> Floating AI Assistant Status
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Mode</span>
              <StatusBadge label={assistantStatus?.api_key_configured ? 'LLM Connected' : 'Grounded SQL Engine'} tone="Loaded" />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Provider</span>
              <strong style={{ textTransform: 'uppercase' }}>{assistantStatus?.provider || 'grounded_data_engine'}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>API Key Configured</span>
              <strong>{assistantStatus?.api_key_configured ? 'Yes (hidden in backend .env)' : 'No (optional)'}</strong>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
              {assistantStatus?.note} API keys are never exposed to the browser.
            </div>
          </div>
        </div>

        <div className="card">
          <h2 className="section-title">Regional, Unit &amp; Notification Preferences</h2>
          <div className="grid-2" style={{ marginBottom: 10 }}>
            <div className="field-group">
              <label className="field-label">Default Region</label>
              <input
                className="input"
                value={prefs.defaultRegion || 'Karnataka'}
                onChange={(e) => setPrefs({ ...prefs, defaultRegion: e.target.value })}
              />
            </div>
            <div className="field-group">
              <label className="field-label">Water Display Unit</label>
              <select
                className="select"
                value={prefs.waterUnit || 'BCM'}
                onChange={(e) => setPrefs({ ...prefs, waterUnit: e.target.value })}
              >
                <option value="BCM">BCM (Billion Cubic Metres)</option>
                <option value="kL">kL (Kilolitres)</option>
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13, marginBottom: 12 }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <input
                type="checkbox"
                checked={prefs.alertCritical !== false}
                onChange={(e) => setPrefs({ ...prefs, alertCritical: e.target.checked })}
              />
              Critical danger alerts
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <input
                type="checkbox"
                checked={prefs.alertAnomaly !== false}
                onChange={(e) => setPrefs({ ...prefs, alertAnomaly: e.target.checked })}
              />
              Anomaly alerts
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <input
                type="checkbox"
                checked={Boolean(prefs.autoRefresh)}
                onChange={(e) => setPrefs({ ...prefs, autoRefresh: e.target.checked })}
              />
              Auto-refresh monitoring
            </label>
          </div>
          <button type="button" className="btn btn-primary" onClick={handleSavePreferences}>
            <Save size={14} /> Save Preferences
          </button>
        </div>
      </div>

      {/* Resource Danger Threshold Configuration (Phase 9A) */}
      <div className="card" style={{ marginBottom: 18 }}>
        <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <ShieldAlert size={18} style={{ color: '#EF4444' }} /> Resource Danger Thresholds (Powers Red Dashed Lines)
        </h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Resource</th>
                <th>Metric</th>
                <th>Region</th>
                <th>Direction</th>
                <th>Danger Threshold</th>
                <th>Warning Threshold</th>
                <th>Unit</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {thresholds.map((t, idx) => (
                <tr key={t.id || `${t.resource_type}-${t.metric_key}`}>
                  <td style={{ textTransform: 'capitalize', fontWeight: 600 }}>{t.resource_type}</td>
                  <td><code>{t.metric_key}</code></td>
                  <td>{t.region}</td>
                  <td><StatusBadge label={t.direction === 'below' ? 'Danger Below' : 'Danger Above'} tone={t.direction === 'below' ? 'info' : 'Warning'} /></td>
                  <td>
                    <input
                      type="number"
                      step="0.01"
                      className="input"
                      style={{ width: 110, height: 32 }}
                      value={t.danger_threshold}
                      onChange={(e) => handleThresholdField(idx, 'danger_threshold', e.target.value)}
                      disabled={!permissions.canPredict}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      step="0.01"
                      className="input"
                      style={{ width: 110, height: 32 }}
                      value={t.warning_threshold}
                      onChange={(e) => handleThresholdField(idx, 'warning_threshold', e.target.value)}
                      disabled={!permissions.canPredict}
                    />
                  </td>
                  <td>{t.unit}</td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                      onClick={() => handleSaveThreshold(t)}
                      disabled={!permissions.canPredict}
                    >
                      Save
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Configured Tariffs Summary */}
      <div className="card">
        <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <IndianRupee size={18} style={{ color: 'var(--cost)' }} /> Configured Resource Tariffs (Reference Rates)
        </h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Resource</th>
                <th>Region</th>
                <th>Category</th>
                <th>Rate (INR)</th>
                <th>Effective Date</th>
                <th>Source</th>
              </tr>
            </thead>
            <tbody>
              {tariffs.map((tr) => (
                <tr key={tr.id}>
                  <td style={{ textTransform: 'capitalize', fontWeight: 600 }}>{tr.resource_type}</td>
                  <td>{tr.region}</td>
                  <td>{tr.category}</td>
                  <td><strong>INR {tr.rate_per_unit}/{tr.unit}</strong></td>
                  <td>{tr.effective_date || 'N/A'}</td>
                  <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{tr.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 8 }}>
          To add or edit tariff schedules, open <strong>Resource Cost Prediction → Configure Tariffs</strong>.
        </div>
      </div>
    </div>
  );
}
