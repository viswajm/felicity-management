import React, { useState } from 'react';
import api from '../../api/axios';

const INITIAL_FORM = {
  organizationName: '',
  category: '',
  description: '',
  contactEmail: '',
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
      setCredentials(data.credentials);
      setForm(INITIAL_FORM);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create organizer.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={styles.container}>
      <h2 style={styles.heading}>Create Organizer</h2>

      {credentials && (
        <div style={styles.successBox}>
          <p style={styles.successTitle}>Organizer created successfully.</p>
          <p>
            <strong>Login Email:</strong> {credentials.email}
          </p>
          <p>
            <strong>Auto-generated Password:</strong> {credentials.password}
          </p>
          <p style={styles.successNote}>
            Share these credentials with the organizer. The password cannot be recovered later.
          </p>
        </div>
      )}

      {error && <p style={styles.errorBox}>{error}</p>}

      <form onSubmit={handleSubmit} style={styles.form}>
        <Field
          label="Organization Name"
          name="organizationName"
          value={form.organizationName}
          onChange={handleChange}
          required
        />
        <Field
          label="Category"
          name="category"
          value={form.category}
          onChange={handleChange}
          required
        />
        <Field
          label="Contact Email"
          name="contactEmail"
          type="email"
          value={form.contactEmail}
          onChange={handleChange}
          required
        />
        <div style={styles.fieldGroup}>
          <label style={styles.label}>
            Description <span style={styles.required}>*</span>
          </label>
          <textarea
            name="description"
            value={form.description}
            onChange={handleChange}
            required
            rows={4}
            style={styles.textarea}
          />
        </div>

        <button type="submit" disabled={submitting} style={styles.button}>
          {submitting ? 'Creating...' : 'Create Organizer'}
        </button>
      </form>
    </div>
  );
}

function Field({ label, name, value, onChange, type = 'text', required }) {
  return (
    <div style={styles.fieldGroup}>
      <label style={styles.label}>
        {label} {required && <span style={styles.required}>*</span>}
      </label>
      <input
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        required={required}
        style={styles.input}
      />
    </div>
  );
}

const styles = {
  container: {
    padding: '2rem',
    maxWidth: '560px',
    margin: '0 auto',
  },
  heading: {
    marginBottom: '1.5rem',
    fontSize: '1.5rem',
    fontWeight: '600',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  fieldGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
  },
  label: {
    fontSize: '0.875rem',
    fontWeight: '500',
    color: '#334155',
  },
  required: {
    color: 'red',
  },
  input: {
    padding: '0.5rem 0.75rem',
    border: '1px solid #cbd5e1',
    borderRadius: '6px',
    fontSize: '0.95rem',
    outline: 'none',
  },
  textarea: {
    padding: '0.5rem 0.75rem',
    border: '1px solid #cbd5e1',
    borderRadius: '6px',
    fontSize: '0.95rem',
    resize: 'vertical',
    outline: 'none',
  },
  button: {
    marginTop: '0.5rem',
    padding: '0.6rem 1.25rem',
    backgroundColor: '#2563eb',
    color: '#fff',
    border: 'none',
    borderRadius: '6px',
    fontSize: '0.95rem',
    fontWeight: '500',
    cursor: 'pointer',
    alignSelf: 'flex-start',
  },
  successBox: {
    marginBottom: '1rem',
    padding: '1rem',
    backgroundColor: '#f0fdf4',
    border: '1px solid #86efac',
    borderRadius: '6px',
    color: '#166534',
  },
  successTitle: {
    fontWeight: '600',
    marginBottom: '0.5rem',
  },
  successNote: {
    marginTop: '0.5rem',
    fontSize: '0.8rem',
    color: '#15803d',
  },
  errorBox: {
    marginBottom: '1rem',
    padding: '0.75rem 1rem',
    backgroundColor: '#fef2f2',
    border: '1px solid #fca5a5',
    borderRadius: '6px',
    color: '#991b1b',
  },
};
