import React from 'react';

export default function StatusBadge({ label, tone }) {
  const normalized = (tone || label || '').toLowerCase();
  let cls = 'badge-neutral';
  if (['high', 'error', 'rejected', 'critical'].includes(normalized)) {
    cls = 'badge-high';
  } else if (['medium', 'warning', 'pending', 'monitor', 'high load'].includes(normalized)) {
    cls = 'badge-medium';
  } else if (
    ['low', 'valid', 'approved', 'resolved', 'available', 'stable', 'on track', 'loaded'].includes(
      normalized
    )
  ) {
    cls = 'badge-low';
  } else if (['reviewed', 'info', 'active'].includes(normalized)) {
    cls = 'badge-info';
  }

  return <span className={`badge ${cls}`}>{label}</span>;
}
