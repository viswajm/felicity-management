import React, { useEffect, useState, useCallback } from 'react';
import api from '../../api/axios';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import EmptyState from '../../components/ui/EmptyState';
import PageContainer from '../../components/ui/PageContainer';
import NewPasswordModal from '../../components/ui/NewPasswordModal';
import StatusDot from '../../components/ui/StatusDot';

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function RequestRow({ req, onDone }) {
  const [comment, setComment] = useState('');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [newPwdData, setNewPwdData] = useState(null);

  async function handleAction(action) {
    if (action === 'reject' && !comment.trim()) {
      setError('Please provide a reason for rejection.');
      return;
    }
    setProcessing(true);
    setError('');
    try {
      const { data } = await api.patch(`/admin/password-reset-requests/${req._id}`, {
        action,
        adminComment: comment.trim() || undefined,
      });
      if (action === 'approve' && data.newPassword) {
        setNewPwdData({
          newPassword: data.newPassword,
          email: data.organizerEmail || req.organizer?.email || '—',
          organizerName: data.organizerName || req.organizer?.organizerProfile?.organizationName || '—',
        });
      } else {
        onDone(req._id);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Action failed.');
    } finally {
      setProcessing(false);
    }
  }

  const orgName = req.organizer?.organizerProfile?.organizationName || '—';
  const category = req.organizer?.organizerProfile?.category || '';

  return (
    <>
      {newPwdData && (
        <NewPasswordModal
          email={newPwdData.email}
          organizerName={newPwdData.organizerName}
          newPassword={newPwdData.newPassword}
          onClose={() => { setNewPwdData(null); onDone(req._id); }}
        />
      )}
      <tr>
        <td>
          <strong>{orgName}</strong>
          {category && <div className="text-secondary" style={{ fontSize: '0.8rem' }}>{category}</div>}
        </td>
        <td style={{ fontSize: '0.85rem' }}>{req.organizer?.email || '—'}</td>
        <td style={{ fontSize: '0.85rem', maxWidth: '200px' }}>
          {req.reason || <span className="text-muted">—</span>}
        </td>
        <td style={{ fontSize: '0.84rem', whiteSpace: 'nowrap' }}>{formatDate(req.createdAt)}</td>
        <td style={{ minWidth: '280px' }}>
          <textarea
            className="textarea"
            rows={2}
            placeholder="Comment (required to reject)…"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            style={{ minHeight: '56px', marginBottom: '0.45rem', fontSize: '0.84rem' }}
            disabled={processing}
          />
          {error && <p className="text-danger mb-1" style={{ fontSize: '0.8rem' }}>{error}</p>}
          <div className="btn-group">
            <button type="button" className="btn btn-sm btn-success" onClick={() => handleAction('approve')} disabled={processing}>
              {processing ? '…' : 'Approve'}
            </button>
            <button type="button" className="btn btn-sm btn-danger" onClick={() => handleAction('reject')} disabled={processing}>
              {processing ? '…' : 'Reject'}
            </button>
          </div>
        </td>
      </tr>
    </>
  );
}

export default function PasswordResetRequests() {
  const [tab, setTab] = useState('pending');
  const [pending, setPending] = useState([]);
  const [history, setHistory] = useState([]);
  const [loadingP, setLoadingP] = useState(true);
  const [loadingH, setLoadingH] = useState(false);
  const [error, setError] = useState('');

  const fetchPending = useCallback(() => {
    setLoadingP(true);
    api.get('/admin/password-reset-requests?status=Pending')
      .then((res) => setPending(res.data.requests || []))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load requests.'))
      .finally(() => setLoadingP(false));
  }, []);

  const fetchHistory = useCallback(() => {
    setLoadingH(true);
    Promise.all([
      api.get('/admin/password-reset-requests?status=Approved'),
      api.get('/admin/password-reset-requests?status=Rejected'),
    ])
      .then(([apRes, rjRes]) => {
        const combined = [
          ...(apRes.data.requests || []),
          ...(rjRes.data.requests || []),
        ].sort((a, b) => new Date(b.handledAt || b.updatedAt) - new Date(a.handledAt || a.updatedAt));
        setHistory(combined);
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load history.'))
      .finally(() => setLoadingH(false));
  }, []);

  useEffect(() => { fetchPending(); }, [fetchPending]);

  useEffect(() => {
    if (tab === 'history') fetchHistory();
  }, [tab, fetchHistory]);

  if (loadingP) return <Spinner />;
  if (error) return <ErrorBanner message={error} />;

  return (
    <PageContainer title="Password reset requests" description="Review organizer password reset requests and view audit history.">
      <div className="tabs">
        <button type="button" className={`tab${tab === 'pending' ? ' active' : ''}`} onClick={() => setTab('pending')}>
          Pending ({pending.length})
        </button>
        <button type="button" className={`tab${tab === 'history' ? ' active' : ''}`} onClick={() => setTab('history')}>
          History
        </button>
      </div>

      {tab === 'pending' && (
        pending.length === 0 ? (
          <EmptyState message="No pending password reset requests." />
        ) : (
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>Organization</th>
                  <th>Email</th>
                  <th>Reason</th>
                  <th>Requested (IST)</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pending.map((req) => (
                  <RequestRow
                    key={req._id}
                    req={req}
                    onDone={(id) => setPending((prev) => prev.filter((r) => r._id !== id))}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'history' && (
        loadingH ? <Spinner /> : (
          history.length === 0 ? (
            <EmptyState message="No handled requests yet." />
          ) : (
            <div className="table-wrapper">
              <table className="table">
                <thead>
                  <tr>
                    <th>Organization</th>
                    <th>Email</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th>Admin comment</th>
                    <th>Requested (IST)</th>
                    <th>Handled (IST)</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((req) => {
                    const orgName = req.organizer?.organizerProfile?.organizationName || '—';
                    const category = req.organizer?.organizerProfile?.category || '';
                    return (
                      <tr key={req._id}>
                        <td>
                          <strong>{orgName}</strong>
                          {category && <div className="text-secondary" style={{ fontSize: '0.8rem' }}>{category}</div>}
                        </td>
                        <td style={{ fontSize: '0.85rem' }}>{req.organizer?.email || '—'}</td>
                        <td style={{ fontSize: '0.85rem', maxWidth: '160px' }}>{req.reason || <span className="text-muted">—</span>}</td>
                        <td>
                          <StatusDot
                            label={req.status}
                            tone={req.status === 'Approved' ? 'success' : 'danger'}
                          />
                        </td>
                        <td style={{ fontSize: '0.85rem', maxWidth: '200px' }}>{req.adminComment || <span className="text-muted">—</span>}</td>
                        <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}>{formatDate(req.createdAt)}</td>
                        <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}>{formatDate(req.handledAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )
      )}
    </PageContainer>
  );
}
