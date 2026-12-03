import React, { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useAuth } from './AuthContext';
import { NotAllowedPage } from '../pages/NotAllowedPage';

export const RequireAuth: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to="/login" state={{ from }} replace />;
  }

  return <>{children}</>;
};

export const RequireRole: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { canAccessRoute } = useAuth();
  const location = useLocation();

  if (!canAccessRoute(location.pathname)) {
    return <NotAllowedPage />;
  }

  return <>{children}</>;
};
