import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import api from '../../api/axios';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';

const DRAFT_ONLY = ['title', 'eventType', 'eligibility', 'startDate', 'endDate', 'registrationFee'];

function toDatetimeLocal(iso) {
  if (!iso) return '';
  return iso.slice(0, 16);
}

export default function EditEvent() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: '', description: '', eventType: 'Normal', eligibility: 'Open to all',
    registrationDeadline: '', startDate: '', endDate: '', registrationLimit: '', registrationFee: '',
  });
  const [status, setStatus] = useState('');
  const [registrationCount, setRegistrationCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.get(`/events/${id}`)
      .then((res) => {
        const e = res.data.event;
        setStatus(e.status);
        setRegistrationCount(res.data.registrationCount ?? 0);
        setForm({
          title: e.title || '', description: e.description || '', eventType: e.eventType || 'Normal',
          eligibility: e.eligibility || 'Both', registrationDeadline: toDatetimeLocal(e.registrationDeadline),
          startDate: toDatetimeLocal(e.startDate), endDate: toDatetimeLocal(e.endDate),
          registrationLimit: e.registrationLimit ?? '', registrationFee: e.registrationFee ?? '',
        });
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load event.'))
      .finally(() => setLoading(false));
  }, [id]);

  function isDisabled(field) {
    if (status === 'Ongoing' || status === 'Completed') return true;
    if (status === 'Published' && DRAFT_ONLY.includes(field)) return true;
    return false;
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await api.put(`/events/${id}`, {
        ...form, registrationLimit: Number(form.registrationLimit), registrationFee: Number(form.registrationFee),
      });
      navigate('/organizer');
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to update event.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <Spinner />;
  if (error) return <ErrorBanner message={error} />;

  const fullyLocked = status === 'Ongoing' || status === 'Completed';

  return (
    <div className="page-container-narrow" style={{ padding: 0 }}>
      <h2 className="page-title">Edit Event</h2>

      {status && (
        <p className="mb-2">
          <strong>Status:</strong>{' '}
          <span className={`badge ${status === 'Published' ? 'badge-success' : status === 'Draft' ? 'badge-info' : 'badge-warning'}`}>{status}</span>
        </p>
      )}

      {status === 'Published' && (
        <div className="alert alert-warning">
          This event is published. Only description, registration deadline, and registration limit can be changed.
        </div>
      )}

      {fullyLocked && (
        <div className="alert alert-warning">
          This event is {status.toLowerCase()} and cannot be edited.
        </div>
      )}

      {registrationCount > 0 && (
        <div className="alert alert-warning">
          {registrationCount} registration(s) exist. The custom registration form cannot be modified.
        </div>
      )}

      {formError && <div className="alert alert-error">{formError}</div>}

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label">Title</label>
          <input className="input" name="title" value={form.title} onChange={handleChange} disabled={isDisabled('title')} required />
        </div>
        <div className="form-group">
          <label className="form-label">Description</label>
          <textarea className="textarea" name="description" value={form.description} onChange={handleChange} disabled={isDisabled('description')} required />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 1rem' }}>
          <div className="form-group">
            <label className="form-label">Event Type</label>
            <select className="select" name="eventType" value={form.eventType} onChange={handleChange} disabled={isDisabled('eventType')}>
              <option value="Normal">Event</option>
              <option value="Merchandise">Merchandise</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Eligibility</label>
            <select className="select" name="eligibility" value={form.eligibility} onChange={handleChange} disabled={isDisabled('eligibility')}>
              <option value="Open to all">Open to all</option>
              <option value="IIIT students only">IIIT students only</option>
              <option value="Non-IIIT students only">Non-IIIT students only</option>
            </select>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Registration Deadline</label>
          <input className="input" type="datetime-local" name="registrationDeadline" value={form.registrationDeadline}
            onChange={handleChange} disabled={isDisabled('registrationDeadline')} required />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 1rem' }}>
          <div className="form-group">
            <label className="form-label">Start Date</label>
            <input className="input" type="datetime-local" name="startDate" value={form.startDate}
              onChange={handleChange} disabled={isDisabled('startDate')} required />
          </div>
          <div className="form-group">
            <label className="form-label">End Date</label>
            <input className="input" type="datetime-local" name="endDate" value={form.endDate}
              onChange={handleChange} disabled={isDisabled('endDate')} required />
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 1rem' }}>
          <div className="form-group">
            <label className="form-label">Registration Limit</label>
            <input className="input" type="number" name="registrationLimit" value={form.registrationLimit}
              onChange={handleChange} disabled={isDisabled('registrationLimit')} min="1" required />
          </div>
          <div className="form-group">
            <label className="form-label">Registration Fee (₹)</label>
            <input className="input" type="number" name="registrationFee" value={form.registrationFee}
              onChange={handleChange} disabled={isDisabled('registrationFee')} min="0" required />
          </div>
        </div>

        <div className="mt-2">
          <button type="submit" className="btn btn-primary" disabled={submitting || fullyLocked}>
            {submitting ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
