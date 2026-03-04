// VerifyEmailPage.js
import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from './config';

const VerifyEmailPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState('loading'); // loading, success, error
  const [message, setMessage] = useState('');
  const hasVerified = useRef(false); // ✅ Empêche les appels multiples

  useEffect(() => {
    // ✅ Si déjà exécuté (StrictMode double-mount), on ignore
    if (hasVerified.current) return;
    hasVerified.current = true;

    const verifyEmail = async () => {
      const token = searchParams.get('token');
      
      if (!token) {
        setStatus('error');
        setMessage('Token de vérification manquant');
        return;
      }

      try {
        const res = await axios.get(`${API_BASE_URL}/auth/verify-email?token=${token}`);
        setStatus('success');
        setMessage(res.data.msg);
        
        // Redirection automatique après 3 secondes
        setTimeout(() => {
          navigate('/login');
        }, 3000);
      } catch (error) {
        setStatus('error');
        setMessage(error.response?.data?.msg || 'Erreur lors de la vérification');
      }
    };

    verifyEmail();
  }, [searchParams, navigate]);

  const styles = {
    page: {
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #EBF4FF 0%, #FFFFFF 50%, #ECFDF5 100%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '2rem 1rem'
    },
    container: {
      maxWidth: '500px',
      width: '100%'
    },
    card: {
      background: 'rgba(255, 255, 255, 0.95)',
      backdropFilter: 'blur(10px)',
      border: '1px solid rgba(255, 255, 255, 0.2)',
      borderRadius: '1rem',
      boxShadow: '0 25px 50px -12px rgb(0 0 0 / 0.25)',
      padding: '3rem 2rem',
      textAlign: 'center'
    },
    icon: {
      fontSize: '4rem',
      marginBottom: '1.5rem'
    },
    successIcon: {
      color: '#10B981'
    },
    errorIcon: {
      color: '#EF4444'
    },
    loadingIcon: {
      color: '#3B82F6'
    },
    title: {
      fontSize: '1.875rem',
      fontWeight: '700',
      color: '#1E293B',
      marginBottom: '1rem'
    },
    message: {
      color: '#6B7280',
      marginBottom: '2rem',
      lineHeight: '1.6'
    },
    button: {
      backgroundColor: '#3B82F6',
      color: '#FFFFFF',
      padding: '0.75rem 2rem',
      borderRadius: '8px',
      border: 'none',
      fontSize: '1rem',
      fontWeight: '500',
      cursor: 'pointer',
      textDecoration: 'none',
      display: 'inline-block',
      transition: 'all 0.3s ease'
    },
    link: {
      color: '#3B82F6',
      textDecoration: 'none',
      fontWeight: '500'
    }
  };

  return (
    <>
      <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" />
      
      <div style={styles.page}>
        <div style={styles.container}>
          <div style={styles.card}>
            {status === 'loading' && (
              <>
                <i className="fas fa-spinner fa-spin" style={{...styles.icon, ...styles.loadingIcon}}></i>
                <h2 style={styles.title}>Vérification en cours</h2>
                <p style={styles.message}>Veuillez patienter pendant que nous vérifions votre email...</p>
              </>
            )}
            
            {status === 'success' && (
              <>
                <i className="fas fa-check-circle" style={{...styles.icon, ...styles.successIcon}}></i>
                <h2 style={styles.title}>Email Vérifié !</h2>
                <p style={styles.message}>{message}</p>
                <p style={styles.message}>
                  Redirection automatique vers la page de connexion...
                </p>
                <Link to="/login" style={styles.button}>
                  Se connecter maintenant
                </Link>
              </>
            )}
            
            {status === 'error' && (
              <>
                <i className="fas fa-exclamation-circle" style={{...styles.icon, ...styles.errorIcon}}></i>
                <h2 style={styles.title}>Erreur de Vérification</h2>
                <p style={styles.message}>{message}</p>
                <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                  <Link to="/login" style={styles.button}>
                    Page de connexion
                  </Link>
                  <Link to="/" style={{...styles.button, backgroundColor: '#6B7280'}}>
                    Retour à l'accueil
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default VerifyEmailPage;