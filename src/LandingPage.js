import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
// Lien vers la police "Inter" et Font Awesome
// Ces liens sont commentés car ils sont généralement ajoutés dans le fichier index.html
// pour une meilleure performance.
// <link rel="preconnect" href="https://fonts.googleapis.com">
// <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
// <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
// <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" xintegrity="sha512-iecdLpvm5f7+kK1j/lJ/O/s2DkI4e8F5oQe0XmB5pYq+l7G1gT5+1nE4r9z5yC+s4A5+8l5pZ" crossorigin="anonymous" referrerpolicy="no-referrer" />

const LandingPage = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    // Gestion de l'animation au scroll
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('fade-in-visible');
        }
      });
    }, { threshold: 0.2 });

    const elements = document.querySelectorAll('.fade-in');
    elements.forEach(el => observer.observe(el));

    // Cleanup function
    return () => observer.disconnect();
  }, []);

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };

  const styles = `
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
    @import url('https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css');

    :root {
      --primary: #3B82F6;
      --secondary: #10B981;
      --dark: #1E293B;
      --light: #F8FAFC;
      --gray-50: #F9FAFB;
      --gray-400: #9CA3AF;
      --gray-600: #6B7280;
      --gray-800: #1F2937;
      --white: #FFFFFF;
      --shadow-sm: 0 1px 2px 0 rgb(0 0 0 / 0.05);
      --shadow-md: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);
      --shadow-lg: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1);
      --shadow-xl: 0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1);
      --border-radius: 8px;
      --border-radius-lg: 12px;
      --border-radius-xl: 16px;
    }

    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    html {
      scroll-behavior: smooth;
    }

    body {
      font-family: 'Inter', sans-serif;
      background-color: var(--gray-50);
      color: var(--gray-800);
      line-height: 1.6;
    }

    .container {
      max-width: 1200px;
      margin: 0 auto;
      padding: 0 1rem;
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

    .btn-primary {
      background-color: var(--primary);
      color: var(--white);
      padding: 0.75rem 1.5rem;
      border-radius: var(--border-radius-lg);
      text-decoration: none;
      font-weight: 500;
      transition: all 0.3s ease;
      display: inline-block;
      text-align: center;
    }

    .btn-primary:hover {
      background-color: #2563EB;
      transform: translateY(-2px);
      box-shadow: var(--shadow-lg);
    }

    .btn-secondary {
      border: 1px solid var(--primary);
      color: var(--primary);
      padding: 0.75rem 1.5rem;
      border-radius: var(--border-radius-lg);
      text-decoration: none;
      font-weight: 500;
      transition: all 0.3s ease;
      display: inline-block;
      text-align: center;
      background-color: var(--white);
    }

    .btn-secondary:hover {
      background-color: #EBF5FF;
      transform: translateY(-2px);
      box-shadow: var(--shadow-lg);
    }

    .btn-cta {
      background-color: var(--white);
      color: var(--primary);
      padding: 1rem 2rem;
      border-radius: var(--border-radius-lg);
      text-decoration: none;
      font-weight: 700;
      transition: all 0.3s ease;
      display: inline-block;
    }

    .btn-cta:hover {
      background-color: #F3F4F6;
      transform: translateY(-2px);
      box-shadow: var(--shadow-lg);
    }

    .text-primary {
      color: var(--primary);
    }

    .header {
      background-color: var(--dark);
      color: var(--white);
      box-shadow: var(--shadow-md);
      position: sticky;
      top: 0;
      z-index: 1000;
    }

    .header-content {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem 0;
    }

    .logo {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .logo i {
      font-size: 1.5rem;
      color: var(--primary);
    }

    .logo h1 {
      font-size: 1.25rem;
      font-weight: 700;
    }

    .desktop-nav {
      display: none;
      gap: 1.5rem;
      align-items: center;
    }

    .desktop-nav a {
      color: var(--white);
      text-decoration: none;
      transition: color 0.3s ease;
    }

    .desktop-nav a:hover {
      color: var(--primary);
    }

    .btn-login {
      background-color: var(--primary);
      padding: 0.5rem 1rem;
      border-radius: var(--border-radius-lg);
      transition: background-color 0.3s ease;
    }

    .btn-login:hover {
      background-color: #2563EB;
      color: var(--white) !important;
    }

    .mobile-menu-button {
      display: block;
      background: none;
      border: none;
      color: var(--white);
      font-size: 1.5rem;
      cursor: pointer;
    }

    .mobile-menu {
      background-color: var(--dark);
      padding: 1rem 0;
      border-top: 1px solid var(--gray-800);
    }

    .mobile-menu a {
      display: block;
      color: var(--white);
      text-decoration: none;
      padding: 0.5rem 0;
      transition: color 0.3s ease;
    }

    .mobile-menu a:hover {
      color: var(--primary);
    }

    .btn-login-mobile {
      background-color: var(--primary);
      padding: 0.5rem 1rem;
      border-radius: var(--border-radius-lg);
      margin-top: 0.5rem;
      text-align: center;
      transition: background-color 0.3s ease;
    }

    .btn-login-mobile:hover {
      background-color: #2563EB;
      color: var(--white) !important;
    }

    @media (min-width: 768px) {
      .desktop-nav {
        display: flex;
      }
      
      .mobile-menu-button {
        display: none;
      }
    }

    .hero {
      background: linear-gradient(135deg, #EBF4FF 0%, #ECFDF5 100%);
      padding: 5rem 0;
    }

    .hero-content {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2.5rem;
    }

    .hero-text h2 {
      font-size: 2.5rem;
      font-weight: 700;
      margin-bottom: 1rem;
      line-height: 1.2;
    }

    .hero-text p {
      font-size: 1.125rem;
      margin-bottom: 1.5rem;
      color: var(--gray-600);
    }

    .hero-buttons {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .hero-image img {
      width: 100%;
      border-radius: var(--border-radius-xl);
      box-shadow: var(--shadow-xl);
    }

    @media (min-width: 768px) {
      .hero-content {
        flex-direction: row;
      }
      
      .hero-text,
      .hero-image {
        flex: 1;
      }
      
      .hero-text {
        margin-bottom: 0;
      }
      
      .hero-buttons {
        flex-direction: row;
        gap: 1rem;
      }
    }

    .features {
      padding: 4rem 0;
      background-color: var(--white);
    }

    .features h2 {
      font-size: 1.875rem;
      font-weight: 700;
      text-align: center;
      margin-bottom: 3rem;
    }

    .features-grid {
      display: grid;
      gap: 2rem;
      grid-template-columns: 1fr;
    }

    .feature-card {
      background-color: var(--light);
      padding: 2rem;
      border-radius: var(--border-radius-xl);
      box-shadow: var(--shadow-md);
      transition: all 0.3s ease;
      text-align: left;
    }

    .feature-card:hover {
      box-shadow: var(--shadow-lg);
      transform: translateY(-5px);
    }

    .feature-icon {
      color: var(--primary);
      font-size: 2.5rem;
      margin-bottom: 1rem;
    }

    .feature-card h3 {
      font-size: 1.25rem;
      font-weight: 600;
      margin-bottom: 0.75rem;
    }

    .feature-card p {
      color: var(--gray-600);
    }

    @media (min-width: 768px) {
      .features-grid {
        grid-template-columns: repeat(3, 1fr);
      }
    }

    .how-it-works {
      padding: 4rem 0;
      background-color: var(--gray-50);
    }

    .how-it-works h2 {
      font-size: 1.875rem;
      font-weight: 700;
      text-align: center;
      margin-bottom: 3rem;
    }

    .steps-grid {
      display: grid;
      gap: 2rem;
      grid-template-columns: 1fr;
    }

    .step {
      text-align: center;
    }

    .step-number {
      background-color: var(--primary);
      color: var(--white);
      width: 3rem;
      height: 3rem;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 1rem;
      font-size: 1.25rem;
      font-weight: 700;
    }

    .step h3 {
      font-weight: 600;
      margin-bottom: 0.5rem;
    }

    .step p {
      color: var(--gray-600);
      font-size: 0.875rem;
    }

    @media (min-width: 768px) {
      .steps-grid {
        grid-template-columns: repeat(4, 1fr);
      }
    }

    .cta {
      padding: 4rem 0;
      background-color: var(--primary);
      color: var(--white);
      text-align: center;
    }

    .cta h2 {
      font-size: 1.875rem;
      font-weight: 700;
      margin-bottom: 1.5rem;
    }

    .cta p {
      font-size: 1.25rem;
      margin-bottom: 2rem;
      max-width: 42rem;
      margin-left: auto;
      margin-right: auto;
    }

    .footer {
      background-color: var(--dark);
      color: var(--white);
      padding: 3rem 0;
    }

    .footer-grid {
      display: grid;
      gap: 2rem;
      grid-template-columns: 1fr;
    }

    .footer-brand h3 {
      font-size: 1.25rem;
      font-weight: 700;
      margin-bottom: 1rem;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .footer-brand i {
      color: var(--primary);
    }

    .footer-brand p {
      color: var(--gray-400);
    }

    .footer-column h4 {
      font-weight: 600;
      margin-bottom: 1rem;
    }

    .footer-column ul {
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .footer-column a {
      color: var(--gray-400);
      text-decoration: none;
      transition: color 0.3s ease;
    }

    .footer-column a:hover {
      color: var(--white);
    }

    .footer-column li {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: var(--gray-400);
    }

    .footer-bottom {
      border-top: 1px solid var(--gray-800);
      margin-top: 2rem;
      padding-top: 2rem;
      text-align: center;
      color: var(--gray-400);
    }

    @media (min-width: 768px) {
      .footer-grid {
        grid-template-columns: repeat(4, 1fr);
      }
    }

    @media (max-width: 767px) {
      .hero-text h2 {
        font-size: 2rem;
      }
      
      .container {
        padding: 0 1rem;
      }
      
      .hero {
        padding: 3rem 0;
      }
      
      .features,
      .how-it-works,
      .cta {
        padding: 3rem 0;
      }
    }
  `;
  
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: styles }} />
      <div className="app">
        {/* Header */}
        <header className="header">
          <div className="container">
            <div className="header-content">
              <div className="logo">
                <i className="fas fa-heartbeat"></i>
                <h1>KARANGUE Télémédecine</h1>
              </div>
              <nav className="desktop-nav">
                <a href="#features">Fonctionnalités</a>
                <a href="#contact">Contact</a>
                <Link to="/login" className="btn-login">Connexion</Link>
              </nav>
              <button className="mobile-menu-button" onClick={toggleMobileMenu}>
                <i className="fas fa-bars"></i>
              </button>
            </div>
            {isMobileMenuOpen && (
              <div className="mobile-menu">
                <a href="#features">Fonctionnalités</a>
                <a href="#contact">Contact</a>
                <Link to="/login" className="btn-login-mobile">Connexion</Link>
              </div>
            )}
          </div>
        </header>

        {/* Hero Section */}
        <section className="hero">
          <div className="container">
            <div className="hero-content">
              <div className="hero-text fade-in">
                <h2>Consultation médicale <span className="text-primary">en ligne</span></h2>
                <p>Accédez à des soins de qualité depuis chez vous, 24h/24 et 7j/7</p>
                <div className="hero-buttons">
                  <Link to="/register" className="btn-primary">S'inscrire gratuitement</Link>
                  <a href="#how-it-works" className="btn-secondary">Comment ça marche ?</a>
                </div>
              </div>
              <div className="hero-image fade-in">
                <img src="https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?q=80&w=1740&auto=format&fit=crop" alt="Télémédecine" />
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="features">
          <div className="container">
            <h2>Nos <span className="text-primary">fonctionnalités</span></h2>
            <div className="features-grid">
              <div className="feature-card fade-in">
                <div className="feature-icon">
                  <i className="fas fa-video"></i>
                </div>
                <h3>Visioconférence sécurisée</h3>
                <p>Consultations en HD avec chiffrement de bout en bout pour votre confidentialité.</p>
              </div>
              <div className="feature-card fade-in">
                <div className="feature-icon">
                  <i className="fas fa-file-prescription"></i>
                </div>
                <h3>Ordonnances digitales</h3>
                <p>Recevez vos ordonnances directement sur votre espace personnel.</p>
              </div>
              <div className="feature-card fade-in">
                <div className="feature-icon">
                  <i className="fas fa-calendar-check"></i>
                </div>
                <h3>Gestion de rendez-vous</h3>
                <p>Prenez, modifiez ou annulez vos rendez-vous en quelques clics.</p>
              </div>
            </div>
          </div>
        </section>

        {/* How it works Section */}
        <section id="how-it-works" className="how-it-works">
          <div className="container">
            <h2>Comment <span className="text-primary">ça marche</span> ?</h2>
            <div className="steps-grid">
              <div className="step fade-in">
                <div className="step-number">1</div>
                <h3>Inscription rapide</h3>
                <p>Créez votre compte en 2 minutes</p>
              </div>
              <div className="step fade-in">
                <div className="step-number">2</div>
                <h3>Prenez rendez-vous</h3>
                <p>Choisissez votre médecin et créneau</p>
              </div>
              <div className="step fade-in">
                <div className="step-number">3</div>
                <h3>Consultation en ligne</h3>
                <p>Connectez-vous à l'heure du rendez-vous</p>
              </div>
              <div className="step fade-in">
                <div className="step-number">4</div>
                <h3>Suivi médical</h3>
                <p>Accédez à vos documents à tout moment</p>
              </div>
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="cta">
          <div className="container">
            <h2>Prêt à essayer ?</h2>
            <p>Rejoignez la révolution de la santé digitale dès aujourd'hui</p>
            <a href="#" className="btn-cta">Commencer maintenant</a>
          </div>
        </section>

        {/* Footer */}
        <footer className="footer">
          <div className="container">
            <div className="footer-grid">
              <div className="footer-brand">
                <h3>
                  <i className="fas fa-heartbeat"></i>
                  KARANGUE
                </h3>
                <p>La télémédecine accessible à tous, partout.</p>
              </div>
              <div className="footer-column">
                <h4>Navigation</h4>
                <ul>
                  <li><a href="#">Accueil</a></li>
                  <li><a href="#features">Fonctionnalités</a></li>
                  <li><a href="#how-it-works">Comment ça marche</a></li>
                  <li><a href="#">Connexion</a></li>
                </ul>
              </div>
              <div className="footer-column">
                <h4>Légal</h4>
                <ul>
                  <li><a href="#">CGU</a></li>
                  <li><a href="#">Confidentialité</a></li>
                  <li><a href="#">Mentions légales</a></li>
                </ul>
              </div>
              <div className="footer-column" id="contact">
                <h4>Contact</h4>
                <ul>
                  <li><i className="fas fa-envelope"></i> i.k12@zig.univ.sn</li>
                  <li><i className="fas fa-phone"></i> +33 1 23 45 67 89</li>
                  <li><i className="fas fa-map-marker-alt"></i> Ziguinchor, Senegal</li>
                </ul>
              </div>
            </div>
            <div className="footer-bottom">
              <p>&copy; 2026 KARANGUE Télémédecine. Tous droits réservés.</p>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
};

export default LandingPage;
