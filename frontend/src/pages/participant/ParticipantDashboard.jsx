import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import EmptyState from '../../components/ui/EmptyState';
import PageContainer from '../../components/ui/PageContainer';
import Card from '../../components/ui/Card';
import { downloadICS, googleCalendarUrl, outlookCalendarUrl } from '../../utils/calendar';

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
  const [search, setSearch] = useState('');

  useEffect(() => {
    api.get('/participants/dashboard')
      .then((res) => {
        console.log('Participant Dashboard response:', res.data);
        setDashboard(res.data);
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  const rawItems = dashboard[tab] || [];

  // Client-side search filter across event title and organizer name
  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rawItems;
    return rawItems.filter((reg) => {
      const ev = reg.event || {};
      const title = (ev.title || '').toLowerCase();
      const org = (
        ev.organizer?.organizerProfile?.organizationName ||
        ev.organizer?.email ||
        ''
      ).toLowerCase();
      return title.includes(q) || org.includes(q);
    });
  }, [rawItems, search]);

  if (loading) return <Spinner />;
  if (error) return <ErrorBanner message={error} />;

  return (
    <PageContainer title={user?.displayName ? `Welcome back, ${user.displayName}!` : 'My Dashboard'}>
      <div className="tabs">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => { setTab(t.key); setSearch(''); }}
            className={`tab${tab === t.key ? ' active' : ''}`}
          >
            {t.label} ({(dashboard[t.key] || []).length})
          </button>
        ))}
      </div>

      <div className="filter-bar" style={{ marginBottom: '1rem' }}>
        <input
          className="input"
          type="text"
          placeholder="Search by event or organizer…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ maxWidth: '360px' }}
        />
        {search && (
          <button type="button" className="btn btn-outline" onClick={() => setSearch('')}>
            Clear
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState message={search ? 'No registrations match your search.' : 'No registrations in this category.'} />
      ) : (
        <div className="stat-grid">
          {items.map((reg) => {
            const ev = reg.event || {};
            const canAddToCalendar = ev._id && ev.startDate && ev.endDate &&
              reg.status === 'Registered' &&
              !['Completed', 'Cancelled', 'Rejected'].includes(ev.status);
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
                {ev.startDate && (
                  <p className="mt-1"><strong>Start:</strong> {formatDate(ev.startDate)}</p>
                )}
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

                {canAddToCalendar && (
                  <div className="mt-2" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ fontSize: '0.78rem', padding: '0.3rem 0.6rem' }}
                      onClick={() => downloadICS(ev, reg)}
                    >
                      ⬇ .ics
                    </button>
                    <a
                      href={googleCalendarUrl(ev)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-outline"
                      style={{ fontSize: '0.78rem', padding: '0.3rem 0.6rem' }}
                    >
                      📅 Google
                    </a>
                    <a
                      href={outlookCalendarUrl(ev)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-outline"
                      style={{ fontSize: '0.78rem', padding: '0.3rem 0.6rem' }}
                    >
                      📅 Outlook
                    </a>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </PageContainer>
  );
}
