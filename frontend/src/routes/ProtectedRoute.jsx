import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    return <Navigate to="/login" replace />;
  }

  if (user?.role === 'participant' && user?.onboardingComplete === false && location.pathname !== '/participant/onboarding') {
    return <Navigate to="/participant/onboarding" replace />;
  }

  return children;
}

export default ProtectedRoute;
