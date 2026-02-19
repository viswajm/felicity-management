import React, { useEffect, useState } from 'react';
import { Link } from 'react-router';
import api from '../../api/axios';

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getOrganizerName(organizer) {
  if (!organizer) return '—';
  return organizer.organizerProfile?.organizationName || organizer.email || '—';
}

const TABS = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'normal', label: 'Normal' },
  { key: 'merchandise', label: 'Merchandise' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelledOrRejected', label: 'Cancelled / Rejected' },
];

export default function ParticipantDashboard() {
  const [dashboard, setDashboard] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('upcoming');

  useEffect(() => {
    api.get('/participants/dashboard')
      .then((res) => setDashboard(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p>Loading dashboard…</p>;
  if (error) return <p role="alert">Error: {error}</p>;

  const items = dashboard[tab] || [];

  return (
    <div>
      <h1>My Dashboard</h1>

      {/* Tab selector */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            style={{
              padding: '6px 14px',
              fontWeight: tab === t.key ? 'bold' : 'normal',
              borderBottom: tab === t.key ? '2px solid #333' : '2px solid transparent',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            {t.label} ({(dashboard[t.key] || []).length})
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <p>No registrations in this category.</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={thStyle}>Event</th>
              <th style={thStyle}>Type</th>
              <th style={thStyle}>Organizer</th>
              <th style={thStyle}>Ticket ID</th>
              <th style={thStyle}>Status</th>
              <th style={thStyle}>Registered On</th>
              <th style={thStyle}>QR</th>
            </tr>
          </thead>
          <tbody>
            {items.map((reg) => {
              const ev = reg.event || {};
              return (
                <tr key={reg.ticketId || reg._id}>
                  <td style={tdStyle}>
                    <Link to={`/participant/events/${ev._id || ''}`}>{ev.title || '—'}</Link>
                  </td>
                  <td style={tdStyle}>{ev.eventType || '—'}</td>
                  <td style={tdStyle}>{getOrganizerName(ev.organizer)}</td>
                  <td style={tdStyle}>{reg.ticketId || '—'}</td>
                  <td style={tdStyle}>{reg.status || '—'}</td>
                  <td style={tdStyle}>{formatDate(reg.registrationDate)}</td>
                  <td style={tdStyle}>
                    {reg.qrCode ? (
                      <img src={reg.qrCode} alt="QR" width={48} height={48} />
                    ) : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

const thStyle = { textAlign: 'left', padding: '6px 8px', borderBottom: '1px solid #ccc' };
const tdStyle = { padding: '6px 8px', borderBottom: '1px solid #eee', verticalAlign: 'top' };
