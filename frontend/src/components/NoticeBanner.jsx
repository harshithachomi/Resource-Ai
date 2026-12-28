import React from 'react';
import { AlertTriangle, Info, ShieldAlert } from 'lucide-react';

export default function NoticeBanner({ variant = 'warning', title, message }) {
  const Icon =
    variant === 'error' ? ShieldAlert : variant === 'info' ? Info : AlertTriangle;
  const iconColor =
    variant === 'error'
      ? 'var(--danger)'
      : variant === 'info'
      ? 'var(--primary)'
      : 'var(--amber)';

  return (
    <div className={`notice-banner notice-${variant}`} role="status">
      <Icon size={18} style={{ color: iconColor, flexShrink: 0, marginTop: 1 }} />
      <div>
        {title && <div style={{ fontWeight: 600, marginBottom: 2 }}>{title}</div>}
        <div style={{ color: 'var(--text-secondary)' }}>{message}</div>
      </div>
    </div>
  );
}
