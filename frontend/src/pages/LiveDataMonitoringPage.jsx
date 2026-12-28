import React, { useCallback, useEffect, useState } from 'react';
import { Radio, RefreshCw, MapPin, Activity, AlertTriangle, CheckCircle2 } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import NoticeBanner from '../components/NoticeBanner';
import StatusBadge from '../components/StatusBadge';

// Stylized India state grid layout (approximate geographic positions, real backend data only)
const INDIA_TILE_LAYOUT = [
  ['Jammu and Kashmir', 2, 0],
  ['Himachal Pradesh', 2, 1],
  ['Punjab', 1, 1],
  ['Uttarakhand', 3, 1],
  ['Haryana', 1, 2],
  ['Delhi', 2, 2],
  ['Uttar Pradesh', 3, 2],
  ['Bihar', 4, 2],
  ['Sikkim', 5, 2],
  ['Assam', 6, 2],
  ['Arunachal Pradesh', 7, 1],
  ['Rajasthan', 0, 3],
  ['Madhya Pradesh', 2, 3],
  ['Jharkhand', 4, 3],
  ['West Bengal', 5, 3],
  ['Meghalaya', 6, 3],
  ['Nagaland', 7, 2],
  ['Gujarat', 0, 4],
  ['Chhattisgarh', 3, 4],
  ['Odisha', 4, 4],
  ['Manipur', 7, 3],
  ['Tripura', 6, 4],
  ['Mizoram', 7, 4],
  ['Maharashtra', 1, 5],
  ['Telangana', 2, 5],
  ['Andhra Pradesh', 3, 5],
  ['Goa', 0, 6],
  ['Karnataka', 1, 6],
  ['Kerala', 1, 7],
  ['Tamil Nadu', 2, 7],
];

const shortCode = (name) => {
  const words = name.split(' ');
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
};

const normState = (s) => (s || '').trim().toLowerCase().replace('&', 'and').replace(/\s+/g, ' ');

