import React, { useState } from 'react';
import { useNavigate } from 'react-router';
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
    <div>
      <h1>Register</h1>
      {error && <p role="alert">{error}</p>}
      <form onSubmit={handleSubmit}>
        <div>
          <label htmlFor="firstName">First Name</label>
          <input
            id="firstName"
            name="firstName"
            type="text"
            value={formData.firstName}
            onChange={handleChange}
            required
          />
        </div>
        <div>
          <label htmlFor="lastName">Last Name</label>
          <input
            id="lastName"
            name="lastName"
            type="text"
            value={formData.lastName}
            onChange={handleChange}
            required
          />
        </div>
        <div>
          <label htmlFor="email">Email</label>
          <input
            id="email"
            name="email"
            type="email"
            value={formData.email}
            onChange={handleChange}
            required
          />
        </div>
        <div>
          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            value={formData.password}
            onChange={handleChange}
            required
          />
        </div>
        <div>
          <label htmlFor="participantType">Participant Type</label>
          <select
            id="participantType"
            name="participantType"
            value={formData.participantType}
            onChange={handleChange}
            required
          >
            <option value="IIIT">IIIT</option>
            <option value="Non-IIIT">Non-IIIT</option>
          </select>
        </div>
        <div>
          <label htmlFor="collegeName">College Name</label>
          <input
            id="collegeName"
            name="collegeName"
            type="text"
            value={formData.collegeName}
            onChange={handleChange}
            required
          />
        </div>
        <div>
          <label htmlFor="contactNumber">Contact Number</label>
          <input
            id="contactNumber"
            name="contactNumber"
            type="tel"
            value={formData.contactNumber}
            onChange={handleChange}
            required
          />
        </div>
        <button type="submit">Register</button>
      </form>
    </div>
  );
}

export default Register;
