import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../../api/axios';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import EmptyState from '../../components/ui/EmptyState';
import PageContainer from '../../components/ui/PageContainer';
import StatusDot from '../../components/ui/StatusDot';
import AttendanceTab from './AttendanceTab';
import DiscussionForum from '../../components/DiscussionForum';
import { downloadCsv } from '../../utils/exportCsv';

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

function formatVariantSummary(variant) {
  if (!variant) return '—';
  if (typeof variant === 'string') return variant;
  if (variant.name) return variant.name;
  const parts = [variant.size, variant.color].filter(Boolean);
  return parts.length > 0 ? parts.join(' / ') : '—';
}

function formatFormResponses(responses) {
  if (!responses || typeof responses !== 'object') return '—';
  const entries = Object.entries(responses);
  if (entries.length === 0) return '—';
  return entries.map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`).join(', ');
}

function getStatusTone(status) {
  if (status === 'Ongoing') return 'live';
  if (status === 'Published' || status === 'Completed' || status === 'Registered' || status === 'Approved') return 'success';
  if (status === 'Pending' || status === 'Draft') return 'warning';
  if (status === 'Cancelled' || status === 'Rejected' || status === 'Failed') return 'danger';
  return 'neutral';
}

export default function OrganizerEventDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [event, setEvent] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [paymentApprovals, setPaymentApprovals] = useState([]);
  const [activeTab, setActiveTab] = useState('participants');
  const [approvalActionId, setApprovalActionId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [attendedFilter, setAttendedFilter] = useState('');
  const [institutionFilter, setInstitutionFilter] = useState('');

  useEffect(() => {
    Promise.all([
      api.get(`/events/${id}`),
      api.get(`/organizers/events/${id}/analytics`),
      api.get(`/organizers/events/${id}/participants`),
    ])
      .then(([eventRes, analyticsRes, partRes]) => {
        const loadedEvent = eventRes.data.event;
        setEvent(loadedEvent);
        setAnalytics(analyticsRes.data.analytics);
        setParticipants(partRes.data.participants || []);

        if (Number(loadedEvent?.registrationFee || 0) > 0) {
          api.get(`/organizers/events/${id}/payment-approvals`)
            .then((approvalRes) => setPaymentApprovals(approvalRes.data.orders || []))
            .catch(() => { });
        }
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load event details.'))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!event) return;
    const params = {};
    if (search) params.search = search;
    if (statusFilter) params.status = statusFilter;
    if (attendedFilter !== '') params.attended = attendedFilter;
    if (institutionFilter) params.institution = institutionFilter;
    api.get(`/organizers/events/${id}/participants`, { params })
      .then((res) => setParticipants(res.data.participants || []))
      .catch(() => { });
  }, [search, statusFilter, attendedFilter, institutionFilter, event, id]);

  async function refreshPaymentApprovals() {
    if (!event || Number(event.registrationFee || 0) <= 0) return;
    try {
      const approvalRes = await api.get(`/organizers/events/${id}/payment-approvals`);
      setPaymentApprovals(approvalRes.data.orders || []);
    } catch (_err) {
      // no-op
    }
  }

  async function handleApprovalDecision(registrationId, decision) {
    try {
      setApprovalActionId(registrationId);
      await api.patch(`/organizers/registrations/${registrationId}/payment-approval`, { decision });
      await Promise.all([
        refreshPaymentApprovals(),
        api.get(`/organizers/events/${id}/participants`).then((res) => setParticipants(res.data.participants || [])),
        api.get(`/organizers/events/${id}/analytics`).then((res) => setAnalytics(res.data.analytics || null)),
      ]);
    } catch (err) {
      alert(err.response?.data?.message || `Failed to ${decision.toLowerCase()} payment proof.`);
    } finally {
      setApprovalActionId('');
    }
  }

  async function handleExportCSV() {
    try {
      await downloadCsv(`/organizers/events/${id}/export-csv`, `participants_${id}.csv`);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to export CSV.');
    }
  }

  if (loading) return <Spinner />;
  if (error) return <ErrorBanner message={error} />;
  if (!event) return null;

  return (
    <PageContainer
      title={event.title}
      description={`${event.eventType} event · ${event.eligibility} · Fee: ${Number(event.registrationFee || 0) > 0 ? `₹${event.registrationFee}` : 'Free'}`}
      actions={(
        <div className="btn-group">
          <button type="button" className="btn btn-outline" onClick={() => navigate(-1)}>Back</button>
          <Link to={`/organizer/edit/${id}`} className="btn btn-outline">Edit event</Link>
        </div>
      )}
    >
      <div className="flex flex-wrap items-center gap-2 mb-2" style={{ fontSize: '0.875rem', color: 'var(--ink-secondary)' }}>
        <StatusDot label={event.status} tone={getStatusTone(event.status)} />
        <span>Starts: <strong style={{ color: 'var(--ink)' }}>{formatUtcPlus530DateTime(event.startDate)}</strong></span>
        <span>Deadline: <strong style={{ color: 'var(--ink)' }}>{formatUtcPlus530DateTime(event.registrationDeadline)}</strong></span>
      </div>

      {analytics && (
        <div className="metric-strip">
          <div className="metric-item"><span className="metric-label">Registrations</span><span className="metric-value">{analytics.totalRegistrations}</span></div>
          <div className="metric-item"><span className="metric-label">Attended</span><span className="metric-value text-success">{analytics.attendedCount}</span></div>
          <div className="metric-item"><span className="metric-label">Cancelled</span><span className="metric-value">{analytics.cancelledCount}</span></div>
          <div className="metric-item"><span className="metric-label">Revenue</span><span className="metric-value">₹{analytics.totalRevenue}</span></div>
          <div className="metric-item"><span className="metric-label">Attendance</span><span className="metric-value">{analytics.attendanceRate}%</span></div>
        </div>
      )}

      <div className="tabs">
        <button
          type="button"
          onClick={() => setActiveTab('participants')}
          className={`tab${activeTab === 'participants' ? ' active' : ''}`}
        >
          Participants ({participants.length})
        </button>
        {Number(event.registrationFee || 0) > 0 && (
          <button
            type="button"
            onClick={() => setActiveTab('payments')}
            className={`tab${activeTab === 'payments' ? ' active' : ''}`}
          >
            Payment approvals ({paymentApprovals.length})
          </button>
        )}
        <button
          type="button"
          onClick={() => setActiveTab('attendance')}
          className={`tab${activeTab === 'attendance' ? ' active' : ''}`}
        >
          Attendance &amp; QR
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('forum')}
          className={`tab${activeTab === 'forum' ? ' active' : ''}`}
        >
          Discussion
        </button>
      </div>

      {activeTab === 'participants' && (
        <>
          <div className="filter-bar">
            <input className="input" placeholder="Search by name or email…" value={search} onChange={(e) => setSearch(e.target.value)} />
            <select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All statuses</option>
              <option value="Registered">Registered</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
              <option value="Rejected">Rejected</option>
            </select>
            <select className="select" value={attendedFilter} onChange={(e) => setAttendedFilter(e.target.value)}>
              <option value="">All attendance</option>
              <option value="true">Attended</option>
              <option value="false">Not attended</option>
            </select>
            <select className="select" value={institutionFilter} onChange={(e) => setInstitutionFilter(e.target.value)}>
              <option value="">All institutions</option>
              <option value="IIIT">IIIT</option>
              <option value="Non-IIIT">Non-IIIT</option>
            </select>
            <button type="button" className="btn btn-outline" onClick={handleExportCSV}>Export CSV</button>
          </div>

          {participants.length === 0 ? (
            <EmptyState message="No participants match these filters." />
          ) : (
            <div className="table-wrapper">
              <table className="table">
                <thead>
                  <tr>
                    <th>Participant</th>
                    <th>Type</th>
                    <th>Registered</th>
                    <th>Ticket</th>
                    <th>Payment</th>
                    <th>Status</th>
                    <th>Attended</th>
                    <th>{event.eventType === 'Merchandise' ? 'Order details' : 'Form responses'}</th>
                  </tr>
                </thead>
                <tbody>
                  {participants.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <div style={{ fontWeight: 500 }}>{p.participantName}</div>
                        <div className="text-secondary" style={{ fontSize: '0.8rem' }}>{p.email}</div>
                      </td>
                      <td>{p.participantType ? <span className="badge">{p.participantType}</span> : '—'}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatUtcPlus530DateTime(p.registrationDate)}</td>
                      <td><code>{p.ticketId || '—'}</code></td>
                      <td><StatusDot label={p.paymentStatus} tone={getStatusTone(p.paymentStatus)} /></td>
                      <td><StatusDot label={p.status} tone={getStatusTone(p.status)} /></td>
                      <td>{p.attended ? <span className="text-success" style={{ fontWeight: 600 }}>Yes</span> : 'No'}</td>
                      <td style={{ fontSize: '0.82rem', maxWidth: '240px', color: 'var(--ink-secondary)' }}>
                        {event.eventType === 'Merchandise'
                          ? `${formatVariantSummary(p.merchandiseVariant)} × ${p.quantity || 1}`
                          : formatFormResponses(p.formResponses)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {activeTab === 'attendance' && <AttendanceTab eventId={id} />}

      {activeTab === 'forum' && (
        <DiscussionForum
          eventId={id}
          isOrganizer={true}
          isRegistered={true}
        />
      )}

      {activeTab === 'payments' && Number(event.registrationFee || 0) > 0 && (
        <>
          {paymentApprovals.length === 0 ? (
            <EmptyState message="No pending payment proofs." />
          ) : (
            <div className="table-wrapper">
              <table className="table">
                <thead>
                  <tr>
                    <th>Participant</th>
                    <th>Variant</th>
                    <th>Qty</th>
                    <th>Amount</th>
                    <th>Proof</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paymentApprovals.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <div style={{ fontWeight: 500 }}>{order.participantName}</div>
                        <div className="text-secondary" style={{ fontSize: '0.8rem' }}>{order.email}</div>
                      </td>
                      <td>{formatVariantSummary(order.merchandiseVariant)}</td>
                      <td>{order.quantity || 1}</td>
                      <td>₹{order.paymentAmount ?? 0}</td>
                      <td>
                        {order.paymentProofUrl ? (
                          <a href={order.paymentProofUrl} target="_blank" rel="noreferrer">View proof</a>
                        ) : '—'}
                      </td>
                      <td><StatusDot label={order.paymentApprovalStatus} tone={getStatusTone(order.paymentApprovalStatus)} /></td>
                      <td>
                        <div className="btn-group">
                          <button
                            type="button"
                            className="btn btn-sm btn-success"
                            onClick={() => handleApprovalDecision(order.id, 'Approved')}
                            disabled={approvalActionId === order.id || order.paymentApprovalStatus === 'Approved'}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => handleApprovalDecision(order.id, 'Rejected')}
                            disabled={approvalActionId === order.id || order.paymentApprovalStatus === 'Approved'}
                          >
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </PageContainer>
  );
}
