import React from 'react';
import { Routes, Route, Navigate } from 'react-router';
import ProtectedRoute from './routes/ProtectedRoute.jsx';
import DashboardLayout from './layouts/DashboardLayout.jsx';
import Login from './pages/auth/Login.jsx';
import Register from './pages/auth/Register.jsx';
import NotFound from './pages/shared/NotFound.jsx';
import ParticipantDashboard from './pages/participant/ParticipantDashboard.jsx';
import BrowseEvents from './pages/participant/BrowseEvents.jsx';
import EventDetail from './pages/participant/EventDetail.jsx';
import Onboarding from './pages/participant/Onboarding.jsx';
import ParticipantProfile from './pages/participant/ParticipantProfile.jsx';
import OrganizerListing from './pages/participant/OrganizerListing.jsx';
import OrganizerDetailView from './pages/participant/OrganizerDetailView.jsx';
import OrganizerDashboard from './pages/organizer/OrganizerDashboard.jsx';
import CreateEvent from './pages/organizer/CreateEvent.jsx';
import EditEvent from './pages/organizer/EditEvent.jsx';
import OrganizerProfile from './pages/organizer/OrganizerProfile.jsx';
import OrganizerEventDetail from './pages/organizer/OrganizerEventDetail.jsx';
import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import CreateOrganizer from './pages/admin/CreateOrganizer.jsx';
import PasswordResetRequests from './pages/admin/PasswordResetRequests.jsx';
import { useAuth } from './context/AuthContext.jsx';

/**
 * Redirects authenticated users to their role dashboard;
 * unauthenticated users go to /login.
 */
function HomeRedirect() {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={`/${user.role}`} replace />;
}

function App() {
  return (
    <Routes>
      {/* Root redirect — preserves session on reopen */}
      <Route path="/" element={<HomeRedirect />} />

      {/* Public routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Participant protected routes */}
      <Route
        path="/participant"
        element={
          <ProtectedRoute allowedRoles={['participant']}>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<ParticipantDashboard />} />
        <Route path="onboarding" element={<Onboarding />} />
        <Route path="events" element={<BrowseEvents />} />
        <Route path="events/:id" element={<EventDetail />} />
        <Route path="profile" element={<ParticipantProfile />} />
        <Route path="organizers" element={<OrganizerListing />} />
        <Route path="organizers/:id" element={<OrganizerDetailView />} />
      </Route>

      {/* Organizer protected routes */}
      <Route
        path="/organizer"
        element={
          <ProtectedRoute allowedRoles={['organizer']}>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<OrganizerDashboard />} />
        <Route path="create" element={<CreateEvent />} />
        <Route path="edit/:id" element={<EditEvent />} />
        <Route path="profile" element={<OrganizerProfile />} />
        <Route path="events/:id" element={<OrganizerEventDetail />} />
      </Route>

      {/* Admin protected routes */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="create-organizer" element={<CreateOrganizer />} />
        <Route path="password-reset-requests" element={<PasswordResetRequests />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default App;
