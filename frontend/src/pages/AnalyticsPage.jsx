import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, Lightbulb } from 'lucide-react';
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
  ReferenceLine,
  ReferenceArea,
} from 'recharts';
import api, { getApiErrorMessage } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import NoticeBanner from '../components/NoticeBanner';
import { DangerLegendBar, renderSeverityDot } from '../components/DangerChartDecorations';
import ResourceDependencySection from '../components/ResourceDependencySection';

export default function AnalyticsPage() {
  const { chartColors } = useTheme();
  const [activeTab, setActiveTab] = useState('water');
  const [overview, setOverview] = useState({ prediction_counts: {}, history: [], comparison_series: [] });
  const [insights, setInsights] = useState(null);
  const [thresholds, setThresholds] = useState([]);
  const [error, setError] = useState('');

  const fetchAnalytics = useCallback(async (tab) => {
    setError('');
    try {
      const [ovRes, histRes, thRes] = await Promise.all([
        api.get('/analytics/overview', { params: { resource: tab } }),
        api.get('/analytics/historical-insights'),
        api.get('/thresholds'),
      ]);
      setOverview(ovRes.data);
      setInsights(histRes.data);
      setThresholds(thRes.data.thresholds || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    fetchAnalytics(activeTab);
  }, [activeTab, fetchAnalytics]);

  return (
    <div>
      <div className="page-header">
        <div className="page-title-wrap">
          <BarChart3 size={26} style={{ color: chartColors.blue }} />
          <div>
            <h1 className="page-title">Resource Analytics &amp; Dependencies</h1>
            <p className="page-subtitle">
              Cross-resource dependency network, historical consumption, population &amp; weather analysis
            </p>
          </div>
        </div>

        <div className="tabs" role="tablist">
          {['water', 'electricity', 'food'].map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              className={`tab-btn ${activeTab === tab ? 'active' : ''}`}
              onClick={() => setActiveTab(tab)}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {error && <NoticeBanner variant="error" title="Analytics Unavailable" message={error} />}

      {/* Resource Dependency & Cascading Impact Analysis FIRST */}
      <ResourceDependencySection />

      {/* Actual vs Predicted Chart */}
      <div className="card" style={{ marginBottom: 18, marginTop: 18 }}>
        <h2 className="section-title">Recent {activeTab.toUpperCase()} Predictions vs Actuals (with Danger Threshold)</h2>
        {(() => {
          const metricKey = activeTab === 'water' ? 'storage_bcm' : activeTab === 'electricity' ? 'generation_gwh' : 'production_tonnes';
          const tcfg = thresholds.find((t) => t.resource_type === activeTab && t.metric_key === metricKey && t.region === 'All Regions');
          const dVal = tcfg?.danger_threshold;
          const compSeries = (overview.comparison_series || []).map((pt) => {
            const v = pt.predicted ?? pt.actual;
            const sev =
              dVal != null && v != null
                ? tcfg.direction === 'below'
                  ? v < dVal ? 'CRITICAL' : v < tcfg.warning_threshold ? 'WARNING' : 'SAFE'
                  : v > dVal ? 'CRITICAL' : v > tcfg.warning_threshold ? 'WARNING' : 'SAFE'
                : 'SAFE';
            return { ...pt, severity: sev };
          });
          return (
            <>
              <div style={{ width: '100%', height: 280 }}>
                <ResponsiveContainer>
                  <LineChart data={compSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                    <XAxis dataKey="label" stroke={chartColors.axisText} fontSize={11} />
                    <YAxis stroke={chartColors.axisText} fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: chartColors.tooltipBg,
                        borderColor: chartColors.tooltipBorder,
                        color: chartColors.tooltipText,
                        borderRadius: 8,
                      }}
                    />
                    <Legend />
                    {dVal != null && tcfg.direction === 'below' && (
                      <ReferenceArea y1={0} y2={dVal} fill="rgba(239,68,68,0.09)" ifOverflow="extendDomain" />
                    )}
                    {dVal != null && (
                      <ReferenceLine
                        y={dVal}
                        stroke="#EF4444"
                        strokeDasharray="6 4"
                        strokeWidth={2}
                        label={{ value: 'DANGER THRESHOLD', position: 'insideTopRight', fill: '#EF4444', fontSize: 10.5, fontWeight: 700 }}
                      />
                    )}
                    <Line type="monotone" dataKey="actual" name="Actual" stroke="#2563EB" strokeWidth={2} connectNulls />
                    <Line type="monotone" dataKey="predicted" name="Predicted" stroke="#06B6D4" strokeWidth={2.4} dot={renderSeverityDot('#06B6D4', 4)} connectNulls />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <DangerLegendBar />
            </>
          );
        })()}
      </div>

      {/* Objective 2: Historical Consumption, Population & Weather Charts */}
      {insights && (
        <>
          <div className="grid-2" style={{ marginBottom: 18 }}>
            <div className="card">
              <h2 className="section-title">Population Growth vs Estimated Water Demand (India)</h2>
              <div style={{ width: '100%', height: 260 }}>
                <ResponsiveContainer>
                  <LineChart data={insights.population_vs_demand || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                    <XAxis dataKey="year" stroke={chartColors.axisText} fontSize={12} />
                    <YAxis yAxisId="left" stroke={chartColors.blue} fontSize={12} />
                    <YAxis yAxisId="right" orientation="right" stroke={chartColors.cyan} fontSize={12} />
                    <Tooltip />
                    <Legend />
                    <Line yAxisId="left" type="monotone" dataKey="population_millions" name="Population (Millions)" stroke={chartColors.blue} strokeWidth={2} />
                    <Line yAxisId="right" type="monotone" dataKey="estimated_water_mcm_year" name="Est. Water Demand (MCM/yr)" stroke={chartColors.cyan} strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card">
              <h2 className="section-title">Electricity Generation vs Estimated Demand (India, GWh)</h2>
              <div style={{ width: '100%', height: 260 }}>
                <ResponsiveContainer>
                  <BarChart data={insights.electricity_comparison || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                    <XAxis dataKey="year" stroke={chartColors.axisText} fontSize={12} />
                    <YAxis stroke={chartColors.axisText} fontSize={12} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="generation_gwh" name="Total Generation (GWh)" fill={chartColors.blue} />
                    <Bar dataKey="estimated_demand_gwh" name="Est. Demand (GWh)" fill={chartColors.amber} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid-2" style={{ marginBottom: 18 }}>
            <div className="card">
              <h2 className="section-title">NASA POWER Weather vs Karnataka Reservoir Storage (2025)</h2>
              <div style={{ width: '100%', height: 260 }}>
                <ResponsiveContainer>
                  <LineChart data={insights.weather_vs_karnataka_water || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                    <XAxis dataKey="date" stroke={chartColors.axisText} fontSize={11} />
                    <YAxis yAxisId="left" stroke={chartColors.cyan} fontSize={12} />
                    <YAxis yAxisId="right" orientation="right" stroke={chartColors.danger} fontSize={12} />
                    <Tooltip />
                    <Legend />
                    <Line yAxisId="left" type="monotone" dataKey="karnataka_storage_percent" name="KA Storage (%)" stroke={chartColors.cyan} strokeWidth={2} />
                    <Line yAxisId="right" type="monotone" dataKey="temp_max_c" name="Max Temp (°C)" stroke={chartColors.danger} strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card">
              <h2 className="section-title">State-wise Water Demand vs Reservoir Availability (2025)</h2>
              <div style={{ width: '100%', height: 260 }}>
                <ResponsiveContainer>
                  <BarChart data={insights.water_state_comparison || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                    <XAxis dataKey="state" stroke={chartColors.axisText} fontSize={10} />
                    <YAxis stroke={chartColors.axisText} fontSize={12} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="avg_storage_percent" name="Avg Storage (%)" fill={chartColors.green} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="card">
            <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Lightbulb size={18} style={{ color: chartColors.amber }} /> Dataset Coverage &amp; Limitations (Objective 2)
            </h2>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '8px' }}>Dataset</th>
                    <th style={{ padding: '8px' }}>Rows</th>
                    <th style={{ padding: '8px' }}>Date Range</th>
                    <th style={{ padding: '8px' }}>Geographic Coverage</th>
                    <th style={{ padding: '8px' }}>Documented Limitation</th>
                  </tr>
                </thead>
                <tbody>
                  {(insights.dataset_audit || []).map((d, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '8px', fontWeight: 600 }}>{d.name}</td>
                      <td style={{ padding: '8px' }}>{Number(d.rows).toLocaleString()}</td>
                      <td style={{ padding: '8px' }}>{d.date_range}</td>
                      <td style={{ padding: '8px' }}>{d.geographic_coverage}</td>
                      <td style={{ padding: '8px', color: 'var(--text-secondary)' }}>{d.limitation}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
