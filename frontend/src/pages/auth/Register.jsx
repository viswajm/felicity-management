import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router';
import api from '../../api/axios';

const INITIAL_FORM = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  participantType: 'IIIT',
  collegeName: '',
  contactNumber: '',
};

function Register() {
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  function handleChange(e) {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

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
              value={formData.email} onChange={handleChange} placeholder="you@example.com" required />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="password">Password</label>
            <input id="password" name="password" className="input" type="password"
              value={formData.password} onChange={handleChange} placeholder="••••••••" required />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="participantType">Participant Type</label>
            <select id="participantType" name="participantType" className="select"
              value={formData.participantType} onChange={handleChange} required>
              <option value="IIIT">IIIT</option>
              <option value="Non-IIIT">Non-IIIT</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="collegeName">College Name</label>
            <input id="collegeName" name="collegeName" className="input" type="text"
              value={formData.collegeName} onChange={handleChange} required />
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
