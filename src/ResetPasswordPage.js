// ResetPasswordPage.js
import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from './config';

const ResetPasswordPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    newPassword: '',
    confirmPassword: ''
  });
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [tokenValid, setTokenValid] = useState(null); // null = loading, true = valid, false = invalid

  useEffect(() => {
    const token = searchParams.get('token');
    if (!token) {
      setTokenValid(false);
      setMessage('❌ Token de réinitialisation manquant');
    } else {
      setTokenValid(true);
    }
  }, [searchParams]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setIsLoading(true);

    const token = searchParams.get('token');

    // Validation
    if (!formData.newPassword || !formData.confirmPassword) {
      setMessage('❌ Veuillez remplir tous les champs');
      setIsLoading(false);
      return;
    }

    if (formData.newPassword.length < 6) {
      setMessage('❌ Le mot de passe doit contenir au moins 6 caractères');
      setIsLoading(false);
      return;
    }

    if (formData.newPassword !== formData.confirmPassword) {
      setMessage('❌ Les mots de passe ne correspondent pas');
      setIsLoading(false);
      return;
    }

    try {
      const res = await axios.post(`${API_BASE_URL}/auth/reset-password`, {
        token,
        newPassword: formData.newPassword
      });

      setMessage('✅ ' + res.data.msg);
      
      // Redirection après 3 secondes
      setTimeout(() => {
        navigate('/login');
      }, 3000);
    } catch (error) {
      setMessage('❌ ' + (error.response?.data?.msg || 'Erreur lors de la réinitialisation'));
    } finally {
      setIsLoading(false);
    }
  };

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
      maxWidth: '450px',
      width: '100%'
    },
    card: {
      background: 'rgba(255, 255, 255, 0.95)',
      backdropFilter: 'blur(10px)',
      border: '1px solid rgba(255, 255, 255, 0.2)',
      borderRadius: '1rem',
      boxShadow: '0 25px 50px -12px rgb(0 0 0 / 0.25)',
      padding: '2.5rem 2rem'
    },
    header: {
      textAlign: 'center',
      marginBottom: '2rem'
    },
    icon: {
      backgroundColor: '#10B981',
      color: '#FFFFFF',
      width: '4rem',
      height: '4rem',
      borderRadius: '50%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      margin: '0 auto 1rem',
      fontSize: '1.5rem'
    },
    errorIcon: {
      backgroundColor: '#EF4444'
    },
    title: {
      fontSize: '1.5rem',
      fontWeight: '700',
      color: '#1E293B',
      marginBottom: '0.5rem'
    },
    subtitle: {
      color: '#6B7280'
    },
    form: {
      display: 'flex',
      flexDirection: 'column',
      gap: '1.5rem'
    },
    inputGroup: {
      display: 'flex',
      flexDirection: 'column',
      gap: '0.5rem'
    },
    label: {
      fontSize: '0.875rem',
      fontWeight: '500',
      color: '#374151'
    },
    input: {
      width: '100%',
      padding: '0.75rem 1rem',
      border: '1px solid #D1D5DB',
      borderRadius: '8px',
      fontSize: '1rem',
      transition: 'all 0.3s ease'
    },
    button: {
      width: '100%',
      backgroundColor: isLoading ? '#9CA3AF' : '#10B981',
      color: '#FFFFFF',
      padding: '0.75rem 1.5rem',
      borderRadius: '8px',
      border: 'none',
      fontSize: '1rem',
      fontWeight: '500',
      cursor: isLoading ? 'not-allowed' : 'pointer',
      transition: 'all 0.3s ease'
    },
    message: {
      padding: '0.75rem',
      borderRadius: '8px',
      textAlign: 'center',
      marginTop: '1rem',
      backgroundColor: message.includes('❌') ? '#FEF2F2' : '#ECFDF5',
      color: message.includes('❌') ? '#991B1B' : '#065F46',
      border: `1px solid ${message.includes('❌') ? '#FECACA' : '#A7F3D0'}`
    },
    links: {
      textAlign: 'center',
      marginTop: '1.5rem',
      display: 'flex',
      flexDirection: 'column',
      gap: '0.5rem'
    },
    link: {
      color: '#3B82F6',
      textDecoration: 'none',
      fontSize: '0.875rem'
    },
    loading: {
      textAlign: 'center',
      color: '#6B7280'
    }
  };

  if (tokenValid === null) {
    return (
      <div style={styles.page}>
        <div style={styles.container}>
          <div style={styles.card}>
            <div style={styles.loading}>
              <i className="fas fa-spinner fa-spin" style={{fontSize: '2rem', marginBottom: '1rem', color: '#3B82F6'}}></i>
              <p>Vérification du token...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (tokenValid === false) {
    return (
      <div style={styles.page}>
        <div style={styles.container}>
          <div style={styles.card}>
            <div style={styles.header}>
              <div style={{...styles.icon, ...styles.errorIcon}}>
                <i className="fas fa-exclamation-triangle"></i>
              </div>
              <h2 style={styles.title}>Lien invalide</h2>
              <p style={styles.subtitle}>
                Le lien de réinitialisation est invalide ou a expiré
              </p>
            </div>
            {message && <div style={styles.message}>{message}</div>}
            <div style={styles.links}>
              <Link to="/forgot-password" style={styles.link}>
                <i className="fas fa-key" style={{marginRight: '0.5rem'}}></i>
                Demander un nouveau lien
              </Link>
              <Link to="/login" style={styles.link}>
                <i className="fas fa-arrow-left" style={{marginRight: '0.5rem'}}></i>
                Retour à la connexion
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" />
      
      <div style={styles.page}>
        <div style={styles.container}>
          <div style={styles.card}>
            <div style={styles.header}>
              <div style={styles.icon}>
                <i className="fas fa-lock"></i>
              </div>
              <h2 style={styles.title}>Nouveau mot de passe</h2>
              <p style={styles.subtitle}>
                Créez votre nouveau mot de passe
              </p>
            </div>

            <form onSubmit={handleSubmit} style={styles.form}>
              <div style={styles.inputGroup}>
                <label style={styles.label}>
                  <i className="fas fa-lock" style={{marginRight: '0.5rem', color: '#3B82F6'}}></i>
                  Nouveau mot de passe
                </label>
                <input
                  type="password"
                  name="newPassword"
                  value={formData.newPassword}
                  onChange={handleInputChange}
                  placeholder="Minimum 6 caractères"
                  required
                  minLength="6"
                  style={styles.input}
                  className="input-focus"
                  disabled={isLoading}
                />
              </div>

              <div style={styles.inputGroup}>
                <label style={styles.label}>
                  <i className="fas fa-lock" style={{marginRight: '0.5rem', color: '#3B82F6'}}></i>
                  Confirmer le mot de passe
                </label>
                <input
                  type="password"
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleInputChange}
                  placeholder="Retapez votre mot de passe"
                  required
                  style={styles.input}
                  className="input-focus"
                  disabled={isLoading}
                />
              </div>

              <button 
                type="submit" 
                style={styles.button}
                disabled={isLoading}
              >
                <i className={`fas ${isLoading ? 'fa-spinner fa-spin' : 'fa-check'}`} style={{marginRight: '0.5rem'}}></i>
                {isLoading ? 'Réinitialisation...' : 'Réinitialiser le mot de passe'}
              </button>
            </form>

            {message && (
              <div style={styles.message}>
                {message}
                {message.includes('✅') && (
                  <div style={{marginTop: '0.5rem', fontSize: '0.875rem'}}>
                    Redirection vers la connexion...
                  </div>
                )}
              </div>
            )}

            <div style={styles.links}>
              <Link to="/login" style={styles.link}>
                <i className="fas fa-arrow-left" style={{marginRight: '0.5rem'}}></i>
                Retour à la connexion
              </Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default ResetPasswordPage;