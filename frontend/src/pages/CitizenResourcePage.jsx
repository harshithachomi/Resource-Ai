import React, { useEffect, useState } from 'react';
import { Droplets, Zap, Sprout, Globe } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import NoticeBanner from '../components/NoticeBanner';
import StatusBadge from '../components/StatusBadge';

export default function CitizenResourcePage({ mode = 'availability' }) {
  const { chartColors } = useTheme();
  const [waterRows, setWaterRows] = useState([]);
  const [elecRows, setElecRows] = useState([]);
  const [foodRows, setFoodRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        if (mode === 'availability' || mode === 'water') {
          const wRes = await api.get('/water/history');
          if (active) setWaterRows((wRes.data.historical_data || []).slice(-12));
        }
        if (mode === 'availability' || mode === 'electricity') {
          const eRes = await api.get('/electricity/history');
          if (active) setElecRows((eRes.data.historical_data || []).slice(-12));
        }
        if (mode === 'availability' || mode === 'food') {
          const fRes = await api.get('/food/history');
          if (active) setFoodRows((fRes.data.historical_data || []).slice(-12));
        }
      } catch (err) {
        if (active) setError(getApiErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [mode]);

  const titleMap = {
    availability: { title: 'Resource Availability', sub: 'Public water, electricity, and food availability snapshot', icon: Globe },
    water: { title: 'Water Information', sub: 'Recent reservoir storage levels across regions', icon: Droplets },
    electricity: { title: 'Electricity Information', sub: 'Recent state-level electricity generation (GWh)', icon: Zap },
    food: { title: 'Food Information', sub: 'Recent state-level crop production (Tonnes)', icon: Sprout },
  };
  const meta = titleMap[mode] || titleMap.availability;
  const Icon = meta.icon;

  return (
    <div>
      <div className="page-header">
        <div className="page-title-wrap">
          <Icon size={26} style={{ color: 'var(--primary)' }} />
          <div>
            <h1 className="page-title">{meta.title}</h1>
            <p className="page-subtitle">{meta.sub}</p>
          </div>
        </div>
      </div>

      {error && <NoticeBanner variant="error" title="Data Unavailable" message={error} />}

      {loading ? (
        <div className="card" style={{ padding: 32, textAlign: 'center', color: 'var(--text-secondary)' }}>
          Loading public resource records...
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {(mode === 'availability' || mode === 'water') && (
            <div className="card">
              <h2 className="section-title">Reservoir Water Storage</h2>
              {waterRows.length === 0 ? (
                <div style={{ color: 'var(--text-secondary)' }}>No reservoir records available.</div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                        <th style={{ padding: '8px' }}>Date</th>
                        <th style={{ padding: '8px' }}>Reservoir</th>
                        <th style={{ padding: '8px' }}>State</th>
                        <th style={{ padding: '8px' }}>Storage (BCM)</th>
                        <th style={{ padding: '8px' }}>Capacity (%)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {waterRows.map((r, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                          <td style={{ padding: '8px' }}>{r.date}</td>
                          <td style={{ padding: '8px', fontWeight: 600 }}>{r.reservoir_name}</td>
                          <td style={{ padding: '8px' }}>{r.state || r.basin || 'Not available'}</td>
                          <td style={{ padding: '8px' }}>{r.storage_bcm} BCM</td>
                          <td style={{ padding: '8px' }}>{r.storage_percent != null ? `${r.storage_percent}%` : 'Not available'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {(mode === 'availability' || mode === 'electricity') && (
            <div className="card">
              <h2 className="section-title">State Electricity Generation</h2>
              {elecRows.length === 0 ? (
                <div style={{ color: 'var(--text-secondary)' }}>No electricity generation records available.</div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                        <th style={{ padding: '8px' }}>State</th>
                        <th style={{ padding: '8px' }}>Year</th>
                        <th style={{ padding: '8px' }}>Total Generation (GWh)</th>
                        <th style={{ padding: '8px' }}>Installed Capacity (MW)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {elecRows.map((r, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                          <td style={{ padding: '8px', fontWeight: 600 }}>{r.state}</td>
                          <td style={{ padding: '8px' }}>{r.year}</td>
                          <td style={{ padding: '8px' }}>{Number(r.total_generation_gwh || 0).toLocaleString()} GWh</td>
                          <td style={{ padding: '8px' }}>{Number(r.total_capacity_mw || 0).toLocaleString()} MW</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {(mode === 'availability' || mode === 'food') && (
            <div className="card">
              <h2 className="section-title">Crop Production</h2>
              {foodRows.length === 0 ? (
                <div style={{ color: 'var(--text-secondary)' }}>No crop production records available.</div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                        <th style={{ padding: '8px' }}>Year</th>
                        <th style={{ padding: '8px' }}>State</th>
                        <th style={{ padding: '8px' }}>Crop</th>
                        <th style={{ padding: '8px' }}>Season</th>
                        <th style={{ padding: '8px' }}>Production (Tonnes)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {foodRows.map((r, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                          <td style={{ padding: '8px' }}>{r.harvest_year}</td>
                          <td style={{ padding: '8px', fontWeight: 600 }}>{r.state}</td>
                          <td style={{ padding: '8px' }}>{r.crop}</td>
                          <td style={{ padding: '8px' }}>{r.season}</td>
                          <td style={{ padding: '8px' }}>{Number(r.production_tonnes || 0).toLocaleString()} Tonnes</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
