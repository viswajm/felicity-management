import React from 'react';

const TONE_CLASS = {
  success: 'status-dot-success',
  warning: 'status-dot-warning',
  danger: 'status-dot-danger',
  info: 'status-dot-info',
  live: 'status-dot-live',
  neutral: '',
};

/**
 * Quiet 6-7px dot + text status indicator.
 */
export default function StatusDot({ label, tone = 'neutral' }) {
  const toneClass = TONE_CLASS[tone] || '';
  return (
    <span className={`status-dot${toneClass ? ` ${toneClass}` : ''}`}>
      <span className="status-dot-circle" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
