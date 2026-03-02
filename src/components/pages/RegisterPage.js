import React, { useState, useEffect } from 'react';

const RegisterPage = () => {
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
  };

  const handleSubmit = () => {
    // Validation simple
    if (formData.password !== formData.confirmPassword) {
      setMessage('❌ Les mots de passe ne correspondent pas');
      return;
    }

    if (userType === 'doctor' && !formData.speciality) {
      setMessage('❌ Veuillez sélectionner une spécialité');
      return;
    }

    if (!formData.firstname || !formData.lastname || !formData.email || !formData.password) {
      setMessage('❌ Veuillez remplir tous les champs obligatoires');
      return;
    }

    // Simuler l'inscription
    setMessage('✅ Inscription réussie ! Redirection en cours...');
    console.log('Données d\'inscription:', { ...formData, userType });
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
      backgroundColor: '#10B981',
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
                <a href="#" style={styles.logoTitle}>KARANGUE Télémédecine</a>
              </div>
              <nav style={window.innerWidth >= 768 ? styles.desktopNavVisible : styles.desktopNav}>
                <a href="#" style={styles.navLink}>Accueil</a>
                <a href="#features" style={styles.navLink}>Fonctionnalités</a>
                <a href="#contact" style={styles.navLink}>Contact</a>
                <a href="#" style={styles.btnSecondary}>Se connecter</a>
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
                <a href="#" style={{...styles.navLink, display: 'block', padding: '0.5rem 0'}}>Accueil</a>
                <a href="#features" style={{...styles.navLink, display: 'block', padding: '0.5rem 0'}}>Fonctionnalités</a>
                <a href="#contact" style={{...styles.navLink, display: 'block', padding: '0.5rem 0'}}>Contact</a>
                <a href="#" style={{...styles.btnSecondary, display: 'block', marginTop: '0.5rem', textAlign: 'center'}}>Se connecter</a>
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

              <div style={styles.formContent}>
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
                      Prénom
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
                    />
                  </div>
                  <div style={styles.inputGroup}>
                    <label style={styles.inputLabel}>
                      <i className="fas fa-user" style={{marginRight: '0.5rem', color: '#3B82F6'}}></i>
                      Nom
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
                    />
                  </div>
                </div>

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

                {/* Spécialité (uniquement pour les médecins) */}
                {userType === 'doctor' && (
                  <div style={styles.inputGroup}>
                    <label style={styles.inputLabel}>
                      <i className="fas fa-briefcase-medical" style={{marginRight: '0.5rem', color: '#3B82F6'}}></i>
                      Spécialité
                    </label>
                    <select
                      name="speciality"
                      style={styles.select}
                      className="input-focus"
                      value={formData.speciality}
                      onChange={handleInputChange}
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
                    Mot de passe
                  </label>
                  <input
                    type="password"
                    name="password"
                    required
                    style={styles.input}
                    className="input-focus"
                    placeholder="Entrez votre mot de passe"
                    value={formData.password}
                    onChange={handleInputChange}
                  />
                </div>

                {/* Confirmation mot de passe */}
                <div style={styles.inputGroup}>
                  <label style={styles.inputLabel}>
                    <i className="fas fa-lock" style={{marginRight: '0.5rem', color: '#3B82F6'}}></i>
                    Confirmer le mot de passe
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
                  />
                </div>

                <button
                  type="button"
                  style={styles.submitButton}
                  onClick={handleSubmit}
                  onMouseOver={(e) => {
                    e.target.style.backgroundColor = '#059669';
                    e.target.style.transform = 'scale(1.02)';
                  }}
                  onMouseOut={(e) => {
                    e.target.style.backgroundColor = '#10B981';
                    e.target.style.transform = 'scale(1)';
                  }}
                >
                  <i className="fas fa-user-plus" style={{marginRight: '0.5rem'}}></i>
                  S'inscrire
                </button>
              </div>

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
                  <a href="#" style={styles.loginLinkText}>
                    Se connecter
                  </a>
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
              <p style={styles.footerCopyright}>&copy; 2023 KARANGUE Télémédecine. Tous droits réservés.</p>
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