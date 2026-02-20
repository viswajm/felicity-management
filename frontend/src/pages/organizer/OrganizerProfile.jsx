import React, { useEffect, useState } from 'react';
import api from '../../api/axios';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';

export default function OrganizerProfile() {
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const [saveMsg, setSaveMsg] = useState('');

    const [organizationName, setOrganizationName] = useState('');
    const [category, setCategory] = useState('');
    const [description, setDescription] = useState('');
    const [contactEmail, setContactEmail] = useState('');
    const [discordWebhook, setDiscordWebhook] = useState('');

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

    async function handleSave(e) {
        e.preventDefault();
        setSaving(true);
        setSaveMsg('');
        try {
            await api.put('/organizers/profile', { organizationName, category, description, contactEmail, discordWebhook });
            setSaveMsg('Profile updated successfully.');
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
        <div className="page-container-narrow" style={{ padding: 0 }}>
            <h2 className="page-title">Organizer Profile</h2>

            <div className="card mb-2">
                <p><strong>Login Email:</strong> {profile.email} <span className="text-muted">(non-editable)</span></p>
            </div>

            <form onSubmit={handleSave}>
                <div className="form-group">
                    <label className="form-label">Organization Name <span className="form-required">*</span></label>
                    <input className="input" value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} required />
                </div>
                <div className="form-group">
                    <label className="form-label">Category <span className="form-required">*</span></label>
                    <input className="input" value={category} onChange={(e) => setCategory(e.target.value)} required />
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
                <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? 'Saving…' : 'Save Profile'}
                </button>
            </form>

            <hr />

            <h3 className="page-subtitle">Password Reset</h3>
            <p className="text-secondary mb-2">Organizer passwords can only be reset by an Admin. Click below to submit a request.</p>
            <button type="button" className="btn btn-warning" onClick={handleRequestReset}>Request Password Reset</button>
            {resetMsg && <div className="alert alert-success mt-2">{resetMsg}</div>}
            {resetErr && <div className="alert alert-error mt-2">{resetErr}</div>}
        </div>
    );
}
