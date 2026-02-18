import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './routes/ProtectedRoute.jsx';
import DashboardLayout from './layouts/DashboardLayout.jsx';
import Login from './pages/auth/Login.jsx';
import Register from './pages/auth/Register.jsx';
import NotFound from './pages/shared/NotFound.jsx';

function App() {
  return (
    <Routes>
          {/* Root redirect */}
          <Route path="/" element={<Navigate to="/login" replace />} />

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
            <Route index element={<div>Participant Dashboard</div>} />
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
            <Route index element={<div>Organizer Dashboard</div>} />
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
            <Route index element={<div>Admin Dashboard</div>} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<NotFound />} />
        </Routes>
  );
}

export default App;
