import React, { useEffect, useState } from 'react';
import api from '../../api/axios';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import EmptyState from '../../components/ui/EmptyState';
import PageContainer from '../../components/ui/PageContainer';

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
            if (action === 'approve' && data.newPassword) fb.newPassword = data.newPassword;
            setFeedback((prev) => ({ ...prev, [reqId]: fb }));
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

    if (loading) return <Spinner />;
    if (error) return <ErrorBanner message={error} />;

    return (
        <PageContainer title="Password Reset Requests">
            {requests.length === 0 ? (
                <EmptyState message="No pending password reset requests." icon="🔒" />
            ) : (
                <div className="table-wrapper">
                    <table className="table">
                        <thead>
                            <tr>
                                <th>Organizer Email</th>
                                <th>Requested</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {requests.map((req) => {
                                const fb = feedback[req._id];
                                return (
                                    <React.Fragment key={req._id}>
                                        <tr>
                                            <td>{req.organizer?.email || '—'}</td>
                                            <td>{formatDate(req.createdAt)}</td>
                                            <td>
                                                <div className="btn-group">
                                                    <button className="btn btn-sm btn-success" onClick={() => handleAction(req._id, 'approve')} disabled={processing[req._id]}>
                                                        {processing[req._id] ? '…' : 'Approve'}
                                                    </button>
                                                    <button className="btn btn-sm btn-danger" onClick={() => handleAction(req._id, 'reject')} disabled={processing[req._id]}>
                                                        {processing[req._id] ? '…' : 'Reject'}
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                        {fb && (
                                            <tr>
                                                <td colSpan={3} style={{ padding: '0.5rem 1rem' }}>
                                                    {fb.status === 'success' ? (
                                                        <div className="alert alert-success" style={{ marginBottom: 0 }}>
                                                            {fb.message}{fb.newPassword && <> | New password: <strong>{fb.newPassword}</strong></>}
                                                        </div>
                                                    ) : (
                                                        <div className="alert alert-error" style={{ marginBottom: 0 }}>{fb.message}</div>
                                                    )}
                                                </td>
                                            </tr>
                                        )}
                                    </React.Fragment>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </PageContainer>
    );
}
