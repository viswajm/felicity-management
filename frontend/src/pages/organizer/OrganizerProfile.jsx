import React, { useEffect, useState } from 'react';
import api from '../../api/axios';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import PageContainer from '../../components/ui/PageContainer';

const CATEGORY_OPTIONS = ['Cultural', 'Technical', 'Sports', 'Management', 'Fest', 'Other'];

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
        try {
            const res = await api.post('/organizers/request-password-reset');
            setResetMsg(res.data.message || 'Password reset request submitted.');
        } catch (err) {
            setResetErr(err.response?.data?.message || 'Failed to submit request.');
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
            <p className="text-secondary mb-2">Organizer passwords can only be reset by an Admin. Click below to submit a request.</p>
            <button type="button" className="btn btn-warning" onClick={handleRequestReset}>Request Password Reset</button>
            {resetMsg && <div className="alert alert-success mt-2">{resetMsg}</div>}
            {resetErr && <div className="alert alert-error mt-2">{resetErr}</div>}
        </PageContainer>
    );
}
