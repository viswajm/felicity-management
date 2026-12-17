import React, { useState } from 'react';
import { Outlet, NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import logoImg from '../../assets/logo.png';

const NAV_CONFIG = {
  participant: [
    { to: '/participant', label: 'My Events', end: true },
    { to: '/participant/events', label: 'Browse' },
    { to: '/participant/organizers', label: 'Clubs' },
    { to: '/participant/profile', label: 'Profile' },
  ],
  organizer: [
    { to: '/organizer', label: 'Events', end: true },
    { to: '/organizer/create', label: 'Create event' },
    { to: '/organizer/profile', label: 'Profile' },
  ],
  admin: [
    { to: '/admin', label: 'Overview', end: true },
    { to: '/admin/create-organizer', label: 'Add organizer' },
    { to: '/admin/password-reset-requests', label: 'Password resets' },
  ],
};

/**
 * Main navigation shell across participant, organizer, and admin roles.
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
      <header className="navbar">
        <div className="navbar-inner">
          <div className="navbar-left">
            <Link to="/" className="navbar-brand" onClick={() => setMenuOpen(false)}>
              <img src={logoImg} alt="Felicity" className="navbar-logo" />
              <span>Felicity</span>
            </Link>

            <nav className="nav-links" aria-label="Main navigation">
              {links.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="nav-right">
            {user?.displayName && <span className="nav-user">{user.displayName}</span>}
            <button type="button" className="nav-logout" onClick={handleLogout}>
              Sign out
            </button>
          </div>

          <button
            type="button"
            className="hamburger"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation"
            aria-expanded={menuOpen}
          >
            <span />
            <span />
            <span />
          </button>
        </div>

        <div className={`mobile-menu${menuOpen ? ' open' : ''}`}>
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
          <div className="flex items-center mt-1" style={{ justifyContent: 'space-between', paddingTop: '0.5rem', borderTop: '1px solid var(--border)' }}>
            <span className="nav-user">{user?.displayName || ''}</span>
            <button type="button" className="nav-logout" onClick={handleLogout}>
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main style={{ flex: 1 }}>
        <Outlet />
      </main>
    </div>
  );
}
