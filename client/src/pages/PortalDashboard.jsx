import React from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function PortalDashboard() {
  const { user } = useAuth();
  const { schoolSlug } = useParams();
  const base = schoolSlug ? `/school/${schoolSlug}/portal` : '/portal';

  if (!user) {
    return <Navigate to={`${base}/login`} replace />;
  }

  if (user.role === 'super_admin' && !schoolSlug) {
    return <Navigate to="/super-admin" replace />;
  }

  if (user.role === 'parent') {
    return <Navigate to={`${base}/student`} replace />;
  }

  if (user.role === 'teacher') {
    return <Navigate to={`${base}/teacher`} replace />;
  }

  return <Navigate to={`${base}/overview`} replace />;
}
