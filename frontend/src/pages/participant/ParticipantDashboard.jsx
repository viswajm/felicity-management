import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import EmptyState from '../../components/ui/EmptyState';
import PageContainer from '../../components/ui/PageContainer';
import StatusDot from '../../components/ui/StatusDot';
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

function getDateChipParts(value) {
  if (!value) return { month: 'TBA', day: '—' };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { month: 'TBA', day: '—' };
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    month: 'short',
    day: '2-digit',
  }).formatToParts(date);
  const month = parts.find((p) => p.type === 'month')?.value || '—';
  const day = parts.find((p) => p.type === 'day')?.value || '—';
  return { month, day };
}

function getOrganizerName(organizer) {
  if (!organizer) return '—';
  return organizer.organizerProfile?.organizationName || organizer.email || '—';
}

function getRegistrationTone(reg, ev) {
  if (reg.status === 'Cancelled' || reg.status === 'Rejected') return 'danger';
  if (ev.eventType === 'Merchandise' && reg.paymentApprovalStatus === 'Pending') return 'warning';
  if (ev.eventType === 'Merchandise' && reg.paymentApprovalStatus === 'Rejected') return 'danger';
  if (reg.status === 'Completed' || reg.status === 'Registered') return 'success';
  return 'info';
}

function getRegistrationLabel(reg, ev) {
  if (ev.eventType === 'Merchandise' && reg.paymentApprovalStatus && reg.paymentApprovalStatus !== 'Approved') {
    return `Payment ${reg.paymentApprovalStatus.toLowerCase()}`;
  }
  return reg.status || 'Registered';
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
    const canvas = document.createElement('canvas');
    const scale = 2;
    canvas.width = 420 * scale;
    canvas.height = 520 * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 420, 520);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, 420, 56);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px Inter, Arial, sans-serif';
    ctx.fillText('Felicity Event Pass', 24, 35);
    ctx.fillStyle = '#18181b';
    ctx.font = 'bold 16px Inter, Arial, sans-serif';
    ctx.fillText(ev.title || '—', 24, 90);
    ctx.font = '14px Inter, Arial, sans-serif';
    ctx.fillStyle = '#52525b';
    ctx.fillText(`Participant: ${participantName}`, 24, 120);
    ctx.fillText(`Ticket ID: ${reg.ticketId || '—'}`, 24, 148);
    ctx.fillText(`Status: ${reg.status || '—'}`, 24, 176);
    if (ev.startDate) {
      ctx.fillText(`Start: ${new Date(ev.startDate).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`, 24, 204);
    }

    function triggerDownload(c) {
      const link = document.createElement('a');
      link.download = `ticket-${reg.ticketId || 'unknown'}.png`;
      link.href = c.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }

    if (reg.qrCode) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 110, 230, 200, 200);
        ctx.font = '11px Inter, Arial, sans-serif';
        ctx.fillStyle = '#71717a';
        ctx.fillText('Felicity Event Management System', 110, 460);
        triggerDownload(canvas);
      };
      img.src = reg.qrCode;
    } else {
      ctx.font = '11px Inter, Arial, sans-serif';
      ctx.fillStyle = '#71717a';
      ctx.fillText('Felicity Event Management System', 110, 460);
      triggerDownload(canvas);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center mb-2" style={{ justifyContent: 'space-between' }}>
          <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>Event pass</h3>
          <button type="button" className="btn btn-sm btn-outline" onClick={onClose}>Close</button>
        </div>
        <div className="detail-kv-list" style={{ marginBottom: '1rem' }}>
          <div className="detail-kv-row"><span className="detail-kv-label">Event</span><span className="detail-kv-value">{ev.title || '—'}</span></div>
          <div className="detail-kv-row"><span className="detail-kv-label">Participant</span><span className="detail-kv-value">{participantName}</span></div>
          <div className="detail-kv-row"><span className="detail-kv-label">Ticket ID</span><span className="detail-kv-value"><code>{reg.ticketId || '—'}</code></span></div>
          <div className="detail-kv-row"><span className="detail-kv-label">Status</span><span className="detail-kv-value"><StatusDot label={reg.status || '—'} tone={getRegistrationTone(reg, ev)} /></span></div>
          {ev.startDate && (
            <div className="detail-kv-row"><span className="detail-kv-label">Starts (IST)</span><span className="detail-kv-value">{formatUtcPlus530DateTime(ev.startDate)}</span></div>
          )}
        </div>
        <div style={{ textAlign: 'center', padding: '1rem', background: 'var(--bg-canvas)', borderRadius: 'var(--radius)', border: '1px solid var(--border)' }}>
          {reg.qrCode ? (
            <img src={reg.qrCode} alt={`QR pass for ${reg.ticketId}`} width={180} height={180} style={{ borderRadius: '4px' }} />
          ) : (
            <p className="text-muted">QR code not available</p>
          )}
        </div>
        <div className="flex mt-2" style={{ justifyContent: 'flex-end', gap: '0.5rem' }}>
          <button type="button" className="btn btn-primary" onClick={handleDownload} disabled={!reg.ticketId}>
            Download pass
          </button>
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
      .then((res) => setDashboard(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  const rawItems = dashboard[tab] || [];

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
    <PageContainer
      title="My registrations"
      description="View your upcoming events, entry passes, and calendar exports."
      actions={<Link to="/participant/events" className="btn btn-primary">Browse events</Link>}
    >
      <div className="flex items-center flex-wrap" style={{ justifyContent: 'space-between', gap: '1rem', borderBottom: '1px solid var(--border)', marginBottom: '1.25rem' }}>
        <div className="tabs" style={{ marginBottom: 0, borderBottom: 'none' }}>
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

        <div className="flex items-center gap-1" style={{ paddingBottom: '0.45rem' }}>
          <input
            className="input"
            type="text"
            placeholder="Filter by event or club…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '230px', minHeight: '34px' }}
          />
          {search && (
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setSearch('')}>
              Clear
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          message={search ? 'No registrations match your filter.' : 'No registrations in this category yet.'}
          action={!search ? <Link to="/participant/events" className="btn btn-outline btn-sm">Explore events</Link> : null}
        />
      ) : (
        <div className="agenda-list">
          {items.map((reg) => {
            const ev = reg.event || {};
            const dateParts = getDateChipParts(ev.startDate || reg.registrationDate);
            const canAddToCalendar = ev._id && ev.startDate && ev.endDate &&
              reg.status === 'Registered' &&
              !['Completed', 'Cancelled', 'Rejected'].includes(ev.status);

            return (
              <div className="agenda-row agenda-row-interactive" key={reg.ticketId || reg._id}>
                <div className="agenda-main">
                  <div className="date-chip" aria-hidden="true">
                    <div className="date-chip-month">{dateParts.month}</div>
                    <div className="date-chip-day">{dateParts.day}</div>
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <Link
                      to={`/participant/events/${ev._id || ''}`}
                      className="agenda-title"
                      style={{ display: 'inline-block', color: 'var(--ink)' }}
                    >
                      {ev.title || '—'}
                    </Link>
                    <div className="agenda-meta">
                      <span>{getOrganizerName(ev.organizer)}</span>
                      <span>{ev.eventType || 'Event'}</span>
                      {ev.startDate && <span>{formatUtcPlus530DateTime(ev.startDate)}</span>}
                    </div>
                  </div>
                </div>

                <div className="agenda-aside">
                  <StatusDot label={getRegistrationLabel(reg, ev)} tone={getRegistrationTone(reg, ev)} />
                  {reg.ticketId && <code>{reg.ticketId}</code>}

                  <div className="btn-group">
                    {reg.ticketId && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => setPreviewReg(reg)}
                      >
                        View pass
                      </button>
                    )}
                    {canAddToCalendar && (
                      <>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => downloadICS(ev, reg)}
                          title="Download .ics calendar file"
                        >
                          .ics
                        </button>
                        <a
                          href={googleCalendarUrl(ev)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm btn-outline"
                        >
                          Google
                        </a>
                        <a
                          href={outlookCalendarUrl(ev)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm btn-outline"
                        >
                          Outlook
                        </a>
                      </>
                    )}
                  </div>
                </div>
              </div>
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
