// App.js - VERSION SÉCURISÉE
// ✅ Routes protégées par rôle — analysé et validé
import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';

// Gardes de routes
import ProtectedRoute from './components/ProtectedRoute';
import PublicRoute    from './components/PublicRoute';

// Pages publiques
import LandingPage        from './LandingPage';
import LoginPage          from './LoginPage';
import RegisterPage       from './RegisterPage';
import ForgotPasswordPage from './ForgotPasswordPage';
import ResetPasswordPage  from './ResetPasswordPage';
import VerifyEmailPage    from './VerifyEmailPage';

// Dashboards protégés
import PatientDashboard from './PatientDashboard';
import DoctorDashboard  from './DoctorDashboard';
import AdminDashboard   from './AdminDashboard';

const App = () => {
  return (
    <Router>
      <Routes>

        {/* ================================================
            ROUTES PUBLIQUES
        ================================================ */}
        <Route path="/" element={<LandingPage />} />

        {/* Vérification email — lien reçu par mail, pas de connexion requise */}
        <Route path="/verify-email"    element={<VerifyEmailPage />} />

        {/* Reset password — lien reçu par mail, pas de connexion requise */}
        <Route path="/reset-password"  element={<ResetPasswordPage />} />

        {/* Routes d'auth : redirigent si déjà connecté */}
        <Route path="/login"           element={<PublicRoute><LoginPage /></PublicRoute>} />
        <Route path="/register"        element={<PublicRoute><RegisterPage /></PublicRoute>} />
        <Route path="/forgot-password" element={<PublicRoute><ForgotPasswordPage /></PublicRoute>} />


        {/* ================================================
            ROUTES PROTÉGÉES — patient seulement
        ================================================ */}
        <Route
          path="/patient-dashboard"
          element={
            <ProtectedRoute allowedRoles={['patient']}>
              <PatientDashboard />
            </ProtectedRoute>
          }
        />

        {/* ================================================
            ROUTES PROTÉGÉES — médecin seulement
        ================================================ */}
        <Route
          path="/medecin-dashboard"
          element={
            <ProtectedRoute allowedRoles={['medecin']}>
              <DoctorDashboard />
            </ProtectedRoute>
          }
        />

        {/* ================================================
            ROUTES PROTÉGÉES — admin seulement
        ================================================ */}
        <Route
          path="/admin-dashboard"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

        {/* ================================================
            ROUTE 404
        ================================================ */}
        <Route path="*" element={<LandingPage />} />

      </Routes>
    </Router>
  );
};

export default App;