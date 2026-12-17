import React, { useState } from 'react';
import api from '../../api/axios';
import PageContainer from '../../components/ui/PageContainer';
import NewPasswordModal from '../../components/ui/NewPasswordModal';

const CATEGORY_OPTIONS = ['Cultural', 'Technical', 'Sports', 'Management', 'Fest', 'Other'];

const INITIAL_FORM = {
  organizationName: '', category: '', description: '', contactEmail: '',
};

export default function CreateOrganizer() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [credentials, setCredentials] = useState(null);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setCredentials(null);
    setSubmitting(true);
    try {
      const { data } = await api.post('/admin/organizers', form);
      setCredentials({ ...data.credentials, organizationName: form.organizationName });
      setForm(INITIAL_FORM);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create organizer.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageContainer
      title="Add organizer"
      description="Create a club or fest team account with an auto-generated password."
      width="narrow"
    >
      {credentials && (
        <NewPasswordModal
          email={credentials.email}
          organizerName={credentials.organizationName || credentials.email}
          newPassword={credentials.password}
          onClose={() => setCredentials(null)}
        />
      )}

      {error && <div className="alert alert-error">{error}</div>}

      <form onSubmit={handleSubmit} className="card">
        <div className="form-group">
          <label className="form-label">Organization name <span className="form-required">*</span></label>
          <input className="input" name="organizationName" value={form.organizationName} onChange={handleChange} required />
        </div>
        <div className="form-group">
          <label className="form-label">Category <span className="form-required">*</span></label>
          <select className="select" name="category" value={form.category} onChange={handleChange} required>
            <option value="">Select category…</option>
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">Contact email <span className="form-required">*</span></label>
          <input className="input" type="email" name="contactEmail" value={form.contactEmail} onChange={handleChange} required />
        </div>
        <div className="form-group">
          <label className="form-label">Description <span className="form-required">*</span></label>
          <textarea className="textarea" name="description" value={form.description} onChange={handleChange} required rows={4} />
        </div>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Creating…' : 'Create organizer'}
        </button>
      </form>
    </PageContainer>
  );
}
