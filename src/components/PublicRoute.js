// components/PublicRoute.js  
import React from 'react';
import { Navigate } from 'react-router-dom';

const PublicRoute = ({ children }) => {
  const token = localStorage.getItem('token');
  const userType = localStorage.getItem('userType');

  // Si déjà connecté, rediriger vers le dashboard approprié
  if (token && userType) {
    const dashboardRoutes = {
      'patient': '/patient-dashboard',
      'medecin': '/medecin-dashboard',
      'admin': '/admin-dashboard'
    };
    
    const redirectTo = dashboardRoutes[userType] || '/';
    return <Navigate to={redirectTo} replace />;
  }

  return children;
};

export default PublicRoute;