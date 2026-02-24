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

function TicketPreviewModal({ reg, participantName, onClose }) {
  const ev = reg.event || {};

  function handleDownload() {
    // Build a simple HTML ticket and convert to downloadable image via canvas
    const canvas = document.createElement('canvas');
    const scale = 2;
    canvas.width = 420 * scale;
    canvas.height = 520 * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 420, 520);
    ctx.fillStyle = '#4f46e5';
    ctx.fillRect(0, 0, 420, 56);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px Arial';
    ctx.fillText('Event Ticket', 24, 37);
    ctx.fillStyle = '#333';
    ctx.font = 'bold 16px Arial';
    ctx.fillText(ev.title || '—', 24, 90);
    ctx.font = '14px Arial';
    ctx.fillStyle = '#555';
    ctx.fillText(`Participant: ${participantName}`, 24, 120);
    ctx.fillText(`Ticket ID: ${reg.ticketId || '—'}`, 24, 148);
    ctx.fillText(`Status: ${reg.status || '—'}`, 24, 176);
    if (ev.startDate) ctx.fillText(`Start: ${new Date(ev.startDate).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`, 24, 204);

    if (reg.qrCode) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 110, 230, 200, 200);
        ctx.font = '11px Arial';
        ctx.fillStyle = '#999';
        ctx.fillText('Felicity Event Management System', 110, 460);
        triggerDownload(canvas);
      };
      img.src = reg.qrCode;
    } else {
      ctx.font = '11px Arial';
      ctx.fillStyle = '#999';
      ctx.fillText('Felicity Event Management System', 110, 460);
      triggerDownload(canvas);
    }

    function triggerDownload(c) {
      const link = document.createElement('a');
      link.download = `ticket-${reg.ticketId || 'unknown'}.png`;
      link.href = c.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={onClose}>
      <div className="card" style={{ width: '420px', maxWidth: '95vw', position: 'relative' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ background: '#4f46e5', margin: '-1.25rem -1.25rem 1rem', padding: '1rem 1.25rem', borderRadius: '8px 8px 0 0' }}>
          <h3 style={{ color: '#fff', margin: 0, fontSize: '1.15rem' }}>Ticket Preview</h3>
        </div>
        <p style={{ marginBottom: '0.5rem' }}><strong>Event:</strong> {ev.title || '—'}</p>
        <p style={{ marginBottom: '0.5rem' }}><strong>Participant:</strong> {participantName}</p>
        <p style={{ marginBottom: '0.5rem' }}><strong>Ticket ID:</strong> <code>{reg.ticketId || '—'}</code></p>
        <p style={{ marginBottom: '0.5rem' }}><strong>Status:</strong> <span className={`badge ${reg.status === 'Registered' ? 'badge-success' : 'badge-info'}`}>{reg.status || '—'}</span></p>
        {ev.startDate && <p style={{ marginBottom: '0.5rem' }}><strong>Start:</strong> {new Date(ev.startDate).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</p>}
        <div style={{ textAlign: 'center', margin: '1rem 0' }}>
          {reg.qrCode ? (
            <img src={reg.qrCode} alt="QR Code" width={180} height={180} style={{ border: '1px solid #ddd', borderRadius: '8px' }} />
          ) : (
            <p style={{ color: '#999' }}>QR Code not available</p>
          )}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
          <button type="button" className="btn btn-primary" onClick={handleDownload} disabled={!reg.ticketId}>
            Download Ticket
          </button>
          <button type="button" className="btn btn-outline" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

export default function ParticipantDashboard() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('upcoming');
  const [search, setSearch] = useState('');
  const [previewReg, setPreviewReg] = useState(null);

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
              <Link to={`/participant/events/${ev._id || ''}`} key={reg.ticketId || reg._id} style={{ textDecoration: 'none', color: 'inherit', display: 'block' }}>
              <Card style={{ cursor: 'pointer', transition: 'box-shadow 0.2s', position: 'relative' }} className="card-hover">
                <div className="flex items-center" style={{ justifyContent: 'space-between', gap: '0.75rem' }}>
                  <strong>{ev.title || '—'}</strong>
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
                {reg.ticketId && (
                  <div className="mt-1">
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      style={{ fontSize: '0.78rem', padding: '0.3rem 0.6rem' }}
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setPreviewReg(reg); }}
                    >
                      View Ticket
                    </button>
                  </div>
                )}

                {canAddToCalendar && (
                  <div className="mt-2" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }} onClick={(e) => e.preventDefault()}>
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ fontSize: '0.78rem', padding: '0.3rem 0.6rem' }}
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); downloadICS(ev, reg); }}
                    >
                      ⬇ .ics
                    </button>
                    <a
                      href={googleCalendarUrl(ev)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-outline"
                      style={{ fontSize: '0.78rem', padding: '0.3rem 0.6rem' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      📅 Google
                    </a>
                    <a
                      href={outlookCalendarUrl(ev)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-outline"
                      style={{ fontSize: '0.78rem', padding: '0.3rem 0.6rem' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      📅 Outlook
                    </a>
                  </div>
                )}
              </Card>
              </Link>
            );
          })}
        </div>
      )}

      {previewReg && (
        <TicketPreviewModal
          reg={previewReg}
          participantName={user?.displayName || user?.email || '—'}
          onClose={() => setPreviewReg(null)}
        />
      )}
    </PageContainer>
  );
}
