import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../../api/axios';

const IIIT_DOMAINS = ['@iiit.ac.in', '@students.iiit.ac.in', '@research.iiit.ac.in'];

function isIIITEmail(email) {
  const lower = (email || '').toLowerCase().trim();
  return IIIT_DOMAINS.some((domain) => lower.endsWith(domain));
}

const INITIAL_FORM = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  collegeName: '',
  contactNumber: '',
};

function Register() {
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  // Derived from email domain
  const iiit = isIIITEmail(formData.email);
  const participantType = iiit ? 'IIIT' : 'Non-IIIT';

  function handleChange(e) {
    const { name, value } = e.target;
    setFormData((prev) => {
      const next = { ...prev, [name]: value };
      // Auto-set collegeName when email domain matches IIIT
      if (name === 'email') {
        if (isIIITEmail(value)) {
          next.collegeName = 'IIIT Hyderabad';
        } else if (prev.collegeName === 'IIIT Hyderabad') {
          // Clear auto-filled value when switching away from IIIT email
          next.collegeName = '';
        }
      }
      return next;
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    // Frontend domain validation: ensure email domain matches selected type
    const emailLower = formData.email.toLowerCase().trim();
    const hasIIITDomain = IIIT_DOMAINS.some((d) => emailLower.endsWith(d));

    if (!hasIIITDomain && !formData.collegeName.trim()) {
      setError('College/Organization name is required for Non-IIIT participants.');
      return;
    }
    if (hasIIITDomain && formData.collegeName !== 'IIIT Hyderabad') {
      setError('IIIT participants must use their IIIT email. College will be set to IIIT Hyderabad.');
      return;
    }

    try {
      await api.post('/auth/register', { ...formData, role: 'participant' });
      navigate('/login');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed. Please try again.');
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1 className="auth-title">Create Account</h1>
        <p className="auth-subtitle">Register with your details</p>

        {error && <div className="alert alert-error" role="alert">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 1rem' }}>
            <div className="form-group">
              <label className="form-label" htmlFor="firstName">First Name</label>
              <input id="firstName" name="firstName" className="input" type="text"
                value={formData.firstName} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="lastName">Last Name</label>
              <input id="lastName" name="lastName" className="input" type="text"
                value={formData.lastName} onChange={handleChange} required />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="email">Email</label>
            <input id="email" name="email" className="input" type="email"
              value={formData.email} onChange={handleChange} placeholder="you@iiit.ac.in or you@example.com" required />
            {formData.email && (
              <p className="text-secondary" style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>
                Detected type: <strong>{participantType}</strong>
              </p>
            )}
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="password">Password</label>
            <input id="password" name="password" className="input" type="password"
              value={formData.password} onChange={handleChange} placeholder="••••••••" required />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="collegeName">
              College / Organization
              {iiit && <span className="text-muted" style={{ fontSize: '0.8rem' }}> (auto-filled for IIIT)</span>}
            </label>
            <input id="collegeName" name="collegeName" className="input" type="text"
              value={formData.collegeName} onChange={handleChange}
              disabled={iiit}
              required />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="contactNumber">Contact Number</label>
            <input id="contactNumber" name="contactNumber" className="input" type="tel"
              value={formData.contactNumber} onChange={handleChange} required />
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '0.5rem' }}>
            Register
          </button>
        </form>

        <p className="auth-footer">
          Already have an account? <Link to="/login">Login</Link>
        </p>
      </div>
    </div>
  );
}

export default Register;
