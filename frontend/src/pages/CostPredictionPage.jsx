import React, { useCallback, useEffect, useState } from 'react';
import { IndianRupee, Calculator, FileDown, Settings2, CheckCircle2 } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  ScatterChart,
  Scatter,
  LineChart,
  Line,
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
import { useAuth } from '../context/AuthContext';
import NoticeBanner from '../components/NoticeBanner';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import { DangerLegendBar, renderSeverityDot } from '../components/DangerChartDecorations';

const RESOURCE_COLORS = {
  water: '#06B6D4',
  electricity: '#F59E0B',
  food: '#10B981',
};

export default function CostPredictionPage() {
  const { chartColors } = useTheme();
  const { permissions } = useAuth();

  const [resourceType, setResourceType] = useState('water');
  const [region, setRegion] = useState('Karnataka');
  const [category, setCategory] = useState('Domestic');
  const [quantity, setQuantity] = useState('150');
  const [waterUnit, setWaterUnit] = useState('kL');
  const [customRate, setCustomRate] = useState('');
  const [cropName, setCropName] = useState('Rice');
  const [season, setSeason] = useState('Kharif');
  const [cultivatedArea, setCultivatedArea] = useState('5');
  const [seedCost, setSeedCost] = useState('12000');
  const [irrigationCost, setIrrigationCost] = useState('8000');
  const [monthLabel, setMonthLabel] = useState(new Date().toISOString().slice(0, 7));

  const [filterResource, setFilterResource] = useState('');
  const [filterRegion, setFilterRegion] = useState('');
  const [filterYear, setFilterYear] = useState('');
  const [regionOptions, setRegionOptions] = useState([
    'Karnataka',
    'Maharashtra',
    'Tamil Nadu',
    'Andhra Pradesh',
    'Gujarat',
    'Kerala',
    'Rajasthan',
    'Uttar Pradesh',
    'Punjab',
    'West Bengal',
  ]);
  const [yearOptions, setYearOptions] = useState(['2024', '2025', '2026', '2027']);

  const [analytics, setAnalytics] = useState(null);
  const [tariffs, setTariffs] = useState([]);
  const [lastEstimate, setLastEstimate] = useState(null);
  const [tariffModalOpen, setTariffModalOpen] = useState(false);
  const [newTariff, setNewTariff] = useState({
    resource_type: 'water',
    region: 'Karnataka',
    category: 'Domestic',
    rate_per_unit: '',
    unit: 'kL',
    source: '',
  });
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [aRes, tRes, mRes] = await Promise.all([
        api.get('/cost/analytics', {
          params: {
            resource_type: filterResource || undefined,
            region: filterRegion || undefined,
            year: filterYear || undefined,
          },
        }),
        api.get('/cost/tariffs'),
        api.get('/live-data/india-map').catch(() => ({ data: { states: [] } })),
      ]);
      setAnalytics(aRes.data);
      setTariffs(tRes.data.tariffs || []);
      const stateNames = (mRes.data?.states || []).map((s) => s.state).filter(Boolean);
      const tariffRegions = (tRes.data?.tariffs || []).map((t) => t.region).filter(Boolean);
      const mergedRegions = Array.from(new Set([...stateNames, ...tariffRegions, 'Karnataka', 'Maharashtra', 'Tamil Nadu'])).sort();
      if (mergedRegions.length) setRegionOptions(mergedRegions);
      const apiYears = (aRes.data?.yearly_comparison || []).map((y) => String(y.year));
      setYearOptions(Array.from(new Set(['2024', '2025', '2026', '2027', ...apiYears])).sort());
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }, [filterResource, filterRegion, filterYear]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleEstimate = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    setLoading(true);
    try {
      const payload = {
        resource_type: resourceType,
        region,
        category: resourceType === 'food' ? 'Crop Production' : category,
        month_label: monthLabel,
        year_num: Number(monthLabel.slice(0, 4)) || new Date().getFullYear(),
        rate_per_unit: customRate !== '' ? Number(customRate) : undefined,
      };
      if (resourceType === 'water') {
        payload.quantity = Number(quantity);
        payload.unit = waterUnit;
      } else if (resourceType === 'electricity') {
        payload.quantity = Number(quantity);
        payload.unit = 'kWh';
      } else {
        payload.crop_name = cropName;
        payload.season = season;
        payload.expected_production = Number(quantity);
        payload.cultivated_area = Number(cultivatedArea);
        payload.seed_fertilizer_cost = Number(seedCost || 0);
        payload.irrigation_labor_cost = Number(irrigationCost || 0);
      }
      const res = await api.post('/cost/estimate', payload);
      setLastEstimate(res.data.estimate);
      setMsg(
        `Estimated ${resourceType} cost saved: INR ${Number(res.data.estimate.estimated_cost).toLocaleString()} (${res.data.estimate.danger_status}).`
      );
      loadData();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSaveTariff = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/cost/tariffs', {
        ...newTariff,
        rate_per_unit: Number(newTariff.rate_per_unit),
      });
      setTariffModalOpen(false);
      setMsg('Tariff saved successfully.');
      loadData();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleExportPdf = async () => {
    setError('');
    try {
      const res = await api.post('/cost/report', { region: filterRegion || 'All Regions' });
      const repId = res.data?.report?.id;
      if (repId) {
        const dl = await api.get(`/reports/${repId}/download`, { responseType: 'blob' });
        const url = window.URL.createObjectURL(new Blob([dl.data], { type: 'application/pdf' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = `resourcetwin_cost_report_${repId}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        setMsg('Cost Estimation PDF report generated and downloaded.');
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const kpis = analytics?.kpis || {};
  const budgetThreshold = analytics?.threshold?.danger_threshold || null;
  const monthlySeries = (analytics?.monthly_comparison || []).map((m) => ({
    ...m,
    severity:
      budgetThreshold && m.total > budgetThreshold
        ? 'CRITICAL'
        : analytics?.threshold?.warning_threshold && m.total > analytics.threshold.warning_threshold
        ? 'WARNING'
        : 'SAFE',
  }));
  const maxMonthly = monthlySeries.length ? Math.max(...monthlySeries.map((m) => m.total || 0), budgetThreshold || 0) : budgetThreshold || 0;

  return (
    <div>
      <div className="page-header">
        <div className="page-title-wrap">
          <IndianRupee size={26} style={{ color: 'var(--cost)' }} />
          <div>
            <h1 className="page-title">Resource Cost Prediction</h1>
            <p className="page-subtitle">
              Calculated cost estimates using configurable tariffs (Water, Electricity &amp; Food Production — NOT a payment/billing system)
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setTariffModalOpen(true)}
            disabled={!permissions.canPredict}
          >
            <Settings2 size={15} /> Configure Tariffs
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleExportPdf}
            disabled={!permissions.canPredict}
          >
            <FileDown size={15} /> Export Cost PDF
          </button>
        </div>
      </div>

      <NoticeBanner
        variant="info"
        title="Calculated Estimates — Not Payment Transactions"
        message="All costs are transparently computed from configurable reference tariffs stored in MySQL (`resource_tariffs`). Food costs reflect agricultural PRODUCTION costs, never retail food prices."
      />

      {error && <NoticeBanner variant="error" title="Cost Prediction Error" message={error} />}
      {msg && (
        <div className="notice-banner" style={{ borderColor: 'var(--green)', background: 'rgba(16,185,129,0.1)', display: 'flex', gap: 8, alignItems: 'center' }}>
          <CheckCircle2 size={16} style={{ color: 'var(--green)' }} />
          <span>{msg}</span>
        </div>
      )}

      {/* 6 KPI Cards */}
      <div className="grid-3" style={{ marginBottom: 18 }}>
        <div className="card">
          <div className="field-label">Estimated Water Cost</div>
          <div className="kpi-value" style={{ color: 'var(--water)', marginTop: 4 }}>
            INR {Number(kpis.water_cost || 0).toLocaleString()}
          </div>
        </div>
        <div className="card">
          <div className="field-label">Estimated Electricity Cost</div>
          <div className="kpi-value" style={{ color: 'var(--electricity)', marginTop: 4 }}>
            INR {Number(kpis.electricity_cost || 0).toLocaleString()}
          </div>
        </div>
        <div className="card">
          <div className="field-label">Estimated Food Production Cost</div>
          <div className="kpi-value" style={{ color: 'var(--food)', marginTop: 4 }}>
            INR {Number(kpis.food_cost || 0).toLocaleString()}
          </div>
        </div>
        <div className="card">
          <div className="field-label">Total Estimated Resource Cost</div>
          <div className="kpi-value" style={{ color: 'var(--cost)', marginTop: 4 }}>
            INR {Number(kpis.total_cost || 0).toLocaleString()}
          </div>
        </div>
        <div className="card">
          <div className="field-label">Monthly Cost Change</div>
          <div className="kpi-value" style={{ marginTop: 4 }}>
            {kpis.monthly_change_percent != null
              ? `${kpis.monthly_change_percent > 0 ? '+' : ''}${kpis.monthly_change_percent}%`
              : '--'}
          </div>
        </div>
        <div className="card">
          <div className="field-label">Highest Cost Resource</div>
          <div className="kpi-value" style={{ marginTop: 4, textTransform: 'capitalize' }}>
            {kpis.highest_cost_resource || 'None yet'}
          </div>
        </div>
      </div>

      {/* Calculator Form */}
      <form onSubmit={handleEstimate} className="card" style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
          <h2 className="section-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Calculator size={18} style={{ color: 'var(--cost)' }} /> Calculate Estimated Resource Cost
          </h2>
          <div className="tabs">
            {['water', 'electricity', 'food'].map((r) => (
              <button
                key={r}
                type="button"
                className={`tab-btn ${resourceType === r ? 'active' : ''}`}
                onClick={() => {
                  setResourceType(r);
                  setCustomRate('');
                  setCategory(r === 'food' ? 'Crop Production' : 'Domestic');
                }}
              >
                {r === 'food' ? 'Food Production' : r.charAt(0).toUpperCase() + r.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid-4" style={{ marginBottom: 12 }}>
          <div className="field-group">
            <label className="field-label">Region / State</label>
            <input className="input" value={region} onChange={(e) => setRegion(e.target.value)} required />
          </div>
          <div className="field-group">
            <label className="field-label">Month</label>
            <input type="month" className="input" value={monthLabel} onChange={(e) => setMonthLabel(e.target.value)} />
          </div>
          {resourceType !== 'food' ? (
            <div className="field-group">
              <label className="field-label">Usage Category</label>
              <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="Domestic">Domestic</option>
                <option value="Commercial">Commercial</option>
                <option value="Industrial">Industrial</option>
                <option value="Agricultural">Agricultural</option>
              </select>
            </div>
          ) : (
            <div className="field-group">
              <label className="field-label">Crop Name</label>
              <input className="input" value={cropName} onChange={(e) => setCropName(e.target.value)} />
            </div>
          )}
          <div className="field-group">
            <label className="field-label">Custom Rate Override (optional)</label>
            <input
              type="number"
              step="0.01"
              className="input"
              placeholder="Uses configured tariff"
              value={customRate}
              onChange={(e) => setCustomRate(e.target.value)}
            />
          </div>
        </div>

        <div className="grid-4" style={{ marginBottom: 14 }}>
          <div className="field-group">
            <label className="field-label">
              {resourceType === 'water'
                ? 'Water Consumption'
                : resourceType === 'electricity'
                ? 'Electricity Consumption (kWh)'
                : 'Expected Production (Tonnes)'}
            </label>
            <input
              type="number"
              step="0.01"
              className="input"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              required
            />
          </div>

          {resourceType === 'water' && (
            <div className="field-group">
              <label className="field-label">Unit</label>
              <select className="select" value={waterUnit} onChange={(e) => setWaterUnit(e.target.value)}>
                <option value="kL">Kilolitres (kL)</option>
                <option value="Litres">Litres (L)</option>
              </select>
            </div>
          )}

          {resourceType === 'food' && (
            <>
              <div className="field-group">
                <label className="field-label">Season</label>
                <select className="select" value={season} onChange={(e) => setSeason(e.target.value)}>
                  <option value="Kharif">Kharif</option>
                  <option value="Rabi">Rabi</option>
                  <option value="Whole Year">Whole Year</option>
                </select>
              </div>
              <div className="field-group">
                <label className="field-label">Cultivated Area (Ha)</label>
                <input type="number" step="0.1" className="input" value={cultivatedArea} onChange={(e) => setCultivatedArea(e.target.value)} />
              </div>
              <div className="field-group">
                <label className="field-label">Seed &amp; Fertilizer Cost (INR)</label>
                <input type="number" className="input" value={seedCost} onChange={(e) => setSeedCost(e.target.value)} />
              </div>
              <div className="field-group">
                <label className="field-label">Irrigation &amp; Labor Cost (INR)</label>
                <input type="number" className="input" value={irrigationCost} onChange={(e) => setIrrigationCost(e.target.value)} />
              </div>
            </>
          )}
        </div>

        <button type="submit" className="btn btn-primary" disabled={loading || !permissions.canPredict}>
          <Calculator size={15} /> {loading ? 'Calculating...' : 'Estimate Cost'}
        </button>

        {lastEstimate && (
          <div style={{ marginTop: 14, padding: 12, borderRadius: 10, background: 'var(--bg-input)', border: '1px solid var(--border)', fontSize: 13 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <strong>
                Estimated Cost: INR {Number(lastEstimate.estimated_cost).toLocaleString()}
              </strong>
              <StatusBadge
                label={lastEstimate.danger_status}
                tone={lastEstimate.danger_status === 'CRITICAL' ? 'High' : lastEstimate.danger_status === 'WARNING' ? 'Warning' : 'Loaded'}
              />
            </div>
            <div style={{ color: 'var(--text-secondary)', marginTop: 4 }}>
              Formula: {lastEstimate.breakdown?.formula} | Tariff Source: {lastEstimate.tariff_source}
            </div>
          </div>
        )}
      </form>

      {/* Filters */}
      <div className="card control-bar" style={{ marginBottom: 18 }}>
        <div className="field-group">
          <label className="field-label">Filter Resource</label>
          <select className="select" value={filterResource} onChange={(e) => setFilterResource(e.target.value)}>
            <option value="">All Resources</option>
            <option value="water">Water</option>
            <option value="electricity">Electricity</option>
            <option value="food">Food Production</option>
          </select>
        </div>
        <div className="field-group">
          <label className="field-label">Filter Region</label>
          <select className="select" value={filterRegion} onChange={(e) => setFilterRegion(e.target.value)}>
            <option value="">All Regions</option>
            {regionOptions.map((reg) => (
              <option key={reg} value={reg}>{reg}</option>
            ))}
          </select>
        </div>
        <div className="field-group">
          <label className="field-label">Filter Year</label>
          <select className="select" value={filterYear} onChange={(e) => setFilterYear(e.target.value)}>
            <option value="">All Years</option>
            {yearOptions.map((yr) => (
              <option key={yr} value={yr}>{yr}</option>
            ))}
          </select>
        </div>
        {analytics?.is_projected_fallback && (
          <div style={{ fontSize: 12, color: 'var(--amber)', fontWeight: 600, alignSelf: 'center' }}>
            Showing tariff-based reference projection (no saved estimates for this filter yet)
          </div>
        )}
      </div>

      {/* Interactive Charts */}
      <div className="grid-2" style={{ marginBottom: 18 }}>
        <div className="card">
          <h2 className="section-title">Monthly Cost Comparison vs Budget Danger Threshold</h2>
          <div style={{ width: '100%', height: 270 }}>
            <ResponsiveContainer>
              <LineChart data={monthlySeries} margin={{ top: 12, right: 18, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                <XAxis dataKey="month" stroke={chartColors.axisText} fontSize={12} />
                <YAxis yAxisId="left" stroke={RESOURCE_COLORS.water} fontSize={11.5} />
                <YAxis yAxisId="right" orientation="right" stroke={RESOURCE_COLORS.food} fontSize={11.5} />
                <Tooltip
                  formatter={(v, name) => [`INR ${Number(v).toLocaleString()}`, name]}
                  contentStyle={{
                    backgroundColor: chartColors.tooltipBg,
                    borderColor: chartColors.tooltipBorder,
                    color: chartColors.tooltipText,
                    borderRadius: 8,
                  }}
                />
                <Legend />
                {budgetThreshold != null && maxMonthly > budgetThreshold && (
                  <ReferenceArea yAxisId="right" y1={budgetThreshold} y2={maxMonthly * 1.1} fill="rgba(239, 68, 68, 0.10)" ifOverflow="extendDomain" />
                )}
                {budgetThreshold != null && (
                  <ReferenceLine
                    yAxisId="right"
                    y={budgetThreshold}
                    stroke="#EF4444"
                    strokeDasharray="6 4"
                    strokeWidth={2}
                    label={{ value: 'DANGER THRESHOLD', position: 'insideTopRight', fill: '#EF4444', fontSize: 11, fontWeight: 700 }}
                  />
                )}
                <Line yAxisId="left" type="monotone" dataKey="water" name="Water (INR)" stroke={RESOURCE_COLORS.water} strokeWidth={2.5} dot={{ r: 3.5 }} connectNulls />
                <Line yAxisId="left" type="monotone" dataKey="electricity" name="Electricity (INR)" stroke={RESOURCE_COLORS.electricity} strokeWidth={2.5} dot={{ r: 3.5 }} connectNulls />
                <Line yAxisId="right" type="monotone" dataKey="food" name="Food Prod. (INR)" stroke={RESOURCE_COLORS.food} strokeWidth={2.5} dot={{ r: 3.5 }} connectNulls />
                <Line yAxisId="right" type="monotone" dataKey="total" name="Total (INR)" stroke="var(--cost)" strokeWidth={2.5} strokeDasharray="5 3" dot={renderSeverityDot('#7C3AED', 4)} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <DangerLegendBar historicalLabel="Monthly resource costs" predictedLabel="Total estimated cost" />
        </div>

        <div className="card">
          <h2 className="section-title">Resource-wise Cost Distribution (INR)</h2>
          <div style={{ width: '100%', height: 270 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={(analytics?.distribution || []).filter((d) => d.cost > 0)}
                  dataKey="cost"
                  nameKey="resource"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label={({ resource, percent }) => `${resource}: ${((percent || 0) * 100).toFixed(0)}%`}
                >
                  {(analytics?.distribution || [])
                    .filter((d) => d.cost > 0)
                    .map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={
                          entry.resource === 'Water'
                            ? '#06B6D4'
                            : entry.resource === 'Electricity'
                            ? '#F59E0B'
                            : '#10B981'
                        }
                      />
                    ))}
                </Pie>
                <Tooltip formatter={(v) => `INR ${Number(v).toLocaleString()}`} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 18 }}>
        <div className="card">
          <h2 className="section-title">Yearly Cost Comparison (INR)</h2>
          <div style={{ width: '100%', height: 250 }}>
            <ResponsiveContainer>
              <BarChart data={analytics?.yearly_comparison || []}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                <XAxis dataKey="year" stroke={chartColors.axisText} fontSize={12} />
                <YAxis stroke={chartColors.axisText} fontSize={12} />
                <Tooltip formatter={(v) => `INR ${Number(v).toLocaleString()}`} />
                <Legend />
                <Bar dataKey="water" name="Water" fill={RESOURCE_COLORS.water} />
                <Bar dataKey="electricity" name="Electricity" fill={RESOURCE_COLORS.electricity} />
                <Bar dataKey="food" name="Food Prod." fill={RESOURCE_COLORS.food} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h2 className="section-title">Usage vs Estimated Cost Relationship</h2>
          <div style={{ width: '100%', height: 250 }}>
            <ResponsiveContainer>
              <ScatterChart>
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                <XAxis type="number" dataKey="quantity" name="Quantity" stroke={chartColors.axisText} fontSize={12} />
                <YAxis type="number" dataKey="cost" name="Est. Cost (INR)" stroke={chartColors.axisText} fontSize={12} />
                <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                <Legend />
                <Scatter name="Cost Estimates" data={analytics?.usage_vs_cost || []} fill="#7C3AED" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Estimates Table */}
      <div className="card">
        <h2 className="section-title">Recent Cost Estimates ({(analytics?.estimates || []).length})</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Resource</th>
                <th>Region</th>
                <th>Category / Crop</th>
                <th>Quantity</th>
                <th>Applied Rate</th>
                <th>Estimated Cost</th>
                <th>Status</th>
                <th>Tariff Source</th>
              </tr>
            </thead>
            <tbody>
              {(analytics?.estimates || []).length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 20 }}>
                    No cost estimates recorded yet. Use the calculator above to generate your first estimate.
                  </td>
                </tr>
              ) : (
                (analytics?.estimates || []).map((e) => (
                  <tr key={e.id}>
                    <td style={{ textTransform: 'capitalize', fontWeight: 600 }}>{e.resource_type}</td>
                    <td>{e.region}</td>
                    <td>{e.crop_name ? `${e.crop_name} (${e.season})` : e.category}</td>
                    <td>{Number(e.input_quantity).toLocaleString()} {e.unit}</td>
                    <td>INR {e.applied_rate}</td>
                    <td style={{ fontWeight: 700 }}>INR {Number(e.estimated_cost).toLocaleString()}</td>
                    <td>
                      <StatusBadge
                        label={e.danger_status}
                        tone={e.danger_status === 'CRITICAL' ? 'High' : e.danger_status === 'WARNING' ? 'Warning' : 'Loaded'}
                      />
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--text-secondary)', maxWidth: 220 }}>{e.tariff_source}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={tariffModalOpen} title="Configure Resource Tariff" onClose={() => setTariffModalOpen(false)}>
        <form onSubmit={handleSaveTariff} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="field-group">
            <label className="field-label">Resource Type</label>
            <select
              className="select"
              value={newTariff.resource_type}
              onChange={(e) =>
                setNewTariff({
                  ...newTariff,
                  resource_type: e.target.value,
                  unit: e.target.value === 'water' ? 'kL' : e.target.value === 'electricity' ? 'kWh' : 'Tonne',
                })
              }
            >
              <option value="water">Water</option>
              <option value="electricity">Electricity</option>
              <option value="food">Food Production</option>
            </select>
          </div>
          <div className="grid-2">
            <div className="field-group">
              <label className="field-label">Region</label>
              <input className="input" value={newTariff.region} onChange={(e) => setNewTariff({ ...newTariff, region: e.target.value })} required />
            </div>
            <div className="field-group">
              <label className="field-label">Category</label>
              <input className="input" value={newTariff.category} onChange={(e) => setNewTariff({ ...newTariff, category: e.target.value })} required />
            </div>
          </div>
          <div className="grid-2">
            <div className="field-group">
              <label className="field-label">Rate per Unit (INR/{newTariff.unit})</label>
              <input type="number" step="0.01" className="input" value={newTariff.rate_per_unit} onChange={(e) => setNewTariff({ ...newTariff, rate_per_unit: e.target.value })} required />
            </div>
            <div className="field-group">
              <label className="field-label">Source / Tariff Order</label>
              <input className="input" placeholder="e.g. KERC 2025 Tariff Order" value={newTariff.source} onChange={(e) => setNewTariff({ ...newTariff, source: e.target.value })} required />
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setTariffModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Tariff</button>
          </div>
        </form>
        {tariffs.length > 0 && (
          <div style={{ marginTop: 14, borderTop: '1px solid var(--border)', paddingTop: 10 }}>
            <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Active Tariffs ({tariffs.length})</div>
            {tariffs.slice(0, 6).map((t) => (
              <div key={t.id} style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 3 }}>
                {t.resource_type.toUpperCase()} • {t.region} ({t.category}): INR {t.rate_per_unit}/{t.unit}
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
