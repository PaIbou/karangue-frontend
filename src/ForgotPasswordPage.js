// ForgotPasswordPage.js
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from './config';

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setIsLoading(true);

    if (!email) {
      setMessage('❌ Veuillez entrer votre adresse email');
      setIsLoading(false);
      return;
    }

    try {
      const res = await axios.post(`${API_BASE_URL}/auth/forgot-password`, { email });
      setMessage('✅ ' + res.data.msg);
      setIsSubmitted(true);
    } catch (error) {
      setMessage('❌ ' + (error.response?.data?.msg || 'Erreur lors de la demande de réinitialisation'));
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
      backgroundColor: '#3B82F6',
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
      backgroundColor: isLoading ? '#9CA3AF' : '#3B82F6',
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
    successInfo: {
      backgroundColor: '#ECFDF5',
      border: '1px solid #A7F3D0',
      borderRadius: '8px',
      padding: '1rem',
      marginTop: '1rem'
    },
    successTitle: {
      color: '#065F46',
      fontWeight: '600',
      marginBottom: '0.5rem'
    },
    successText: {
      color: '#065F46',
      fontSize: '0.875rem',
      lineHeight: '1.5'
    }
  };

  return (
    <>
      <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" />
      
      <div style={styles.page}>
        <div style={styles.container}>
          <div style={styles.card}>
            <div style={styles.header}>
              <div style={styles.icon}>
                <i className="fas fa-key"></i>
              </div>
              <h2 style={styles.title}>Mot de passe oublié</h2>
              <p style={styles.subtitle}>
                {isSubmitted 
                  ? 'Vérifiez votre boîte email' 
                  : 'Entrez votre email pour réinitialiser votre mot de passe'
                }
              </p>
            </div>

            {!isSubmitted ? (
              <form onSubmit={handleSubmit} style={styles.form}>
                <div style={styles.inputGroup}>
                  <label style={styles.label}>
                    <i className="fas fa-envelope" style={{marginRight: '0.5rem', color: '#3B82F6'}}></i>
                    Adresse email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="votre@email.com"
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
                  <i className={`fas ${isLoading ? 'fa-spinner fa-spin' : 'fa-paper-plane'}`} style={{marginRight: '0.5rem'}}></i>
                  {isLoading ? 'Envoi en cours...' : 'Envoyer le lien'}
                </button>
              </form>
            ) : (
              <div style={styles.successInfo}>
                <div style={styles.successTitle}>
                  <i className="fas fa-check-circle" style={{marginRight: '0.5rem', color: '#10B981'}}></i>
                  Demande envoyée
                </div>
                <p style={styles.successText}>
                  Si un compte existe avec cet email, vous recevrez sous peu un lien de réinitialisation de mot de passe.
                </p>
              </div>
            )}

            {message && !isSubmitted && (
              <div style={styles.message}>
                {message}
              </div>
            )}

            <div style={styles.links}>
              <Link to="/login" style={styles.link}>
                <i className="fas fa-arrow-left" style={{marginRight: '0.5rem'}}></i>
                Retour à la connexion
              </Link>
              <Link to="/register" style={styles.link}>
                <i className="fas fa-user-plus" style={{marginRight: '0.5rem'}}></i>
                Créer un nouveau compte
              </Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default ForgotPasswordPage;