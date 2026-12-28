import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sprout, TrendingUp, AlertCircle, CheckCircle2, FileText, Cpu, History } from 'lucide-react';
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

export default function FoodProductionPage() {
  const { chartColors } = useTheme();
  const { permissions } = useAuth();

  const [crops, setCrops] = useState(['Rice', 'Wheat', 'Maize', 'Groundnut']);
  const [regions, setRegions] = useState(['Karnataka', 'Maharashtra', 'Punjab', 'Uttar Pradesh']);
  const [seasons, setSeasons] = useState(['Kharif', 'Rabi', 'Whole Year']);
  const [crop, setCrop] = useState('Rice');
  const [region, setRegion] = useState('Karnataka');
  const [season, setSeason] = useState('Kharif');
  const [result, setResult] = useState(null);
  const [series, setSeries] = useState([]);
  const [threshold, setThreshold] = useState(null);
  const [dangerSummary, setDangerSummary] = useState(null);
  const [historyStats, setHistoryStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [successMsg, setSuccessMsg] = useState('');
  const [error, setError] = useState('');
  const [modelMetrics, setModelMetrics] = useState(null);
  const [predHistory, setPredHistory] = useState([]);

  const loadHistory = useCallback(async (selectedCrop, selectedRegion, selectedSeason) => {
    setHistoryLoading(true);
    setError('');
    try {
      const [res, modRes, histRes] = await Promise.all([
        api.get('/food/history', {
          params: { crop: selectedCrop, region: selectedRegion, season: selectedSeason },
        }),
        api.get('/models').catch(() => ({ data: { models: [] } })),
        api.get('/predictions', { params: { resource_type: 'food', limit: 6 } }).catch(() => ({ data: { predictions: [] } })),
      ]);
      if (res.data.crops?.length) setCrops(res.data.crops);
      if (res.data.regions?.length) setRegions(res.data.regions);
      if (res.data.seasons?.length) setSeasons(res.data.seasons);
      if (Array.isArray(res.data.series) && res.data.series.length) {
        setSeries(res.data.series);
      } else {
        const hist = (res.data.historical_data || []).map((r) => ({
          label: String(r.harvest_year),
          actual: Number(r.production_tonnes),
          predicted: null,
        }));
        setSeries(hist);
      }
      if (res.data.threshold) setThreshold(res.data.threshold);
      if (res.data.danger_summary) setDangerSummary(res.data.danger_summary);
      setHistoryStats({
        historical_average_tons: res.data.historical_average_tons,
        latest_forecast_tons: res.data.latest_forecast_tons,
        production_variation_percent: res.data.production_variation_percent,
      });
      const fm = (modRes.data?.models || []).find((m) => (m.resource_type || '').toLowerCase() === 'food');
      if (fm) setModelMetrics(fm);
      setPredHistory(histRes.data?.predictions || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory(crop, region, season);
  }, [crop, region, season, loadHistory]);

  const handlePredict = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const res = await api.post('/food/predict', { crop, region, season });
      setResult(res.data);
      if (Array.isArray(res.data.series)) {
        setSeries(res.data.series);
      }
      if (res.data.threshold) setThreshold(res.data.threshold);
      if (res.data.danger_summary) setDangerSummary(res.data.danger_summary);
      setHistoryStats({
        historical_average_tons: res.data.historical_average_tons,
        latest_forecast_tons: res.data.latest_forecast_tons,
        production_variation_percent: res.data.production_variation_percent,
      });
      if (res.data.model_ready) {
        setSuccessMsg(
          `Prediction saved (#${res.data.id}): ${Number(res.data.expected_production_tons).toLocaleString()} Tonnes of ${res.data.crop} in ${res.data.district}, ${res.data.region}.`
        );
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const latestProd = [...series].reverse().find((p) => p.actual != null)?.actual ?? null;

  return (
    <div>
      <div className="resource-hero food">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 46,
              height: 46,
              borderRadius: 12,
              background: 'rgba(25, 184, 107, 0.18)',
              border: '1px solid rgba(66, 217, 138, 0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Sprout size={26} style={{ color: '#42D98A' }} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#F4F8FC' }}>
              Agricultural Resource Intelligence
            </h1>
            <p style={{ margin: '2px 0 0', fontSize: 13, color: '#B7F0CE' }}>
              Crop production forecasting (Tonnes), seasonal trends &amp; Random Forest agricultural analytics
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
          <Link to="/reports" className="btn btn-food" style={{ textDecoration: 'none' }}>
            <FileText size={15} /> Export Report
          </Link>
        </div>
      </div>

      {error && <NoticeBanner variant="error" title="Food Prediction Error" message={error} />}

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
          <label className="field-label" htmlFor="food-crop">
            Crop
          </label>
          <select
            id="food-crop"
            className="select"
            value={crop}
            onChange={(e) => setCrop(e.target.value)}
          >
            {crops.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="food-region">
            State / Region
          </label>
          <select
            id="food-region"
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
          <label className="field-label" htmlFor="food-season">
            Season
          </label>
          <select
            id="food-season"
            className="select"
            value={season}
            onChange={(e) => setSeason(e.target.value)}
          >
            {seasons.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          className="btn btn-food"
          disabled={loading || !permissions.canPredict}
        >
          {loading ? 'Predicting...' : 'Predict Production'}
        </button>
      </form>

      <div className="card" style={{ marginBottom: 18 }}>
        <h2 className="section-title">Crop Production Trend (Tonnes — with Dynamic Danger Threshold)</h2>
        <DangerSummaryBanner
          dangerSummary={dangerSummary}
          threshold={threshold}
          resourceLabel={`${crop} Production`}
        />
        {historyLoading ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-secondary)' }}>
            Loading historical agriculture records...
          </div>
        ) : series.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-secondary)' }}>
            No historical records found for {crop} in {region}.
          </div>
        ) : (
          <>
            <div style={{ width: '100%', height: 320 }}>
              <ResponsiveContainer>
                <LineChart data={series} margin={{ top: 12, right: 18, left: 6, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                  <XAxis dataKey="label" stroke={chartColors.axisText} fontSize={12} />
                  <YAxis stroke={chartColors.axisText} fontSize={12} />
                  <Tooltip
                    content={
                      <DangerTooltip
                        resourceName={`${crop} Production`}
                        region={region}
                        unit="Tonnes"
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
                    name="Historical Production (Tonnes)"
                    stroke="#19B86B"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="predicted"
                    name="Forecast Production (Tonnes)"
                    stroke="#42D98A"
                    strokeWidth={2.8}
                    strokeDasharray="6 4"
                    dot={renderSeverityDot('#42D98A', 4.5)}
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
        <div className="card glow-card-food">
          <div style={{ fontSize: 12.5, color: '#B7F0CE', fontWeight: 600 }}>
            {result?.model_ready ? 'Predicted Production' : 'Latest Historical Output'}
          </div>
          <div className="kpi-value" style={{ marginTop: 6, color: '#42D98A' }}>
            {result?.expected_production_tons != null
              ? `${Number(result.expected_production_tons).toLocaleString()} Tonnes`
              : latestProd != null
              ? `${Number(latestProd).toLocaleString()} Tonnes`
              : 'Not available'}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
            {result?.historical_average_tons != null
              ? `Historical Avg: ${Number(result.historical_average_tons).toLocaleString()} Tonnes`
              : 'Select crop, state, and season'}
          </div>
        </div>

        <div className="card">
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
            Production Variation vs Baseline
          </div>
          {(() => {
            const varPct = result?.production_variation_percent ?? historyStats?.production_variation_percent;
            const histAvg = result?.historical_average_tons ?? historyStats?.historical_average_tons;
            return (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                  <TrendingUp size={22} style={{ color: chartColors.green }} />
                  <span className="kpi-value" style={{ fontSize: 24 }}>
                    {varPct != null ? `${varPct > 0 ? '+' : ''}${varPct}%` : '--'}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                  {result?.district
                    ? `District: ${result.district}`
                    : histAvg != null
                    ? `Historical Avg: ${Number(histAvg).toLocaleString()} Tonnes`
                    : 'Run prediction to compare'}
                </div>
              </>
            );
          })()}
        </div>

        <div className="card">
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
            Food Supply Risk
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10 }}>
            <AlertCircle size={20} style={{ color: chartColors.green }} />
            <StatusBadge label={result?.risk_level || 'low'} />
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 8 }}>
            {result?.shortage_assessment?.estimated_shortage || 'Evaluated against historical crop average'}
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Cpu size={17} style={{ color: '#42D98A' }} />
            <h2 className="section-title" style={{ margin: 0 }}>Agriculture Model Evaluation Metrics</h2>
          </div>
          {modelMetrics ? (
            <div className="grid-3" style={{ gap: 10 }}>
              <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-secondary)' }}>
                <div className="field-label">Algorithm</div>
                <div style={{ fontWeight: 700, color: '#B7F0CE', fontSize: 13 }}>{modelMetrics.algorithm || modelMetrics.model_name}</div>
              </div>
              <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-secondary)' }}>
                <div className="field-label">R² Score</div>
                <div style={{ fontWeight: 800, color: '#42D98A', fontSize: 16 }}>{modelMetrics.r2_score ?? '--'}</div>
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
            <History size={17} style={{ color: '#42D98A' }} />
            <h2 className="section-title" style={{ margin: 0 }}>Recent Food Predictions</h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {predHistory.slice(0, 4).map((p) => (
              <div key={p.id} className="ri-alert-row food" style={{ padding: '7px 10px' }}>
                <span style={{ fontSize: 12.5, fontWeight: 600 }}>{p.region || 'India'} • {p.prediction_date}</span>
                <strong style={{ color: '#42D98A', fontSize: 12.5 }}>{Number(p.predicted_value).toLocaleString()} {p.unit || 'Tonnes'}</strong>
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