export default function LiveDataMonitoringPage() {
  const { permissions } = useAuth();
  const [sources, setSources] = useState([]);
  const [logs, setLogs] = useState([]);
  const [honestyNote, setHonestyNote] = useState('');
  const [mapStates, setMapStates] = useState([]);
  const [selectedState, setSelectedState] = useState(null);
  const [anomalies, setAnomalies] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const [sRes, mRes, aRes] = await Promise.all([
        api.get('/live-data/sources'),
        api.get('/live-data/india-map'),
        api.get('/anomalies'),
      ]);
      setSources(sRes.data.sources || []);
      setLogs(sRes.data.logs || []);
      setHonestyNote(sRes.data.honesty_note || '');
      const stList = mRes.data.states || [];
      setMapStates(stList);
      if (stList.length && !selectedState) {
        const ka = stList.find((x) => normState(x.state) === 'karnataka') || stList[0];
        setSelectedState(ka);
      }
      setAnomalies(aRes.data.anomalies || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }, [selectedState]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRefreshSources = async (sourceId = null) => {
    setRefreshing(true);
    setMsg('');
    setError('');
    try {
      const res = await api.post('/live-data/refresh', sourceId ? { source_id: sourceId } : {});
      setMsg(`Validated ${res.data.checked_count} dataset source(s) and updated logs.`);
      await loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setRefreshing(false);
    }
  };

  const handleScanAnomalies = async () => {
    setScanning(true);
    setMsg('');
    setError('');
    try {
      const res = await api.post('/anomalies/scan', { z_threshold: 2.5 });
      setAnomalies(res.data.anomalies || []);
      setMsg(`Anomaly scan completed: ${res.data.count} statistically unusual observation(s) recorded.`);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setScanning(false);
    }
  };

  const findStateData = (tileName) => {
    const key = normState(tileName);
    return mapStates.find((s) => normState(s.state) === key) || null;
  };

  const tileColor = (entry) => {
    if (!entry) return 'var(--bg-input)';
    if (entry.risk_level === 'CRITICAL') return '#EF4444';
    if (entry.risk_level === 'WARNING') return '#F97316';
    if (entry.risk_level === 'SAFE') return '#10B981';
    return 'var(--bg-input)';
  };

  const statusTone = (status) => {
    if (status === 'live' || status === 'recently_updated') return 'Loaded';
    if (status === 'update_failed') return 'High';
    return 'Warning';
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title-wrap">
          <Radio size={26} style={{ color: 'var(--cyan)' }} />
          <div>
            <h1 className="page-title">Live Data Monitoring &amp; India Resource Map</h1>
            <p className="page-subtitle">
              Official dataset catalog, integrity monitoring, interactive state-wise map &amp; statistical anomaly detection
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleScanAnomalies}
            disabled={scanning || !permissions.canPredict}
          >
            <Activity size={15} /> {scanning ? 'Scanning...' : 'Run Anomaly Scan'}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => handleRefreshSources(null)}
            disabled={refreshing || !permissions.canPredict}
          >
            <RefreshCw size={15} /> {refreshing ? 'Validating...' : 'Validate All Sources'}
          </button>
        </div>
      </div>

      {honestyNote && (
        <NoticeBanner variant="info" title="Transparent Data Freshness Status" message={honestyNote} />
      )}
      {error && <NoticeBanner variant="error" title="Monitoring Error" message={error} />}
      {msg && (
        <div className="notice-banner" style={{ borderColor: 'var(--green)', background: 'rgba(16,185,129,0.1)', display: 'flex', gap: 8, alignItems: 'center' }}>
          <CheckCircle2 size={16} style={{ color: 'var(--green)' }} />
          <span>{msg}</span>
        </div>
      )}

      {/* Interactive India Resource Map (Phase 10) */}
      <div className="grid-dashboard-main" style={{ marginBottom: 18 }}>
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
            <h2 className="section-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <MapPin size={18} style={{ color: 'var(--primary)' }} /> Interactive India State Resource Map
            </h2>
            <div style={{ display: 'flex', gap: 10, fontSize: 11.5 }}>
              <span><span className="danger-dot" style={{ background: '#10B981', marginRight: 4 }} />SAFE</span>
              <span><span className="danger-dot" style={{ background: '#F97316', marginRight: 4 }} />WARNING</span>
              <span><span className="danger-dot" style={{ background: '#EF4444', marginRight: 4 }} />CRITICAL</span>
            </div>
          </div>

          <div style={{ width: '100%', overflowX: 'auto' }}>
            <svg viewBox="0 0 540 460" style={{ width: '100%', maxWidth: 640, display: 'block', margin: '0 auto' }} role="img" aria-label="Interactive India state resource risk map">
              {INDIA_TILE_LAYOUT.map(([stateName, col, row]) => {
                const entry = findStateData(stateName);
                const isSelected = selectedState && normState(selectedState.state) === normState(stateName);
                const x = col * 62 + 22;
                const y = row * 52 + 16;
                const fill = tileColor(entry);
                const hasData = Boolean(entry && entry.risk_level !== 'no_data');
                return (
                  <g
                    key={stateName}
                    className="india-state-tile"
                    onClick={() => setSelectedState(entry || { state: stateName, risk_level: 'no_data' })}
                  >
                    <rect
                      x={x}
                      y={y}
                      width={54}
                      height={44}
                      rx={8}
                      fill={fill}
                      fillOpacity={hasData ? 0.85 : 0.45}
                      stroke={isSelected ? '#FFFFFF' : 'var(--border)'}
                      strokeWidth={isSelected ? 3 : 1}
                    />
                    <text
                      x={x + 27}
                      y={y + 20}
                      textAnchor="middle"
                      fontSize={12}
                      fontWeight={700}
                      fill={hasData ? '#FFFFFF' : 'var(--text-primary)'}
                    >
                      {shortCode(stateName)}
                    </text>
                    <text
                      x={x + 27}
                      y={y + 34}
                      textAnchor="middle"
                      fontSize={9}
                      fill={hasData ? 'rgba(255,255,255,0.92)' : 'var(--text-secondary)'}
                    >
                      {entry?.water_storage_percent != null ? `${Math.round(entry.water_storage_percent)}%` : '--'}
                    </text>
                    <title>{stateName}: {entry ? `${entry.risk_level} (Alerts: ${entry.active_alerts})` : 'No state dataset record'}</title>
                  </g>
                );
              })}
            </svg>
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 8 }}>
            Click any state tile to inspect real Water storage, Electricity generation/demand, Food production, active alerts &amp; cost estimates.
          </div>
        </div>

        <div className="card">
          <h2 className="section-title">
            {selectedState ? selectedState.state : 'Select a State'}
          </h2>
          {selectedState ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
              <div>
                <StatusBadge
                  label={selectedState.risk_level === 'no_data' ? 'No State Data' : selectedState.risk_level}
                  tone={selectedState.risk_level === 'CRITICAL' ? 'High' : selectedState.risk_level === 'WARNING' ? 'Warning' : 'Loaded'}
                />
              </div>
              <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-input)', border: '1px solid var(--border)' }}>
                <div className="field-label">Water Storage &amp; Demand</div>
                <div>Storage: <strong>{selectedState.water_storage_percent != null ? `${selectedState.water_storage_percent}% (${selectedState.water_year || ''})` : 'Not available'}</strong></div>
                <div>Est. Demand: <strong>{selectedState.water_demand_mld != null ? `${Number(selectedState.water_demand_mld).toLocaleString()} MLD` : 'Not available'}</strong></div>
              </div>
              <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-input)', border: '1px solid var(--border)' }}>
                <div className="field-label">Electricity Generation vs Demand</div>
                <div>Generation: <strong>{selectedState.electricity_generation_gwh != null ? `${Number(selectedState.electricity_generation_gwh).toLocaleString()} GWh` : 'Not available'}</strong></div>
                <div>Est. Demand: <strong>{selectedState.electricity_estimated_demand_gwh != null ? `${Number(selectedState.electricity_estimated_demand_gwh).toLocaleString()} GWh` : 'Not available'}</strong></div>
                <div>Status: <strong>{selectedState.electricity_status || 'Not available'}</strong></div>
              </div>
              <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-input)', border: '1px solid var(--border)' }}>
                <div className="field-label">Food Production &amp; Costs</div>
                <div>Avg Crop Prod: <strong>{selectedState.food_avg_production_tonnes != null ? `${Number(selectedState.food_avg_production_tonnes).toLocaleString()} Tonnes (${selectedState.food_year || ''})` : 'Not available'}</strong></div>
                <div>Est. Costs Saved: <strong>{selectedState.estimated_cost_inr != null ? `INR ${Number(selectedState.estimated_cost_inr).toLocaleString()}` : 'None saved'}</strong></div>
                <div>Active Alerts: <strong>{selectedState.active_alerts ?? 0}</strong></div>
              </div>
            </div>
          ) : (
            <div style={{ color: 'var(--text-secondary)' }}>Click any state tile on the map.</div>
          )}
        </div>
      </div>

      {/* Dataset Sources Table */}
      <div className="card" style={{ marginBottom: 18 }}>
        <h2 className="section-title">Official Dataset Sources ({sources.length})</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Source Name</th>
                <th>Resource</th>
                <th>Organization</th>
                <th>Mode</th>
                <th>Rows</th>
                <th>Status</th>
                <th>Last Validated</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((s) => (
                <tr key={s.id}>
                  <td style={{ fontWeight: 600 }}>
                    {s.source_name}
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', fontWeight: 400 }}>{s.coverage}</div>
                  </td>
                  <td style={{ textTransform: 'capitalize' }}>{s.resource_type}</td>
                  <td style={{ fontSize: 12 }}>{s.organization}</td>
                  <td><span className="badge badge-neutral">{s.ingestion_mode}</span></td>
                  <td>{Number(s.record_count || 0).toLocaleString()}</td>
                  <td><StatusBadge label={s.status.replace('_', ' ')} tone={statusTone(s.status)} /></td>
                  <td style={{ fontSize: 12 }}>{s.last_updated_at ? new Date(s.last_updated_at).toLocaleString() : 'Never'}</td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                      onClick={() => handleRefreshSources(s.id)}
                      disabled={refreshing || !permissions.canPredict}
                    >
                      Check
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Anomaly Detection Table (Phase 11) */}
      <div className="card" style={{ marginBottom: 18 }}>
        <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <AlertTriangle size={18} style={{ color: 'var(--warning)' }} /> Statistical Anomaly Detection ({anomalies.length})
        </h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Resource</th>
                <th>Region / Entity</th>
                <th>Detected Value</th>
                <th>Historical Mean</th>
                <th>Z-Score</th>
                <th>Severity</th>
                <th>Date</th>
                <th>Explanation</th>
              </tr>
            </thead>
            <tbody>
              {anomalies.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 20 }}>
                    No statistical anomalies detected yet. Click &quot;Run Anomaly Scan&quot;.
                  </td>
                </tr>
              ) : (
                anomalies.map((a) => (
                  <tr key={a.id}>
                    <td style={{ textTransform: 'capitalize', fontWeight: 600 }}>{a.resource_type}</td>
                    <td>{a.region} <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{a.entity_label}</div></td>
                    <td><strong>{Number(a.detected_value).toLocaleString()} {a.unit}</strong></td>
                    <td>{Number(a.baseline_mean).toLocaleString()} {a.unit}</td>
                    <td>{a.z_score}</td>
                    <td><StatusBadge label={a.severity} tone={a.severity === 'CRITICAL' ? 'High' : 'Warning'} /></td>
                    <td style={{ fontSize: 12 }}>{a.detection_date || 'N/A'}</td>
                    <td style={{ fontSize: 12, color: 'var(--text-secondary)', maxWidth: 280 }}>{a.explanation}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Update Logs */}
      {logs.length > 0 && (
        <div className="card">
          <h2 className="section-title">Recent Validation &amp; Update Logs</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Source</th>
                  <th>Status</th>
                  <th>Checked</th>
                  <th>Missing</th>
                  <th>Duplicates</th>
                  <th>Message</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {logs.slice(0, 12).map((l) => (
                  <tr key={l.id}>
                    <td style={{ fontWeight: 600 }}>{l.source_name}</td>
                    <td><StatusBadge label={l.status} tone={l.status === 'success' ? 'Loaded' : 'High'} /></td>
                    <td>{Number(l.records_checked || 0).toLocaleString()}</td>
                    <td>{Number(l.missing_values_found || 0).toLocaleString()}</td>
                    <td>{Number(l.duplicates_found || 0).toLocaleString()}</td>
                    <td style={{ fontSize: 12 }}>{l.message}</td>
                    <td style={{ fontSize: 12 }}>{l.created_at ? new Date(l.created_at).toLocaleString() : 'N/A'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
