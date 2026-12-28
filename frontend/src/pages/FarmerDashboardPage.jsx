import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  TrendingUp,
  Droplets,
  IndianRupee,
  GitCompare,
  Sprout,
  Award,
  CheckCircle2,
  Sun,
  Moon,
  ArrowRight,
  Zap,
  Filter,
  FileText,
  Settings,
  Lightbulb,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import api, { getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import NoticeBanner from '../components/NoticeBanner';
import StatusBadge from '../components/StatusBadge';

const CROP_VISUAL = (name) => {
  const c = String(name || '').toLowerCase();
  if (c.includes('rice') || c.includes('paddy')) return '🌾';
  if (c.includes('wheat')) return '🌿';
  if (c.includes('maize') || c.includes('corn')) return '🌽';
  if (c.includes('sugarcane')) return '🎋';
  if (c.includes('cotton')) return '☁️';
  if (c.includes('coconut') || c.includes('arecanut')) return '🌴';
  if (c.includes('banana')) return '🍌';
  if (c.includes('groundnut') || c.includes('soyabean')) return '🥜';
  if (c.includes('onion')) return '🧅';
  if (c.includes('potato')) return '🥔';
  if (c.includes('sunflower')) return '🌻';
  return '🌱';
};

export default function FarmerDashboardPage() {
  const { user, permissions } = useAuth();
  const { theme, setTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  // Active tab controlled by the dedicated Farmer sidebar in AppLayout via ?tab= (only for Farmer role)
  const isFarmerUser = permissions.role === 'farmer';
  const activeSection = isFarmerUser ? (new URLSearchParams(location.search).get('tab') || 'overview') : 'overview';

  // Overview filters
  const [options, setOptions] = useState({
    states: ['Karnataka'],
    districts: [],
    seasons: ['Kharif', 'Rabi', 'Summer'],
    crops: ['Rice', 'Maize', 'Wheat', 'Ragi'],
  });
  const [selectedState, setSelectedState] = useState('Karnataka');
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [selectedSeason, setSelectedSeason] = useState('Kharif');
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const [intel, setIntel] = useState(null);
  const [intelLoading, setIntelLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  // Smart Crop Advisor state
  const [advForm, setAdvForm] = useState({
    state: 'Karnataka',
    district: '',
    land_area: '2',
    area_unit: 'hectares',
    season: 'Kharif',
    irrigation_available: 'yes',
  });
  const [advResult, setAdvResult] = useState(null);
  const [advHistory, setAdvHistory] = useState([]);
  const [advLoading, setAdvLoading] = useState(false);

  // Crop Production Prediction state
  const [prodForm, setProdForm] = useState({
    crop: 'Rice',
    state: 'Karnataka',
    district: '',
    season: 'Kharif',
    land_area: '2',
    area_unit: 'hectares',
  });
  const [prodResult, setProdResult] = useState(null);
  const [prodSeries, setProdSeries] = useState([]);
  const [prodLoading, setProdLoading] = useState(false);

  // Smart Irrigation Advisor state
  const [irrForm, setIrrForm] = useState({
    crop: 'Rice',
    state: 'Karnataka',
    land_area: '2',
    area_unit: 'hectares',
  });
  const [irrResult, setIrrResult] = useState(null);
  const [irrLoading, setIrrLoading] = useState(false);

  // Crop Profitability Calculator state
  const [profForm, setProfForm] = useState({
    crop: 'Rice',
    state: 'Karnataka',
    district: '',
    season: 'Kharif',
    land_area: '2',
    area_unit: 'hectares',
    cultivation_expenses: '95000',
    selling_price: '24000',
  });
  const [profResult, setProfResult] = useState(null);
  const [profLoading, setProfLoading] = useState(false);

  // Crop Comparison state
  const [cmpCrops, setCmpCrops] = useState(['Rice', 'Maize', 'Ragi']);
  const [cmpSeason, setCmpSeason] = useState('Kharif');
  const [cmpArea, setCmpArea] = useState('2');
  const [cmpPrice, setCmpPrice] = useState('22000');
  const [cmpResult, setCmpResult] = useState(null);
  const [cmpLoading, setCmpLoading] = useState(false);

  // Agricultural Alerts state
  const [agriAlerts, setAgriAlerts] = useState({
    shortage_alerts: [],
    notifications: [],
    anomalies: [],
    weather_note: '',
  });

  const loadOptionsAndAlerts = useCallback(async (st) => {
    try {
      const [optRes, alRes, recRes] = await Promise.all([
        api.get('/farmer/options', { params: { state: st } }),
        api.get('/farmer/alerts', { params: { state: st } }),
        api.get('/farmer/recommendations'),
      ]);
      setOptions(optRes.data);
      setAgriAlerts(alRes.data);
      setAdvHistory(recRes.data.recommendations || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }, []);

  const loadIntelligence = useCallback(async () => {
    setIntelLoading(true);
    setError('');
    try {
      const res = await api.get('/farmer/intelligence', {
        params: {
          state: selectedState,
          district: selectedDistrict || undefined,
          season: selectedSeason,
          year: selectedYear || undefined,
          category: selectedCategory,
        },
      });
      setIntel(res.data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIntelLoading(false);
    }
  }, [selectedState, selectedDistrict, selectedSeason, selectedYear, selectedCategory]);

  useEffect(() => {
    loadOptionsAndAlerts(selectedState);
  }, [selectedState, loadOptionsAndAlerts]);

  useEffect(() => {
    loadIntelligence();
  }, [loadIntelligence]);

  useEffect(() => {
    if (activeSection === 'production') {
      api
        .get('/farmer/crop-trend', {
          params: { crop: prodForm.crop, state: prodForm.state, season: prodForm.season },
        })
        .then((res) => setProdSeries(res.data.series || []))
        .catch(() => {});
    }
  }, [activeSection, prodForm.crop, prodForm.state, prodForm.season]);

  const handleRecommend = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    setAdvLoading(true);
    try {
      const res = await api.post('/farmer/recommend-crops', {
        ...advForm,
        land_area: Number(advForm.land_area),
        irrigation_available:
          advForm.irrigation_available === 'yes'
            ? true
            : advForm.irrigation_available === 'no'
            ? false
            : null,
      });
      setAdvResult(res.data);
      setMsg(`Generated top ${res.data.top_recommendations?.length || 0} crop recommendation(s) for ${res.data.state} (${res.data.season}).`);
      const hist = await api.get('/farmer/recommendations');
      setAdvHistory(hist.data.recommendations || []);
      loadIntelligence();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setAdvLoading(false);
    }
  };

  const handlePredictCrop = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    setProdLoading(true);
    try {
      const res = await api.post('/farmer/predict-crop', {
        ...prodForm,
        land_area: Number(prodForm.land_area),
      });
      setProdResult(res.data);
      if (res.data.series) setProdSeries(res.data.series);
      setMsg(`Predicted production: ${Number(res.data.expected_production_tons).toLocaleString()} Tonnes.`);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setProdLoading(false);
    }
  };

  const handleIrrigation = async (e) => {
    e.preventDefault();
    setError('');
    setIrrLoading(true);
    try {
      const res = await api.post('/farmer/irrigation-advice', {
        ...irrForm,
        land_area: Number(irrForm.land_area),
      });
      setIrrResult(res.data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIrrLoading(false);
    }
  };

  const handleProfitability = async (e) => {
    e.preventDefault();
    setError('');
    setProfLoading(true);
    try {
      const res = await api.post('/farmer/profitability', {
        ...profForm,
        land_area: Number(profForm.land_area),
        cultivation_expenses: Number(profForm.cultivation_expenses),
        selling_price: Number(profForm.selling_price),
      });
      setProfResult(res.data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setProfLoading(false);
    }
  };

  const handleCompare = async (e) => {
    e.preventDefault();
    setError('');
    setCmpLoading(true);
    try {
      const res = await api.post('/farmer/compare-crops', {
        crops: cmpCrops,
        state: selectedState,
        season: cmpSeason,
        land_area: Number(cmpArea),
        selling_price_per_tonne: cmpPrice ? Number(cmpPrice) : null,
      });
      setCmpResult(res.data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setCmpLoading(false);
    }
  };

  const toggleCmpCrop = (crop) => {
    setCmpCrops((prev) =>
      prev.includes(crop) ? prev.filter((c) => c !== crop) : prev.length < 6 ? [...prev, crop] : prev
    );
  };

  const sum = intel?.summary || {};
  const tooltipDark = {
    backgroundColor: '#0A1E1A',
    borderColor: 'rgba(52,211,153,0.4)',
    color: '#F8FAFC',
    borderRadius: 10,
  };
  const quickCropList = options.crops.slice(0, 18);

  return (
    <div className="farmer-shell">
      {/* Header Banner */}
      <section className="farmer-hero">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 14,
              background: 'rgba(16,185,129,0.22)',
              border: '1px solid rgba(52,211,153,0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Sprout size={28} color="#6EE7B7" />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>
              Agricultural Intelligence Workspace
            </h1>
            <p style={{ margin: '2px 0 0', fontSize: 13, color: '#D1FAE5' }}>
              Welcome, {user?.name || user?.full_name || 'Farmer'} • Real dataset analytics, Random Forest forecasts &amp; irrigation guidance
            </p>
          </div>
        </div>
        {isFarmerUser && (
          <button
            type="button"
            className="btn farmer-green-btn"
            onClick={() => navigate('/farmer?tab=advisor')}
          >
            <Sparkles size={15} /> Smart Crop Advisor
          </button>
        )}
      </section>

      {error && <NoticeBanner variant="error" title="Farmer Workspace Notice" message={error} />}
      {msg && (
        <div className="notice-banner" style={{ borderColor: '#10B981', background: 'rgba(16,185,129,0.14)', color: '#ECFDF5', display: 'flex', gap: 8, alignItems: 'center', marginBottom: 0 }}>
          <CheckCircle2 size={16} style={{ color: '#34D399', flexShrink: 0 }} />
          <span>{msg}</span>
        </div>
      )}

      {/* =====================================================================
          1. FARMER OVERVIEW (A–G + 5 FILTERS)
          ===================================================================== */}
      {activeSection === 'overview' && (
        <>
          {/* 5 Functional Filters */}
          <section className="farmer-filter-bar" aria-label="Overview Filters">
            <div className="field-group" style={{ minWidth: 0 }}>
              <label className="field-label"><Filter size={11} /> State</label>
              <select
                className="select"
                value={selectedState}
                onChange={(e) => {
                  const s = e.target.value;
                  setSelectedState(s);
                  setSelectedDistrict('');
                  setAdvForm((f) => ({ ...f, state: s, district: '' }));
                }}
              >
                {options.states.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
            </div>
            <div className="field-group" style={{ minWidth: 0 }}>
              <label className="field-label">District</label>
              <select className="select" value={selectedDistrict} onChange={(e) => setSelectedDistrict(e.target.value)}>
                <option value="">All Districts</option>
                {options.districts.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div className="field-group" style={{ minWidth: 0 }}>
              <label className="field-label">Season</label>
              <select className="select" value={selectedSeason} onChange={(e) => setSelectedSeason(e.target.value)}>
                <option value="Kharif">Kharif</option>
                <option value="Rabi">Rabi</option>
                <option value="Zaid">Zaid (Summer)</option>
                <option value="All">All Seasons</option>
              </select>
            </div>
            <div className="field-group" style={{ minWidth: 0 }}>
              <label className="field-label">Year</label>
              <select className="select" value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)}>
                <option value="">Latest Available</option>
                {(intel?.available_years || []).map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
            <div className="field-group" style={{ minWidth: 0 }}>
              <label className="field-label">Crop Category</label>
              <select className="select" value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)}>
                {(intel?.categories || ['All', 'Cereals', 'Pulses', 'Oilseeds', 'Cash Crops', 'Horticulture & Other']).map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
          </section>

          {/* A. 6 Agricultural Summary Cards */}
          <section className="farmer-summary-grid" aria-label="Agricultural Summary Cards">
            <div className="farmer-summary-card">
              <div className="field-label">Best Crop (Current Season)</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: '#34D399', marginTop: 4 }}>{sum.best_crop || '--'}</div>
              <div style={{ fontSize: 11.5, color: '#94A3B8' }}>{selectedSeason} • {selectedState}</div>
            </div>
            <div className="farmer-summary-card" style={{ borderTopColor: '#34D399' }}>
              <div className="field-label">Highest Predicted Yield</div>
              <div style={{ fontSize: 18, fontWeight: 800, marginTop: 4 }}>
                {sum.highest_yield_t_ha != null ? `${sum.highest_yield_t_ha} t/ha` : '--'}
              </div>
              <div style={{ fontSize: 11.5, color: '#94A3B8' }}>{sum.highest_yield_crop || 'ML Estimate'}</div>
            </div>
            <div className="farmer-summary-card" style={{ borderTopColor: '#F59E0B' }}>
              <div className="field-label">Most Produced (Prev. Year)</div>
              <div style={{ fontSize: 17, fontWeight: 800, color: '#FBBF24', marginTop: 4 }}>{sum.most_produced_prev_crop || '--'}</div>
              <div style={{ fontSize: 11.5, color: '#94A3B8' }}>
                {sum.most_produced_prev_tonnes != null ? `${Number(sum.most_produced_prev_tonnes).toLocaleString()} T (${sum.most_produced_prev_year || ''})` : 'Historical'}
              </div>
            </div>
            <div className="farmer-summary-card" style={{ borderTopColor: '#8B5CF6' }}>
              <div className="field-label">Highest Est. Future Demand</div>
              <div style={{ fontSize: 17, fontWeight: 800, color: '#C4B5FD', marginTop: 4 }}>{sum.highest_demand_crop || '--'}</div>
              <div style={{ fontSize: 11.5, color: '#94A3B8' }}>{sum.highest_demand_category || 'Estimate'} (Proxy)</div>
            </div>
            <div className="farmer-summary-card" style={{ borderTopColor: '#06B6D4' }}>
              <div className="field-label">Water Availability</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: '#38BDF8', marginTop: 4 }}>
                {sum.water_storage_percent != null ? `${sum.water_storage_percent}%` : '--'}
              </div>
              <div style={{ fontSize: 11.5, color: '#94A3B8' }}>{sum.water_status || 'Regional status'}</div>
            </div>
            <div className="farmer-summary-card" style={{ borderTopColor: '#10B981' }}>
              <div className="field-label">Total Recommendations</div>
              <div style={{ fontSize: 18, fontWeight: 800, marginTop: 4 }}>{sum.recommendations_saved ?? 0}</div>
              <div style={{ fontSize: 11.5, color: '#94A3B8' }}>Saved in MySQL</div>
            </div>
          </section>

          {/* B. Best Crops to Grow Now */}
          <section className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
              <h2 className="section-title" style={{ margin: 0 }}>Best Crops to Grow Now ({selectedSeason} — {selectedState})</h2>
              <span style={{ fontSize: 11.5, color: '#6EE7B7' }}>Historical-data-based ML ranking</span>
            </div>
            {intelLoading ? (
              <div className="cc-skeleton" style={{ height: 140 }} />
            ) : (
              <div className="grid-4">
                {(intel?.best_crops_now || []).map((crop) => (
                  <div key={crop.crop} className={`farmer-rec-card ${crop.rank === 1 ? 'rank-1' : ''}`}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <span className="farmer-rank-badge"><Award size={11} /> #{crop.rank} Suitable</span>
                      <StatusBadge label={crop.water_tier} tone={crop.water_tier === 'low' ? 'Loaded' : crop.water_tier === 'high' ? 'Warning' : 'info'} />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                      <div className="farmer-crop-art" aria-hidden="true">{CROP_VISUAL(crop.crop)}</div>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: 15.5, color: '#ECFDF5' }}>{crop.crop}</div>
                        <div style={{ fontSize: 11.5, color: '#94A3B8' }}>{crop.district} • {crop.season}</div>
                      </div>
                    </div>
                    <div style={{ fontSize: 12, color: '#CBD5E1', lineHeight: 1.5 }}>
                      <div>Predicted Yield: <strong style={{ color: '#34D399' }}>{crop.predicted_yield_t_ha} t/ha</strong></div>
                      <div>Hist. Avg Yield: <strong>{crop.historical_yield_t_ha} t/ha</strong> ({crop.last_recorded_year})</div>
                      <div>Irrigation Est.: <strong>~{crop.water_mm} mm/season</strong></div>
                    </div>
                    <div style={{ fontSize: 11.5, color: '#94A3B8', marginTop: 8, paddingTop: 7, borderTop: '1px dashed rgba(148,163,184,0.2)' }}>
                      {crop.reason}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* C. Predicted Crop Production (Large Chart + Crop Comparison) */}
          <section className="grid-2">
            <div className="card">
              <h2 className="section-title">Historical vs Predicted Trend — {intel?.trend_crop_name || 'Rice'} (2005–2027)</h2>
              <div style={{ width: '100%', height: 290 }}>
                <ResponsiveContainer>
                  <LineChart data={intel?.trend_series || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                    <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} />
                    <YAxis stroke="#94A3B8" fontSize={11} />
                    <Tooltip contentStyle={tooltipDark} />
                    <Legend />
                    <Line type="monotone" dataKey="actual" name="Historical (Tonnes)" stroke="#34D399" strokeWidth={2.5} dot={{ r: 2.5 }} connectNulls />
                    <Line type="monotone" dataKey="predicted" name="ML Predicted (Tonnes)" stroke="#38BDF8" strokeWidth={2.5} strokeDasharray="5 3" dot={{ r: 3 }} connectNulls />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card">
              <h2 className="section-title">Crop-wise Predicted vs Historical Yield (t/ha)</h2>
              <div style={{ width: '100%', height: 290 }}>
                <ResponsiveContainer>
                  <BarChart data={intel?.predicted_vs_historical || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                    <XAxis dataKey="crop" stroke="#94A3B8" fontSize={10.5} />
                    <YAxis stroke="#94A3B8" fontSize={11} />
                    <Tooltip contentStyle={tooltipDark} />
                    <Legend />
                    <Bar dataKey="historical_yield_t_ha" name="Historical (t/ha)" fill="#059669" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="predicted_yield_t_ha" name="Predicted (t/ha)" fill="#38BDF8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* D. Previous-Year Agricultural Trends & E. Future Crop Demand Intelligence */}
          <section className="grid-2">
            <div className="card">
              <h2 className="section-title">Previous-Year Agricultural Trends ({intel?.selected_year || 'Latest'})</h2>
              <div className="table-wrap" style={{ maxHeight: 280, overflowY: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr><th>Crop</th><th>Area (ha)</th><th>Production (T)</th><th>YoY %</th></tr>
                  </thead>
                  <tbody>
                    {(intel?.previous_year_trends || []).map((row) => (
                      <tr key={row.crop}>
                        <td style={{ fontWeight: 600 }}>{CROP_VISUAL(row.crop)} {row.crop}</td>
                        <td>{Number(row.area_ha).toLocaleString()}</td>
                        <td>{Number(row.production_tonnes).toLocaleString()}</td>
                        <td style={{ color: row.yoy_change_percent == null ? '#94A3B8' : row.yoy_change_percent >= 0 ? '#34D399' : '#F87171', fontWeight: 700 }}>
                          {row.yoy_change_percent != null ? `${row.yoy_change_percent > 0 ? '+' : ''}${row.yoy_change_percent}%` : 'N/A'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, flexWrap: 'wrap', gap: 6 }}>
                <h2 className="section-title" style={{ margin: 0 }}>Future Crop Demand Intelligence</h2>
                <StatusBadge label="Estimate Proxy" tone="Warning" />
              </div>
              <div style={{ width: '100%', height: 225 }}>
                <ResponsiveContainer>
                  <BarChart data={intel?.demand_intelligence || []} layout="vertical" margin={{ left: 10, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                    <XAxis type="number" domain={[0, 100]} stroke="#94A3B8" fontSize={11} />
                    <YAxis type="category" dataKey="crop" stroke="#94A3B8" fontSize={11} width={85} />
                    <Tooltip contentStyle={tooltipDark} />
                    <Bar dataKey="demand_index" name="Est. Demand Index" fill="#8B5CF6" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div style={{ fontSize: 11, color: '#94A3B8', marginTop: 4 }}>{intel?.demand_disclaimer}</div>
            </div>
          </section>

          {/* F. Smart Water & Irrigation Insights + G. Agricultural Opportunity Insights */}
          <section className="grid-2">
            <div className="card">
              <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Droplets size={18} style={{ color: '#38BDF8' }} /> Smart Water &amp; Irrigation Insights
              </h2>
              <div className="cc-metric-row"><span>Reservoir Storage ({selectedState})</span><strong style={{ color: '#38BDF8' }}>{intel?.water_insights?.latest_storage_percent != null ? `${intel.water_insights.latest_storage_percent}%` : 'N/A'}</strong></div>
              <div className="cc-metric-row"><span>Availability Status</span><strong>{intel?.water_insights?.availability_status || 'Unavailable'}</strong></div>
              <div className="cc-metric-row"><span>Irrigation Suitability</span><strong>{intel?.water_insights?.irrigation_suitability}</strong></div>
              <div style={{ marginTop: 10, fontSize: 12, color: '#6EE7B7', fontWeight: 700 }}>Water-Efficient Crop Suggestions:</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                {(intel?.water_insights?.water_efficient_crops || []).map((c) => (
                  <span key={c.crop} className="badge" style={{ background: 'rgba(16,185,129,0.16)', color: '#6EE7B7', border: '1px solid rgba(52,211,153,0.35)' }}>
                    {CROP_VISUAL(c.crop)} {c.crop} (~{c.water_mm} mm)
                  </span>
                ))}
              </div>
            </div>

            <div className="card">
              <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Lightbulb size={18} style={{ color: '#FBBF24' }} /> Agricultural Opportunity Insights
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                {(intel?.opportunities || []).map((op, idx) => (
                  <div key={idx} style={{ padding: '10px 12px', borderRadius: 10, background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(52,211,153,0.22)', fontSize: 12.5 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                      <strong style={{ color: '#ECFDF5' }}>{op.title}</strong>
                      <span className="badge badge-info" style={{ fontSize: 10.5 }}>{op.type}</span>
                    </div>
                    <div style={{ color: '#CBD5E1' }}>{op.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </>
      )}

      {/* 2. SMART CROP ADVISOR */}
      {activeSection === 'advisor' && (
        <>
          <NoticeBanner
            variant="info"
            title="Historical-Data-Based Crop Recommendations"
            message="Rankings use actual records from agriculture_features.csv and trained food_model.pkl (Random Forest). Soil nutrients (NPK/pH), rainfall, temperature, and live market prices are NOT present in this dataset."
          />
          <form onSubmit={handleRecommend} className="card">
            <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={18} style={{ color: '#34D399' }} /> Smart Crop Advisor
            </h2>
            <div className="grid-3" style={{ marginBottom: 14 }}>
              <div className="field-group">
                <label className="field-label">State</label>
                <select className="select" value={advForm.state} onChange={(e) => { setAdvForm({ ...advForm, state: e.target.value, district: '' }); setSelectedState(e.target.value); }}>
                  {options.states.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="field-group">
                <label className="field-label">District (Optional)</label>
                <select className="select" value={advForm.district} onChange={(e) => setAdvForm({ ...advForm, district: e.target.value })}>
                  <option value="">All Districts (State Average)</option>
                  {options.districts.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div className="field-group">
                <label className="field-label">Season</label>
                <select className="select" value={advForm.season} onChange={(e) => setAdvForm({ ...advForm, season: e.target.value })}>
                  <option value="Kharif">Kharif</option>
                  <option value="Rabi">Rabi</option>
                  <option value="Zaid">Zaid (Summer)</option>
                  <option value="Whole Year">Whole Year</option>
                </select>
              </div>
              <div className="field-group">
                <label className="field-label">Available Land Area</label>
                <input type="number" step="0.1" min="0.1" className="input" value={advForm.land_area} onChange={(e) => setAdvForm({ ...advForm, land_area: e.target.value })} required />
              </div>
              <div className="field-group">
                <label className="field-label">Area Unit</label>
                <select className="select" value={advForm.area_unit} onChange={(e) => setAdvForm({ ...advForm, area_unit: e.target.value })}>
                  <option value="hectares">Hectares</option>
                  <option value="acres">Acres</option>
                </select>
              </div>
              <div className="field-group">
                <label className="field-label">Irrigation Availability</label>
                <select className="select" value={advForm.irrigation_available} onChange={(e) => setAdvForm({ ...advForm, irrigation_available: e.target.value })}>
                  <option value="yes">Yes — Irrigated</option>
                  <option value="no">No — Rainfed / Limited</option>
                  <option value="">Not Specified</option>
                </select>
              </div>
            </div>
            <button type="submit" className="btn farmer-green-btn" disabled={advLoading}>
              <Sparkles size={15} /> {advLoading ? 'Analyzing...' : 'Recommend Top 3 Crops'}
            </button>
          </form>

          {advResult && (
            <>
              <div className="grid-3">
                {(advResult.top_recommendations || []).map((rec) => (
                  <div key={rec.crop} className={`farmer-rec-card ${rec.rank === 1 ? 'rank-1' : ''}`}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span className="farmer-rank-badge"><Award size={12} /> Rank #{rec.rank}</span>
                      <StatusBadge label={`Water: ${rec.water_tier}`} tone={rec.water_tier === 'low' ? 'Loaded' : rec.water_tier === 'high' ? 'Warning' : 'info'} />
                    </div>
                    <h3 style={{ margin: '4px 0', fontSize: 18, color: '#34D399' }}>{CROP_VISUAL(rec.crop)} {rec.crop}</h3>
                    <div className="kpi-value" style={{ fontSize: 22, marginBottom: 6 }}>{Number(rec.predicted_production_tonnes).toLocaleString()} Tonnes</div>
                    <div style={{ fontSize: 12.5, color: '#CBD5E1' }}>
                      <div>Yield: <strong>{rec.production_per_hectare} t/ha</strong> ({rec.production_per_acre} t/acre)</div>
                      <div>Est. Water Need: <strong>{Number(rec.estimated_water_kl).toLocaleString()} kL</strong></div>
                    </div>
                    <div style={{ fontSize: 12, color: '#94A3B8', marginTop: 8, paddingTop: 8, borderTop: '1px dashed rgba(148,163,184,0.2)' }}>{rec.explanation}</div>
                  </div>
                ))}
              </div>
              <div className="card">
                <h3 className="section-title">Candidate Crop Yield Comparison (t/ha)</h3>
                <div style={{ width: '100%', height: 270 }}>
                  <ResponsiveContainer>
                    <BarChart data={advResult.all_candidates || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                      <XAxis dataKey="crop" stroke="#94A3B8" fontSize={11} />
                      <YAxis stroke="#94A3B8" fontSize={11} />
                      <Tooltip contentStyle={tooltipDark} />
                      <Legend />
                      <Bar dataKey="production_per_hectare" name="Predicted (t/ha)" fill="#10B981" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="historical_yield_t_ha" name="Historical Avg (t/ha)" fill="#38BDF8" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          )}

          {advHistory.length > 0 && (
            <div className="card">
              <h3 className="section-title">Recent Recommendation History</h3>
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>State</th><th>Season</th><th>Area (ha)</th><th>Top Recommended Crops</th><th>Date</th></tr></thead>
                  <tbody>
                    {advHistory.slice(0, 8).map((h) => (
                      <tr key={h.id}>
                        <td>{h.state}{h.district ? ` (${h.district})` : ''}</td>
                        <td>{h.season}</td>
                        <td>{h.land_area_ha}</td>
                        <td>{(h.recommendations || []).map((c) => c.crop).join(', ')}</td>
                        <td style={{ fontSize: 12 }}>{h.created_at ? new Date(h.created_at).toLocaleString() : 'N/A'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* 3. CROP PRODUCTION PREDICTION */}
      {activeSection === 'production' && (
        <>
          <form onSubmit={handlePredictCrop} className="card">
            <h2 className="section-title">Crop Production Prediction (food_model.pkl)</h2>
            <div className="grid-3" style={{ marginBottom: 14 }}>
              <div className="field-group"><label className="field-label">Crop</label><select className="select" value={prodForm.crop} onChange={(e) => setProdForm({ ...prodForm, crop: e.target.value })}>{options.crops.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
              <div className="field-group"><label className="field-label">State</label><select className="select" value={prodForm.state} onChange={(e) => setProdForm({ ...prodForm, state: e.target.value })}>{options.states.map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
              <div className="field-group"><label className="field-label">Season</label><select className="select" value={prodForm.season} onChange={(e) => setProdForm({ ...prodForm, season: e.target.value })}><option value="Kharif">Kharif</option><option value="Rabi">Rabi</option><option value="Summer">Summer</option><option value="Whole Year">Whole Year</option></select></div>
              <div className="field-group"><label className="field-label">District (Optional)</label><input className="input" placeholder="e.g. SHIMOGA" value={prodForm.district} onChange={(e) => setProdForm({ ...prodForm, district: e.target.value })} /></div>
              <div className="field-group"><label className="field-label">Land Area</label><input type="number" step="0.1" min="0.1" className="input" value={prodForm.land_area} onChange={(e) => setProdForm({ ...prodForm, land_area: e.target.value })} /></div>
              <div className="field-group"><label className="field-label">Unit</label><select className="select" value={prodForm.area_unit} onChange={(e) => setProdForm({ ...prodForm, area_unit: e.target.value })}><option value="hectares">Hectares</option><option value="acres">Acres</option></select></div>
            </div>
            <button type="submit" className="btn farmer-green-btn" disabled={prodLoading}><TrendingUp size={15} /> {prodLoading ? 'Predicting...' : 'Predict Crop Production'}</button>
          </form>

          {prodResult && (
            <div className="grid-3">
              <div className="card"><div className="field-label">Predicted Production</div><div className="kpi-value" style={{ color: '#34D399' }}>{Number(prodResult.expected_production_tons).toLocaleString()} T</div></div>
              <div className="card"><div className="field-label">Historical Average</div><div className="kpi-value">{prodResult.historical_average_tons != null ? `${Number(prodResult.historical_average_tons).toLocaleString()} T` : '--'}</div></div>
              <div className="card"><div className="field-label">Supply Risk Level</div><div style={{ marginTop: 8 }}><StatusBadge label={prodResult.risk_level || 'low'} /></div></div>
            </div>
          )}

          <div className="card">
            <h3 className="section-title">Historical &amp; Forecast Production Trend — {prodForm.crop} ({prodForm.state})</h3>
            <div style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer>
                <LineChart data={prodSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                  <XAxis dataKey="label" stroke="#94A3B8" fontSize={11.5} />
                  <YAxis stroke="#94A3B8" fontSize={11.5} />
                  <Tooltip contentStyle={tooltipDark} />
                  <Legend />
                  <Line type="monotone" dataKey="actual" name="Historical (Tonnes)" stroke="#34D399" strokeWidth={2.5} connectNulls />
                  <Line type="monotone" dataKey="predicted" name="ML Predicted (Tonnes)" stroke="#38BDF8" strokeWidth={2.5} strokeDasharray="5 3" connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}

      {/* 4. SMART IRRIGATION ADVISOR */}
      {activeSection === 'irrigation' && (
        <>
          <form onSubmit={handleIrrigation} className="card">
            <h2 className="section-title"><Droplets size={18} style={{ color: '#38BDF8', verticalAlign: 'middle' }} /> Smart Irrigation Advisor</h2>
            <div className="grid-4" style={{ marginBottom: 14 }}>
              <div className="field-group"><label className="field-label">Crop</label><select className="select" value={irrForm.crop} onChange={(e) => setIrrForm({ ...irrForm, crop: e.target.value })}>{options.crops.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
              <div className="field-group"><label className="field-label">State</label><select className="select" value={irrForm.state} onChange={(e) => setIrrForm({ ...irrForm, state: e.target.value })}>{options.states.map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
              <div className="field-group"><label className="field-label">Land Area</label><input type="number" step="0.1" min="0.1" className="input" value={irrForm.land_area} onChange={(e) => setIrrForm({ ...irrForm, land_area: e.target.value })} /></div>
              <div className="field-group"><label className="field-label">Unit</label><select className="select" value={irrForm.area_unit} onChange={(e) => setIrrForm({ ...irrForm, area_unit: e.target.value })}><option value="hectares">Hectares</option><option value="acres">Acres</option></select></div>
            </div>
            <button type="submit" className="btn farmer-green-btn" disabled={irrLoading}><Droplets size={15} /> {irrLoading ? 'Estimating...' : 'Estimate Water Requirement'}</button>
          </form>

          {irrResult && (
            <div className="grid-2">
              <div className="card">
                <h3 className="section-title">Water Requirement Summary — {irrResult.crop}</h3>
                <div className="cc-metric-row"><span>Seasonal Depth</span><strong>{irrResult.water_requirement_mm_per_season} mm</strong></div>
                <div className="cc-metric-row"><span>Total Needed ({irrResult.land_area_ha} ha)</span><strong>{Number(irrResult.total_water_kl).toLocaleString()} kL</strong></div>
                <div className="cc-metric-row"><span>Avg Daily Requirement</span><strong>{Number(irrResult.estimated_daily_litres).toLocaleString()} L/day</strong></div>
                <div className="cc-metric-row"><span>Water Tier</span><StatusBadge label={irrResult.water_tier} tone={irrResult.water_tier === 'low' ? 'Loaded' : irrResult.water_tier === 'high' ? 'Warning' : 'info'} /></div>
                <div className="cc-metric-row"><span>Reservoir Storage ({irrResult.state})</span><strong>{irrResult.regional_water_status?.latest_storage_percent != null ? `${irrResult.regional_water_status.latest_storage_percent}%` : 'N/A'}</strong></div>
              </div>
              <div className="card">
                <h3 className="section-title">Water-Saving Suggestions</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {(irrResult.water_saving_suggestions || []).map((tip, idx) => (
                    <div key={idx} style={{ display: 'flex', gap: 8, fontSize: 13 }}>
                      <CheckCircle2 size={16} style={{ color: '#34D399', flexShrink: 0, marginTop: 2 }} />
                      <span>{tip}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* 5. CROP PROFITABILITY CALCULATOR */}
      {activeSection === 'profitability' && (
        <>
          <form onSubmit={handleProfitability} className="card">
            <h2 className="section-title"><IndianRupee size={18} style={{ color: '#34D399', verticalAlign: 'middle' }} /> Crop Profitability Calculator</h2>
            <div className="grid-4" style={{ marginBottom: 14 }}>
              <div className="field-group"><label className="field-label">Crop</label><select className="select" value={profForm.crop} onChange={(e) => setProfForm({ ...profForm, crop: e.target.value })}>{options.crops.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
              <div className="field-group"><label className="field-label">State</label><select className="select" value={profForm.state} onChange={(e) => setProfForm({ ...profForm, state: e.target.value })}>{options.states.map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
              <div className="field-group"><label className="field-label">Land Area ({profForm.area_unit})</label><input type="number" step="0.1" min="0.1" className="input" value={profForm.land_area} onChange={(e) => setProfForm({ ...profForm, land_area: e.target.value })} /></div>
              <div className="field-group"><label className="field-label">Unit</label><select className="select" value={profForm.area_unit} onChange={(e) => setProfForm({ ...profForm, area_unit: e.target.value })}><option value="hectares">Hectares</option><option value="acres">Acres</option></select></div>
              <div className="field-group"><label className="field-label">Expenses (INR — User Estimate)</label><input type="number" min="0" className="input" value={profForm.cultivation_expenses} onChange={(e) => setProfForm({ ...profForm, cultivation_expenses: e.target.value })} required /></div>
              <div className="field-group"><label className="field-label">Selling Price/T (INR — User Estimate)</label><input type="number" min="0" className="input" value={profForm.selling_price} onChange={(e) => setProfForm({ ...profForm, selling_price: e.target.value })} required /></div>
            </div>
            <button type="submit" className="btn farmer-green-btn" disabled={profLoading}><IndianRupee size={15} /> {profLoading ? 'Calculating...' : 'Calculate Profit / Loss'}</button>
          </form>

          {profResult && (
            <div className="grid-4">
              <div className="card"><div className="field-label">ML Predicted Production</div><div className="kpi-value" style={{ fontSize: 22 }}>{Number(profResult.ml_predicted_production_tonnes).toLocaleString()} T</div></div>
              <div className="card"><div className="field-label">Expected Revenue</div><div className="kpi-value" style={{ fontSize: 22, color: '#38BDF8' }}>INR {Number(profResult.expected_revenue_inr).toLocaleString()}</div></div>
              <div className="card"><div className="field-label">Total Expenses</div><div className="kpi-value" style={{ fontSize: 22, color: '#FBBF24' }}>INR {Number(profResult.user_total_expenses_inr).toLocaleString()}</div></div>
              <div className="card" style={{ borderTop: `3px solid ${profResult.is_profit ? '#10B981' : '#EF4444'}` }}>
                <div className="field-label">Estimated {profResult.is_profit ? 'Profit' : 'Loss'}</div>
                <div className="kpi-value" style={{ fontSize: 22, color: profResult.is_profit ? '#34D399' : '#F87171' }}>INR {Number(profResult.estimated_profit_loss_inr).toLocaleString()}</div>
                <div style={{ fontSize: 11, color: '#94A3B8' }}>ROI: {profResult.roi_percent ?? '--'}% • Break-even: INR {profResult.break_even_price_per_tonne_inr}/T</div>
              </div>
            </div>
          )}
        </>
      )}

      {/* 6. CROP COMPARISON */}
      {activeSection === 'comparison' && (
        <>
          <form onSubmit={handleCompare} className="card">
            <h2 className="section-title">Compare Multiple Crops ({selectedState})</h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
              {quickCropList.map((c) => {
                const active = cmpCrops.includes(c);
                return (
                  <button key={c} type="button" className={`farmer-nav-pill ${active ? 'active' : ''}`} onClick={() => toggleCmpCrop(c)}>
                    {c}
                  </button>
                );
              })}
            </div>
            <div className="grid-3" style={{ marginBottom: 12 }}>
              <div className="field-group"><label className="field-label">Season</label><select className="select" value={cmpSeason} onChange={(e) => setCmpSeason(e.target.value)}><option value="Kharif">Kharif</option><option value="Rabi">Rabi</option><option value="Summer">Summer</option></select></div>
              <div className="field-group"><label className="field-label">Land Area (ha)</label><input type="number" step="0.1" min="0.1" className="input" value={cmpArea} onChange={(e) => setCmpArea(e.target.value)} /></div>
              <div className="field-group"><label className="field-label">Assumed Price/T (INR)</label><input type="number" min="0" className="input" value={cmpPrice} onChange={(e) => setCmpPrice(e.target.value)} /></div>
            </div>
            <button type="submit" className="btn farmer-green-btn" disabled={cmpLoading || !cmpCrops.length}><GitCompare size={15} /> Compare {cmpCrops.length} Crop(s)</button>
          </form>

          {cmpResult && (
            <div className="grid-2">
              <div className="card">
                <h3 className="section-title">Predicted Production (Tonnes)</h3>
                <div style={{ width: '100%', height: 260 }}>
                  <ResponsiveContainer>
                    <BarChart data={cmpResult.crops || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                      <XAxis dataKey="crop" stroke="#94A3B8" fontSize={12} />
                      <YAxis stroke="#94A3B8" fontSize={12} />
                      <Tooltip contentStyle={tooltipDark} />
                      <Bar dataKey="predicted_production_tonnes" name="Predicted (Tonnes)" fill="#10B981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="card">
                <h3 className="section-title">Estimated Water Requirement (kL)</h3>
                <div style={{ width: '100%', height: 260 }}>
                  <ResponsiveContainer>
                    <BarChart data={cmpResult.crops || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                      <XAxis dataKey="crop" stroke="#94A3B8" fontSize={12} />
                      <YAxis stroke="#94A3B8" fontSize={12} />
                      <Tooltip contentStyle={tooltipDark} />
                      <Bar dataKey="estimated_water_kl" name="Water (kL)" fill="#38BDF8" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* 7. AGRICULTURAL ALERTS */}
      {activeSection === 'alerts' && (
        <>
          <NoticeBanner variant="warning" title="Live Weather Integration Status" message={agriAlerts.weather_note || 'Live weather API is not currently integrated; no fabricated weather alerts are shown.'} />
          <div className="grid-2">
            <div className="card">
              <h2 className="section-title">Shortage Alerts ({agriAlerts.shortage_alerts?.length || 0})</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 360, overflowY: 'auto' }}>
                {(agriAlerts.shortage_alerts || []).map((a) => (
                  <div key={a.id} style={{ padding: 10, borderRadius: 8, background: 'rgba(7,22,28,0.8)', border: '1px solid rgba(52,211,153,0.18)', fontSize: 12.5 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <strong style={{ textTransform: 'capitalize' }}>{a.resource_type} — {a.region}</strong>
                      <StatusBadge label={a.risk_level} />
                    </div>
                    <div style={{ color: '#94A3B8' }}>{a.alert_message}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="card">
              <h2 className="section-title">Anomalies &amp; Agricultural Notifications</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 360, overflowY: 'auto' }}>
                {(agriAlerts.anomalies || []).map((an) => (
                  <div key={`an-${an.id}`} style={{ padding: 10, borderRadius: 8, background: 'rgba(7,22,28,0.8)', border: '1px solid rgba(249,115,22,0.35)', fontSize: 12.5 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}><strong>Anomaly: {an.resource_type.toUpperCase()} ({an.region})</strong><StatusBadge label={an.severity} tone={an.severity === 'CRITICAL' ? 'High' : 'Warning'} /></div>
                    <div style={{ color: '#94A3B8', marginTop: 2 }}>{an.explanation}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {/* 8. RESOURCE AVAILABILITY */}
      {activeSection === 'resources' && (
        <div className="grid-3">
          <div className="card" style={{ borderTop: '3px solid #38BDF8' }}>
            <h3 className="section-title"><Droplets size={17} style={{ color: '#38BDF8', verticalAlign: 'middle' }} /> Water Availability</h3>
            <div className="kpi-value">{sum.water_storage_percent != null ? `${sum.water_storage_percent}%` : '--'}</div>
            <div style={{ fontSize: 12.5, color: '#94A3B8', marginTop: 6 }}>Status: {sum.water_status || 'N/A'}</div>
            <Link to="/resource-availability" style={{ display: 'inline-block', marginTop: 10, fontSize: 12.5, fontWeight: 600, color: '#34D399' }}>View Details →</Link>
          </div>
          <div className="card" style={{ borderTop: '3px solid #FBBF24' }}>
            <h3 className="section-title"><Zap size={17} style={{ color: '#FBBF24', verticalAlign: 'middle' }} /> Electricity Supply</h3>
            <div className="kpi-value" style={{ fontSize: 22 }}>Available</div>
            <div style={{ fontSize: 12.5, color: '#94A3B8', marginTop: 6 }}>Explore state map in Live Monitoring</div>
            <Link to="/live-data" style={{ display: 'inline-block', marginTop: 10, fontSize: 12.5, fontWeight: 600, color: '#34D399' }}>Open India Map →</Link>
          </div>
          <div className="card" style={{ borderTop: '3px solid #10B981' }}>
            <h3 className="section-title"><Sprout size={17} style={{ color: '#34D399', verticalAlign: 'middle' }} /> Food ML Status</h3>
            <div className="kpi-value" style={{ fontSize: 22, color: '#34D399' }}>{intel?.models?.food?.model_ready ? 'Ready' : 'Pending'}</div>
            <div style={{ fontSize: 12.5, color: '#94A3B8', marginTop: 6 }}>{intel?.models?.food?.model_name || 'Random Forest'} (food_model.pkl)</div>
          </div>
        </div>
      )}

      {/* 9. FARMER REPORTS */}
      {activeSection === 'reports' && (
        <div className="card">
          <h2 className="section-title">Farmer &amp; Resource Reports</h2>
          <p style={{ fontSize: 13, color: '#CBD5E1' }}>
            Export downloadable PDF and CSV reports for Food Production, Water Availability, Shortage Alerts, and Cost Estimates.
          </p>
          {permissions.canManageReports ? (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link to="/reports" className="btn farmer-green-btn" style={{ textDecoration: 'none' }}><FileText size={15} /> Open Reports Center</Link>
              <Link to="/cost-prediction" className="btn btn-secondary" style={{ textDecoration: 'none' }}><IndianRupee size={15} /> Export Cost PDF</Link>
            </div>
          ) : (
            <div style={{ fontSize: 13, color: '#94A3B8' }}>
              Full PDF generation requires Analyst or Admin access. All Farmer workspace analytics remain available.
            </div>
          )}
        </div>
      )}

      {/* 10. FARMER SETTINGS */}
      {activeSection === 'settings' && (
        <div className="card">
          <h2 className="section-title">Farmer Workspace Settings</h2>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
            <button type="button" className={`btn ${theme === 'light' ? 'farmer-green-btn' : 'btn-secondary'}`} onClick={() => setTheme('light')}><Sun size={15} /> App Light Theme</button>
            <button type="button" className={`btn ${theme === 'dark' ? 'farmer-green-btn' : 'btn-secondary'}`} onClick={() => setTheme('dark')}><Moon size={15} /> App Dark Theme</button>
          </div>
          <Link to="/settings" className="btn btn-secondary" style={{ textDecoration: 'none' }}><Settings size={15} /> Open Full System Settings</Link>
        </div>
      )}
    </div>
  );
}
