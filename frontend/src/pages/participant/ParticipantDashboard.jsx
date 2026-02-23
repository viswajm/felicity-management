import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import EmptyState from '../../components/ui/EmptyState';
import PageContainer from '../../components/ui/PageContainer';
import Card from '../../components/ui/Card';

function formatUtcPlus530DateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

function formatDate(dateStr) {
  return formatUtcPlus530DateTime(dateStr);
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
      .then((res) => {
        console.log('Participant Dashboard response:', res.data);
        setDashboard(res.data);
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner />;
  if (error) return <ErrorBanner message={error} />;

  const items = dashboard[tab] || [];

  return (
    <PageContainer title={user?.displayName ? `Welcome back, ${user.displayName}!` : 'My Dashboard'}>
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
        <div className="stat-grid">
          {items.map((reg) => {
            const ev = reg.event || {};
            return (
              <Card key={reg.ticketId || reg._id}>
                <div className="flex items-center" style={{ justifyContent: 'space-between', gap: '0.75rem' }}>
                  <Link to={`/participant/events/${ev._id || ''}`}><strong>{ev.title || '—'}</strong></Link>
                  <span className={`badge ${ev.eventType === 'Normal' ? 'badge-info' : 'badge-warning'}`}>{ev.eventType || '—'}</span>
                </div>
                <p className="mt-1"><strong>Organizer:</strong> {getOrganizerName(ev.organizer)}</p>
                <p className="mt-1"><strong>Ticket ID:</strong> <code>{reg.ticketId || '—'}</code></p>
                <p className="mt-1">
                  <strong>Status:</strong>{' '}
                  <span className={`badge ${reg.status === 'Registered' ? 'badge-success' : reg.status === 'Cancelled' ? 'badge-danger' : 'badge-info'}`}>{reg.status || '—'}</span>
                </p>
                {ev.eventType === 'Merchandise' && (
                  <p className="mt-1">
                    <strong>Payment Approval:</strong>{' '}
                    <span className={`badge ${reg.paymentApprovalStatus === 'Approved' ? 'badge-success' : reg.paymentApprovalStatus === 'Rejected' ? 'badge-danger' : 'badge-warning'}`}>
                      {reg.paymentApprovalStatus || 'Pending'}
                    </span>
                  </p>
                )}
                <p className="mt-1"><strong>Registered On (UTC+5:30):</strong> {formatDate(reg.registrationDate)}</p>
                <p className="mt-1"><strong>QR:</strong></p>
                {reg.qrCode ? (
                  <img src={reg.qrCode} alt="QR" width={64} height={64} />
                ) : '—'}
              </Card>
            );
          })}
        </div>
      )}
    </PageContainer>
  );
}
