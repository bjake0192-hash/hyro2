// src/components/ProtectedRoute.tsx
import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { getDashboardPath } from "../utils/dashboardUtils";

type Props = {
  children: React.ReactElement;
  allowedRoles?: string[]; // e.g. ['vendor','client','admin','corporate','child']
};

export default function ProtectedRoute({ children, allowedRoles }: Props) {
  const { user, profile, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  if (!user) {
    return <Navigate to="/signin" state={{ from: location }} replace />;
  }

  if (allowedRoles && profile && !allowedRoles.includes(profile.account_type)) {
    // If user is authenticated but not allowed: redirect to their dashboard
    return <Navigate to={getDashboardPath(profile)} replace />;
  }

  return children;
}