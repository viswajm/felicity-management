import React, { useEffect, useState } from 'react';
import api from '../../api/axios';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import PageContainer from '../../components/ui/PageContainer';

const CATEGORY_OPTIONS = ['Cultural', 'Technical', 'Sports', 'Management', 'Fest', 'Other'];

function formatDate(d) {
    if (!d) return '—';
    return new Date(d).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric', month: 'short', day: 'numeric',
        hour: '2-digit', minute: '2-digit',
    });
}

export default function OrganizerProfile() {
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const [saveMsg, setSaveMsg] = useState('');
    const [editMode, setEditMode] = useState(false);

    const [organizationName, setOrganizationName] = useState('');
    const [category, setCategory] = useState('');
    const [description, setDescription] = useState('');
    const [contactEmail, setContactEmail] = useState('');
    const [discordWebhook, setDiscordWebhook] = useState('');

    // Draft state for cancel
    const [draft, setDraft] = useState({});

    const [resetMsg, setResetMsg] = useState('');
    const [resetErr, setResetErr] = useState('');
    const [resetReason, setResetReason] = useState('');
    const [resetSubmitting, setResetSubmitting] = useState(false);
    const [resetHistory, setResetHistory] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);

    function loadResetHistory() {
        setHistoryLoading(true);
        api.get('/organizers/password-reset-requests')
            .then((res) => setResetHistory(res.data.requests || []))
            .catch(() => {})
            .finally(() => setHistoryLoading(false));
    }

    useEffect(() => {
        api.get('/organizers/profile')
            .then((res) => {
                const o = res.data.organizer;
                setProfile(o);
                setOrganizationName(o.organizationName || '');
                setCategory(o.category || '');
                setDescription(o.description || '');
                setContactEmail(o.contactEmail || '');
                setDiscordWebhook(o.discordWebhook || '');
            })
            .catch((err) => setError(err.response?.data?.message || 'Failed to load profile.'))
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => { loadResetHistory(); }, []);

    function handleEditClick() {
        setDraft({ organizationName, category, description, contactEmail, discordWebhook });
        setEditMode(true);
        setSaveMsg('');
    }

    function handleCancel() {
        setOrganizationName(draft.organizationName);
        setCategory(draft.category);
        setDescription(draft.description);
        setContactEmail(draft.contactEmail);
        setDiscordWebhook(draft.discordWebhook);
        setEditMode(false);
        setSaveMsg('');
    }

    async function handleSave(e) {
        e.preventDefault();
        setSaving(true);
        setSaveMsg('');
        try {
            await api.put('/organizers/profile', { organizationName, category, description, contactEmail, discordWebhook });
            setSaveMsg('Profile updated successfully.');
            setEditMode(false);
        } catch (err) {
            setSaveMsg(err.response?.data?.message || 'Failed to update profile.');
        } finally {
            setSaving(false);
        }
    }

    async function handleRequestReset() {
        setResetMsg('');
        setResetErr('');
        setResetSubmitting(true);
        try {
            const res = await api.post('/organizers/request-password-reset', { reason: resetReason.trim() });
            setResetMsg(res.data.message || 'Password reset request submitted.');
            setResetReason('');
            loadResetHistory();
        } catch (err) {
            setResetErr(err.response?.data?.message || 'Failed to submit request.');
        } finally {
            setResetSubmitting(false);
        }
    }

    if (loading) return <Spinner />;
    if (error) return <ErrorBanner message={error} />;
    if (!profile) return null;

    return (
        <PageContainer width="narrow">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h1 className="page-title" style={{ marginBottom: 0 }}>Organizer Profile</h1>
                {!editMode && (
                    <button type="button" className="btn btn-primary" onClick={handleEditClick}>
                        Edit Profile
                    </button>
                )}
            </div>

            <div className="card mb-2">
                <p><strong>Login Email:</strong> {profile.email} <span className="text-muted">(non-editable)</span></p>
            </div>

            {!editMode ? (
                /* Read-only view */
                <div className="card mb-2">
                    <p><strong>Organization Name:</strong> {organizationName || '—'}</p>
                    <p className="mt-1"><strong>Category:</strong> {category || '—'}</p>
                    <p className="mt-1"><strong>Description:</strong> {description || '—'}</p>
                    <p className="mt-1"><strong>Contact Email:</strong> {contactEmail || '—'}</p>
                    {discordWebhook && <p className="mt-1"><strong>Discord Webhook:</strong> <span className="text-muted" style={{ fontSize: '0.8rem' }}>{discordWebhook}</span></p>}
                </div>
            ) : (
                /* Edit form */
                <form onSubmit={handleSave}>
                    <div className="form-group">
                        <label className="form-label">Organization Name <span className="form-required">*</span></label>
                        <input className="input" value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} required />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Category <span className="form-required">*</span></label>
                        <select className="select" value={category} onChange={(e) => setCategory(e.target.value)} required>
                            <option value="">Select category…</option>
                            {CATEGORY_OPTIONS.map((c) => (
                                <option key={c} value={c}>{c}</option>
                            ))}
                        </select>
                    </div>
                    <div className="form-group">
                        <label className="form-label">Description <span className="form-required">*</span></label>
                        <textarea className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} required rows={3} />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Contact Email <span className="form-required">*</span></label>
                        <input className="input" type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} required />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Discord Webhook URL</label>
                        <input className="input" value={discordWebhook} onChange={(e) => setDiscordWebhook(e.target.value)} placeholder="https://discord.com/api/webhooks/..." />
                    </div>

                    {saveMsg && <div className={`alert ${saveMsg.includes('success') ? 'alert-success' : 'alert-error'}`}>{saveMsg}</div>}
                    <div className="btn-group">
                        <button type="submit" className="btn btn-primary" disabled={saving}>
                            {saving ? 'Saving…' : 'Save Profile'}
                        </button>
                        <button type="button" className="btn btn-outline" onClick={handleCancel} disabled={saving}>
                            Cancel
                        </button>
                    </div>
                </form>
            )}

            <hr />

            <h3 className="page-subtitle">Password Reset</h3>
            <p className="text-secondary mb-2">Organizer passwords can only be reset by an Admin. Submit a request below, optionally explaining why you need a reset.</p>

            <div className="form-group" style={{ maxWidth: '480px' }}>
                <label className="form-label">Reason (optional)</label>
                <textarea
                    className="input"
                    rows={3}
                    placeholder="Briefly describe why you need a password reset…"
                    value={resetReason}
                    onChange={(e) => setResetReason(e.target.value)}
                    style={{ resize: 'vertical' }}
                />
            </div>

            <button
                type="button"
                className="btn btn-warning"
                onClick={handleRequestReset}
                disabled={resetSubmitting}
            >
                {resetSubmitting ? 'Submitting…' : 'Request Password Reset'}
            </button>
            {resetMsg && <div className="alert alert-success mt-2">{resetMsg}</div>}
            {resetErr && <div className="alert alert-error mt-2">{resetErr}</div>}

            {/* Request history */}
            {resetHistory.length > 0 && (
                <div style={{ marginTop: '1.5rem' }}>
                    <h4 style={{ marginBottom: '0.5rem' }}>Your Reset Request History</h4>
                    <div className="table-wrapper">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>Status</th>
                                    <th>Reason</th>
                                    <th>Admin Comment</th>
                                    <th>Requested (UTC+5:30)</th>
                                    <th>Handled (UTC+5:30)</th>
                                </tr>
                            </thead>
                            <tbody>
                                {resetHistory.map((r) => (
                                    <tr key={r._id}>
                                        <td>
                                            <span className={`badge ${
                                                r.status === 'Approved' ? 'badge-success'
                                                : r.status === 'Rejected' ? 'badge-danger'
                                                : 'badge-warning'
                                            }`}>{r.status}</span>
                                        </td>
                                        <td style={{ fontSize: '0.85rem' }}>{r.reason || <span style={{ color: '#9ca3af' }}>—</span>}</td>
                                        <td style={{ fontSize: '0.85rem' }}>{r.adminComment || <span style={{ color: '#9ca3af' }}>—</span>}</td>
                                        <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}>{formatDate(r.createdAt)}</td>
                                        <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}>{formatDate(r.handledAt)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
            {historyLoading && <p style={{ color: '#9ca3af', fontSize: '0.875rem', marginTop: '0.5rem' }}>Loading history…</p>}
        </PageContainer>
    );
}
