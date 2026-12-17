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
    setDraft({ firstName, lastName, contactNumber, collegeName, interests: [...interests], followedClubs: [...followedClubs] });
    setEditMode(true);
    setSaveMsg('');
  }

  function handleCancel() {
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
      setSaveMsg('Profile updated.');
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
      setPwMsg('Password updated.');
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
    <PageContainer
      title="My profile"
      width="narrow"
      actions={!editMode ? (
        <button type="button" className="btn btn-primary" onClick={handleEditClick}>
          Edit profile
        </button>
      ) : null}
    >
      {saveMsg && !editMode && (
        <div className={`alert ${saveMsg.includes('updated') ? 'alert-success' : 'alert-error'}`}>{saveMsg}</div>
      )}

      {!editMode ? (
        <div className="card mb-2">
          <table className="detail-table">
            <tbody>
              <tr><td className="detail-label">Email</td><td className="detail-value">{profile.email}</td></tr>
              <tr><td className="detail-label">Participant type</td><td className="detail-value"><span className="badge">{profile.participantType}</span></td></tr>
              <tr><td className="detail-label">Name</td><td className="detail-value">{[firstName, lastName].filter(Boolean).join(' ') || '—'}</td></tr>
              <tr><td className="detail-label">Contact number</td><td className="detail-value">{contactNumber || '—'}</td></tr>
              <tr><td className="detail-label">College / Organization</td><td className="detail-value">{collegeName || '—'}</td></tr>
              <tr><td className="detail-label">Interests</td><td className="detail-value">{interests.length > 0 ? interests.join(', ') : '—'}</td></tr>
              <tr><td className="detail-label">Followed clubs</td><td className="detail-value">{followedOrgNames.length > 0 ? followedOrgNames.join(', ') : 'None'}</td></tr>
            </tbody>
          </table>
        </div>
      ) : (
        <form onSubmit={handleSave} className="card mb-2">
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label">First name</label>
              <input className="input" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">Last name</label>
              <input className="input" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Contact number</label>
            <input className="input" value={contactNumber} onChange={(e) => setContactNumber(e.target.value)} required />
          </div>
          <div className="form-group">
            <label className="form-label">College or organization</label>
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
            <legend>Followed clubs</legend>
            {organizers.length === 0 ? <p className="text-muted">No organizers available.</p> : (
              <div style={{ display: 'grid', gap: '0.45rem' }}>
                {organizers.map((o) => (
                  <label key={o.id} className="checkbox-label">
                    <input type="checkbox" checked={followedClubs.includes(String(o.id))} onChange={() => toggleClub(String(o.id))} />
                    <span>{o.organizationName}{o.category ? ` (${o.category})` : ''}</span>
                  </label>
                ))}
              </div>
            )}
          </fieldset>

          {saveMsg && <div className="alert alert-error">{saveMsg}</div>}
          <div className="btn-group">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save changes'}
            </button>
            <button type="button" className="btn btn-outline" onClick={handleCancel} disabled={saving}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <hr />

      <h2 className="page-subtitle">Change password</h2>
      <form onSubmit={handlePasswordChange} autoComplete="off" className="card">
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
          <label className="form-label">Current password</label>
          <input className="input" type="password" name="currentPassword" value={currentPassword}
            autoComplete="current-password"
            onChange={(e) => setCurrentPassword(e.target.value)} required />
        </div>
        <div className="form-group">
          <label className="form-label">New password</label>
          <input className="input" type="password" name="newPassword" value={newPassword}
            autoComplete="new-password"
            onChange={(e) => setNewPassword(e.target.value)} required />
        </div>
        {pwMsg && <div className="alert alert-success">{pwMsg}</div>}
        {pwErr && <div className="alert alert-error">{pwErr}</div>}
        <button type="submit" className="btn btn-outline">Update password</button>
      </form>
    </PageContainer>
  );
}
