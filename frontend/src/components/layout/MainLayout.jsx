import React, { useState } from 'react';
import { Outlet, NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import logoImg from '../../assets/logo.png';

const NAV_CONFIG = {
  participant: [
    { to: '/participant', label: 'Dashboard', end: true },
    { to: '/participant/events', label: 'Browse Events' },
    { to: '/participant/organizers', label: 'Clubs / Organizers' },
    { to: '/participant/profile', label: 'Profile' },
  ],
  organizer: [
    { to: '/organizer', label: 'Dashboard', end: true },
    { to: '/organizer/create', label: 'Create Event' },
    { to: '/organizer/profile', label: 'Profile' },
  ],
  admin: [
    { to: '/admin', label: 'Dashboard', end: true },
    { to: '/admin/create-organizer', label: 'Create Organizer' },
    { to: '/admin/password-reset-requests', label: 'Password Resets' },
  ],
};

/**
 * Unified main layout for all authenticated pages.
 * Provides consistent navigation and page structure across all roles.
 */
export default function MainLayout() {
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  function handleLogout() {
    logout();
    navigate('/login');
  }

  const links = user?.role === 'participant' && !user?.onboardingComplete
    ? []
    : NAV_CONFIG[user?.role] || [];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <nav className="navbar">
        <Link to="/" className="navbar-brand" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <img src={logoImg} alt="Felicity" style={{ height: 28, width: 28, borderRadius: 4 }} />
          Felicity
        </Link>

        <button
          className="hamburger"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label="Toggle navigation"
        >
          <span />
          <span />
          <span />
        </button>

        <div className={`nav-links${menuOpen ? ' open' : ''}`}>
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              onClick={() => setMenuOpen(false)}
            >
              {link.label}
            </NavLink>
          ))}
          {user?.displayName && (
            <span className="nav-user">
              Hi, {user.displayName}
            </span>
          )}
          <button type="button" className="nav-logout" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </nav>

      <main style={{ flex: 1 }}>
        <Outlet />
      </main>
      
    </div>
  );
}
