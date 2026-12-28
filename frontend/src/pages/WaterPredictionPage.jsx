import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Droplets, ShieldCheck, FileText, Cpu, History } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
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
import {
  DangerSummaryBanner,
  DangerLegendBar,
  DangerTooltip,
  renderSeverityDot,
} from '../components/DangerChartDecorations';

export default function WaterPredictionPage() {
  const { chartColors } = useTheme();
  const { permissions } = useAuth();

  const [regions, setRegions] = useState(['Karnataka', 'Maharashtra', 'Tamil Nadu', 'North Karnataka']);
  const [region, setRegion] = useState('Karnataka');
  const [period, setPeriod] = useState('Next 30 Days');
  const [result, setResult] = useState(null);
  const [series, setSeries] = useState([]);
  const [threshold, setThreshold] = useState(null);
  const [dangerSummary, setDangerSummary] = useState(null);
  const [historyDemand, setHistoryDemand] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [modelMetrics, setModelMetrics] = useState(null);
  const [predHistory, setPredHistory] = useState([]);

  const loadHistory = useCallback(async (selectedRegion) => {
    try {
      const [res, modRes, histRes] = await Promise.all([
        api.get('/water/history', { params: { region: selectedRegion } }),
        api.get('/models').catch(() => ({ data: { models: [] } })),
        api.get('/predictions', { params: { resource_type: 'water', limit: 6 } }).catch(() => ({ data: { predictions: [] } })),
      ]);
      if (res.data.regions?.length) {
        setRegions(res.data.regions);
      }
      if (Array.isArray(res.data.series) && res.data.series.length) {
        setSeries(res.data.series);
      } else {
        const hist = (res.data.historical_data || [])
          .filter((r) => r.date && r.storage_bcm != null)
          .map((r) => ({
            label: String(r.date),
            actual: Number(r.storage_bcm),
            predicted: null,
          }));
        setSeries(hist);
      }
      if (res.data.threshold) setThreshold(res.data.threshold);
      if (res.data.danger_summary) setDangerSummary(res.data.danger_summary);
      if (res.data.demand_comparison) setHistoryDemand(res.data.demand_comparison);
      const wm = (modRes.data?.models || []).find((m) => (m.resource_type || '').toLowerCase() === 'water');
      if (wm) setModelMetrics(wm);
      setPredHistory(histRes.data?.predictions || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    loadHistory(region);
  }, [region, loadHistory]);

  const handlePredict = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/water/predict', { region, period });
      setResult(res.data);
      if (res.data.series) {
        setSeries(res.data.series);
      }
      if (res.data.threshold) setThreshold(res.data.threshold);
      if (res.data.danger_summary) setDangerSummary(res.data.danger_summary);
      if (res.data.demand_comparison) setHistoryDemand(res.data.demand_comparison);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const latestActual = [...series].reverse().find((p) => p.actual != null)?.actual ?? null;

  return (
    <div>
      <div className="resource-hero water">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 46,
              height: 46,
              borderRadius: 12,
              background: 'rgba(57, 184, 255, 0.18)',
              border: '1px solid rgba(168, 222, 255, 0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Droplets size={26} style={{ color: '#39B8FF' }} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#F4F8FC' }}>
              Water Resource Intelligence
            </h1>
            <p style={{ margin: '2px 0 0', fontSize: 13, color: '#A8DEFF' }}>
              Reservoir storage forecasting, regional water demand &amp; shortage early warning
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {result && (
            <StatusBadge
              label={result.model_ready ? 'Trained ML Model Output' : 'Model Placeholder'}
              tone={result.model_ready ? 'Loaded' : 'Warning'}
            />
          )}
          <Link to="/reports" className="btn btn-water" style={{ textDecoration: 'none' }}>
            <FileText size={15} /> Export Report
          </Link>
        </div>
      </div>

      {error && <NoticeBanner variant="error" title="Request Failed" message={error} />}

      {result && !result.model_ready && (
        <NoticeBanner
          variant="warning"
          title="Trained Water ML Model Not Loaded"
          message={result.summary}
        />
      )}

      <form onSubmit={handlePredict} className="card control-bar">
        <div className="field-group">
          <label className="field-label" htmlFor="water-region">
            Region / State
          </label>
          <select
            id="water-region"
            className="select"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
          >
            {regions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="water-period">
            Prediction Period
          </label>
          <select
            id="water-period"
            className="select"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            <option value="Next 7 Days">Next 7 Days</option>
            <option value="Next 30 Days">Next 30 Days</option>
            <option value="Next 90 Days">Next 90 Days</option>
          </select>
        </div>

        <button
          type="submit"
          className="btn btn-water"
          disabled={loading || !permissions.canPredict}
        >
          {loading ? 'Predicting...' : 'Predict Storage'}
        </button>
      </form>

      <div className="card" style={{ marginBottom: 18 }}>
        <h2 className="section-title">Predicted Reservoir Storage (with Dynamic Danger Threshold)</h2>
        <DangerSummaryBanner
          dangerSummary={dangerSummary}
          threshold={threshold}
          resourceLabel="Water Storage"
        />
        <div style={{ width: '100%', height: 320 }}>
          <ResponsiveContainer>
            <LineChart data={series} margin={{ top: 12, right: 18, left: 6, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
              <XAxis dataKey="label" stroke={chartColors.axisText} fontSize={12} />
              <YAxis stroke={chartColors.axisText} fontSize={12} />
              <Tooltip
                content={
                  <DangerTooltip
                    resourceName="Water Storage"
                    region={region}
                    unit="BCM"
                    chartColors={chartColors}
                  />
                }
              />
              <Legend />
              {threshold?.danger_threshold != null && (
                <ReferenceArea
                  y1={0}
                  y2={threshold.danger_threshold}
                  fill="rgba(239, 68, 68, 0.10)"
                  ifOverflow="extendDomain"
                />
              )}
              {threshold?.danger_threshold != null && (
                <ReferenceLine
                  y={threshold.danger_threshold}
                  stroke="#EF4444"
                  strokeDasharray="6 4"
                  strokeWidth={2}
                  label={{
                    value: 'DANGER THRESHOLD',
                    position: 'insideTopRight',
                    fill: '#EF4444',
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                />
              )}
              <Line
                type="monotone"
                dataKey="actual"
                name="Actual Storage (BCM)"
                stroke="#168DE0"
                strokeWidth={2.5}
                dot={{ r: 3 }}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="predicted"
                name="Predicted Storage (BCM)"
                stroke="#39B8FF"
                strokeWidth={2.8}
                strokeDasharray="6 4"
                dot={renderSeverityDot('#39B8FF', 4.5)}
                activeDot={{ r: 7 }}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <DangerLegendBar />
      </div>

      <div className="grid-3" style={{ marginBottom: 18 }}>
        <div className="card glow-card-water">
          <div style={{ fontSize: 12.5, color: '#A8DEFF', fontWeight: 600 }}>
            {result?.model_ready ? `${period} Storage Forecast` : 'Latest Historical Storage'}
          </div>
          <div className="kpi-value" style={{ marginTop: 6, color: '#39B8FF' }}>
            {result?.predicted_storage_bcm != null
              ? `${result.predicted_storage_bcm} BCM (${result.predicted_storage_percent ?? '--'}%)`
              : latestActual != null
              ? `${latestActual} BCM`
              : 'Not available'}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
            {result?.reservoir_name
              ? `Reservoir: ${result.reservoir_name}`
              : 'Select a region and click Predict Storage'}
          </div>
        </div>

        <div className="card">
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
            Estimated Regional Water Demand
          </div>
          {(() => {
            const dc = result?.demand_comparison || historyDemand;
            return (
              <>
                <div className="kpi-value" style={{ fontSize: 22, marginTop: 6 }}>
                  {dc?.estimated_water_demand_mcm_year != null
                    ? `${Number(dc.estimated_water_demand_mcm_year).toLocaleString()} MCM/yr`
                    : '--'}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                  {dc?.estimated_water_demand_mld != null
                    ? `${Number(dc.estimated_water_demand_mld).toLocaleString()} MLD (${dc.state}, ${dc.year})`
                    : 'Kept separate from ML Storage prediction'}
                </div>
              </>
            );
          })()}
        </div>

        <div className="card">
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
            Shortage Risk Level
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10 }}>
            <ShieldCheck size={24} style={{ color: chartColors.green }} />
            <StatusBadge label={result?.risk_level || 'low'} />
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 8 }}>
            {result?.shortage_assessment?.estimated_shortage || 'Evaluated via threshold rules'}
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Cpu size={17} style={{ color: '#39B8FF' }} />
            <h2 className="section-title" style={{ margin: 0 }}>Water Model Evaluation Metrics</h2>
          </div>
          {modelMetrics ? (
            <div className="grid-3" style={{ gap: 10 }}>
              <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-secondary)' }}>
                <div className="field-label">Algorithm</div>
                <div style={{ fontWeight: 700, color: '#A8DEFF', fontSize: 13 }}>{modelMetrics.algorithm || modelMetrics.model_name}</div>
              </div>
              <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-secondary)' }}>
                <div className="field-label">R² Score</div>
                <div style={{ fontWeight: 800, color: '#39B8FF', fontSize: 16 }}>{modelMetrics.r2_score ?? '--'}</div>
              </div>
              <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-secondary)' }}>
                <div className="field-label">RMSE / MAE</div>
                <div style={{ fontWeight: 700, fontSize: 13 }}>{modelMetrics.rmse ?? '--'} / {modelMetrics.mae ?? '--'}</div>
              </div>
            </div>
          ) : (
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>Model metrics synced from `model_metrics`.</div>
          )}
        </div>

        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <History size={17} style={{ color: '#39B8FF' }} />
            <h2 className="section-title" style={{ margin: 0 }}>Recent Water Predictions</h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {predHistory.slice(0, 4).map((p) => (
              <div key={p.id} className="ri-alert-row water" style={{ padding: '7px 10px' }}>
                <span style={{ fontSize: 12.5, fontWeight: 600 }}>{p.region || 'India'} • {p.prediction_date}</span>
                <strong style={{ color: '#39B8FF', fontSize: 12.5 }}>{Number(p.predicted_value).toLocaleString()} {p.unit || 'BCM'}</strong>
              </div>
            ))}
            {predHistory.length === 0 && (
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>Run a prediction above to save it to MySQL.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
