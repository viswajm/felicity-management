import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';

const initialState = {
  title: '',
  description: '',
  eventType: 'Normal',
  eligibility: 'Open to all',
  registrationDeadline: '',
  startDate: '',
  endDate: '',
  registrationLimit: '',
  registrationFee: '',
};

export default function CreateEvent() {
  const [form, setForm] = useState(initialState);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.post('/events', {
        ...form,
        registrationLimit: Number(form.registrationLimit),
        registrationFee: Number(form.registrationFee),
      });
      navigate('/organizer');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create event.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <h2>Create Event</h2>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      <form onSubmit={handleSubmit}>
        <div>
          <label>Title</label><br />
          <input name="title" value={form.title} onChange={handleChange} required />
        </div>
        <div>
          <label>Description</label><br />
          <textarea name="description" value={form.description} onChange={handleChange} required />
        </div>
        <div>
          <label>Event Type</label><br />
          <select name="eventType" value={form.eventType} onChange={handleChange}>
            <option value="Normal">Normal</option>
            <option value="Merchandise">Merchandise</option>
          </select>
        </div>
        <div>
          <label>Eligibility</label><br />
          <select name="eligibility" value={form.eligibility} onChange={handleChange}>
            <option value="IIIT students only">IIIT students only</option>
            <option value="Non-IIIT students only">Non-IIIT students only</option>
            <option value="Open to all">Open to all</option>
          </select>
        </div>
        <div>
          <label>Registration Deadline</label><br />
          <input type="datetime-local" name="registrationDeadline" value={form.registrationDeadline} onChange={handleChange} required />
        </div>
        <div>
          <label>Start Date</label><br />
          <input type="datetime-local" name="startDate" value={form.startDate} onChange={handleChange} required />
        </div>
        <div>Event
          <label>End Date</label><br />
          <input type="datetime-local" name="endDate" value={form.endDate} onChange={handleChange} required />
        </div>
        <div>
          <label>Registration Limit</label><br />
          <input type="number" name="registrationLimit" value={form.registrationLimit} onChange={handleChange} min="1" required />
        </div>
        <div>
          <label>Registration Fee (₹)</label><br />
          <input type="number" name="registrationFee" value={form.registrationFee} onChange={handleChange} min="0" required />
        </div>
        <br />
        <button type="submit" disabled={submitting}>
          {submitting ? 'Creating...' : 'Create Event'}
        </button>
      </form>
    </div>
  );
}
