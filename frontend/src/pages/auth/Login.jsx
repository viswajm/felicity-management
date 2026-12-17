import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import logoImg from '../../assets/logo.png';

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const errorTimerRef = useRef(null);

  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => () => {
    if (errorTimerRef.current) {
      clearTimeout(errorTimerRef.current);
    }
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    if (errorTimerRef.current) {
      clearTimeout(errorTimerRef.current);
    }
    setError('');

    try {
      const response = await api.post('/auth/login', { email, password });
      const { token, user: userData } = response.data;
      const route = await login(token, userData);
      navigate(route);
    } catch (err) {
      if (err.response?.status === 401) {
        setError(err.response?.data?.message || 'Invalid credentials');
        errorTimerRef.current = setTimeout(() => setError(''), 3000);
      } else {
        setError(err.response?.data?.message || 'Login failed. Please try again.');
      }
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <img src={logoImg} alt="Felicity" className="navbar-logo" />
          <span>Felicity</span>
        </div>

        <h1 className="auth-title">Sign in</h1>
        <p className="auth-subtitle">Enter your email and password to continue.</p>

        {error && <div className="alert alert-error" role="alert">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="email">Email</label>
            <input
              id="email"
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@iiit.ac.in"
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="password">Password</label>
            <input
              id="password"
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>
          <button type="submit" className="btn btn-primary mt-1" style={{ width: '100%' }}>
            Sign in
          </button>
        </form>

        <p className="auth-footer">
          No account? <Link to="/register">Register as participant</Link>
        </p>
      </div>
    </div>
  );
}

export default Login;
