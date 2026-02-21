import React, { useEffect, useState } from 'react';
import { Link } from 'react-router';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import EmptyState from '../../components/ui/EmptyState';

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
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
  const { user } = useAuth();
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

  if (loading) return <Spinner />;
  if (error) return <ErrorBanner message={error} />;

  const items = dashboard[tab] || [];

  return (
    <div>
      <h1 className="page-title">
        {user?.displayName ? `Welcome back, ${user.displayName}!` : 'My Dashboard'}
      </h1>

      <div className="tabs">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`tab${tab === t.key ? ' active' : ''}`}
          >
            {t.label} ({(dashboard[t.key] || []).length})
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <EmptyState message="No registrations in this category." />
      ) : (
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>Event</th>
                <th>Type</th>
                <th>Organizer</th>
                <th>Ticket ID</th>
                <th>Status</th>
                <th>Registered On</th>
                <th>QR</th>
              </tr>
            </thead>
            <tbody>
              {items.map((reg) => {
                const ev = reg.event || {};
                return (
                  <tr key={reg.ticketId || reg._id}>
                    <td><Link to={`/participant/events/${ev._id || ''}`}>{ev.title || '—'}</Link></td>
                    <td>{ev.eventType || '—'}</td>
                    <td>{getOrganizerName(ev.organizer)}</td>
                    <td><code>{reg.ticketId || '—'}</code></td>
                    <td><span className={`badge ${reg.status === 'Registered' ? 'badge-success' : reg.status === 'Cancelled' ? 'badge-danger' : 'badge-info'}`}>{reg.status || '—'}</span></td>
                    <td>{formatDate(reg.registrationDate)}</td>
                    <td>
                      {reg.qrCode ? (
                        <img src={reg.qrCode} alt="QR" width={48} height={48} />
                      ) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
