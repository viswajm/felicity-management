import React, { useEffect, useState } from 'react';
import api from '../../api/axios';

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

    // Password reset request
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
            await api.put('/organizers/profile', {
                organizationName, category, description, contactEmail, discordWebhook,
            });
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

    if (loading) return <p>Loading profile…</p>;
    if (error) return <p style={{ color: 'red' }}>{error}</p>;
    if (!profile) return null;

    return (
        <div style={{ maxWidth: 560, margin: '0 auto' }}>
            <h2>Organizer Profile</h2>
            <p><strong>Login Email:</strong> {profile.email} <em>(non-editable)</em></p>

            <form onSubmit={handleSave}>
                <div><label>Organization Name</label><br />
                    <input value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} required /></div>
                <div><label>Category</label><br />
                    <input value={category} onChange={(e) => setCategory(e.target.value)} required /></div>
                <div><label>Description</label><br />
                    <textarea value={description} onChange={(e) => setDescription(e.target.value)} required rows={3} /></div>
                <div><label>Contact Email</label><br />
                    <input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} required /></div>
                <div><label>Discord Webhook URL</label><br />
                    <input value={discordWebhook} onChange={(e) => setDiscordWebhook(e.target.value)} placeholder="https://discord.com/api/webhooks/..." /></div>

                {saveMsg && <p style={{ color: saveMsg.includes('success') ? 'green' : 'red' }}>{saveMsg}</p>}
                <button type="submit" disabled={saving} style={{ marginTop: 12 }}>{saving ? 'Saving…' : 'Save Profile'}</button>
            </form>

            <hr />
            <h3>Password Reset</h3>
            <p style={{ color: '#666' }}>Organizer passwords can only be reset by an Admin. Click below to submit a request.</p>
            <button type="button" onClick={handleRequestReset}>Request Password Reset</button>
            {resetMsg && <p style={{ color: 'green' }}>{resetMsg}</p>}
            {resetErr && <p style={{ color: 'red' }}>{resetErr}</p>}
        </div>
    );
}
