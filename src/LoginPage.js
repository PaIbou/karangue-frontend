import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from './config';

const LoginPage = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    remember: false,
    userRole: 'patient'
  });
  const [showPassword, setShowPassword] = useState(false);
  const [message,        setMessage]        = useState('');
  const [unlockForm,     setUnlockForm]     = useState({ firstname: '', lastname: '', email: '', message: '' });
  const [unlockStatus,   setUnlockStatus]   = useState(''); // '' | 'sending' | 'sent' | 'error'
  const [showUnlock,     setShowUnlock]     = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    // Injecter les styles globaux
    const style = document.createElement('style');
    style.textContent = `
      @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
      
      * {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
      }

      html {
        scroll-behavior: smooth;
      }

      body {
        font-family: 'Inter', sans-serif !important;
        min-height: 100vh;
        background: linear-gradient(135deg, #EBF4FF 0%, #FFFFFF 50%, #ECFDF5 100%) !important;
      }

      .input-focus:focus {
        transform: translateY(-1px);
        box-shadow: 0 10px 25px rgba(59, 130, 246, 0.15) !important;
        outline: none;
        border-color: #3B82F6 !important;
      }

      .glass-effect {
        background: rgba(255, 255, 255, 0.95) !important;
        backdrop-filter: blur(10px) !important;
        border: 1px solid rgba(255, 255, 255, 0.2) !important;
      }

      .fade-in {
        opacity: 0;
        transform: translateY(20px);
        transition: all 0.6s ease-in-out;
      }

      .fade-in-visible {
        opacity: 1;
        transform: translateY(0);
      }
    `;
    document.head.appendChild(style);

    // Animation au scroll
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('fade-in-visible');
        }
      });
    });

    const elements = document.querySelectorAll('.fade-in');
    elements.forEach(el => observer.observe(el));

    return () => {
      observer.disconnect();
      if (style.parentNode) {
        style.parentNode.removeChild(style);
      }
    };
  }, []);

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleUserRoleChange = (role) => {
    setFormData(prev => ({
      ...prev,
      userRole: role
    }));
  };

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    
    // Validation simple
    if (!formData.email || !formData.password) {
      setMessage('❌ Veuillez remplir tous les champs obligatoires');
      return;
    }

    try {
      const config = {
        headers: {
          'Content-Type': 'application/json',
        },
      };
      
      const body = {
        email: formData.email,
        password: formData.password,
      };

      const res = await axios.post(`${API_BASE_URL}/auth/login`, body, config);

      console.log(res.data);
      setMessage('✅ Connexion réussie ! Redirection en cours...');

      localStorage.setItem('token', res.data.token);
      localStorage.setItem('userType', res.data.userType);

      // Dans la fonction handleSubmit de LoginPage.js
      if (res.data.userType === 'medecin') {
        navigate('/medecin-dashboard');
      } else if (res.data.userType === 'admin') {
        navigate('/admin-dashboard'); // Redirection vers le dashboard admin
      } else {
        navigate('/patient-dashboard');
      }

    } catch (err) {
      console.error(err.response ? err.response.data : err.message);
      const code = err.response?.data?.code;
      const msg  = err.response?.data?.msg;

      if (code === 'EMAIL_NOT_VERIFIED') {
        setMessage('❌ Votre compte n\'est pas encore activé. Vérifiez votre boite mail et cliquez sur le lien d\'activation.');
      } else if (code === 'ACCOUNT_SUSPENDED') {
        setMessage('❌ Votre compte a été suspendu. Contactez l\'administrateur via le formulaire ci-dessous.');
      } else {
        setMessage(msg ? `❌ ${msg}` : '❌ Une erreur est survenue lors de la connexion.');
      }
    }
  };

  // ── Envoi demande de déblocage ────────────────────────────────────────────
  const handleUnlockSubmit = async (e) => {
    e.preventDefault();
    const { firstname, lastname, email, message: msg } = unlockForm;
    if (!firstname.trim() || !lastname.trim() || !email.trim() || !msg.trim()) {
      setUnlockStatus('error');
      return;
    }
    setUnlockStatus('sending');
    try {
      await axios.post(`${API_BASE_URL}/admin/suspension-requests`, {
        firstname, lastname, email, message: msg,
      });
      setUnlockStatus('sent');
      setUnlockForm({ firstname: '', lastname: '', email: '', message: '' });
    } catch {
      setUnlockStatus('error');
    }
  };

  // Styles
  const styles = {
    container: {
      maxWidth: '1200px',
      margin: '0 auto',
      padding: '0 1rem'
    },
    page: {
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      background: 'linear-gradient(135deg, #EBF4FF 0%, #FFFFFF 50%, #ECFDF5 100%)'
    },
    header: {
      backgroundColor: '#1E293B',
      color: '#FFFFFF',
      boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
      position: 'relative',
      zIndex: 10
    },
    headerContent: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '1rem 0'
    },
    logo: {
      display: 'flex',
      alignItems: 'center',
      gap: '0.5rem'
    },
    logoIcon: {
      fontSize: '1.5rem',
      color: '#3B82F6'
    },
    logoTitle: {
      fontSize: '1.25rem',
      fontWeight: '700',
      margin: 0,
      textDecoration: 'none',
      color: '#FFFFFF'
    },
    desktopNav: {
      display: 'none',
      gap: '1.5rem',
      alignItems: 'center'
    },
    desktopNavVisible: {
      display: 'flex',
      gap: '1.5rem',
      alignItems: 'center'
    },
    navLink: {
      color: '#FFFFFF',
      textDecoration: 'none',
      transition: 'color 0.3s ease'
    },
    btnSecondary: {
      border: '1px solid #3B82F6',
      color: '#3B82F6',
      padding: '0.5rem 1rem',
      borderRadius: '8px',
      textDecoration: 'none',
      transition: 'all 0.3s ease',
      backgroundColor: 'transparent'
    },
    mobileMenuButton: {
      display: 'block',
      background: 'none',
      border: 'none',
      color: '#FFFFFF',
      fontSize: '1.5rem',
      cursor: 'pointer'
    },
    mobileMenu: {
      backgroundColor: '#1E293B',
      padding: '1rem 0',
      borderTop: '1px solid #374151'
    },
    main: {
      flex: 1,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '3rem 1rem'
    },
    formContainer: {
      width: '100%',
      maxWidth: '32rem'
    },
    formCard: {
      background: 'rgba(255, 255, 255, 0.95)',
      backdropFilter: 'blur(10px)',
      border: '1px solid rgba(255, 255, 255, 0.2)',
      borderRadius: '1rem',
      boxShadow: '0 25px 50px -12px rgb(0 0 0 / 0.25)',
      padding: '2rem',
      opacity: 1,
      transform: 'translateY(0)',
      transition: 'all 0.6s ease-in-out'
    },
    formHeader: {
      textAlign: 'center',
      marginBottom: '2rem'
    },
    iconContainer: {
      backgroundColor: '#3B82F6',
      color: '#FFFFFF',
      width: '4rem',
      height: '4rem',
      borderRadius: '50%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      margin: '0 auto 1rem'
    },
    formTitle: {
      fontSize: '1.875rem',
      fontWeight: '700',
      color: '#1E293B',
      marginBottom: '0.5rem'
    },
    formSubtitle: {
      color: '#6B7280'
    },
    formContent: {
      display: 'flex',
      flexDirection: 'column',
      gap: '1.5rem'
    },
    inputGroup: {
      display: 'flex',
      flexDirection: 'column',
      gap: '0.5rem'
    },
    inputLabel: {
      display: 'block',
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
      transition: 'all 0.3s ease',
      backgroundColor: 'rgba(255, 255, 255, 0.8)'
    },
    passwordContainer: {
      position: 'relative'
    },
    passwordToggle: {
      position: 'absolute',
      right: '0.75rem',
      top: '50%',
      transform: 'translateY(-50%)',
      background: 'none',
      border: 'none',
      color: '#6B7280',
      cursor: 'pointer',
      transition: 'color 0.3s ease'
    },
    checkboxContainer: {
      display: 'flex',
      alignItems: 'center',
      gap: '0.5rem'
    },
    checkbox: {
      width: '1rem',
      height: '1rem',
      accentColor: '#3B82F6'
    },
    forgotPassword: {
      fontSize: '0.875rem',
      color: '#3B82F6',
      textDecoration: 'none',
      transition: 'color 0.3s ease'
    },
    submitButton: {
      width: '100%',
      backgroundColor: '#3B82F6',
      color: '#FFFFFF',
      padding: '0.75rem 1.5rem',
      borderRadius: '8px',
      border: 'none',
      fontSize: '1rem',
      fontWeight: '500',
      cursor: 'pointer',
      transition: 'all 0.3s ease',
      transform: 'scale(1)'
    },
    divider: {
      margin: '2rem 0',
      position: 'relative'
    },
    dividerLine: {
      position: 'absolute',
      inset: 0,
      display: 'flex',
      alignItems: 'center'
    },
    dividerBorder: {
      width: '100%',
      borderTop: '1px solid #D1D5DB'
    },
    dividerText: {
      position: 'relative',
      display: 'flex',
      justifyContent: 'center',
      fontSize: '0.875rem'
    },
    dividerSpan: {
      padding: '0 0.5rem',
      backgroundColor: '#FFFFFF',
      color: '#6B7280'
    },
    registerLink: {
      textAlign: 'center'
    },
    registerText: {
      color: '#6B7280'
    },
    registerLinkText: {
      color: '#3B82F6',
      fontWeight: '500',
      textDecoration: 'none',
      transition: 'color 0.3s ease'
    },
    userRoleContainer: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: '0.75rem',
      marginTop: '1.5rem'
    },
    userRoleButton: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '0.75rem',
      border: '2px solid #E5E7EB',
      borderRadius: '8px',
      cursor: 'pointer',
      transition: 'all 0.3s ease',
      backgroundColor: '#FFFFFF'
    },
    userRoleButtonActive: {
      borderColor: '#3B82F6',
      backgroundColor: '#EBF5FF'
    },
    securityNote: {
      marginTop: '1.5rem',
      textAlign: 'center'
    },
    securityText: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: '0.875rem',
      color: '#6B7280',
      gap: '0.5rem'
    },
    securityIcon: {
      color: '#10B981'
    },
    message: {
      marginTop: '1rem',
      textAlign: 'center',
      padding: '0.75rem',
      borderRadius: '8px',
      backgroundColor: '#DEF7EC',
      color: '#065F46',
      border: '1px solid #A7F3D0'
    },
    messageError: {
      backgroundColor: '#FEF2F2',
      color: '#991B1B',
      border: '1px solid #FECACA'
    },
    footer: {
      backgroundColor: '#1E293B',
      color: '#FFFFFF',
      padding: '2rem 0'
    },
    footerContent: {
      textAlign: 'center'
    },
    footerBrand: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: '1rem',
      gap: '0.5rem'
    },
    footerBrandIcon: {
      color: '#3B82F6'
    },
    footerBrandText: {
      fontWeight: '700'
    },
    footerCopyright: {
      color: '#9CA3AF'
    },
    footerLinks: {
      marginTop: '1rem',
      display: 'flex',
      justifyContent: 'center',
      gap: '1.5rem'
    },
    footerLink: {
      color: '#9CA3AF',
      textDecoration: 'none',
      fontSize: '0.875rem',
      transition: 'color 0.3s ease'
    }
  };

  return (
    <>
      <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" />
      
      <div style={styles.page}>
        {/* Header */}
        <header style={styles.header}>
          <div style={styles.container}>
            <div style={styles.headerContent}>
              <div style={styles.logo}>
                <i className="fas fa-heartbeat" style={styles.logoIcon}></i>
                <Link to="/" style={styles.logoTitle}>KARANGUE Télémédecine</Link>
              </div>
              <nav style={window.innerWidth >= 768 ? styles.desktopNavVisible : styles.desktopNav}>
                <Link to="/" style={styles.navLink}>Accueil</Link>
                <a href="#features" style={styles.navLink}>Fonctionnalités</a>
                <a href="#contact" style={styles.navLink}>Contact</a>
                <Link to="/register" style={styles.btnSecondary}>S'inscrire</Link>
              </nav>
              <button 
                style={window.innerWidth < 768 ? styles.mobileMenuButton : {display: 'none'}} 
                onClick={toggleMobileMenu}
              >
                <i className="fas fa-bars"></i>
              </button>
            </div>
            {isMobileMenuOpen && (
              <div style={styles.mobileMenu}>
                <Link to="/" style={{...styles.navLink, display: 'block', padding: '0.5rem 0'}}>Accueil</Link>
                <a href="#features" style={{...styles.navLink, display: 'block', padding: '0.5rem 0'}}>Fonctionnalités</a>
                <a href="#contact" style={{...styles.navLink, display: 'block', padding: '0.5rem 0'}}>Contact</a>
                <Link to="/register" style={{...styles.btnSecondary, display: 'block', marginTop: '0.5rem', textAlign: 'center'}}>S'inscrire</Link>
              </div>
            )}
          </div>
        </header>

        {/* Main Content */}
        <main style={styles.main}>
          <div style={styles.formContainer}>
            <div style={styles.formCard} className="fade-in glass-effect">
              <div style={styles.formHeader}>
                <div style={styles.iconContainer}>
                  <i className="fas fa-user-md" style={{fontSize: '1.5rem'}}></i>
                </div>
                <h2 style={styles.formTitle}>Connexion</h2>
                <p style={styles.formSubtitle}>Accédez à votre espace personnel</p>
              </div>

              <form onSubmit={handleSubmit} style={styles.formContent}>
                {/* Email */}
                <div style={styles.inputGroup}>
                  <label style={styles.inputLabel}>
                    <i className="fas fa-envelope" style={{marginRight: '0.5rem', color: '#3B82F6'}}></i>
                    Adresse email
                  </label>
                  <input
                    type="email"
                    name="email"
                    required
                    style={styles.input}
                    className="input-focus"
                    placeholder="votre@email.com"
                    value={formData.email}
                    onChange={handleInputChange}
                  />
                </div>

                {/* Mot de passe */}
                <div style={styles.inputGroup}>
                  <label style={styles.inputLabel}>
                    <i className="fas fa-lock" style={{marginRight: '0.5rem', color: '#3B82F6'}}></i>
                    Mot de passe
                  </label>
                  <div style={styles.passwordContainer}>
                    <input
                      type={showPassword ? "text" : "password"}
                      name="password"
                      required
                      style={styles.input}
                      className="input-focus"
                      placeholder="Votre mot de passe"
                      value={formData.password}
                      onChange={handleInputChange}
                    />
                    <button
                      type="button"
                      style={styles.passwordToggle}
                      onClick={togglePasswordVisibility}
                      onMouseOver={(e) => e.target.style.color = '#3B82F6'}
                      onMouseOut={(e) => e.target.style.color = '#6B7280'}
                    >
                      <i className={`fas ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                    </button>
                  </div>
                </div>

                {/* Se souvenir de moi et mot de passe oublié */}
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                  <div style={styles.checkboxContainer}>
                    <input
                      type="checkbox"
                      id="remember"
                      name="remember"
                      style={styles.checkbox}
                      checked={formData.remember}
                      onChange={handleInputChange}
                    />
                    <label htmlFor="remember" style={{fontSize: '0.875rem', color: '#374151'}}>
                      Se souvenir de moi
                    </label>
                  </div>
                  <Link to="/forgot-password" style={styles.forgotPassword}
                     onMouseOver={(e) => e.target.style.color = '#2563EB'}
                     onMouseOut={(e) => e.target.style.color = '#3B82F6'}>
                    Mot de passe oublié ?
                  </Link>
                </div>

                <button
                  type="submit"
                  style={styles.submitButton}
                  onMouseOver={(e) => {
                    e.target.style.backgroundColor = '#2563EB';
                    e.target.style.transform = 'scale(1.02)';
                    e.target.style.boxShadow = '0 10px 25px rgba(59, 130, 246, 0.15)';
                  }}
                  onMouseOut={(e) => {
                    e.target.style.backgroundColor = '#3B82F6';
                    e.target.style.transform = 'scale(1)';
                    e.target.style.boxShadow = 'none';
                  }}
                >
                  <i className="fas fa-sign-in-alt" style={{marginRight: '0.5rem'}}></i>
                  Se connecter
                </button>
              </form>

              {message && (
                <div style={message.includes('❌') ? 
                  {...styles.message, ...styles.messageError} : styles.message}>
                  {message}
                </div>
              )}

              <div style={styles.divider}>
                <div style={styles.dividerLine}>
                  <div style={styles.dividerBorder}></div>
                </div>
                <div style={styles.dividerText}>
                  <span style={styles.dividerSpan}>Ou</span>
                </div>
              </div>

              <div style={styles.registerLink}>
                <p style={styles.registerText}>
                  Pas encore de compte ?{' '}
                  <Link to="/register" style={styles.registerLinkText}
                        onMouseOver={(e) => e.target.style.color = '#2563EB'}
                        onMouseOut={(e) => e.target.style.color = '#3B82F6'}>
                    Créer un compte gratuitement
                  </Link>
                </p>
              </div>

              {/* Sélecteur de rôle utilisateur */}
              <div style={styles.userRoleContainer}>
                <div 
                  style={formData.userRole === 'patient' ? 
                    {...styles.userRoleButton, ...styles.userRoleButtonActive} : styles.userRoleButton}
                  onClick={() => handleUserRoleChange('patient')}
                  onMouseOver={(e) => {
                    if (formData.userRole !== 'patient') {
                      e.target.style.borderColor = '#3B82F6';
                      e.target.style.backgroundColor = '#EBF5FF';
                    }
                  }}
                  onMouseOut={(e) => {
                    if (formData.userRole !== 'patient') {
                      e.target.style.borderColor = '#E5E7EB';
                      e.target.style.backgroundColor = '#FFFFFF';
                    }
                  }}
                >
                  <i className="fas fa-user" style={{marginRight: '0.5rem', color: '#3B82F6'}}></i>
                  <span>Patient</span>
                </div>
                <div 
                  style={formData.userRole === 'doctor' ? 
                    {...styles.userRoleButton, ...styles.userRoleButtonActive} : styles.userRoleButton}
                  onClick={() => handleUserRoleChange('doctor')}
                  onMouseOver={(e) => {
                    if (formData.userRole !== 'doctor') {
                      e.target.style.borderColor = '#3B82F6';
                      e.target.style.backgroundColor = '#EBF5FF';
                    }
                  }}
                  onMouseOut={(e) => {
                    if (formData.userRole !== 'doctor') {
                      e.target.style.borderColor = '#E5E7EB';
                      e.target.style.backgroundColor = '#FFFFFF';
                    }
                  }}
                >
                  <i className="fas fa-user-md" style={{marginRight: '0.5rem', color: '#3B82F6'}}></i>
                  <span>Médecin</span>
                </div>
              </div>

              <div style={styles.securityNote}>
                <div style={styles.securityText}>
                  <i className="fas fa-shield-alt" style={styles.securityIcon}></i>
                  Connexion sécurisée SSL
                </div>
              </div>
            </div>
          </div>
        </main>

        {/* ══════════════════════════════════════════════════════════
             SECTION COMPTE SUSPENDU — formulaire de demande de déblocage
             Visible par tous, discret, placé juste avant le footer
           ══════════════════════════════════════════════════════════ */}
        <section style={{
          background: '#F8FAFC', borderTop: '1px solid #E2E8F0',
          padding: '2.5rem 1rem',
        }}>
          <div style={{ maxWidth: 520, margin: '0 auto', textAlign: 'center' }}>
            <button
              onClick={() => { setShowUnlock(v => !v); setUnlockStatus(''); }}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: '#64748B', fontSize: '0.85rem', textDecoration: 'underline',
                fontFamily: 'inherit',
              }}
            >
              🔒 Votre compte a été suspendu ?
            </button>

            {showUnlock && (
              <div style={{
                marginTop: '1.25rem', background: '#fff',
                border: '1px solid #E2E8F0', borderRadius: 12,
                padding: '1.5rem', textAlign: 'left',
                boxShadow: '0 4px 16px rgba(0,0,0,0.06)',
              }}>
                <h3 style={{ margin: '0 0 0.25rem', fontSize: '1rem', color: '#1E293B', fontWeight: 700 }}>
                  Demander le déblocage de votre compte
                </h3>
                <p style={{ margin: '0 0 1.25rem', color: '#64748B', fontSize: '0.83rem', lineHeight: 1.6 }}>
                  Renseignez vos informations et expliquez votre situation. L'administrateur examinera votre demande et vous contactera par email.
                </p>

                {unlockStatus === 'sent' ? (
                  <div style={{
                    background: '#F0FDF4', border: '1px solid #BBF7D0',
                    borderRadius: 8, padding: '1rem', textAlign: 'center', color: '#15803D',
                    fontSize: '0.88rem', fontWeight: 600,
                  }}>
                    ✅ Votre demande a bien été envoyée. L'administrateur vous contactera dès que possible.
                  </div>
                ) : (
                  <form onSubmit={handleUnlockSubmit}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.78rem', color: '#475569', marginBottom: '0.3rem', fontWeight: 600 }}>
                          Prénom *
                        </label>
                        <input
                          type="text"
                          value={unlockForm.firstname}
                          onChange={e => setUnlockForm(p => ({ ...p, firstname: e.target.value }))}
                          placeholder="Votre prénom"
                          maxLength={80}
                          style={{
                            width: '100%', padding: '0.5rem 0.75rem', borderRadius: 7,
                            border: '1px solid #CBD5E1', fontSize: '0.85rem',
                            outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit',
                          }}
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.78rem', color: '#475569', marginBottom: '0.3rem', fontWeight: 600 }}>
                          Nom *
                        </label>
                        <input
                          type="text"
                          value={unlockForm.lastname}
                          onChange={e => setUnlockForm(p => ({ ...p, lastname: e.target.value }))}
                          placeholder="Votre nom"
                          maxLength={80}
                          style={{
                            width: '100%', padding: '0.5rem 0.75rem', borderRadius: 7,
                            border: '1px solid #CBD5E1', fontSize: '0.85rem',
                            outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit',
                          }}
                        />
                      </div>
                    </div>

                    <div style={{ marginBottom: '0.75rem' }}>
                      <label style={{ display: 'block', fontSize: '0.78rem', color: '#475569', marginBottom: '0.3rem', fontWeight: 600 }}>
                        Adresse email *
                      </label>
                      <input
                        type="email"
                        value={unlockForm.email}
                        onChange={e => setUnlockForm(p => ({ ...p, email: e.target.value }))}
                        placeholder="l'email de votre compte suspendu"
                        maxLength={200}
                        style={{
                          width: '100%', padding: '0.5rem 0.75rem', borderRadius: 7,
                          border: '1px solid #CBD5E1', fontSize: '0.85rem',
                          outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit',
                        }}
                      />
                    </div>

                    <div style={{ marginBottom: '1rem' }}>
                      <label style={{ display: 'block', fontSize: '0.78rem', color: '#475569', marginBottom: '0.3rem', fontWeight: 600 }}>
                        Votre message *
                      </label>
                      <textarea
                        value={unlockForm.message}
                        onChange={e => setUnlockForm(p => ({ ...p, message: e.target.value }))}
                        placeholder="Expliquez votre situation et pourquoi vous souhaitez que votre compte soit réactivé..."
                        maxLength={1000}
                        rows={4}
                        style={{
                          width: '100%', padding: '0.5rem 0.75rem', borderRadius: 7,
                          border: '1px solid #CBD5E1', fontSize: '0.85rem',
                          outline: 'none', resize: 'vertical', boxSizing: 'border-box',
                          fontFamily: 'inherit',
                        }}
                      />
                      <div style={{ fontSize: '0.72rem', color: '#94A3B8', textAlign: 'right' }}>
                        {unlockForm.message.length}/1000
                      </div>
                    </div>

                    {unlockStatus === 'error' && (
                      <p style={{ color: '#DC2626', fontSize: '0.8rem', margin: '0 0 0.75rem' }}>
                        ❌ Tous les champs sont obligatoires et le message doit faire au moins 20 caractères.
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={unlockStatus === 'sending'}
                      style={{
                        width: '100%', padding: '0.65rem', borderRadius: 8,
                        background: unlockStatus === 'sending' ? '#94A3B8' : '#1E293B',
                        color: '#fff', border: 'none', fontWeight: 700,
                        fontSize: '0.88rem', cursor: unlockStatus === 'sending' ? 'not-allowed' : 'pointer',
                        fontFamily: 'inherit',
                      }}
                    >
                      {unlockStatus === 'sending' ? 'Envoi en cours...' : 'Envoyer ma demande'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Footer */}
        <footer style={styles.footer}>
          <div style={styles.container}>
            <div style={styles.footerContent}>
              <div style={styles.footerBrand}>
                <i className="fas fa-heartbeat" style={styles.footerBrandIcon}></i>
                <span style={styles.footerBrandText}>KARANGUE</span>
              </div>
              <p style={styles.footerCopyright}>&copy; 2026 KARANGUE Télémédecine. Tous droits réservés.</p>
              <div style={styles.footerLinks}>
                <a href="#" style={styles.footerLink}>CGU</a>
                <a href="#" style={styles.footerLink}>Confidentialité</a>
                <a href="#" style={styles.footerLink}>Support</a>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
};

export default LoginPage;