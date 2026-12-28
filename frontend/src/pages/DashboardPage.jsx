import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Droplets,
  Zap,
  Sprout,
  IndianRupee,
  ArrowRight,
  RefreshCw,
  ShieldAlert,
  Clock,
  Database,
  Sparkles,
  TrendingUp,
  PieChart as PieChartIcon,
  Leaf,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  ReferenceLine,
  ReferenceArea,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import api, { getApiErrorMessage } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import NoticeBanner from '../components/NoticeBanner';
import StatusBadge from '../components/StatusBadge';
import BrandLogo from '../components/BrandLogo';
import {
  DangerSummaryBanner,
  DangerLegendBar,
  DangerTooltip,
  renderSeverityDot,
} from '../components/DangerChartDecorations';

const normState = (s) => (s || '').trim().toLowerCase().replace('&', 'and').replace(/\s+/g, ' ');

function useCountUp(target, duration = 600) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (target == null || Number.isNaN(Number(target))) {
      setVal(null);
      return undefined;
    }
    const end = Number(target);
    const startTime = performance.now();
    let frame;
    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - (1 - progress) ** 3;
      setVal(end * eased);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return val;
}

function MiniSparkline({ data, dataKey, color }) {
  if (!data || !data.length) return <div style={{ height: 42 }} />;
  return (
    <div style={{ width: '100%', height: 44, marginTop: 8 }}>
      <ResponsiveContainer>
        <LineChart data={data}>
          <Line
            type="monotone"
            dataKey={dataKey}
            stroke={color}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function DashboardPage() {
  const { chartColors } = useTheme();

  const [nowClock, setNowClock] = useState(new Date());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [overview, setOverview] = useState(null);
  const [allTrends, setAllTrends] = useState([]);
  const [sourcesData, setSourcesData] = useState({ sources: [], logs: [] });
  const [mapStates, setMapStates] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [anomalies, setAnomalies] = useState([]);
  const [costAnalytics, setCostAnalytics] = useState(null);

  const [healthSnapshots, setHealthSnapshots] = useState({
    water: null,
    electricity: null,
    food: null,
  });

  // Resource Trends controls
  const [predResource, setPredResource] = useState('all'); // all | water | electricity | food
  const [timeWindow, setTimeWindow] = useState('all'); // 6m | 1y | all
  const [predRegion, setPredRegion] = useState('Karnataka');
  const [predPayload, setPredPayload] = useState({
    series: [],
    threshold: null,
    danger_summary: null,
    regions: [],
  });
  const [predLoading, setPredLoading] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNowClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const fetchCommandCenter = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ovRes, trRes, srcRes, mapRes, alRes, anRes, wRes, eRes, fRes, costRes] = await Promise.all([
        api.get('/dashboard/overview'),
        api.get('/dashboard/resource-trends'),
        api.get('/live-data/sources'),
        api.get('/live-data/india-map'),
        api.get('/alerts'),
        api.get('/anomalies'),
        api.get('/water/history', { params: { region: 'Karnataka' } }),
        api.get('/electricity/history', { params: { location: 'Karnataka' } }),
        api.get('/food/history', { params: { crop: 'Rice', region: 'Karnataka', season: 'Kharif' } }),
        api.get('/cost/analytics').catch(() => ({ data: null })),
      ]);

      setOverview(ovRes.data);
      setAllTrends(trRes.data.trends || []);
      setSourcesData({ sources: srcRes.data.sources || [], logs: srcRes.data.logs || [] });
      setMapStates(mapRes.data.states || []);
      setAlerts(alRes.data.alerts || []);
      setAnomalies(anRes.data.anomalies || []);
      setCostAnalytics(costRes.data);
      setHealthSnapshots({
        water: wRes.data,
        electricity: eRes.data,
        food: fRes.data,
      });
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCommandCenter();
  }, [fetchCommandCenter]);

  const fetchPredictionIntelligence = useCallback(async () => {
    if (predResource === 'all') return;
    setPredLoading(true);
    try {
      let res;
      if (predResource === 'water') {
        res = await api.get('/water/history', { params: { region: predRegion } });
      } else if (predResource === 'electricity') {
        res = await api.get('/electricity/history', { params: { location: predRegion } });
      } else {
        res = await api.get('/food/history', { params: { crop: 'Rice', region: predRegion, season: 'Kharif' } });
      }
      setPredPayload({
        series: res.data.series || [],
        threshold: res.data.threshold || null,
        danger_summary: res.data.danger_summary || null,
        regions: res.data.regions || res.data.locations || ['Karnataka', 'Maharashtra', 'Tamil Nadu'],
      });
    } catch {
      // Keep prior series on filter miss
    } finally {
      setPredLoading(false);
    }
  }, [predResource, predRegion]);

  useEffect(() => {
    fetchPredictionIntelligence();
  }, [fetchPredictionIntelligence]);

  const kpis = overview?.kpis || {};
  const waterLatestHist = healthSnapshots.water?.historical_data?.slice(-1)[0];
  const waterNextFc = healthSnapshots.water?.series?.find((p) => p.actual == null && p.predicted != null);
  const waterRisk = healthSnapshots.water?.danger_summary?.overall_severity || 'SAFE';

  const elecNextFc = healthSnapshots.electricity?.series?.find((p) => p.actual == null && p.predicted != null);
  const elecRisk = healthSnapshots.electricity?.danger_summary?.overall_severity || 'SAFE';
  const kaMap = mapStates.find((s) => normState(s.state) === 'karnataka');

  const foodNextFc = healthSnapshots.food?.series?.find((p) => p.actual == null && p.predicted != null);
  const foodRisk = healthSnapshots.food?.danger_summary?.overall_severity || 'SAFE';
  const foodHistAvg = useMemo(() => {
    const recs = healthSnapshots.food?.historical_data || [];
    if (!recs.length) return null;
    return recs.reduce((acc, r) => acc + (r.production_tonnes || 0), 0) / recs.length;
  }, [healthSnapshots.food]);
  const foodTrendPct =
    foodNextFc?.predicted != null && foodHistAvg
      ? (((foodNextFc.predicted - foodHistAvg) / foodHistAvg) * 100).toFixed(1)
      : null;

  const costKpis = costAnalytics?.kpis || {};
  const animWaterPct = useCountUp(kpis.water?.value);
  const animElecGwh = useCountUp(kpis.electricity?.value);
  const animFoodTons = useCountUp(kpis.food?.value);
  const animCostInr = useCountUp(costKpis.total_cost);

  // Sparkline series from real snapshots
  const waterSpark = useMemo(
    () => (healthSnapshots.water?.series || []).slice(-10).map((p) => ({ v: p.actual ?? p.predicted })),
    [healthSnapshots.water]
  );
  const elecSpark = useMemo(
    () => (healthSnapshots.electricity?.series || []).slice(-10).map((p) => ({ v: p.actual ?? p.predicted })),
    [healthSnapshots.electricity]
  );
  const foodSpark = useMemo(
    () => (healthSnapshots.food?.series || []).slice(-10).map((p) => ({ v: p.actual ?? p.predicted })),
    [healthSnapshots.food]
  );
  const costSpark = useMemo(
    () => (costAnalytics?.monthly_comparison || []).slice(-10).map((p) => ({ v: p.total })),
    [costAnalytics]
  );

  const syncSummary = useMemo(() => {
    const srcs = sourcesData.sources || [];
    const failed = srcs.filter((s) => s.status === 'update_failed').length;
    const recent = srcs.filter((s) => s.status === 'recently_updated').length;
    const latestTs = srcs.map((s) => s.last_updated_at).filter(Boolean).sort().slice(-1)[0];
    return {
      failed,
      label: failed > 0 ? `${failed} Source Issue(s)` : recent > 0 ? 'Validated & Synced' : 'Historical Baselines',
      lastSuccess: latestTs,
    };
  }, [sourcesData.sources]);

  // Time-window filtered trends (6-month, 1-year, all-time)
  const filteredTrends = useMemo(() => {
    if (timeWindow === '6m') return allTrends.slice(-6);
    if (timeWindow === '1y') return allTrends.slice(-12);
    return allTrends;
  }, [allTrends, timeWindow]);

  const filteredSingleSeries = useMemo(() => {
    const s = predPayload.series || [];
    if (timeWindow === '6m') return s.slice(-6);
    if (timeWindow === '1y') return s.slice(-12);
    return s;
  }, [predPayload.series, timeWindow]);

  // B. Resource Distribution Donut (normalized index balance across Water, Electricity, Food)
  const distributionData = useMemo(() => {
    const wScore = Number(kpis.water?.value) || 45;
    const eScore = kaMap?.electricity_generation_gwh ? Math.min(100, Math.round(kaMap.electricity_generation_gwh / 1200)) : 35;
    const fScore = foodHistAvg ? Math.min(100, Math.round(foodHistAvg / 15000)) : 40;
    const total = wScore + eScore + fScore || 1;
    return [
      { name: 'Water Resources', value: Math.round((wScore / total) * 100), color: '#168DE0' },
      { name: 'Electricity Supply', value: Math.round((eScore / total) * 100), color: '#F5A623' },
      {
        name: 'Food Production',
        value: Math.max(0, 100 - Math.round((wScore / total) * 100) - Math.round((eScore / total) * 100)),
        color: '#19B86B',
      },
    ];
  }, [kpis.water, kaMap, foodHistAvg]);

  // F. Sustainability Score (derived from Safe status + Alert load)
  const sustainabilityScore = useMemo(() => {
    const safeCount = [waterRisk, elecRisk, foodRisk].filter((r) => r === 'SAFE').length;
    const critCount = alerts.filter((a) => a.risk_level === 'critical').length;
    const warnCount = alerts.filter((a) => a.risk_level === 'high' || a.risk_level === 'medium').length;
    const raw = 60 + safeCount * 11 - critCount * 5 - Math.min(15, warnCount);
    const score = Math.max(28, Math.min(96, raw));
    const label = score >= 75 ? 'Balanced & Resilient' : score >= 55 ? 'Moderate Watch' : 'Action Required';
    return { score, label, safeCount, critCount, warnCount };
  }, [waterRisk, elecRisk, foodRisk, alerts]);

  const sevTone = (sev) => (sev === 'CRITICAL' || sev === 'critical' ? 'High' : sev === 'WARNING' || sev === 'high' || sev === 'medium' ? 'Warning' : 'Loaded');

  return (
    <div className="cc-root">
      {/* HERO SECTION */}
      <section className="ri-hero">
        <div className="ri-hero-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 14,
                background: 'rgba(22, 141, 224, 0.16)',
                border: '1px solid rgba(57, 184, 255, 0.38)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <BrandLogo size={28} />
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: 23, fontWeight: 800, color: '#F4F8FC' }}>
                Resource Intelligence Dashboard
              </h1>
              <p style={{ margin: '3px 0 0', fontSize: 13.5, color: '#A8DEFF' }}>
                Monitor, Predict, Manage for a Sustainable Tomorrow • {nowClock.toLocaleDateString()} • {nowClock.toLocaleTimeString()}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div className="cc-live-pill" style={{ background: 'rgba(13, 32, 48, 0.85)', color: '#F4F8FC', borderColor: 'rgba(57, 184, 255, 0.28)' }}>
              <span
                className="cc-pulse-dot"
                style={{ backgroundColor: syncSummary.failed > 0 ? '#F5A623' : '#19B86B' }}
              />
              <Database size={14} />
              <span>{syncSummary.label}</span>
            </div>
            <div className="cc-live-pill" style={{ background: 'rgba(13, 32, 48, 0.85)', color: '#F4F8FC', borderColor: 'rgba(57, 184, 255, 0.28)' }}>
              <Clock size={14} />
              <span>
                {syncSummary.lastSuccess ? new Date(syncSummary.lastSuccess).toLocaleDateString() : 'Live DB'}
              </span>
            </div>
            <button type="button" className="btn btn-water" onClick={fetchCommandCenter} disabled={loading}>
              <RefreshCw size={15} /> {loading ? 'Syncing...' : 'Refresh Telemetry'}
            </button>
          </div>
        </div>
      </section>

      {error && <NoticeBanner variant="error" title="Dashboard Notice" message={error} />}

      {/* 4 MULTICOLOUR KPI CARDS */}
      <section className="ri-kpi-grid" aria-label="Resource KPI Cards">
        {/* 1. Water Resources - BLUE */}
        <div className="ri-kpi-card water">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="ri-kpi-icon water"><Droplets size={20} /></div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>Water Resources</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>Reservoir Storage</div>
              </div>
            </div>
            <StatusBadge label={waterRisk} tone={sevTone(waterRisk)} />
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#39B8FF', marginTop: 12 }}>
            {animWaterPct != null ? `${animWaterPct.toFixed(1)}%` : '--'}
            <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)', marginLeft: 6 }}>
              ({waterLatestHist?.storage_bcm != null ? `${waterLatestHist.storage_bcm} BCM` : 'BCM'})
            </span>
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>
            Next ML Forecast: <strong style={{ color: '#A8DEFF' }}>{waterNextFc?.predicted != null ? `${waterNextFc.predicted} BCM` : 'N/A'}</strong>
          </div>
          <MiniSparkline data={waterSpark} dataKey="v" color="#39B8FF" />
        </div>

        {/* 2. Electricity Supply - ORANGE/YELLOW */}
        <div className="ri-kpi-card electricity">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="ri-kpi-icon electricity"><Zap size={20} /></div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>Electricity Supply</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>State Grid Generation</div>
              </div>
            </div>
            <StatusBadge label={elecRisk} tone={sevTone(elecRisk)} />
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#FFC247', marginTop: 12 }}>
            {animElecGwh != null ? `${Math.round(animElecGwh).toLocaleString()}` : '--'}
            <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)', marginLeft: 6 }}>GWh</span>
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>
            ML Forecast: <strong style={{ color: '#FFDC75' }}>{elecNextFc?.predicted != null ? `${Number(elecNextFc.predicted).toLocaleString()} GWh` : 'N/A'}</strong>
          </div>
          <MiniSparkline data={elecSpark} dataKey="v" color="#F5A623" />
        </div>

        {/* 3. Food Production - GREEN */}
        <div className="ri-kpi-card food">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="ri-kpi-icon food"><Sprout size={20} /></div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>Food Production</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>Agricultural Output</div>
              </div>
            </div>
            <StatusBadge label={foodRisk} tone={sevTone(foodRisk)} />
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#42D98A', marginTop: 12 }}>
            {animFoodTons != null ? `${Math.round(animFoodTons).toLocaleString()}` : '--'}
            <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)', marginLeft: 6 }}>Tonnes</span>
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>
            vs Hist. Avg: <strong style={{ color: '#B7F0CE' }}>{foodTrendPct != null ? `${Number(foodTrendPct) >= 0 ? '+' : ''}${foodTrendPct}%` : 'N/A'}</strong>
          </div>
          <MiniSparkline data={foodSpark} dataKey="v" color="#19B86B" />
        </div>

        {/* 4. Resource Cost - PURPLE */}
        <div className="ri-kpi-card cost">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="ri-kpi-icon cost"><IndianRupee size={20} /></div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>Resource Cost</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>Estimated Expenditure</div>
              </div>
            </div>
            <StatusBadge label="Tracked" tone="info" />
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#A78BFA', marginTop: 12 }}>
            {animCostInr != null ? `₹${Math.round(animCostInr).toLocaleString()}` : '--'}
            <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)', marginLeft: 6 }}>INR</span>
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>
            Monthly Change:{' '}
            <strong style={{ color: '#C4B5FD' }}>
              {costKpis.monthly_change_percent != null
                ? `${costKpis.monthly_change_percent >= 0 ? '+' : ''}${costKpis.monthly_change_percent}%`
                : 'Baseline'}
            </strong>
          </div>
          <MiniSparkline data={costSpark} dataKey="v" color="#A78BFA" />
        </div>
      </section>

      {/* ROW 1: FULL-WIDTH LARGE RESOURCE TRENDS */}
      <section className="card" style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div>
            <h2 className="section-title" style={{ margin: 0, fontSize: 17 }}>Resource Trends (Historical &amp; Forecast)</h2>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Solid lines: historical data • Dashed lines: ML predictions
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="cc-filter-group">
              {[
                { id: 'all', label: 'All' },
                { id: 'water', label: 'Water' },
                { id: 'electricity', label: 'Electricity' },
                { id: 'food', label: 'Food' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`cc-filter-btn ${predResource === opt.id ? 'active' : ''}`}
                  onClick={() => setPredResource(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {predResource !== 'all' && (
              <select
                className="select"
                style={{ width: 'auto', minWidth: 130, height: 32, fontSize: 12.5 }}
                value={predRegion}
                onChange={(e) => setPredRegion(e.target.value)}
              >
                {(predPayload.regions?.length ? predPayload.regions : ['Karnataka', 'Maharashtra', 'Tamil Nadu']).map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            )}
            <div className="cc-filter-group">
              {[
                { id: '6m', label: '6 Months' },
                { id: '1y', label: '1 Year' },
                { id: 'all', label: 'All Time' },
              ].map((h) => (
                <button
                  key={h.id}
                  type="button"
                  className={`cc-filter-btn ${timeWindow === h.id ? 'active' : ''}`}
                  onClick={() => setTimeWindow(h.id)}
                >
                  {h.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {predResource !== 'all' && (
          <div style={{ marginBottom: 10 }}>
            <DangerSummaryBanner dangerSummary={predPayload.danger_summary} />
            <DangerLegendBar threshold={predPayload.threshold} />
          </div>
        )}

        <div style={{ width: '100%', height: 410 }}>
          {predResource === 'all' ? (
            <ResponsiveContainer>
              <LineChart data={filteredTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                <XAxis dataKey="date" stroke={chartColors.axisText} fontSize={11} />
                <YAxis yAxisId="left" stroke="#39B8FF" fontSize={11} domain={[0, 100]} />
                <YAxis yAxisId="right" orientation="right" stroke="#F5A623" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartColors.tooltipBg,
                    borderColor: chartColors.tooltipBorder,
                    color: chartColors.tooltipText,
                    borderRadius: 10,
                  }}
                />
                <Legend />
                <Line yAxisId="left" type="monotone" dataKey="water" name="Water Storage (%)" stroke="#39B8FF" strokeWidth={2.6} dot={{ r: 2.5 }} />
                <Line yAxisId="right" type="monotone" dataKey="electricity" name="Electricity (GWh)" stroke="#F5A623" strokeWidth={2.6} dot={{ r: 2.5 }} />
                <Line yAxisId="right" type="monotone" dataKey="food" name="Food Production (T)" stroke="#19B86B" strokeWidth={2.6} dot={{ r: 2.5 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : predLoading ? (
            <div className="cc-skeleton" style={{ height: 390 }} />
          ) : (
            <ResponsiveContainer>
              <LineChart data={filteredSingleSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                <XAxis dataKey="label" stroke={chartColors.axisText} fontSize={11} />
                <YAxis stroke={chartColors.axisText} fontSize={11} />
                <Tooltip content={<DangerTooltip unit={predPayload.threshold?.unit || ''} />} />
                <Legend />
                {predPayload.threshold?.value != null && predPayload.threshold?.direction === 'below' && (
                  <ReferenceArea y1={0} y2={predPayload.threshold.value} fill="#EF4444" fillOpacity={0.1} />
                )}
                {predPayload.threshold?.value != null && (
                  <ReferenceLine
                    y={predPayload.threshold.value}
                    stroke="#EF4444"
                    strokeDasharray="6 4"
                    strokeWidth={2}
                    label={{ value: 'DANGER THRESHOLD', position: 'insideTopRight', fill: '#EF4444', fontSize: 11, fontWeight: 700 }}
                  />
                )}
                <Line
                  type="monotone"
                  dataKey="actual"
                  name={`Historical (${predPayload.threshold?.unit || ''})`}
                  stroke={predResource === 'water' ? '#39B8FF' : predResource === 'electricity' ? '#F5A623' : '#19B86B'}
                  strokeWidth={2.6}
                  dot={{ r: 2.5 }}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="predicted"
                  name={`ML Forecast (${predPayload.threshold?.unit || ''})`}
                  stroke={predResource === 'water' ? '#168DE0' : predResource === 'electricity' ? '#FFC247' : '#42D98A'}
                  strokeWidth={2.6}
                  strokeDasharray="5 4"
                  dot={renderSeverityDot}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* ROW 2 (2 IN A ROW): B. Resource Distribution + F. Sustainability Score */}
      <section className="grid-2" style={{ marginBottom: 18 }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <PieChartIcon size={18} style={{ color: '#39B8FF' }} />
              <h2 className="section-title" style={{ margin: 0 }}>Resource Distribution</h2>
            </div>
            <p style={{ margin: '0 0 8px', fontSize: 12, color: 'var(--text-secondary)' }}>
              Balanced capacity index across Water, Electricity &amp; Food
            </p>
          </div>
          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={distributionData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={62}
                  outerRadius={94}
                  paddingAngle={4}
                >
                  {distributionData.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v) => `${v}%`}
                  contentStyle={{
                    backgroundColor: chartColors.tooltipBg,
                    borderColor: chartColors.tooltipBorder,
                    color: chartColors.tooltipText,
                    borderRadius: 10,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {distributionData.map((d) => (
              <div key={d.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 10, height: 10, borderRadius: 99, background: d.color }} />
                  {d.name}
                </span>
                <strong style={{ color: d.color }}>{d.value}%</strong>
              </div>
            ))}
          </div>
        </div>

        {/* F. Sustainability Score */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Leaf size={18} style={{ color: '#19B86B' }} />
            <h2 className="section-title" style={{ margin: 0 }}>Sustainability Score</h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '14px 0' }}>
            <svg width="152" height="152" viewBox="0 0 142 142">
              <circle cx="71" cy="71" r="56" fill="none" stroke="rgba(145, 165, 184, 0.18)" strokeWidth="12" />
              <circle
                cx="71"
                cy="71"
                r="56"
                fill="none"
                stroke={sustainabilityScore.score >= 75 ? '#19B86B' : sustainabilityScore.score >= 55 ? '#F5A623' : '#EF4444'}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={`${(sustainabilityScore.score / 100) * 351.8} 351.8`}
                transform="rotate(-90 71 71)"
              />
              <text x="71" y="68" textAnchor="middle" fill="var(--text-primary)" fontSize="28" fontWeight="800">
                {sustainabilityScore.score}
              </text>
              <text x="71" y="88" textAnchor="middle" fill="var(--text-secondary)" fontSize="11">
                / 100 Index
              </text>
            </svg>
          </div>

          <div style={{ textAlign: 'center', fontWeight: 700, fontSize: 13.5, color: '#42D98A', marginBottom: 10 }}>
            {sustainabilityScore.label}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, textAlign: 'center', fontSize: 11.5 }}>
            <div style={{ padding: 8, borderRadius: 10, background: 'var(--bg-secondary)' }}>
              <div style={{ fontWeight: 800, color: '#19B86B', fontSize: 15 }}>{sustainabilityScore.safeCount}/3</div>
              <div style={{ color: 'var(--text-secondary)' }}>Safe Modules</div>
            </div>
            <div style={{ padding: 8, borderRadius: 10, background: 'var(--bg-secondary)' }}>
              <div style={{ fontWeight: 800, color: '#F5A623', fontSize: 15 }}>{sustainabilityScore.warnCount}</div>
              <div style={{ color: 'var(--text-secondary)' }}>Warnings</div>
            </div>
            <div style={{ padding: 8, borderRadius: 10, background: 'var(--bg-secondary)' }}>
              <div style={{ fontWeight: 800, color: '#EF4444', fontSize: 15 }}>{sustainabilityScore.critCount}</div>
              <div style={{ color: 'var(--text-secondary)' }}>Critical</div>
            </div>
          </div>
        </div>
      </section>

      {/* ROW 3 (2 IN A ROW): C. Recent Alerts + E. AI & Anomaly Insights */}
      <section className="grid-2" style={{ marginBottom: 18 }}>
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldAlert size={18} style={{ color: '#F5A623' }} />
              <h2 className="section-title" style={{ margin: 0 }}>Recent Resource Alerts</h2>
            </div>
            <Link to="/alerts" style={{ fontSize: 12.5, color: '#39B8FF', textDecoration: 'none', fontWeight: 600 }}>
              View All Alerts <ArrowRight size={13} style={{ verticalAlign: 'middle' }} />
            </Link>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {alerts.length === 0 ? (
              <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-secondary)' }}>
                No active shortage alerts detected.
              </div>
            ) : (
              alerts.slice(0, 4).map((a) => {
                const rType = (a.resource_type || 'water').toLowerCase();
                return (
                  <div key={a.id} className={`ri-alert-row ${rType}`}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 13, textTransform: 'capitalize' }}>
                        {rType} — {a.region || 'All Regions'}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {a.alert_message}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                      <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{a.expected_date || 'Pending'}</span>
                      <StatusBadge label={a.risk_level} tone={sevTone(a.risk_level)} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={18} style={{ color: '#A78BFA' }} />
              <h2 className="section-title" style={{ margin: 0 }}>AI &amp; Anomaly Insights</h2>
            </div>
            <Link to="/analytics" style={{ fontSize: 12.5, color: '#A78BFA', textDecoration: 'none', fontWeight: 600 }}>
              View Details <ArrowRight size={13} style={{ verticalAlign: 'middle' }} />
            </Link>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {anomalies.slice(0, 4).map((an) => (
              <div key={an.id} className="ri-alert-row" style={{ borderLeftColor: '#A78BFA' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13, textTransform: 'capitalize' }}>
                    {an.resource_type} Anomaly • {an.region || 'India'}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{an.explanation}</div>
                </div>
                <StatusBadge label={an.severity || 'WATCH'} tone={sevTone(an.severity)} />
              </div>
            ))}
            {anomalies.length === 0 && (
              <div style={{ padding: 14, borderRadius: 10, background: 'var(--bg-secondary)', fontSize: 12.5, color: 'var(--text-secondary)', display: 'flex', gap: 8, alignItems: 'center' }}>
                <AlertTriangle size={15} style={{ color: '#19B86B' }} />
                <span>All monitored resource series are currently within expected Z-score statistical bounds.</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ROW 4: D. Key Resource Insights */}
      <section className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <TrendingUp size={18} style={{ color: '#39B8FF' }} />
          <h2 className="section-title" style={{ margin: 0 }}>Key Resource Insights</h2>
        </div>
        <div className="grid-3">
          <div className="ri-alert-row water">
            <div>
              <div style={{ fontWeight: 700, fontSize: 13, color: '#A8DEFF' }}>Water Trend</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                Latest reservoir storage is {waterLatestHist?.storage_bcm ?? '--'} BCM with next ML projection at {waterNextFc?.predicted ?? '--'} BCM.
              </div>
            </div>
          </div>
          <div className="ri-alert-row electricity">
            <div>
              <div style={{ fontWeight: 700, fontSize: 13, color: '#FFDC75' }}>Electricity Outlook</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                Karnataka generation stands at {kaMap?.electricity_generation_gwh ? `${Number(kaMap.electricity_generation_gwh).toLocaleString()} GWh` : '--'} vs estimated demand of {kaMap?.electricity_estimated_demand_gwh ? `${Number(kaMap.electricity_estimated_demand_gwh).toLocaleString()} GWh` : '--'}.
              </div>
            </div>
          </div>
          <div className="ri-alert-row food">
            <div>
              <div style={{ fontWeight: 700, fontSize: 13, color: '#B7F0CE' }}>Crop Forecast</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                Next seasonal forecast is {foodNextFc?.predicted ? `${Number(foodNextFc.predicted).toLocaleString()} Tonnes` : '--'} ({foodTrendPct != null ? `${foodTrendPct}% vs historical avg` : 'Random Forest model'}).
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
