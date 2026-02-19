import React, { useEffect, useState } from 'react';
import api from '../../api/axios';

function formatDate(d) {
    if (!d) return '—';
    return new Date(d).toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export default function PasswordResetRequests() {
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [feedback, setFeedback] = useState({});
    const [processing, setProcessing] = useState({});

    useEffect(() => {
        api.get('/admin/password-reset-requests')
            .then((res) => setRequests(res.data.requests || []))
            .catch((err) => setError(err.response?.data?.message || 'Failed to load requests.'))
            .finally(() => setLoading(false));
    }, []);

    async function handleAction(reqId, action) {
        setProcessing((prev) => ({ ...prev, [reqId]: true }));
        setFeedback((prev) => ({ ...prev, [reqId]: null }));
        try {
            const { data } = await api.patch(`/admin/password-reset-requests/${reqId}`, { action });
            const fb = { status: 'success', message: data.message };
            if (action === 'approve' && data.newPassword) {
                fb.newPassword = data.newPassword;
            }
            setFeedback((prev) => ({ ...prev, [reqId]: fb }));
            // Remove from list
            setRequests((prev) => prev.filter((r) => r._id !== reqId));
        } catch (err) {
            setFeedback((prev) => ({
                ...prev,
                [reqId]: { status: 'error', message: err.response?.data?.message || 'Action failed.' },
            }));
        } finally {
            setProcessing((prev) => ({ ...prev, [reqId]: false }));
        }
    }

    if (loading) return <p>Loading…</p>;
    if (error) return <p style={{ color: 'red' }}>{error}</p>;

    return (
        <div style={{ maxWidth: 800, margin: '0 auto', padding: '2rem' }}>
            <h2>Password Reset Requests</h2>

            {requests.length === 0 ? (
                <p>No pending password reset requests.</p>
            ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                        <tr>
                            <th style={thStyle}>Organizer Email</th>
                            <th style={thStyle}>Requested</th>
                            <th style={thStyle}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {requests.map((req) => {
                            const fb = feedback[req._id];
                            return (
                                <React.Fragment key={req._id}>
                                    <tr>
                                        <td style={tdStyle}>{req.organizer?.email || '—'}</td>
                                        <td style={tdStyle}>{formatDate(req.createdAt)}</td>
                                        <td style={tdStyle}>
                                            <button onClick={() => handleAction(req._id, 'approve')} disabled={processing[req._id]} style={{ marginRight: 8 }}>
                                                {processing[req._id] ? '…' : 'Approve'}
                                            </button>
                                            <button onClick={() => handleAction(req._id, 'reject')} disabled={processing[req._id]}>
                                                {processing[req._id] ? '…' : 'Reject'}
                                            </button>
                                        </td>
                                    </tr>
                                    {fb && (
                                        <tr>
                                            <td colSpan={3} style={{ padding: '4px 8px' }}>
                                                {fb.status === 'success' ? (
                                                    <span style={{ color: 'green' }}>{fb.message}{fb.newPassword && <> | New password: <strong>{fb.newPassword}</strong></>}</span>
                                                ) : (
                                                    <span style={{ color: 'red' }}>{fb.message}</span>
                                                )}
                                            </td>
                                        </tr>
                                    )}
                                </React.Fragment>
                            );
                        })}
                    </tbody>
                </table>
            )}
        </div>
    );
}

const thStyle = { textAlign: 'left', padding: '8px', borderBottom: '1px solid #ccc' };
const tdStyle = { padding: '8px', borderBottom: '1px solid #eee' };
