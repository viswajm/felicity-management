import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import EmptyState from '../../components/ui/EmptyState';
import PageContainer from '../../components/ui/PageContainer';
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

function formatDate(d) {
    return formatUtcPlus530DateTime(d);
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
    return entries.map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`).join(' · ');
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
        <PageContainer>
            <button type="button" className="btn btn-outline mb-2" onClick={() => navigate(-1)}>← Back</button>

            <h1 className="page-title" style={{ marginBottom: '0.5rem' }}>{event.title}</h1>

            <div className="card mb-3">
                <p><strong>Type:</strong> <span className={`badge ${event.eventType === 'Normal' ? 'badge-info' : 'badge-warning'}`}>{event.eventType}</span>
                    {' · '}<strong>Status:</strong> <span className={`badge ${event.status === 'Published' ? 'badge-success' : 'badge-info'}`}>{event.status}</span></p>
                <p className="mt-1"><strong>Eligibility:</strong> {event.eligibility}</p>
                <p className="mt-1"><strong>Dates (UTC+5:30):</strong> {formatDate(event.startDate)} — {formatDate(event.endDate)}</p>
                <p className="mt-1"><strong>Registration Deadline (UTC+5:30):</strong> {formatDate(event.registrationDeadline)}</p>
                <p className="mt-1"><strong>Fee:</strong> ₹{event.registrationFee ?? 0}</p>
            </div>

            {analytics && (
                <>
                    <h3 className="page-subtitle">Analytics</h3>
                    <div className="stat-grid">
                        <div className="stat-card"><p className="stat-label">Registrations</p><p className="stat-value">{analytics.totalRegistrations}</p></div>
                        <div className="stat-card"><p className="stat-label">Attended</p><p className="stat-value">{analytics.attendedCount}</p></div>
                        <div className="stat-card"><p className="stat-label">Cancelled</p><p className="stat-value">{analytics.cancelledCount}</p></div>
                        <div className="stat-card"><p className="stat-label">Revenue</p><p className="stat-value">₹{analytics.totalRevenue}</p></div>
                        <div className="stat-card"><p className="stat-label">Attendance</p><p className="stat-value">{analytics.attendanceRate}%</p></div>
                    </div>
                </>
            )}

            <div className="tabs" style={{ marginBottom: '1rem' }}>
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
                        Payment Approvals ({paymentApprovals.length})
                    </button>
                )}
                <button
                    type="button"
                    onClick={() => setActiveTab('attendance')}
                    className={`tab${activeTab === 'attendance' ? ' active' : ''}`}
                >
                    📷 Attendance
                </button>
                <button
                    type="button"
                    onClick={() => setActiveTab('forum')}
                    className={`tab${activeTab === 'forum' ? ' active' : ''}`}
                >
                    💬 Discussion
                </button>
            </div>

            {activeTab === 'participants' && (
                <>
                    <h3 className="page-subtitle">Participants</h3>
                    <div className="filter-bar">
                        <input className="input" placeholder="Search by name or email…" value={search} onChange={(e) => setSearch(e.target.value)} />
                        <select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                            <option value="">All Statuses</option>
                            <option value="Registered">Registered</option>
                            <option value="Completed">Completed</option>
                            <option value="Cancelled">Cancelled</option>
                            <option value="Rejected">Rejected</option>
                        </select>
                        <select className="select" value={attendedFilter} onChange={(e) => setAttendedFilter(e.target.value)}>
                            <option value="">All Attendance</option>
                            <option value="true">Attended</option>
                            <option value="false">Not Attended</option>
                        </select>
                        <select className="select" value={institutionFilter} onChange={(e) => setInstitutionFilter(e.target.value)}>
                            <option value="">All Institutions</option>
                            <option value="IIIT">IIIT</option>
                            <option value="Non-IIIT">Non-IIIT</option>
                        </select>
                        <button type="button" className="btn btn-outline" onClick={handleExportCSV}>Export CSV</button>
                    </div>

                    {participants.length === 0 ? (
                        <EmptyState message="No participants found." icon="👥" />
                    ) : (
                        <div className="table-wrapper">
                            <table className="table">
                                <thead>
                                    <tr>
                                        <th>Name</th>
                                        <th>Email</th>
                                        <th>Type</th>
                                        <th>Reg Date</th>
                                        <th>Ticket ID</th>
                                        <th>Payment</th>
                                        <th>Status</th>
                                        <th>Attended</th>
                                        <th>{event.eventType === 'Merchandise' ? 'Order Details' : 'Form Responses'}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {participants.map((p) => (
                                        <tr key={p.id}>
                                            <td>{p.participantName}</td>
                                            <td>{p.email}</td>
                                            <td>
                                                {p.participantType ? (
                                                    <span className={`badge ${p.participantType === 'IIIT' ? 'badge-info' : 'badge-warning'}`}>
                                                        {p.participantType}
                                                    </span>
                                                ) : '—'}
                                            </td>
                                            <td>{formatDate(p.registrationDate)}</td>
                                            <td><code>{p.ticketId || '—'}</code></td>
                                            <td><span className={`badge ${p.paymentStatus === 'Completed' ? 'badge-success' : p.paymentStatus === 'Failed' ? 'badge-danger' : 'badge-warning'}`}>{p.paymentStatus}</span></td>
                                            <td><span className={`badge ${p.status === 'Registered' ? 'badge-success' : p.status === 'Cancelled' || p.status === 'Rejected' ? 'badge-danger' : 'badge-info'}`}>{p.status}</span></td>
                                            <td>{p.attended ? <span className="text-success">✓ Yes</span> : 'No'}</td>
                                            <td style={{ fontSize: '0.82rem', maxWidth: '240px' }}>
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

            {activeTab === 'attendance' && (
                <AttendanceTab eventId={id} />
            )}

            {activeTab === 'forum' && (
                <DiscussionForum
                    eventId={id}
                    isOrganizer={true}
                    isRegistered={true}
                />
            )}

            {activeTab === 'payments' && Number(event.registrationFee || 0) > 0 && (
                <>
                    <h3 className="page-subtitle">Payment Approvals</h3>
                    {paymentApprovals.length === 0 ? (
                        <EmptyState message="No payment proofs uploaded yet." icon="💳" />
                    ) : (
                        <div className="table-wrapper">
                            <table className="table">
                                <thead>
                                    <tr>
                                        <th>Name</th>
                                        <th>Email</th>
                                        <th>Variant</th>
                                        <th>Quantity</th>
                                        <th>Amount</th>
                                        <th>Proof</th>
                                        <th>Status</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {paymentApprovals.map((order) => (
                                        <tr key={order.id}>
                                            <td>{order.participantName}</td>
                                            <td>{order.email}</td>
                                            <td>{formatVariantSummary(order.merchandiseVariant)}</td>
                                            <td>{order.quantity || 1}</td>
                                            <td>₹{order.paymentAmount ?? 0}</td>
                                            <td>
                                                {order.paymentProofUrl ? (
                                                    <a href={order.paymentProofUrl} target="_blank" rel="noreferrer">View Proof</a>
                                                ) : '—'}
                                            </td>
                                            <td>
                                                <span className={`badge ${order.paymentApprovalStatus === 'Approved' ? 'badge-success' : order.paymentApprovalStatus === 'Rejected' ? 'badge-danger' : 'badge-warning'}`}>
                                                    {order.paymentApprovalStatus}
                                                </span>
                                            </td>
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
