import React, { useEffect, useState } from 'react';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import PageContainer from '../../components/ui/PageContainer';

const INTEREST_OPTIONS = [
    'Technology', 'Cultural', 'Sports', 'Music', 'Art',
    'Science', 'Literature', 'Gaming', 'Finance', 'Entrepreneurship',
];

export default function ParticipantProfile() {
    const { updateDisplayName } = useAuth();
    const [profile, setProfile] = useState(null);
    const [organizers, setOrganizers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const [saveMsg, setSaveMsg] = useState('');
    const [editMode, setEditMode] = useState(false);

    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [contactNumber, setContactNumber] = useState('');
    const [collegeName, setCollegeName] = useState('');
    const [interests, setInterests] = useState([]);
    const [followedClubs, setFollowedClubs] = useState([]);

    // Draft state used while editing (reset on cancel)
    const [draft, setDraft] = useState({});

    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [pwMsg, setPwMsg] = useState('');
    const [pwErr, setPwErr] = useState('');

    useEffect(() => {
        Promise.all([
            api.get('/participants/profile'),
            api.get('/participants/organizers/public'),
        ])
            .then(([profileRes, orgRes]) => {
                const u = profileRes.data.user;
                setProfile(u);
                setFirstName(u.firstName || '');
                setLastName(u.lastName || '');
                setContactNumber(u.contactNumber || '');
                setCollegeName(u.collegeName || '');
                setInterests(u.interests || []);
                setFollowedClubs((u.followedClubs || []).map(String));
                setOrganizers(orgRes.data || []);
            })
            .catch((err) => setError(err.response?.data?.message || 'Failed to load profile.'))
            .finally(() => setLoading(false));
    }, []);

    function handleEditClick() {
        // Save current values to draft for possible cancel
        setDraft({ firstName, lastName, contactNumber, collegeName, interests: [...interests], followedClubs: [...followedClubs] });
        setEditMode(true);
        setSaveMsg('');
    }

    function handleCancel() {
        // Restore from draft
        setFirstName(draft.firstName);
        setLastName(draft.lastName);
        setContactNumber(draft.contactNumber);
        setCollegeName(draft.collegeName);
        setInterests(draft.interests);
        setFollowedClubs(draft.followedClubs);
        setEditMode(false);
        setSaveMsg('');
    }

    async function handleSave(e) {
        e.preventDefault();
        setSaving(true);
        setSaveMsg('');
        try {
            await api.put('/participants/profile', { firstName, lastName, contactNumber, collegeName, interests, followedClubs });
            const nextDisplayName = [firstName.trim(), lastName.trim()].filter(Boolean).join(' ');
            if (nextDisplayName) {
                updateDisplayName(nextDisplayName);
            }
            setSaveMsg('Profile updated successfully.');
            setEditMode(false);
        } catch (err) {
            setSaveMsg(err.response?.data?.message || 'Failed to update profile.');
        } finally {
            setSaving(false);
        }
    }

    async function handlePasswordChange(e) {
        e.preventDefault();
        setPwMsg('');
        setPwErr('');
        try {
            await api.post('/participants/change-password', { currentPassword, newPassword });
            setPwMsg('Password changed successfully.');
            setCurrentPassword('');
            setNewPassword('');
        } catch (err) {
            setPwErr(err.response?.data?.message || 'Failed to change password.');
        }
    }

    const toggleInterest = (i) =>
        setInterests((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]));
    const toggleClub = (id) =>
        setFollowedClubs((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    if (loading) return <Spinner />;
    if (error) return <ErrorBanner message={error} />;
    if (!profile) return null;

    const followedOrgNames = organizers
        .filter((o) => followedClubs.includes(String(o.id)))
        .map((o) => o.organizationName || o.name || 'Unknown');

    return (
        <PageContainer width="narrow">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h1 className="page-title" style={{ marginBottom: 0 }}>My Profile</h1>
                {!editMode && (
                    <button type="button" className="btn btn-primary" onClick={handleEditClick}>
                        Edit Profile
                    </button>
                )}
            </div>

            <div className="card mb-2">
                <p><strong>Email:</strong> {profile.email} <span className="text-muted">(non-editable)</span></p>
                <p className="mt-1"><strong>Participant Type:</strong>{' '}
                    <span className={`badge ${profile.participantType === 'IIIT' ? 'badge-info' : 'badge-warning'}`}>{profile.participantType}</span>
                    <span className="text-muted" style={{ fontSize: '0.8rem', marginLeft: '0.5rem' }}>(non-editable)</span>
                </p>
            </div>

            {!editMode ? (
                /* Read-only view */
                <div className="card mb-2">
                    <p><strong>First Name:</strong> {firstName || '—'}</p>
                    <p className="mt-1"><strong>Last Name:</strong> {lastName || '—'}</p>
                    <p className="mt-1"><strong>Contact Number:</strong> {contactNumber || '—'}</p>
                    <p className="mt-1"><strong>College / Organization:</strong> {collegeName || '—'}</p>
                    <p className="mt-1"><strong>Interests:</strong> {interests.length > 0 ? interests.join(', ') : '—'}</p>
                    <p className="mt-1">
                        <strong>Followed Clubs:</strong>{' '}
                        {followedOrgNames.length > 0 ? followedOrgNames.join(', ') : 'Nil'}
                    </p>
                </div>
            ) : (
                /* Edit form */
                <form onSubmit={handleSave}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 1rem' }}>
                        <div className="form-group">
                            <label className="form-label">First Name</label>
                            <input className="input" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Last Name</label>
                            <input className="input" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
                        </div>
                    </div>
                    <div className="form-group">
                        <label className="form-label">Contact Number</label>
                        <input className="input" value={contactNumber} onChange={(e) => setContactNumber(e.target.value)} required />
                    </div>
                    <div className="form-group">
                        <label className="form-label">College / Organization</label>
                        <input className="input" value={collegeName} onChange={(e) => setCollegeName(e.target.value)}
                            disabled={profile.participantType === 'IIIT'} />
                    </div>

                    <fieldset className="mb-2">
                        <legend>Interests</legend>
                        <div className="checkbox-group">
                            {INTEREST_OPTIONS.map((i) => (
                                <label key={i} className="checkbox-label">
                                    <input type="checkbox" checked={interests.includes(i)} onChange={() => toggleInterest(i)} /> {i}
                                </label>
                            ))}
                        </div>
                    </fieldset>

                    <fieldset className="mb-2">
                        <legend>Followed Clubs</legend>
                        {organizers.length === 0 ? <p className="text-muted">No organizers available.</p> : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                                {organizers.map((o) => (
                                    <label key={o.id} className="checkbox-label">
                                        <input type="checkbox" checked={followedClubs.includes(String(o.id))} onChange={() => toggleClub(String(o.id))} />
                                        {o.organizationName}{o.category ? ` — ${o.category}` : ''}
                                    </label>
                                ))}
                            </div>
                        )}
                    </fieldset>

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

            <h3 className="page-subtitle">Change Password</h3>
            <form onSubmit={handlePasswordChange} autoComplete="off">
                <input
                    type="email"
                    name="username"
                    value={profile.email || ''}
                    autoComplete="username"
                    readOnly
                    style={{ display: 'none' }}
                    tabIndex={-1}
                    aria-hidden="true"
                />
                <div className="form-group">
                    <label className="form-label">Current Password</label>
                    <input className="input" type="password" name="currentPassword" value={currentPassword}
                        autoComplete="current-password"
                        onChange={(e) => setCurrentPassword(e.target.value)} required />
                </div>
                <div className="form-group">
                    <label className="form-label">New Password</label>
                    <input className="input" type="password" name="newPassword" value={newPassword}
                        autoComplete="new-password"
                        onChange={(e) => setNewPassword(e.target.value)} required />
                </div>
                {pwMsg && <div className="alert alert-success">{pwMsg}</div>}
                {pwErr && <div className="alert alert-error">{pwErr}</div>}
                <button type="submit" className="btn btn-outline">Change Password</button>
            </form>
        </PageContainer>
    );
}
