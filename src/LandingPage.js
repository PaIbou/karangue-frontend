import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';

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
      overflow-x: hidden;
      width: 100%;
    }

    body {
      font-family: 'Inter', sans-serif;
      background-color: var(--gray-50);
      color: var(--gray-800);
      line-height: 1.6;
      overflow-x: hidden;
      width: 100%;
    }

    .container {
      width: 100%;
      max-width: 1200px;
      margin: 0 auto;
      padding: 0 1rem;
    }

    /* Pour les très petits écrans */
    @media (max-width: 480px) {
      .container {
        padding: 0 0.75rem;
      }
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
      border: none;
      cursor: pointer;
      width: auto;
      min-width: 160px;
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
      width: auto;
      min-width: 160px;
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

    /* Header */
    .header {
      background-color: var(--dark);
      color: var(--white);
      box-shadow: var(--shadow-md);
      position: sticky;
      top: 0;
      z-index: 1000;
      width: 100%;
    }

    .header-content {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem 0;
      flex-wrap: wrap;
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

    /* Version très petit écran */
    @media (max-width: 380px) {
      .logo h1 {
        font-size: 1rem;
      }
      
      .logo i {
        font-size: 1.25rem;
      }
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
      width: 100%;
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
      display: inline-block;
      width: 100%;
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

    /* Hero Section - OPTIMISÉ RESPONSIVE */
    .hero {
      background: linear-gradient(135deg, #EBF4FF 0%, #ECFDF5 100%);
      padding: 3rem 0;
      width: 100%;
    }

    .hero-content {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2rem;
    }

    .hero-text {
      width: 100%;
    }

    .hero-text h2 {
      font-size: 2rem;
      font-weight: 700;
      margin-bottom: 1rem;
      line-height: 1.2;
    }

    .hero-text p {
      font-size: 1rem;
      margin-bottom: 1.5rem;
      color: var(--gray-600);
    }

    .hero-buttons {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      width: 100%;
    }

    .hero-buttons a {
      width: 100%;
    }

    .hero-image {
      width: 100%;
    }

    .hero-image img {
      width: 100%;
      height: auto;
      max-height: 400px;
      object-fit: cover;
      border-radius: var(--border-radius-xl);
      box-shadow: var(--shadow-xl);
    }

    /* Tablette */
    @media (min-width: 640px) {
      .hero {
        padding: 4rem 0;
      }
      
      .hero-text h2 {
        font-size: 2.2rem;
      }
      
      .hero-text p {
        font-size: 1.1rem;
      }
      
      .hero-buttons {
        flex-direction: row;
        gap: 1rem;
      }
    }

    /* Desktop */
    @media (min-width: 768px) {
      .hero {
        padding: 5rem 0;
      }
      
      .hero-content {
        flex-direction: row;
        gap: 2.5rem;
      }
      
      .hero-text,
      .hero-image {
        flex: 1;
      }
      
      .hero-text h2 {
        font-size: 2.5rem;
      }
      
      .hero-text p {
        font-size: 1.125rem;
      }
      
      .hero-buttons a {
        width: auto;
      }
    }

    /* Grand écran */
    @media (min-width: 1024px) {
      .hero-text h2 {
        font-size: 3rem;
      }
    }

    /* Features Section - OPTIMISÉ RESPONSIVE */
    .features {
      padding: 3rem 0;
      background-color: var(--white);
      width: 100%;
    }

    .features h2 {
      font-size: 1.75rem;
      font-weight: 700;
      text-align: center;
      margin-bottom: 2rem;
      line-height: 1.3;
      padding: 0 0.5rem;
    }

    .features-grid {
      display: grid;
      gap: 1.5rem;
      grid-template-columns: 1fr;
    }

    .feature-card {
      background-color: var(--light);
      padding: 1.5rem;
      border-radius: var(--border-radius-xl);
      box-shadow: var(--shadow-md);
      transition: all 0.3s ease;
      text-align: left;
      width: 100%;
    }

    .feature-card:hover {
      box-shadow: var(--shadow-lg);
      transform: translateY(-5px);
    }

    .feature-icon {
      color: var(--primary);
      font-size: 2rem;
      margin-bottom: 1rem;
    }

    .feature-card h3 {
      font-size: 1.1rem;
      font-weight: 600;
      margin-bottom: 0.5rem;
    }

    .feature-card p {
      color: var(--gray-600);
      font-size: 0.9rem;
    }

    @media (min-width: 480px) {
      .features {
        padding: 3.5rem 0;
      }
      
      .feature-card {
        padding: 1.75rem;
      }
      
      .feature-icon {
        font-size: 2.2rem;
      }
      
      .feature-card h3 {
        font-size: 1.15rem;
      }
    }

    @media (min-width: 640px) {
      .features h2 {
        font-size: 1.875rem;
        margin-bottom: 2.5rem;
      }
      
      .features-grid {
        gap: 2rem;
      }
    }

    @media (min-width: 768px) {
      .features {
        padding: 4rem 0;
      }
      
      .features-grid {
        grid-template-columns: repeat(3, 1fr);
      }
      
      .feature-card {
        padding: 2rem;
      }
      
      .feature-icon {
        font-size: 2.5rem;
      }
      
      .feature-card h3 {
        font-size: 1.25rem;
      }
      
      .feature-card p {
        font-size: 1rem;
      }
    }

    /* How it works Section - OPTIMISÉ RESPONSIVE */
    .how-it-works {
      padding: 3rem 0;
      background-color: var(--gray-50);
      width: 100%;
    }

    .how-it-works h2 {
      font-size: 1.75rem;
      font-weight: 700;
      text-align: center;
      margin-bottom: 2rem;
      line-height: 1.3;
      padding: 0 0.5rem;
    }

    .steps-grid {
      display: grid;
      gap: 2rem;
      grid-template-columns: 1fr;
    }

    .step {
      text-align: center;
      width: 100%;
    }

    .step-number {
      background-color: var(--primary);
      color: var(--white);
      width: 2.5rem;
      height: 2.5rem;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 0.75rem;
      font-size: 1.1rem;
      font-weight: 700;
    }

    .step h3 {
      font-weight: 600;
      margin-bottom: 0.5rem;
      font-size: 1.1rem;
    }

    .step p {
      color: var(--gray-600);
      font-size: 0.85rem;
      max-width: 250px;
      margin: 0 auto;
    }

    @media (min-width: 480px) {
      .step-number {
        width: 2.75rem;
        height: 2.75rem;
        font-size: 1.15rem;
      }
      
      .step h3 {
        font-size: 1.15rem;
      }
      
      .step p {
        font-size: 0.9rem;
      }
    }

    @media (min-width: 640px) {
      .how-it-works h2 {
        font-size: 1.875rem;
        margin-bottom: 2.5rem;
      }
      
      .steps-grid {
        grid-template-columns: repeat(2, 1fr);
        gap: 2.5rem;
      }
    }

    @media (min-width: 768px) {
      .how-it-works {
        padding: 4rem 0;
      }
      
      .step-number {
        width: 3rem;
        height: 3rem;
        font-size: 1.25rem;
      }
      
      .step h3 {
        font-size: 1.2rem;
      }
      
      .step p {
        font-size: 0.95rem;
      }
    }

    @media (min-width: 1024px) {
      .steps-grid {
        grid-template-columns: repeat(4, 1fr);
      }
    }

    /* CTA Section - OPTIMISÉ RESPONSIVE */
    .cta {
      padding: 3rem 0;
      background-color: var(--primary);
      color: var(--white);
      text-align: center;
      width: 100%;
    }

    .cta h2 {
      font-size: 1.75rem;
      font-weight: 700;
      margin-bottom: 1rem;
      line-height: 1.3;
      padding: 0 0.5rem;
    }

    .cta p {
      font-size: 1rem;
      margin-bottom: 1.5rem;
      max-width: 90%;
      margin-left: auto;
      margin-right: auto;
      padding: 0 0.5rem;
    }

    .btn-cta {
      display: inline-block;
      width: auto;
      min-width: 200px;
    }

    @media (min-width: 480px) {
      .cta {
        padding: 3.5rem 0;
      }
      
      .cta h2 {
        font-size: 2rem;
      }
      
      .cta p {
        font-size: 1.1rem;
        max-width: 80%;
      }
    }

    @media (min-width: 640px) {
      .cta p {
        max-width: 600px;
      }
    }

    @media (min-width: 768px) {
      .cta {
        padding: 4rem 0;
      }
      
      .cta h2 {
        font-size: 2.25rem;
      }
      
      .cta p {
        font-size: 1.2rem;
      }
    }

    @media (min-width: 1024px) {
      .cta h2 {
        font-size: 2.5rem;
      }
      
      .cta p {
        font-size: 1.25rem;
      }
    }

    /* Footer - OPTIMISÉ RESPONSIVE */
    .footer {
      background-color: var(--dark);
      color: var(--white);
      padding: 2rem 0 1rem;
      width: 100%;
    }

    .footer-grid {
      display: grid;
      gap: 2rem;
      grid-template-columns: 1fr;
    }

    .footer-brand h3 {
      font-size: 1.2rem;
      font-weight: 700;
      margin-bottom: 0.75rem;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .footer-brand i {
      color: var(--primary);
      font-size: 1.3rem;
    }

    .footer-brand p {
      color: var(--gray-400);
      font-size: 0.9rem;
      max-width: 300px;
    }

    .footer-column h4 {
      font-weight: 600;
      margin-bottom: 0.75rem;
      font-size: 1rem;
    }

    .footer-column ul {
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
    }

    .footer-column a {
      color: var(--gray-400);
      text-decoration: none;
      transition: color 0.3s ease;
      font-size: 0.9rem;
    }

    .footer-column a:hover {
      color: var(--white);
    }

    .footer-column li {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: var(--gray-400);
      font-size: 0.9rem;
      word-break: break-word;
    }

    .footer-bottom {
      border-top: 1px solid var(--gray-800);
      margin-top: 2rem;
      padding-top: 1.5rem;
      text-align: center;
      color: var(--gray-400);
      font-size: 0.8rem;
    }

    @media (min-width: 480px) {
      .footer {
        padding: 2.5rem 0 1rem;
      }
      
      .footer-brand h3 {
        font-size: 1.3rem;
      }
      
      .footer-column h4 {
        font-size: 1.05rem;
      }
    }

    @media (min-width: 640px) {
      .footer-grid {
        grid-template-columns: repeat(2, 1fr);
        gap: 2rem;
      }
      
      .footer-bottom {
        font-size: 0.85rem;
      }
    }

    @media (min-width: 768px) {
      .footer {
        padding: 3rem 0 1.5rem;
      }
      
      .footer-grid {
        grid-template-columns: repeat(4, 1fr);
      }
      
      .footer-brand p {
        font-size: 0.95rem;
      }
      
      .footer-bottom {
        font-size: 0.9rem;
      }
    }

    /* Ajustements pour très petits écrans */
    @media (max-width: 380px) {
      .hero-text h2 {
        font-size: 1.75rem;
      }
      
      .hero-text p {
        font-size: 0.95rem;
      }
      
      .features h2,
      .how-it-works h2 {
        font-size: 1.5rem;
      }
      
      .feature-card {
        padding: 1.25rem;
      }
      
      .feature-card h3 {
        font-size: 1rem;
      }
      
      .step h3 {
        font-size: 1rem;
      }
      
      .cta h2 {
        font-size: 1.5rem;
      }
      
      .cta p {
        font-size: 0.95rem;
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
                <i className={`fas ${isMobileMenuOpen ? 'fa-times' : 'fa-bars'}`}></i>
              </button>
            </div>
            {isMobileMenuOpen && (
              <div className="mobile-menu">
                <a href="#features" onClick={toggleMobileMenu}>Fonctionnalités</a>
                <a href="#contact" onClick={toggleMobileMenu}>Contact</a>
                <Link to="/login" className="btn-login-mobile" onClick={toggleMobileMenu}>Connexion</Link>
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
                <img src="https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?q=80&w=1740&auto=format&fit=crop" alt="Télémédecine" loading="lazy" />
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
            <Link to="/register" className="btn-cta">Commencer maintenant</Link>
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
                  <li><Link to="/login">Connexion</Link></li>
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