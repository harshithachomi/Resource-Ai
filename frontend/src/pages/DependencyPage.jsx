import React, { useCallback, useEffect, useState } from 'react';
import { Share2, CheckCircle2 } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import NoticeBanner from '../components/NoticeBanner';
import StatusBadge from '../components/StatusBadge';

const NODE_POSITIONS = {
  water: { x: 220, y: 66, color: '#2563EB', label: 'Water' },
  electricity: { x: 96, y: 240, color: '#F59E0B', label: 'Electricity' },
  food: { x: 344, y: 240, color: '#10B981', label: 'Food' },
};

export default function DependencyPage() {
  const { chartColors } = useTheme();
  const [graph, setGraph] = useState({ nodes: [], edges: [], insights: [] });
  const [selectedSource, setSelectedSource] = useState('water');
  const [shockPercent, setShockPercent] = useState(-20);
  const [impact, setImpact] = useState(null);
  const [error, setError] = useState('');

  const fetchGraph = useCallback(async () => {
    try {
      const res = await api.get('/dependencies');
      setGraph(res.data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }, []);

  const fetchImpact = useCallback(async (source, shock) => {
    try {
      const res = await api.get('/dependencies/impact', {
        params: { source, shock },
      });
      setImpact(res.data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    fetchGraph();
  }, [fetchGraph]);

  useEffect(() => {
    fetchImpact(selectedSource, shockPercent);
  }, [selectedSource, shockPercent, fetchImpact]);

  const activeEdges = (graph.edges || []).filter((e) => e.source === selectedSource);
  const incomingEdges = (graph.edges || []).filter((e) => e.target === selectedSource);

  return (
    <div>
      <div className="page-header">
        <div className="page-title-wrap">
          <Share2 size={26} style={{ color: chartColors.cyan }} />
          <div>
            <h1 className="page-title">Resource Dependency</h1>
            <p className="page-subtitle">
              NetworkX dependency relationships across Water, Electricity, and Food
            </p>
          </div>
        </div>
      </div>

      {error && <NoticeBanner variant="error" title="Dependency Service Error" message={error} />}

      <div className="grid-2" style={{ marginBottom: 18 }}>
        {/* Interactive Triangle Network Graph */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <h2 className="section-title" style={{ margin: 0 }}>
              Interactive Dependency Graph
            </h2>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Click a node to inspect outgoing impacts
            </span>
          </div>

          <svg viewBox="0 0 440 310" style={{ width: '100%', height: 290, display: 'block' }}>
            <defs>
              <marker
                id="dep-arrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill={chartColors.cyan} />
              </marker>
              <marker
                id="dep-arrow-muted"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill={chartColors.axisText} />
              </marker>
            </defs>

            {(graph.edges || []).map((edge, idx) => {
              const p1 = NODE_POSITIONS[edge.source];
              const p2 = NODE_POSITIONS[edge.target];
              if (!p1 || !p2) return null;
              const isHighlighted = edge.source === selectedSource;

              const dx = p2.x - p1.x;
              const dy = p2.y - p1.y;
              const len = Math.hypot(dx, dy) || 1;
              const nx = -dy / len;
              const ny = dx / len;
              const offset = 12;

              const sx = p1.x + (dx / len) * 40 + nx * offset;
              const sy = p1.y + (dy / len) * 40 + ny * offset;
              const ex = p2.x - (dx / len) * 44 + nx * offset;
              const ey = p2.y - (dy / len) * 44 + ny * offset;
              const mx = (sx + ex) / 2 + nx * 10;
              const my = (sy + ey) / 2 + ny * 10;

              return (
                <g key={`${edge.source}-${edge.target}-${idx}`}>
                  <line
                    x1={sx}
                    y1={sy}
                    x2={ex}
                    y2={ey}
                    stroke={isHighlighted ? chartColors.cyan : chartColors.axisText}
                    strokeOpacity={isHighlighted ? 0.95 : 0.3}
                    strokeWidth={isHighlighted ? 2.6 : 1.4}
                    markerEnd={isHighlighted ? 'url(#dep-arrow)' : 'url(#dep-arrow-muted)'}
                  />
                  {isHighlighted && (
                    <text
                      x={mx}
                      y={my}
                      fill={chartColors.tooltipText}
                      fontSize="11"
                      fontWeight="600"
                      textAnchor="middle"
                    >
                      {edge.weight}
                    </text>
                  )}
                </g>
              );
            })}

            {Object.entries(NODE_POSITIONS).map(([key, pos]) => {
              const selected = selectedSource === key;
              return (
                <g
                  key={key}
                  onClick={() => setSelectedSource(key)}
                  style={{ cursor: 'pointer' }}
                >
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={selected ? 38 : 34}
                    fill="var(--bg-card)"
                    stroke={pos.color}
                    strokeWidth={selected ? 3.5 : 2.2}
                  />
                  <text
                    x={pos.x}
                    y={pos.y + 4}
                    textAnchor="middle"
                    fill="var(--text-primary)"
                    fontSize="13"
                    fontWeight="700"
                  >
                    {pos.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Shock Propagation Explorer */}
        <div className="card">
          <h2 className="section-title">Shortage Impact Propagation</h2>
          <div className="control-bar" style={{ marginBottom: 14 }}>
            <div className="field-group">
              <label className="field-label">Shock Origin Resource</label>
              <select
                className="select"
                value={selectedSource}
                onChange={(e) => setSelectedSource(e.target.value)}
              >
                <option value="water">Water</option>
                <option value="electricity">Electricity</option>
                <option value="food">Food</option>
              </select>
            </div>
            <div className="field-group" style={{ flex: 1 }}>
              <label className="field-label">Resource Change ({shockPercent}%)</label>
              <input
                type="range"
                min="-50"
                max="30"
                step="5"
                value={shockPercent}
                onChange={(e) => setShockPercent(Number(e.target.value))}
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {(impact?.impacts || []).map((item) => (
              <div
                key={item.resource}
                style={{
                  padding: '10px 12px',
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  backgroundColor: 'var(--bg-input)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, textTransform: 'capitalize' }}>{item.resource}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{item.pathway}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>
                    {item.cascading_impact_percent > 0 ? '+' : ''}
                    {item.cascading_impact_percent}%
                  </div>
                  <StatusBadge label={item.severity} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Key Insights & Descriptions */}
      <div className="grid-2" style={{ marginBottom: 18 }}>
        <div className="card">
          <h2 className="section-title">Key Insights &amp; Calculation Method</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {(graph.insights || []).map((text, idx) => (
              <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <CheckCircle2 size={17} style={{ color: 'var(--green)', flexShrink: 0, marginTop: 2 }} />
                <span style={{ fontSize: 13.5 }}>{text}</span>
              </div>
            ))}
          </div>
          {graph.methodology && (
            <div
              style={{
                marginTop: 14,
                padding: 12,
                borderRadius: 8,
                backgroundColor: 'var(--bg-input)',
                border: '1px solid var(--border)',
                fontSize: 12.5,
                color: 'var(--text-secondary)',
              }}
            >
              <div><strong>Direct:</strong> {graph.methodology.direct_formula}</div>
              <div><strong>Indirect:</strong> {graph.methodology.indirect_formula}</div>
              <div style={{ marginTop: 6 }}>{graph.methodology.disclaimer}</div>
            </div>
          )}
        </div>

        <div className="card">
          <h2 className="section-title">
            Dependencies for {selectedSource.charAt(0).toUpperCase() + selectedSource.slice(1)}
          </h2>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
            OUTGOING IMPACTS ({activeEdges.length})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
            {activeEdges.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                No outgoing dependency records found for {selectedSource}.
              </div>
            ) : (
              activeEdges.map((edge, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 600 }}>
                      {edge.source.toUpperCase()} → {edge.target.toUpperCase()}
                    </span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {edge.provisional && <StatusBadge label="Provisional" tone="Warning" />}
                      <StatusBadge label={`Factor ${edge.weight}`} tone="info" />
                    </div>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{edge.description}</div>
                </div>
              ))
            )}
          </div>

          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
            INCOMING DEPENDENCIES ({incomingEdges.length})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {incomingEdges.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                No incoming dependency records found for {selectedSource}.
              </div>
            ) : (
              incomingEdges.map((edge, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 600 }}>
                      {edge.source.toUpperCase()} → {edge.target.toUpperCase()}
                    </span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {edge.provisional && <StatusBadge label="Provisional" tone="Warning" />}
                      <StatusBadge label={`Factor ${edge.weight}`} tone="info" />
                    </div>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{edge.description}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
