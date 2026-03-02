// components/ProtectedRoute.js
import React from 'react';
import { Navigate } from 'react-router-dom';

const ProtectedRoute = ({ children, allowedRoles = [] }) => {
  const token = localStorage.getItem('token');
  const userType = localStorage.getItem('userType');

  // Si pas de token, rediriger vers login
  if (!token) {
    return <Navigate to="/login" replace />;
  }

  // Si rôles spécifiés mais non autorisé
  if (allowedRoles.length > 0 && !allowedRoles.includes(userType)) {
    // Rediriger vers le dashboard approprié
    const dashboardRoutes = {
      'patient': '/patient-dashboard',
      'medecin': '/medecin-dashboard', 
      'admin': '/admin-dashboard'
    };
    
    const redirectTo = dashboardRoutes[userType] || '/login';
    return <Navigate to={redirectTo} replace />;
  }

  return children;
};

export default ProtectedRoute;