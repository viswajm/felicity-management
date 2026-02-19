import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import api from '../../api/axios';

// Fields freely editable only in Draft status
const DRAFT_ONLY = ['title', 'eventType', 'eligibility', 'startDate', 'endDate', 'registrationFee'];

function toDatetimeLocal(iso) {
  if (!iso) return '';
  return iso.slice(0, 16); // "YYYY-MM-DDTHH:mm"
}

export default function EditEvent() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: '',
    description: '',
    eventType: 'Normal',
    eligibility: 'Open to all',
    registrationDeadline: '',
    startDate: '',
    endDate: '',
    registrationLimit: '',
    registrationFee: '',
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
          title: e.title || '',
          description: e.description || '',
          eventType: e.eventType || 'Normal',
          eligibility: e.eligibility || 'Both',
          registrationDeadline: toDatetimeLocal(e.registrationDeadline),
          startDate: toDatetimeLocal(e.startDate),
          endDate: toDatetimeLocal(e.endDate),
          registrationLimit: e.registrationLimit ?? '',
          registrationFee: e.registrationFee ?? '',
        });
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'Failed to load event.');
      })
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
        ...form,
        registrationLimit: Number(form.registrationLimit),
        registrationFee: Number(form.registrationFee),
      });
      navigate('/organizer');
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update event.';
      setFormError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <p>Loading event...</p>;
  if (error) return <p style={{ color: 'red' }}>{error}</p>;

  const fullyLocked = status === 'Ongoing' || status === 'Completed';

  return (
    <div>
      <h2>Edit Event</h2>

      {status && (
        <p><strong>Status:</strong> {status}</p>
      )}

      {status === 'Published' && (
        <p style={{ color: '#888' }}>
          This event is published. Only description, registration deadline, and registration limit can be changed.
        </p>
      )}

      {fullyLocked && (
        <p style={{ color: '#888' }}>
          This event is {status.toLowerCase()} and cannot be edited.
        </p>
      )}

      {registrationCount > 0 && (
        <p style={{ color: '#888' }}>
          {registrationCount} registration(s) exist. The custom registration form cannot be modified.
        </p>
      )}

      {formError && <p style={{ color: 'red' }}>{formError}</p>}

      <form onSubmit={handleSubmit}>
        <div>
          <label>Title</label><br />
          <input
            name="title"
            value={form.title}
            onChange={handleChange}
            disabled={isDisabled('title')}
            required
          />
        </div>
        <div>
          <label>Description</label><br />
          <textarea
            name="description"
            value={form.description}
            onChange={handleChange}
            disabled={isDisabled('description')}
            required
          />
        </div>
        <div>
          <label>Event Type</label><br />
          <select
            name="eventType"
            value={form.eventType}
            onChange={handleChange}
            disabled={isDisabled('eventType')}
          >
            <option value="Normal">Event</option>
            <option value="Merchandise">Merchandise</option>
          </select>
        </div>
        <div>
          <label>Eligibility</label><br />
          <select
            name="eligibility"
            value={form.eligibility}
            onChange={handleChange}
            disabled={isDisabled('eligibility')}
          >
            <option value="IIIT students only">IIIT students only</option>
            <option value="Non-IIIT students only">Non-IIIT students only</option>
            <option value="Open to all">Open to all</option>
          </select>
        </div>
        <div>
          <label>Registration Deadline</label><br />
          <input
            type="datetime-local"
            name="registrationDeadline"
            value={form.registrationDeadline}
            onChange={handleChange}
            disabled={isDisabled('registrationDeadline')}
            required
          />
        </div>
        <div>
          <label>Start Date</label><br />
          <input
            type="datetime-local"
            name="startDate"
            value={form.startDate}
            onChange={handleChange}
            disabled={isDisabled('startDate')}
            required
          />
        </div>
        <div>
          <label>End Date</label><br />
          <input
            type="datetime-local"
            name="endDate"
            value={form.endDate}
            onChange={handleChange}
            disabled={isDisabled('endDate')}
            required
          />
        </div>
        <div>
          <label>Registration Limit</label><br />
          <input
            type="number"
            name="registrationLimit"
            value={form.registrationLimit}
            onChange={handleChange}
            disabled={isDisabled('registrationLimit')}
            min="1"
            required
          />
        </div>
        <div>
          <label>Registration Fee (₹)</label><br />
          <input
            type="number"
            name="registrationFee"
            value={form.registrationFee}
            onChange={handleChange}
            disabled={isDisabled('registrationFee')}
            min="0"
            required
          />
        </div>
        <br />
        <button type="submit" disabled={submitting || fullyLocked}>
          {submitting ? 'Saving...' : 'Save Changes'}
        </button>
      </form>
    </div>
  );
}
