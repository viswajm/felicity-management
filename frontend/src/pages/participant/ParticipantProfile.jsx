import React, { useEffect, useState } from 'react';
import api from '../../api/axios';

const INTEREST_OPTIONS = [
    'Technology', 'Cultural', 'Sports', 'Music', 'Art',
    'Science', 'Literature', 'Gaming', 'Finance', 'Entrepreneurship',
];

export default function ParticipantProfile() {
    const [profile, setProfile] = useState(null);
    const [organizers, setOrganizers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const [saveMsg, setSaveMsg] = useState('');

    // Editable fields
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [contactNumber, setContactNumber] = useState('');
    const [collegeName, setCollegeName] = useState('');
    const [interests, setInterests] = useState([]);
    const [followedClubs, setFollowedClubs] = useState([]);

    // Password change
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

    async function handleSave(e) {
        e.preventDefault();
        setSaving(true);
        setSaveMsg('');
        try {
            await api.put('/participants/profile', {
                firstName, lastName, contactNumber, collegeName, interests, followedClubs,
            });
            setSaveMsg('Profile updated successfully.');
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

    if (loading) return <p>Loading profile…</p>;
    if (error) return <p style={{ color: 'red' }}>{error}</p>;
    if (!profile) return null;

    return (
        <div style={{ maxWidth: 600, margin: '0 auto' }}>
            <h2>My Profile</h2>

            {/* Non-editable */}
            <p><strong>Email:</strong> {profile.email}</p>
            <p><strong>Participant Type:</strong> {profile.participantType}</p>

            <form onSubmit={handleSave}>
                <div><label>First Name</label><br />
                    <input value={firstName} onChange={(e) => setFirstName(e.target.value)} required /></div>
                <div><label>Last Name</label><br />
                    <input value={lastName} onChange={(e) => setLastName(e.target.value)} required /></div>
                <div><label>Contact Number</label><br />
                    <input value={contactNumber} onChange={(e) => setContactNumber(e.target.value)} required /></div>
                <div><label>College / Organization</label><br />
                    <input value={collegeName} onChange={(e) => setCollegeName(e.target.value)}
                        disabled={profile.participantType === 'IIIT'} /></div>

                <fieldset style={{ marginTop: 12 }}>
                    <legend>Interests</legend>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        {INTEREST_OPTIONS.map((i) => (
                            <label key={i}><input type="checkbox" checked={interests.includes(i)} onChange={() => toggleInterest(i)} /> {i}</label>
                        ))}
                    </div>
                </fieldset>

                <fieldset style={{ marginTop: 12 }}>
                    <legend>Followed Clubs</legend>
                    {organizers.length === 0 ? <p>No organizers available.</p> : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            {organizers.map((o) => (
                                <label key={o.id}><input type="checkbox" checked={followedClubs.includes(String(o.id))} onChange={() => toggleClub(String(o.id))} /> {o.organizationName}{o.category ? ` — ${o.category}` : ''}</label>
                            ))}
                        </div>
                    )}
                </fieldset>

                {saveMsg && <p style={{ color: saveMsg.includes('success') ? 'green' : 'red' }}>{saveMsg}</p>}
                <button type="submit" disabled={saving} style={{ marginTop: 12 }}>{saving ? 'Saving…' : 'Save Profile'}</button>
            </form>

            <hr />
            <h3>Change Password</h3>
            <form onSubmit={handlePasswordChange}>
                <div><label>Current Password</label><br />
                    <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required /></div>
                <div><label>New Password</label><br />
                    <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required /></div>
                {pwMsg && <p style={{ color: 'green' }}>{pwMsg}</p>}
                {pwErr && <p style={{ color: 'red' }}>{pwErr}</p>}
                <button type="submit" style={{ marginTop: 8 }}>Change Password</button>
            </form>
        </div>
    );
}
