import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from './config';

const RegisterPage = () => {
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [userType, setUserType] = useState('patient');
  const [formData, setFormData] = useState({
    firstname: '',
    lastname: '',
    email: '',
    speciality: '',
    password: '',
    confirmPassword: ''
  });
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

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
    `;
    document.head.appendChild(style);

    // Animation au scroll
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.style.opacity = '1';
          entry.target.style.transform = 'translateY(0)';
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
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleUserTypeChange = (type) => {
    setUserType(type);
    // Réinitialiser la spécialité si on change de patient à médecin
    if (type === 'patient') {
      setFormData(prev => ({
        ...prev,
        speciality: ''
      }));
    }
  };

  const handleSubmit = async (e) => {
  e.preventDefault();
  setMessage('');
  setIsLoading(true);

  // Validation côté client
  if (!formData.firstname || !formData.lastname || !formData.email || !formData.password) {
    setMessage('❌ Veuillez remplir tous les champs obligatoires');
    setIsLoading(false);
    return;
  }

  if (formData.password !== formData.confirmPassword) {
    setMessage('❌ Les mots de passe ne correspondent pas');
    setIsLoading(false);
    return;
  }

  if (formData.password.length < 6) {
    setMessage('❌ Le mot de passe doit contenir au moins 6 caractères');
    setIsLoading(false);
    return;
  }

  if (userType === 'doctor' && !formData.speciality) {
    setMessage('❌ Veuillez sélectionner une spécialité');
    setIsLoading(false);
    return;
  }

  // Validation email simple
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(formData.email)) {
    setMessage('❌ Veuillez entrer une adresse email valide');
    setIsLoading(false);
    return;
  }

  try {
    const config = {
      headers: {
        'Content-Type': 'application/json',
      },
    };
    
    // CORRECTION : Utiliser 'medecin' au lieu de 'doctor' pour correspondre au backend
    const backendUserType = userType === 'doctor' ? 'medecin' : 'patient';
    
    // Préparer les données à envoyer
    const body = {
      firstname: formData.firstname.trim(),
      lastname: formData.lastname.trim(),
      email: formData.email.trim().toLowerCase(),
      password: formData.password,
      userType: backendUserType, // 'patient' ou 'medecin'
    };

    // Ajouter la spécialité seulement pour les médecins
    if (backendUserType === 'medecin') {
      body.speciality = formData.speciality;
    }

    console.log('Données envoyées au backend:', body);

    // Appel API vers le backend avec l'URL configurable
    const res = await axios.post(`${API_BASE_URL}/auth/register`, body, config);

    console.log('Inscription réussie:', res.data);
    setMessage('✅ Inscription réussie ! Un email de vérification a été envoyé. Vérifiez votre boîte mail (et vos spams) pour activer votre compte avant de vous connecter.');

    // Redirection après 5 secondes
    setTimeout(() => {
      navigate('/login');
    }, 5000);

  } catch (err) {
    console.error('Erreur complète:', err);
    
    // Gestion des erreurs améliorée
    if (err.response) {
      const status = err.response.status;
      const data = err.response.data;
      
      if (data && data.msg) {
        setMessage(`❌ Erreur: ${data.msg}`);
      } else if (status === 400) {
        setMessage('❌ Données invalides envoyées au serveur');
      } else if (status === 500) {
        setMessage('❌ Erreur serveur. Veuillez réessayer plus tard.');
      } else {
        setMessage(`❌ Erreur (${status}): ${JSON.stringify(data) || 'Erreur inconnue'}`);
      }
    } else if (err.request) {
      setMessage('❌ Impossible de contacter le serveur. Vérifiez que votre backend est démarré.');
    } else {
      setMessage(`❌ Erreur: ${err.message}`);
    }
  } finally {
    setIsLoading(false);
  }
};

  // Styles (les mêmes que dans votre code original)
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
      backgroundColor: '#10B981',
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
    userTypeContainer: {
      display: 'flex',
      flexDirection: 'column',
      gap: '0.75rem'
    },
    userTypeLabel: {
      display: 'block',
      fontSize: '0.875rem',
      fontWeight: '500',
      color: '#374151',
      marginBottom: '0.75rem'
    },
    userTypeGrid: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: '0.75rem'
    },
    userTypeCard: {
      backgroundColor: '#FFFFFF',
      border: '2px solid #E5E7EB',
      borderRadius: '8px',
      padding: '1rem',
      cursor: 'pointer',
      transition: 'all 0.3s ease',
      textAlign: 'center'
    },
    userTypeCardActive: {
      backgroundColor: '#3B82F6',
      color: '#FFFFFF',
      borderColor: '#3B82F6'
    },
    userTypeIcon: {
      fontSize: '1.5rem',
      marginBottom: '0.5rem',
      display: 'block'
    },
    inputRow: {
      display: 'grid',
      gridTemplateColumns: '1fr',
      gap: '1rem'
    },
    inputRowMd: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: '1rem'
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
    select: {
      width: '100%',
      padding: '0.75rem 1rem',
      border: '1px solid #D1D5DB',
      borderRadius: '8px',
      fontSize: '1rem',
      transition: 'all 0.3s ease',
      backgroundColor: 'rgba(255, 255, 255, 0.8)',
      cursor: 'pointer'
    },
    submitButton: {
      width: '100%',
      backgroundColor: isLoading ? '#9CA3AF' : '#10B981',
      color: '#FFFFFF',
      padding: '0.75rem 1.5rem',
      borderRadius: '8px',
      border: 'none',
      fontSize: '1rem',
      fontWeight: '500',
      cursor: isLoading ? 'not-allowed' : 'pointer',
      transition: 'all 0.3s ease',
      transform: 'scale(1)',
      opacity: isLoading ? 0.7 : 1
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
    loginLink: {
      textAlign: 'center'
    },
    loginText: {
      color: '#6B7280'
    },
    loginLinkText: {
      color: '#3B82F6',
      fontWeight: '500',
      textDecoration: 'none',
      transition: 'color 0.3s ease'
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
                <Link to="/login" style={styles.btnSecondary}>Se connecter</Link>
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
                <Link to="/login" style={{...styles.btnSecondary, display: 'block', marginTop: '0.5rem', textAlign: 'center'}}>Se connecter</Link>
              </div>
            )}
          </div>
        </header>

        {/* Main Content */}
        <main style={styles.main}>
          <div style={styles.formContainer}>
            <div style={styles.formCard} className="fade-in">
              <div style={styles.formHeader}>
                <div style={styles.iconContainer}>
                  <i className="fas fa-user-plus" style={{fontSize: '1.5rem'}}></i>
                </div>
                <h2 style={styles.formTitle}>Créer un compte</h2>
                <p style={styles.formSubtitle}>Rejoignez la révolution de la santé digitale</p>
              </div>

              <form onSubmit={handleSubmit} style={styles.formContent}>
                {/* Type de compte */}
                <div style={styles.userTypeContainer}>
                  <label style={styles.userTypeLabel}>
                    <i className="fas fa-users" style={{marginRight: '0.5rem', color: '#3B82F6'}}></i>
                    Type de compte
                  </label>
                  <div style={styles.userTypeGrid}>
                    <div 
                      style={userType === 'patient' ? {...styles.userTypeCard, ...styles.userTypeCardActive} : styles.userTypeCard}
                      onClick={() => handleUserTypeChange('patient')}
                    >
                      <i className="fas fa-user" style={styles.userTypeIcon}></i>
                      <div style={{fontWeight: '500'}}>Patient</div>
                    </div>
                    <div 
                      style={userType === 'doctor' ? {...styles.userTypeCard, ...styles.userTypeCardActive} : styles.userTypeCard}
                      onClick={() => handleUserTypeChange('doctor')}
                    >
                      <i className="fas fa-user-md" style={styles.userTypeIcon}></i>
                      <div style={{fontWeight: '500'}}>Médecin</div>
                    </div>
                  </div>
                </div>

                {/* Nom et Prénom */}
                <div style={window.innerWidth >= 768 ? styles.inputRowMd : styles.inputRow}>
                  <div style={styles.inputGroup}>
                    <label style={styles.inputLabel}>
                      <i className="fas fa-user" style={{marginRight: '0.5rem', color: '#3B82F6'}}></i>
                      Prénom *
                    </label>
                    <input
                      type="text"
                      name="firstname"
                      required
                      style={styles.input}
                      className="input-focus"
                      placeholder="Votre prénom"
                      value={formData.firstname}
                      onChange={handleInputChange}
                      disabled={isLoading}
                    />
                  </div>
                  <div style={styles.inputGroup}>
                    <label style={styles.inputLabel}>
                      <i className="fas fa-user" style={{marginRight: '0.5rem', color: '#3B82F6'}}></i>
                      Nom *
                    </label>
                    <input
                      type="text"
                      name="lastname"
                      required
                      style={styles.input}
                      className="input-focus"
                      placeholder="Votre nom"
                      value={formData.lastname}
                      onChange={handleInputChange}
                      disabled={isLoading}
                    />
                  </div>
                </div>

                {/* Email */}
                <div style={styles.inputGroup}>
                  <label style={styles.inputLabel}>
                    <i className="fas fa-envelope" style={{marginRight: '0.5rem', color: '#3B82F6'}}></i>
                    Adresse email *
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
                    disabled={isLoading}
                  />
                </div>

                {/* Spécialité (uniquement pour les médecins) */}
                {userType === 'doctor' && (
                  <div style={styles.inputGroup}>
                    <label style={styles.inputLabel}>
                      <i className="fas fa-briefcase-medical" style={{marginRight: '0.5rem', color: '#3B82F6'}}></i>
                      Spécialité *
                    </label>
                    <select
                      name="speciality"
                      required
                      style={styles.select}
                      className="input-focus"
                      value={formData.speciality}
                      onChange={handleInputChange}
                      disabled={isLoading}
                    >
                      <option value="">Sélectionnez une spécialité</option>
                      <option value="Cardiologie">Cardiologie</option>
                      <option value="Dermatologie">Dermatologie</option>
                      <option value="Pédiatrie">Pédiatrie</option>
                      <option value="Généraliste">Généraliste</option>
                      <option value="Neurologie">Neurologie</option>
                      <option value="Ophtalmologie">Ophtalmologie</option>
                      <option value="Psychiatrie">Psychiatrie</option>
                      <option value="Radiologie">Radiologie</option>
                      <option value="Urologie">Urologie</option>
                      <option value="Autre">Autre</option>
                    </select>
                  </div>
                )}

                {/* Mot de passe */}
                <div style={styles.inputGroup}>
                  <label style={styles.inputLabel}>
                    <i className="fas fa-lock" style={{marginRight: '0.5rem', color: '#3B82F6'}}></i>
                    Mot de passe * (min. 6 caractères)
                  </label>
                  <input
                    type="password"
                    name="password"
                    required
                    minLength="6"
                    style={styles.input}
                    className="input-focus"
                    placeholder="Entrez votre mot de passe"
                    value={formData.password}
                    onChange={handleInputChange}
                    disabled={isLoading}
                  />
                </div>

                {/* Confirmation mot de passe */}
                <div style={styles.inputGroup}>
                  <label style={styles.inputLabel}>
                    <i className="fas fa-lock" style={{marginRight: '0.5rem', color: '#3B82F6'}}></i>
                    Confirmer le mot de passe *
                  </label>
                  <input
                    type="password"
                    name="confirmPassword"
                    required
                    style={styles.input}
                    className="input-focus"
                    placeholder="Confirmez votre mot de passe"
                    value={formData.confirmPassword}
                    onChange={handleInputChange}
                    disabled={isLoading}
                  />
                </div>

                <button
                  type="submit"
                  style={styles.submitButton}
                  disabled={isLoading}
                  onMouseOver={(e) => {
                    if (!isLoading) {
                      e.target.style.backgroundColor = '#059669';
                      e.target.style.transform = 'scale(1.02)';
                    }
                  }}
                  onMouseOut={(e) => {
                    if (!isLoading) {
                      e.target.style.backgroundColor = '#10B981';
                      e.target.style.transform = 'scale(1)';
                    }
                  }}
                >
                  <i className={`fas ${isLoading ? 'fa-spinner fa-spin' : 'fa-user-plus'}`} style={{marginRight: '0.5rem'}}></i>
                  {isLoading ? 'Inscription en cours...' : 'S\'inscrire'}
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

              <div style={styles.loginLink}>
                <p style={styles.loginText}>
                  Vous avez déjà un compte ?{' '}
                  <Link to="/login" style={styles.loginLinkText}>
                    Se connecter
                  </Link>
                </p>
              </div>
            </div>

            <div style={styles.securityNote}>
              <div style={styles.securityText}>
                <i className="fas fa-shield-alt" style={styles.securityIcon}></i>
                Vos informations sont sécurisées
              </div>
            </div>
          </div>
        </main>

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

export default RegisterPage;