import React, { useCallback, useEffect, useState } from 'react';
import { SlidersHorizontal, CheckCircle2, XCircle } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import api, { getApiErrorMessage } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import NoticeBanner from '../components/NoticeBanner';
import StatusBadge from '../components/StatusBadge';

export default function SmartAllocationPage() {
  const { chartColors } = useTheme();
  const { permissions } = useAuth();

  const [region, setRegion] = useState('Karnataka');
  const [resourceType, setResourceType] = useState('water');
  const [overrideAvail, setOverrideAvail] = useState('');
  const [overrideDemand, setOverrideDemand] = useState('');
  const [plans, setPlans] = useState([]);
  const [activePlan, setActivePlan] = useState(null);
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await api.get('/allocation/history');
      const list = res.data.plans || [];
      setPlans(list);
      setActivePlan((prev) => prev || (list.length ? list[0] : null));
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleRecommend = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const payload = {
        region,
        resource_type: resourceType,
      };
      if (overrideAvail !== '') payload.current_availability = Number(overrideAvail);
      if (overrideDemand !== '') payload.predicted_demand = Number(overrideDemand);
      const res = await api.post('/allocation/recommend', payload);
      setActivePlan(res.data.plan);
      fetchHistory();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleReview = async (planId, status) => {
    setError('');
    try {
      await api.patch(`/allocation/${planId}/status`, { status });
      if (activePlan?.id === planId) {
        setActivePlan((prev) => ({ ...prev, status }));
      }
      fetchHistory();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const chartData = activePlan
    ? Object.keys(activePlan.current_sectors || {}).map((sector) => ({
        sector,
        Before: activePlan.current_sectors[sector],
        Proposed: activePlan.proposed_sectors[sector],
      }))
    : [];

  return (
    <div>
      <div className="page-header">
        <div className="page-title-wrap">
          <SlidersHorizontal size={26} style={{ color: chartColors.blue }} />
          <div>
            <h1 className="page-title">Smart Allocation Planning</h1>
            <p className="page-subtitle">Rule-based priority distribution and authority approval workflow</p>
          </div>
        </div>
      </div>

      {error && <NoticeBanner variant="error" title="Allocation Error" message={error} />}

      <form onSubmit={handleRecommend} className="card control-bar">
        <div className="field-group">
          <label className="field-label">Select Region</label>
          <select className="select" value={region} onChange={(e) => setRegion(e.target.value)}>
            <option value="Karnataka">Karnataka</option>
            <option value="Maharashtra">Maharashtra</option>
            <option value="Tamil Nadu">Tamil Nadu</option>
            <option value="Gujarat">Gujarat</option>
            <option value="Rajasthan">Rajasthan</option>
            <option value="Andhra Pradesh">Andhra Pradesh</option>
          </select>
        </div>

        <div className="field-group">
          <label className="field-label">Resource</label>
          <select
            className="select"
            value={resourceType}
            onChange={(e) => setResourceType(e.target.value)}
          >
            <option value="water">Water</option>
            <option value="electricity">Electricity</option>
            <option value="food">Food</option>
          </select>
        </div>

        <div className="field-group">
          <label className="field-label">Availability Override (Optional)</label>
          <input
            type="number"
            step="any"
            className="input"
            placeholder="Auto from dataset/model"
            value={overrideAvail}
            onChange={(e) => setOverrideAvail(e.target.value)}
          />
        </div>

        <div className="field-group">
          <label className="field-label">Predicted Demand Override (Optional)</label>
          <input
            type="number"
            step="any"
            className="input"
            placeholder="Auto from dataset"
            value={overrideDemand}
            onChange={(e) => setOverrideDemand(e.target.value)}
          />
        </div>

        <button
          type="submit"
          className="btn btn-primary"
          disabled={loading || !permissions.canGenerateAllocation}
        >
          {loading ? 'Generating...' : 'Get Recommendation'}
        </button>
      </form>

      {activePlan && (
        <>
          <div className="grid-3" style={{ marginBottom: 18 }}>
            <div className="card">
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
                Current Availability
              </div>
              <div className="kpi-value" style={{ marginTop: 6 }}>
                {activePlan.current_availability != null
                  ? `${Number(activePlan.current_availability).toLocaleString()} ${activePlan.unit}`
                  : 'Not available'}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                {activePlan.region} • {activePlan.resource_type.toUpperCase()}
              </div>
            </div>

            <div className="card">
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
                Recommended Allocation
              </div>
              <div className="kpi-value" style={{ marginTop: 6 }}>
                {activePlan.recommended_allocation != null
                  ? `${Number(activePlan.recommended_allocation).toLocaleString()} ${activePlan.unit}`
                  : 'Not available'}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                Demand Coverage: {activePlan.demand_coverage_percent}%
              </div>
            </div>

            <div className="card">
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
                Plan Status &amp; Priority
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <StatusBadge label={activePlan.status} />
                <StatusBadge label={`Priority: ${activePlan.priority_level}`} tone={activePlan.priority_level} />
              </div>
            </div>
          </div>

          <div className="grid-2" style={{ marginBottom: 18 }}>
            <div className="card">
              <h2 className="section-title">Before vs After Sector Allocation ({activePlan.unit})</h2>
              <div style={{ width: '100%', height: 270 }}>
                <ResponsiveContainer>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                    <XAxis dataKey="sector" stroke={chartColors.axisText} fontSize={11} />
                    <YAxis stroke={chartColors.axisText} fontSize={12} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Before" fill={chartColors.amber} />
                    <Bar dataKey="Proposed" fill={chartColors.blue} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <h2 className="section-title">Recommendation Details</h2>
                <p style={{ margin: '0 0 10px', fontSize: 13.5 }}>
                  <strong>Reason:</strong> {activePlan.reason || 'Not available'}
                </p>
                <p style={{ margin: '0 0 10px', fontSize: 13.5, color: 'var(--text-secondary)' }}>
                  <strong>Expected Impact:</strong> {activePlan.expected_impact || 'Not available'}
                </p>
                {activePlan.source_note && (
                  <p style={{ margin: 0, fontSize: 12.5, color: 'var(--primary)' }}>
                    {activePlan.source_note}
                  </p>
                )}
              </div>

              {permissions.canApproveAllocations && String(activePlan.status).toLowerCase() === 'pending' && (
                <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleReview(activePlan.id, 'approved')}
                  >
                    <CheckCircle2 size={15} /> Approve Plan
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ color: 'var(--danger)' }}
                    onClick={() => handleReview(activePlan.id, 'rejected')}
                  >
                    <XCircle size={15} /> Reject Plan
                  </button>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <div className="card">
        <h2 className="section-title">Allocation History ({plans.length})</h2>
        {historyLoading ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-secondary)' }}>
            Loading allocation history...
          </div>
        ) : plans.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-secondary)' }}>
            No allocation plans recorded yet.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                  <th style={{ padding: '8px' }}>Region</th>
                  <th style={{ padding: '8px' }}>Resource</th>
                  <th style={{ padding: '8px' }}>Current</th>
                  <th style={{ padding: '8px' }}>Recommended</th>
                  <th style={{ padding: '8px' }}>Reason</th>
                  <th style={{ padding: '8px' }}>Status</th>
                  <th style={{ padding: '8px' }}>Created</th>
                </tr>
              </thead>
              <tbody>
                {plans.map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => setActivePlan(p)}
                    style={{ borderBottom: '1px solid var(--border)', cursor: 'pointer' }}
                  >
                    <td style={{ padding: '8px', fontWeight: 600 }}>{p.region}</td>
                    <td style={{ padding: '8px', textTransform: 'capitalize' }}>{p.resource_type}</td>
                    <td style={{ padding: '8px' }}>{Number(p.current_allocation || 0).toLocaleString()} {p.unit}</td>
                    <td style={{ padding: '8px' }}>{Number(p.recommended_allocation || 0).toLocaleString()} {p.unit}</td>
                    <td style={{ padding: '8px', maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.recommendation_reason || 'Not available'}
                    </td>
                    <td style={{ padding: '8px' }}><StatusBadge label={p.status} /></td>
                    <td style={{ padding: '8px' }}>{p.created_at ? new Date(p.created_at).toLocaleDateString() : '-'}</td>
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
