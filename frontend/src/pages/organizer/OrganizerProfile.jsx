import React, { useEffect, useState } from 'react';
import api from '../../api/axios';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import PageContainer from '../../components/ui/PageContainer';
import StatusDot from '../../components/ui/StatusDot';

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
      setSaveMsg('Profile updated.');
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
    <PageContainer
      title="Organizer profile"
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
              <tr><td className="detail-label">Login email</td><td className="detail-value">{profile.email}</td></tr>
              <tr><td className="detail-label">Organization name</td><td className="detail-value">{organizationName || '—'}</td></tr>
              <tr><td className="detail-label">Category</td><td className="detail-value">{category || '—'}</td></tr>
              <tr><td className="detail-label">Description</td><td className="detail-value">{description || '—'}</td></tr>
              <tr><td className="detail-label">Contact email</td><td className="detail-value">{contactEmail || '—'}</td></tr>
              <tr><td className="detail-label">Discord webhook</td><td className="detail-value">{discordWebhook || 'Not configured'}</td></tr>
            </tbody>
          </table>
        </div>
      ) : (
        <form onSubmit={handleSave} className="card mb-2">
          <div className="form-group">
            <label className="form-label">Organization name <span className="form-required">*</span></label>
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
            <label className="form-label">Contact email <span className="form-required">*</span></label>
            <input className="input" type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} required />
          </div>
          <div className="form-group">
            <label className="form-label">Discord webhook URL</label>
            <input className="input" value={discordWebhook} onChange={(e) => setDiscordWebhook(e.target.value)} placeholder="https://discord.com/api/webhooks/..." />
          </div>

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

      <h2 className="page-subtitle">Password reset</h2>
      <p className="text-secondary mb-2" style={{ fontSize: '0.9rem' }}>
        Organizer password resets are reviewed by an administrator. Submit a request below.
      </p>

      <div className="card">
        <div className="form-group">
          <label className="form-label">Reason (optional)</label>
          <textarea
            className="textarea"
            rows={3}
            placeholder="Briefly explain why you need a password reset…"
            value={resetReason}
            onChange={(e) => setResetReason(e.target.value)}
          />
        </div>

        <button
          type="button"
          className="btn btn-outline"
          onClick={handleRequestReset}
          disabled={resetSubmitting}
        >
          {resetSubmitting ? 'Submitting…' : 'Request password reset'}
        </button>
        {resetMsg && <div className="alert alert-success mt-2">{resetMsg}</div>}
        {resetErr && <div className="alert alert-error mt-2">{resetErr}</div>}
      </div>

      {resetHistory.length > 0 && (
        <div className="mt-3">
          <h3 className="page-subtitle">Reset request history</h3>
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Reason</th>
                  <th>Admin comment</th>
                  <th>Requested (IST)</th>
                  <th>Handled (IST)</th>
                </tr>
              </thead>
              <tbody>
                {resetHistory.map((r) => (
                  <tr key={r._id}>
                    <td>
                      <StatusDot
                        label={r.status}
                        tone={r.status === 'Approved' ? 'success' : r.status === 'Rejected' ? 'danger' : 'warning'}
                      />
                    </td>
                    <td style={{ fontSize: '0.84rem' }}>{r.reason || '—'}</td>
                    <td style={{ fontSize: '0.84rem' }}>{r.adminComment || '—'}</td>
                    <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}>{formatDate(r.createdAt)}</td>
                    <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}>{formatDate(r.handledAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {historyLoading && <p className="text-muted mt-1" style={{ fontSize: '0.85rem' }}>Loading history…</p>}
    </PageContainer>
  );
}
