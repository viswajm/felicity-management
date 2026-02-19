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

function newField() {
  return { label: '', fieldType: 'text', required: false, options: '' };
}

export default function CreateEvent() {
  const [form, setForm] = useState(initialState);
  const [customFormFields, setCustomFormFields] = useState([]);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  // --- Form builder helpers ---
  function addField() {
    setCustomFormFields((prev) => [...prev, newField()]);
  }

  function updateField(index, key, value) {
    setCustomFormFields((prev) =>
      prev.map((f, i) => (i === index ? { ...f, [key]: value } : f))
    );
  }

  function removeField(index) {
    setCustomFormFields((prev) => prev.filter((_, i) => i !== index));
  }

  function moveUp(index) {
    if (index === 0) return;
    setCustomFormFields((prev) => {
      const next = [...prev];
      [next[index - 1], next[index]] = [next[index], next[index - 1]];
      return next;
    });
  }

  function moveDown(index) {
    setCustomFormFields((prev) => {
      if (index === prev.length - 1) return prev;
      const next = [...prev];
      [next[index], next[index + 1]] = [next[index + 1], next[index]];
      return next;
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const customFormSchema = customFormFields.map((f, i) => ({
        label: f.label,
        fieldType: f.fieldType,
        required: f.required,
        options: f.fieldType === 'dropdown'
          ? f.options.split(',').map((o) => o.trim()).filter(Boolean)
          : [],
        order: i,
      }));

      await api.post('/events', {
        ...form,
        registrationLimit: Number(form.registrationLimit),
        registrationFee: Number(form.registrationFee),
        customFormSchema: form.eventType === 'Normal' ? customFormSchema : [],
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
        <div>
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

        {/* Form Builder — Normal events only */}
        {form.eventType === 'Normal' && (
          <fieldset style={{ marginTop: '1rem' }}>
            <legend>Custom Registration Form</legend>
            {customFormFields.map((field, index) => (
              <div key={index} style={{ borderBottom: '1px solid #ccc', padding: '8px 0' }}>
                <div>
                  <label>Label</label><br />
                  <input
                    value={field.label}
                    onChange={(e) => updateField(index, 'label', e.target.value)}
                    placeholder="Field label"
                  />
                </div>
                <div>
                  <label>Type</label><br />
                  <select
                    value={field.fieldType}
                    onChange={(e) => updateField(index, 'fieldType', e.target.value)}
                  >
                    <option value="text">text</option>
                    <option value="dropdown">dropdown</option>
                    <option value="checkbox">checkbox</option>
                    <option value="file">file</option>
                  </select>
                </div>
                {field.fieldType === 'dropdown' && (
                  <div>
                    <label>Options (comma-separated)</label><br />
                    <input
                      value={field.options}
                      onChange={(e) => updateField(index, 'options', e.target.value)}
                      placeholder="e.g. Small, Medium, Large"
                    />
                  </div>
                )}
                <div>
                  <label>
                    <input
                      type="checkbox"
                      checked={field.required}
                      onChange={(e) => updateField(index, 'required', e.target.checked)}
                    />
                    {' '}Required
                  </label>
                </div>
                <div style={{ marginTop: 4 }}>
                  <button type="button" onClick={() => moveUp(index)} disabled={index === 0}>Move Up</button>
                  {' '}
                  <button type="button" onClick={() => moveDown(index)} disabled={index === customFormFields.length - 1}>Move Down</button>
                  {' '}
                  <button type="button" onClick={() => removeField(index)}>Remove</button>
                </div>
              </div>
            ))}
            <button type="button" onClick={addField} style={{ marginTop: 8 }}>+ Add Field</button>
          </fieldset>
        )}

        <br />
        <button type="submit" disabled={submitting}>
          {submitting ? 'Creating...' : 'Create Event'}
        </button>
      </form>
    </div>
  );
}
