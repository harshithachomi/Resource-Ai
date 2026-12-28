import React from 'react';
import { AlertTriangle, ShieldCheck, ShieldAlert } from 'lucide-react';

export function DangerSummaryBanner({ dangerSummary, threshold, resourceLabel }) {
  if (!dangerSummary || !threshold) return null;
  const sev = dangerSummary.overall_severity || 'SAFE';
  const Icon = sev === 'CRITICAL' ? ShieldAlert : sev === 'WARNING' ? AlertTriangle : ShieldCheck;
  const color = sev === 'CRITICAL' ? '#EF4444' : sev === 'WARNING' ? '#F97316' : '#10B981';

  return (
    <div className={`danger-summary-banner severity-${sev}`} role="status">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Icon size={20} style={{ color, flexShrink: 0 }} />
        <div>
          <strong style={{ color }}>{sev}</strong>
          <span style={{ marginLeft: 8 }}>{resourceLabel || 'Resource'}:</span>{' '}
          <span>{dangerSummary.message}</span>
          {threshold.description && (
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
              {threshold.description}
            </div>
          )}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, fontSize: 12, fontWeight: 600 }}>
        <span className="badge" style={{ background: 'rgba(239,68,68,0.14)', color: '#EF4444' }}>
          Danger: {threshold.direction === 'below' ? '<' : '>'} {threshold.danger_threshold} {threshold.unit}
        </span>
        <span className="badge" style={{ background: 'rgba(249,115,22,0.14)', color: '#F97316' }}>
          Warn: {threshold.direction === 'below' ? '<' : '>'} {threshold.warning_threshold} {threshold.unit}
        </span>
      </div>
    </div>
  );
}

export function DangerLegendBar({ historicalLabel = 'Historical observations', predictedLabel = 'Predicted values' }) {
  return (
    <div className="danger-legend-bar" aria-label="Danger threshold legend">
      <span className="danger-legend-item">
        <span className="danger-dot" style={{ background: '#2563EB' }} /> {historicalLabel}
      </span>
      <span className="danger-legend-item">
        <span className="danger-dot" style={{ background: '#06B6D4' }} /> {predictedLabel}
      </span>
      <span className="danger-legend-item">
        <span className="danger-dot" style={{ background: '#10B981' }} /> SAFE region
      </span>
      <span className="danger-legend-item">
        <span className="danger-dot" style={{ background: '#F97316' }} /> WARNING region
      </span>
      <span className="danger-legend-item">
        <span className="danger-dash" /> DANGER THRESHOLD
      </span>
      <span className="danger-legend-item">
        <span className="danger-dot" style={{ background: '#EF4444', width: 10, height: 10 }} /> Dangerous prediction
      </span>
    </div>
  );
}

export function DangerTooltip({ active, payload, label, resourceName, region, unit, chartColors }) {
  if (!active || !payload || !payload.length) return null;
  const pt = payload[0]?.payload || {};
  const sev = pt.severity || 'SAFE';
  const sevColor = sev === 'CRITICAL' ? '#EF4444' : sev === 'WARNING' ? '#F97316' : '#10B981';

  return (
    <div
      style={{
        backgroundColor: chartColors?.tooltipBg || '#0D1B2A',
        border: `1px solid ${sev === 'CRITICAL' ? '#EF4444' : chartColors?.tooltipBorder || '#263B50'}`,
        color: chartColors?.tooltipText || '#F8FAFC',
        borderRadius: 10,
        padding: '10px 12px',
        fontSize: 12,
        maxWidth: 290,
        boxShadow: '0 8px 24px rgba(2,6,23,0.35)',
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: 4, display: 'flex', justifyContent: 'space-between', gap: 10 }}>
        <span>{resourceName || 'Resource'} • {label}</span>
        <span style={{ color: sevColor }}>{sev}</span>
      </div>
      {region && (
        <div style={{ opacity: 0.85, marginBottom: 4 }}>Region: <strong>{region}</strong></div>
      )}
      {payload.map((entry, idx) => (
        <div key={idx} style={{ color: entry.color, marginBottom: 2 }}>
          {entry.name}: <strong>{entry.value != null ? `${Number(entry.value).toLocaleString()} ${unit || ''}` : 'N/A'}</strong>
        </div>
      ))}
      {pt.danger_threshold != null && (
        <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px solid rgba(148,163,184,0.25)', fontSize: 11.5 }}>
          <div>Danger Threshold: <strong style={{ color: '#EF4444' }}>{Number(pt.danger_threshold).toLocaleString()} {unit || ''}</strong></div>
          {pt.threshold_diff != null && (
            <div>Diff from Danger: <strong>{pt.threshold_diff > 0 ? `+${pt.threshold_diff}` : pt.threshold_diff} {unit || ''}</strong></div>
          )}
          {pt.threshold_explanation && (
            <div style={{ marginTop: 3, opacity: 0.88 }}>{pt.threshold_explanation}</div>
          )}
        </div>
      )}
    </div>
  );
}

export function renderSeverityDot(baseColor = '#06B6D4', baseRadius = 4) {
  return (props) => {
    const { cx, cy, payload, index } = props;
    if (cx == null || cy == null) return null;
    const isDanger = payload?.severity === 'CRITICAL';
    const isWarn = payload?.severity === 'WARNING';
    const fill = isDanger ? '#EF4444' : isWarn ? '#F97316' : baseColor;
    const r = isDanger ? 7 : isWarn ? 5.5 : baseRadius;
    return (
      <circle
        key={`dot-${index}`}
        cx={cx}
        cy={cy}
        r={r}
        fill={fill}
        stroke="#FFFFFF"
        strokeWidth={isDanger ? 2 : 1.2}
      />
    );
  };
}
