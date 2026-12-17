import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../../api/axios';
import logoImg from '../../assets/logo.png';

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

  const iiit = isIIITEmail(formData.email);
  const participantType = iiit ? 'IIIT' : 'Non-IIIT';

  function handleChange(e) {
    const { name, value } = e.target;
    setFormData((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'email') {
        if (isIIITEmail(value)) {
          next.collegeName = 'IIIT Hyderabad';
        } else if (prev.collegeName === 'IIIT Hyderabad') {
          next.collegeName = '';
        }
      }
      return next;
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const emailLower = formData.email.toLowerCase().trim();
    const hasIIITDomain = IIIT_DOMAINS.some((d) => emailLower.endsWith(d));

    if (!hasIIITDomain && !formData.collegeName.trim()) {
      setError('College or organization name is required for Non-IIIT participants.');
      return;
    }
    if (hasIIITDomain && formData.collegeName !== 'IIIT Hyderabad') {
      setError('IIIT participants must use their IIIT email. College is set to IIIT Hyderabad.');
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
      <div className="auth-card auth-card-wide">
        <div className="auth-brand">
          <img src={logoImg} alt="Felicity" className="navbar-logo" />
          <span>Felicity</span>
        </div>

        <h1 className="auth-title">Create participant account</h1>
        <p className="auth-subtitle">Register to browse events, claim passes, and join discussions.</p>

        {error && <div className="alert alert-error" role="alert">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="firstName">First name</label>
              <input id="firstName" name="firstName" className="input" type="text"
                value={formData.firstName} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="lastName">Last name</label>
              <input id="lastName" name="lastName" className="input" type="text"
                value={formData.lastName} onChange={handleChange} required />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="email">Email</label>
            <input id="email" name="email" className="input" type="email"
              value={formData.email} onChange={handleChange} placeholder="you@iiit.ac.in or you@example.com" required />
            {formData.email && (
              <p className="text-secondary" style={{ fontSize: '0.8rem', marginTop: '0.2rem' }}>
                Account type: <strong>{participantType}</strong>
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
              College or organization
              {iiit && <span className="text-muted" style={{ fontSize: '0.8rem' }}> (auto-filled)</span>}
            </label>
            <input id="collegeName" name="collegeName" className="input" type="text"
              value={formData.collegeName} onChange={handleChange}
              disabled={iiit}
              required />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="contactNumber">Contact number</label>
            <input id="contactNumber" name="contactNumber" className="input" type="tel"
              value={formData.contactNumber} onChange={handleChange} required />
          </div>

          <button type="submit" className="btn btn-primary mt-1" style={{ width: '100%' }}>
            Create account
          </button>
        </form>

        <p className="auth-footer">
          Already registered? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}

export default Register;
