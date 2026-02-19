import React from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';

function DashboardLayout() {
  const { logout, user } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div>
      <nav>
        {user?.role === 'participant' && user?.onboardingComplete && (
          <>
            <NavLink to="/participant">Dashboard</NavLink>
            {' | '}
            <NavLink to="/participant/events">Browse Events</NavLink>
            {' | '}
          </>
        )}
        {user?.role === 'organizer' && (
          <>
            <NavLink to="/organizer">My Events</NavLink>
            {' | '}
            <NavLink to="/organizer/create">Create Event</NavLink>
            {' | '}
          </>
        )}
        {user?.role === 'admin' && (
          <>
            <NavLink to="/admin">Dashboard</NavLink>
            {' | '}
            <NavLink to="/admin/create-organizer">Create Organizer</NavLink>
            {' | '}
          </>
        )}
        <button type="button" onClick={handleLogout}>Logout</button>
      </nav>
      <main>
        <Outlet />
      </main>
    </div>
  );
}

export default DashboardLayout;
