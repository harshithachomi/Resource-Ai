import React, { useCallback, useEffect, useState } from 'react';
import { Activity, Play, Eye, Trash2 } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  ReferenceArea,
} from 'recharts';
import api, { getApiErrorMessage } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import NoticeBanner from '../components/NoticeBanner';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import { DangerLegendBar } from '../components/DangerChartDecorations';

export default function SimulationPage() {
  const { chartColors } = useTheme();
  const { permissions } = useAuth();

  const [region, setRegion] = useState('Karnataka');
  const [scenarioName, setScenarioName] = useState('Drought & Peak Load Stress Test');
  const [waterDelta, setWaterDelta] = useState(-20);
  const [electricityDelta, setElectricityDelta] = useState(15);
  const [foodDelta, setFoodDelta] = useState(-10);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [detailSim, setDetailSim] = useState(null);
  const [error, setError] = useState('');

  const fetchHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await api.get('/simulation/history');
      setHistory(res.data.simulations || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleRun = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/simulation/run', {
        region,
        scenario_name: scenarioName,
        water_delta_percent: waterDelta,
        electricity_delta_percent: electricityDelta,
        food_delta_percent: foodDelta,
      });
      setResult(res.data.simulation);
      fetchHistory();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    setError('');
    try {
      await api.delete(`/simulation/${id}`);
      if (result?.id === id) setResult(null);
      if (detailSim?.id === id) setDetailSim(null);
      fetchHistory();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const valueChartData = (result?.cascading_impacts || [])
    .filter((item) => item.baseline != null && item.simulated != null)
    .map((item) => ({
      resource: item.resource,
      Baseline: item.baseline,
      Simulated: item.simulated,
    }));

  const impactPctChartData = (result?.cascading_impacts || []).map((item) => ({
    resource: item.resource,
    'Net Change (%)': item.net_change_percent,
  }));

  const canDelete = permissions.role === 'admin';

  return (
    <div>
      <div className="page-header">
        <div className="page-title-wrap">
          <Activity size={26} style={{ color: chartColors.cyan }} />
          <div>
            <h1 className="page-title">Scenario Simulation</h1>
            <p className="page-subtitle">Explore hypothetical cross-resource stress scenarios using real baselines</p>
          </div>
        </div>
        <StatusBadge label="Hypothetical Estimate Only" tone="Warning" />
      </div>

      <NoticeBanner
        variant="warning"
        title="Hypothetical Scenario Simulation — Not an Actual ML Forecast"
        message="Simulations estimate cross-resource sensitivity across Water, Electricity, and Food using real dataset baselines and configured dependency weights."
      />

      {error && <NoticeBanner variant="error" title="Simulation Error" message={error} />}

      <form onSubmit={handleRun} className="card" style={{ marginBottom: 18 }}>
        <div className="grid-2" style={{ marginBottom: 14 }}>
          <div className="field-group">
            <label className="field-label">Region</label>
            <select className="select" value={region} onChange={(e) => setRegion(e.target.value)}>
              <option value="Karnataka">Karnataka</option>
              <option value="Maharashtra">Maharashtra</option>
              <option value="Tamil Nadu">Tamil Nadu</option>
              <option value="Gujarat">Gujarat</option>
              <option value="Rajasthan">Rajasthan</option>
              <option value="Andhra Pradesh">Andhra Pradesh</option>
              <option value="Kerala">Kerala</option>
            </select>
          </div>
          <div className="field-group">
            <label className="field-label">Scenario Name</label>
            <input
              className="input"
              value={scenarioName}
              onChange={(e) => setScenarioName(e.target.value)}
            />
          </div>
        </div>

        <div className="grid-3" style={{ marginBottom: 16 }}>
          <div className="field-group">
            <label className="field-label">Water Availability Change ({waterDelta}%)</label>
            <input
              type="range"
              min="-50"
              max="30"
              step="5"
              value={waterDelta}
              onChange={(e) => setWaterDelta(Number(e.target.value))}
            />
          </div>
          <div className="field-group">
            <label className="field-label">
              Electricity Demand Change ({electricityDelta > 0 ? `+${electricityDelta}` : electricityDelta}%)
            </label>
            <input
              type="range"
              min="-30"
              max="50"
              step="5"
              value={electricityDelta}
              onChange={(e) => setElectricityDelta(Number(e.target.value))}
            />
          </div>
          <div className="field-group">
            <label className="field-label">Crop Production Change ({foodDelta}%)</label>
            <input
              type="range"
              min="-50"
              max="30"
              step="5"
              value={foodDelta}
              onChange={(e) => setFoodDelta(Number(e.target.value))}
            />
          </div>
        </div>

        <button type="submit" className="btn btn-primary" disabled={loading || !permissions.canSimulate}>
          <Play size={15} /> {loading ? 'Running Simulation...' : 'Run Simulation'}
        </button>
      </form>

      {result && (
        <>
          <div className="card" style={{ marginBottom: 18 }}>
            <h2 className="section-title">Scenario Summary — {result.scenario_name} ({result.region})</h2>
            <p style={{ margin: '0 0 12px', fontSize: 13.5, color: 'var(--text-secondary)' }}>
              {result.explanation}
            </p>
            <div className="grid-3">
              {(result.cascading_impacts || []).map((item) => (
                <div
                  key={item.resource}
                  style={{
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                    backgroundColor: 'var(--bg-input)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <span style={{ fontWeight: 700, fontSize: 13 }}>{item.resource}</span>
                    <StatusBadge label={item.risk_indicator || 'Low'} />
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    Original: <strong>{item.baseline != null ? `${Number(item.baseline).toLocaleString()} ${item.unit}` : 'Not available'}</strong>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    Simulated: <strong>{item.simulated != null ? `${Number(item.simulated).toLocaleString()} ${item.unit}` : 'Not available'}</strong>
                  </div>
                  <div style={{ fontSize: 12.5, marginTop: 4 }}>
                    Net Change: <strong>{item.net_change_percent > 0 ? '+' : ''}{item.net_change_percent}%</strong>
                  </div>
                  {item.danger_threshold != null && (
                    <div style={{ fontSize: 11.5, color: item.severity === 'CRITICAL' ? '#EF4444' : 'var(--text-secondary)', marginTop: 4 }}>
                      Danger Limit: <strong>{Number(item.danger_threshold).toLocaleString()} {item.unit}</strong> ({item.severity || 'SAFE'})
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="grid-2" style={{ marginBottom: 18 }}>
            <div className="card">
              <h2 className="section-title">Baseline vs Simulated Values (Danger Threshold Check)</h2>
              <div style={{ width: '100%', height: 260 }}>
                <ResponsiveContainer>
                  <BarChart data={valueChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                    <XAxis dataKey="resource" stroke={chartColors.axisText} fontSize={12} />
                    <YAxis stroke={chartColors.axisText} fontSize={12} />
                    <Tooltip />
                    <Legend />
                    {(() => {
                      const wItem = (result?.cascading_impacts || []).find((x) => x.resource === 'Water Storage');
                      if (wItem?.danger_threshold != null) {
                        return (
                          <ReferenceLine
                            y={wItem.danger_threshold}
                            stroke="#EF4444"
                            strokeDasharray="6 4"
                            strokeWidth={2}
                            label={{ value: 'WATER DANGER', position: 'insideTopRight', fill: '#EF4444', fontSize: 10, fontWeight: 700 }}
                          />
                        );
                      }
                      return null;
                    })()}
                    <Bar dataKey="Baseline" fill={chartColors.amber} />
                    <Bar dataKey="Simulated" fill={chartColors.blue} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <DangerLegendBar historicalLabel="Baseline" predictedLabel="Simulated" />
            </div>

            <div className="card">
              <h2 className="section-title">Cross-Resource Net Impact (%)</h2>
              <div style={{ width: '100%', height: 260 }}>
                <ResponsiveContainer>
                  <BarChart data={impactPctChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                    <XAxis dataKey="resource" stroke={chartColors.axisText} fontSize={12} />
                    <YAxis stroke={chartColors.axisText} fontSize={12} />
                    <Tooltip />
                    <Legend />
                    <ReferenceArea y1={-60} y2={-20} fill="rgba(239,68,68,0.09)" ifOverflow="extendDomain" />
                    <ReferenceLine
                      y={-20}
                      stroke="#EF4444"
                      strokeDasharray="6 4"
                      strokeWidth={2}
                      label={{ value: 'DANGER THRESHOLD (-20%)', position: 'insideBottomRight', fill: '#EF4444', fontSize: 10, fontWeight: 700 }}
                    />
                    <Bar dataKey="Net Change (%)" fill={chartColors.cyan} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}

      <div className="card">
        <h2 className="section-title">Simulation History ({history.length})</h2>
        {historyLoading ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-secondary)' }}>
            Loading simulation history...
          </div>
        ) : history.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-secondary)' }}>
            No saved scenario simulations yet.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                  <th style={{ padding: '8px' }}>Scenario Name</th>
                  <th style={{ padding: '8px' }}>Region</th>
                  <th style={{ padding: '8px' }}>Water Δ%</th>
                  <th style={{ padding: '8px' }}>Elec Δ%</th>
                  <th style={{ padding: '8px' }}>Food Δ%</th>
                  <th style={{ padding: '8px' }}>Status</th>
                  <th style={{ padding: '8px' }}>Created</th>
                  <th style={{ padding: '8px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {history.map((s) => (
                  <tr key={s.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '8px', fontWeight: 600 }}>{s.scenario_name || 'Scenario'}</td>
                    <td style={{ padding: '8px' }}>{s.region || 'Not available'}</td>
                    <td style={{ padding: '8px' }}>{s.water_delta_percent ?? 0}%</td>
                    <td style={{ padding: '8px' }}>{s.electricity_delta_percent ?? 0}%</td>
                    <td style={{ padding: '8px' }}>{s.food_delta_percent ?? 0}%</td>
                    <td style={{ padding: '8px' }}>
                      <StatusBadge label={s.status || 'Completed'} tone="Loaded" />
                    </td>
                    <td style={{ padding: '8px' }}>
                      {s.created_at ? new Date(s.created_at).toLocaleDateString() : 'Not available'}
                    </td>
                    <td style={{ padding: '8px', display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ padding: '4px 8px', fontSize: 12 }}
                        onClick={() => setDetailSim(s)}
                      >
                        <Eye size={13} /> View
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: '4px 8px', fontSize: 12, color: 'var(--danger)' }}
                          onClick={() => handleDelete(s.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={Boolean(detailSim)}
        title={detailSim?.scenario_name || 'Simulation Details'}
        onClose={() => setDetailSim(null)}
      >
        {detailSim && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div><strong>Region:</strong> {detailSim.region || 'Not available'}</div>
            <div>
              <strong>Inputs:</strong> Water {detailSim.water_delta_percent}%, Electricity {detailSim.electricity_delta_percent}%, Food {detailSim.food_delta_percent}%
            </div>
            <div><strong>Calculation Explanation:</strong> {detailSim.explanation || 'Standard dependency cascade'}</div>
            {(detailSim.cascading_impacts || []).map((c, idx) => (
              <div key={idx} style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)', fontSize: 13 }}>
                <strong>{c.resource}:</strong> Baseline {c.baseline ?? 'N/A'} {c.unit} → Simulated {c.simulated ?? 'N/A'} {c.unit} ({c.net_change_percent}%)
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
