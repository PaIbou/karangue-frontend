import React from 'react';

const Header = ({ isMobileMenuOpen, toggleMobileMenu }) => {
  return (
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
            <a href="/login" className="btn-login">Connexion</a>
          </nav>
          <button className="mobile-menu-button" onClick={toggleMobileMenu}>
            <i className="fas fa-bars"></i>
          </button>
        </div>
        {isMobileMenuOpen && (
          <div className="mobile-menu">
            <a href="#features" onClick={toggleMobileMenu}>Fonctionnalités</a>
            <a href="#contact" onClick={toggleMobileMenu}>Contact</a>
            <a href="/login" className="btn-login-mobile">Connexion</a>
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;