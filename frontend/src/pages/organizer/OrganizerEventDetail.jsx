import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import api from '../../api/axios';

function formatDate(d) {
    if (!d) return '—';
    return new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function OrganizerEventDetail() {
    const { id } = useParams();
    const navigate = useNavigate();

    const [event, setEvent] = useState(null);
    const [analytics, setAnalytics] = useState(null);
    const [participants, setParticipants] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Filter state
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');

    useEffect(() => {
        Promise.all([
            api.get(`/events/${id}`),
            api.get(`/organizers/events/${id}/analytics`),
            api.get(`/organizers/events/${id}/participants`),
        ])
            .then(([eventRes, analyticsRes, partRes]) => {
                setEvent(eventRes.data.event);
                setAnalytics(analyticsRes.data.analytics);
                setParticipants(partRes.data.participants || []);
            })
            .catch((err) => setError(err.response?.data?.message || 'Failed to load event details.'))
            .finally(() => setLoading(false));
    }, [id]);

    // Refetch participants with filters
    useEffect(() => {
        if (!event) return;
        const params = {};
        if (search) params.search = search;
        if (statusFilter) params.status = statusFilter;
        api.get(`/organizers/events/${id}/participants`, { params })
            .then((res) => setParticipants(res.data.participants || []))
            .catch(() => { });
    }, [search, statusFilter, event, id]);

    function handleExportCSV() {
        const token = localStorage.getItem('token');
        const url = `${import.meta.env.VITE_API_URL}/organizers/events/${id}/export-csv`;
        fetch(url, { headers: { Authorization: `Bearer ${token}` } })
            .then((res) => res.blob())
            .then((blob) => {
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = `participants_${id}.csv`;
                a.click();
            })
            .catch(() => alert('Failed to export CSV.'));
    }

    if (loading) return <p>Loading…</p>;
    if (error) return <p style={{ color: 'red' }}>{error}</p>;
    if (!event) return null;

    return (
        <div>
            <button type="button" onClick={() => navigate(-1)} style={{ marginBottom: 12 }}>← Back</button>

            <h2>{event.title}</h2>
            <p><strong>Type:</strong> {event.eventType} | <strong>Status:</strong> {event.status}</p>
            <p><strong>Eligibility:</strong> {event.eligibility}</p>
            <p><strong>Dates:</strong> {formatDate(event.startDate)} — {formatDate(event.endDate)}</p>
            <p><strong>Registration Deadline:</strong> {formatDate(event.registrationDeadline)}</p>
            <p><strong>Fee:</strong> ₹{event.registrationFee ?? 0}</p>

            {analytics && (
                <>
                    <h3>Analytics</h3>
                    <table style={{ borderCollapse: 'collapse', marginBottom: 16 }}>
                        <tbody>
                            <tr><td style={labelStyle}>Registrations</td><td>{analytics.totalRegistrations}</td></tr>
                            <tr><td style={labelStyle}>Attended</td><td>{analytics.attendedCount}</td></tr>
                            <tr><td style={labelStyle}>Cancelled</td><td>{analytics.cancelledCount}</td></tr>
                            <tr><td style={labelStyle}>Revenue</td><td>₹{analytics.totalRevenue}</td></tr>
                            <tr><td style={labelStyle}>Attendance Rate</td><td>{analytics.attendanceRate}%</td></tr>
                        </tbody>
                    </table>
                </>
            )}

            <h3>Participants</h3>
            <div style={{ display: 'flex', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
                <input placeholder="Search by name or email…" value={search} onChange={(e) => setSearch(e.target.value)} style={{ padding: '6px 10px' }} />
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ padding: '6px 10px' }}>
                    <option value="">All Statuses</option>
                    <option value="Registered">Registered</option>
                    <option value="Completed">Completed</option>
                    <option value="Cancelled">Cancelled</option>
                    <option value="Rejected">Rejected</option>
                </select>
                <button type="button" onClick={handleExportCSV}>Export CSV</button>
            </div>

            {participants.length === 0 ? (
                <p>No participants found.</p>
            ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                        <tr>
                            <th style={thStyle}>Name</th>
                            <th style={thStyle}>Email</th>
                            <th style={thStyle}>Reg Date</th>
                            <th style={thStyle}>Ticket ID</th>
                            <th style={thStyle}>Payment</th>
                            <th style={thStyle}>Status</th>
                            <th style={thStyle}>Attended</th>
                        </tr>
                    </thead>
                    <tbody>
                        {participants.map((p) => (
                            <tr key={p.id}>
                                <td style={tdStyle}>{p.participantName}</td>
                                <td style={tdStyle}>{p.email}</td>
                                <td style={tdStyle}>{formatDate(p.registrationDate)}</td>
                                <td style={tdStyle}>{p.ticketId}</td>
                                <td style={tdStyle}>{p.paymentStatus}</td>
                                <td style={tdStyle}>{p.status}</td>
                                <td style={tdStyle}>{p.attended ? 'Yes' : 'No'}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );
}

const labelStyle = { padding: '4px 12px 4px 0', fontWeight: 600 };
const thStyle = { textAlign: 'left', padding: '6px 8px', borderBottom: '1px solid #ccc' };
const tdStyle = { padding: '6px 8px', borderBottom: '1px solid #eee' };
