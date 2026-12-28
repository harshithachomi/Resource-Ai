import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Zap, TrendingUp, AlertCircle, CheckCircle2, FileText, Cpu, History } from 'lucide-react';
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

export default function ElectricityPredictionPage() {
  const { chartColors } = useTheme();
  const { permissions } = useAuth();

  const [locations, setLocations] = useState(['Karnataka']);
  const [location, setLocation] = useState('Karnataka');
  const [period, setPeriod] = useState('Next Year');
  const [result, setResult] = useState(null);
  const [series, setSeries] = useState([]);
  const [threshold, setThreshold] = useState(null);
  const [dangerSummary, setDangerSummary] = useState(null);
  const [historyDemand, setHistoryDemand] = useState(null);
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [successMsg, setSuccessMsg] = useState('');
  const [error, setError] = useState('');
  const [modelMetrics, setModelMetrics] = useState(null);
  const [predHistory, setPredHistory] = useState([]);

  const loadHistory = useCallback(async (selectedLoc) => {
    setHistoryLoading(true);
    setError('');
    try {
      const [res, modRes, histRes] = await Promise.all([
        api.get('/electricity/history', { params: { location: selectedLoc } }),
        api.get('/models').catch(() => ({ data: { models: [] } })),
        api.get('/predictions', { params: { resource_type: 'electricity', limit: 6 } }).catch(() => ({ data: { predictions: [] } })),
      ]);
      const fetchedLocations = res.data.locations || [];
      if (fetchedLocations.length) {
        setLocations(fetchedLocations);
        if (!fetchedLocations.includes(selectedLoc)) {
          setLocation(fetchedLocations[0]);
        }
      }
      if (Array.isArray(res.data.series) && res.data.series.length) {
        setSeries(res.data.series);
      } else {
        const hist = (res.data.historical_data || [])
          .filter((r) => r.year != null && r.total_generation_gwh != null)
          .map((r) => ({
            label: String(r.year),
            actual: Number(r.total_generation_gwh),
            predicted: null,
          }));
        setSeries(hist);
      }
      if (res.data.threshold) setThreshold(res.data.threshold);
      if (res.data.danger_summary) setDangerSummary(res.data.danger_summary);
      if (res.data.demand_comparison) setHistoryDemand(res.data.demand_comparison);
      const em = (modRes.data?.models || []).find((m) => (m.resource_type || '').toLowerCase() === 'electricity');
      if (em) setModelMetrics(em);
      setPredHistory(histRes.data?.predictions || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory(location);
  }, [location, loadHistory]);

  const handlePredict = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const res = await api.post('/electricity/predict', { location, period });
      setResult(res.data);
      if (Array.isArray(res.data.series)) {
        const cleanSeries = res.data.series
          .filter((pt) => pt.label && (pt.actual != null || pt.predicted != null))
          .map((pt) => ({
            ...pt,
            label: String(pt.label),
            actual: pt.actual != null ? Number(pt.actual) : null,
            predicted: pt.predicted != null ? Number(pt.predicted) : null,
          }));
        setSeries(cleanSeries);
      }
      if (res.data.threshold) setThreshold(res.data.threshold);
      if (res.data.danger_summary) setDangerSummary(res.data.danger_summary);
      if (res.data.demand_comparison) setHistoryDemand(res.data.demand_comparison);
      if (res.data.model_ready) {
        setSuccessMsg(
          `Prediction saved (#${res.data.id}): ${Number(res.data.predicted_generation_gwh).toLocaleString()} GWh for ${res.data.state}.`
        );
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const peakHistorical = series.some((s) => s.actual != null)
    ? Math.max(...series.filter((s) => s.actual != null).map((s) => s.actual))
    : null;

  return (
    <div>
      <div className="resource-hero electricity">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 46,
              height: 46,
              borderRadius: 12,
              background: 'rgba(245, 166, 35, 0.18)',
              border: '1px solid rgba(255, 194, 71, 0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Zap size={26} style={{ color: '#FFC247' }} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#F4F8FC' }}>
              Electricity Resource Intelligence
            </h1>
            <p style={{ margin: '2px 0 0', fontSize: 13, color: '#FFDC75' }}>
              State-level total electricity generation (GWh), grid demand &amp; Random Forest forecasts
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {result && (
            <StatusBadge
              label={result.model_ready ? `${result.model_name || 'Trained ML'} Output` : 'Model Unavailable'}
              tone={result.model_ready ? 'Loaded' : 'Warning'}
            />
          )}
          <Link to="/reports" className="btn btn-electricity" style={{ textDecoration: 'none' }}>
            <FileText size={15} /> Export Report
          </Link>
        </div>
      </div>

      {error && <NoticeBanner variant="error" title="Prediction Error" message={error} />}

      {successMsg && (
        <div
          className="notice-banner"
          style={{
            marginBottom: 16,
            borderColor: 'var(--green)',
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            color: 'var(--text-primary)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <CheckCircle2 size={18} style={{ color: 'var(--green)', flexShrink: 0 }} />
          <span>{successMsg}</span>
        </div>
      )}

      <form onSubmit={handlePredict} className="card control-bar">
        <div className="field-group">
          <label className="field-label" htmlFor="elec-location">
            State / Union Territory
          </label>
          <select
            id="elec-location"
            className="select"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          >
            {locations.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="elec-period">
            Forecast Horizon
          </label>
          <select
            id="elec-period"
            className="select"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            <option value="Next Year">Next Year</option>
            <option value="2025">2025</option>
            <option value="2026">2026</option>
          </select>
        </div>

        <button
          type="submit"
          className="btn btn-electricity"
          disabled={loading || !permissions.canPredict}
        >
          {loading ? 'Predicting...' : 'Predict Generation'}
        </button>
      </form>

      <div className="card" style={{ marginBottom: 18 }}>
        <h2 className="section-title">Electricity Generation Trend (GWh — with Dynamic Danger Threshold)</h2>
        <DangerSummaryBanner
          dangerSummary={dangerSummary}
          threshold={threshold}
          resourceLabel="Electricity Generation"
        />
        {historyLoading ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-secondary)' }}>
            Loading historical generation records...
          </div>
        ) : series.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-secondary)' }}>
            No historical electricity generation records available for {location}.
          </div>
        ) : (
          <>
            <div style={{ width: '100%', height: 320 }}>
              <ResponsiveContainer>
                <LineChart data={series} margin={{ top: 12, right: 18, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                  <XAxis dataKey="label" stroke={chartColors.axisText} fontSize={12} />
                  <YAxis stroke={chartColors.axisText} fontSize={12} />
                  <Tooltip
                    content={
                      <DangerTooltip
                        resourceName="Electricity Generation"
                        region={location}
                        unit="GWh"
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
                    name="Actual Generation (GWh)"
                    stroke="#F5A623"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="predicted"
                    name="Predicted Generation (GWh)"
                    stroke="#FFC247"
                    strokeWidth={2.8}
                    strokeDasharray="6 4"
                    dot={renderSeverityDot('#FFC247', 4.5)}
                    activeDot={{ r: 7 }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <DangerLegendBar />
          </>
        )}
      </div>

      <div className="grid-3" style={{ marginBottom: 18 }}>
        <div className="card glow-card-electricity">
          <div style={{ fontSize: 12.5, color: '#FFDC75', fontWeight: 600 }}>
            {result?.predicted_generation_gwh != null ? 'Predicted Total Generation' : 'Peak Historical Generation'}
          </div>
          <div className="kpi-value" style={{ marginTop: 6, color: '#FFC247' }}>
            {result?.predicted_generation_gwh != null
              ? `${Number(result.predicted_generation_gwh).toLocaleString()} GWh`
              : peakHistorical != null
              ? `${Number(peakHistorical).toLocaleString()} GWh`
              : 'Not available'}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
            {result?.total_capacity_mw != null
              ? `Installed Capacity: ${Number(result.total_capacity_mw).toLocaleString()} MW`
              : 'Select a state and click Predict Generation'}
          </div>
        </div>

        <div className="card">
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
            Estimated Demand vs Generation
          </div>
          {(() => {
            const dc = result?.demand_comparison || historyDemand;
            return (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                  <TrendingUp size={22} style={{ color: chartColors.green }} />
                  <span className="kpi-value" style={{ fontSize: 22 }}>
                    {dc?.estimated_demand_gwh != null
                      ? `${Number(dc.estimated_demand_gwh).toLocaleString()} GWh`
                      : result?.growth_percent != null
                      ? `${result.growth_percent > 0 ? '+' : ''}${result.growth_percent}%`
                      : '--'}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                  {dc
                    ? `${dc.comparison_status} (Diff: ${Number(dc.generation_difference_gwh).toLocaleString()} GWh)`
                    : 'Estimated demand is kept separate from Generation ML'}
                </div>
              </>
            );
          })()}
        </div>

        <div className="card">
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
            Grid Shortage Risk
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10 }}>
            <AlertCircle size={20} style={{ color: chartColors.amber }} />
            <StatusBadge label={result?.risk_level || 'low'} />
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 8 }}>
            {result?.shortage_assessment?.estimated_shortage || 'Evaluated against installed generation capacity'}
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Cpu size={17} style={{ color: '#FFC247' }} />
            <h2 className="section-title" style={{ margin: 0 }}>Electricity Model Evaluation Metrics</h2>
          </div>
          {modelMetrics ? (
            <div className="grid-3" style={{ gap: 10 }}>
              <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-secondary)' }}>
                <div className="field-label">Algorithm</div>
                <div style={{ fontWeight: 700, color: '#FFDC75', fontSize: 13 }}>{modelMetrics.algorithm || modelMetrics.model_name}</div>
              </div>
              <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-secondary)' }}>
                <div className="field-label">R² Score</div>
                <div style={{ fontWeight: 800, color: '#FFC247', fontSize: 16 }}>{modelMetrics.r2_score ?? '--'}</div>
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
            <History size={17} style={{ color: '#FFC247' }} />
            <h2 className="section-title" style={{ margin: 0 }}>Recent Electricity Predictions</h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {predHistory.slice(0, 4).map((p) => (
              <div key={p.id} className="ri-alert-row electricity" style={{ padding: '7px 10px' }}>
                <span style={{ fontSize: 12.5, fontWeight: 600 }}>{p.region || 'India'} • {p.prediction_date}</span>
                <strong style={{ color: '#FFC247', fontSize: 12.5 }}>{Number(p.predicted_value).toLocaleString()} {p.unit || 'GWh'}</strong>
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
