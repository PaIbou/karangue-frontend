// PatientDashboard.js - VERSION OPTIMISÉE AVEC NAVIGATION INTELLIGENTE ET RESPONSIVE
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from './config';
import PatientMessaging from './PatientMessaging';
import PatientCalling from './PatientCalling';
import PatientPrescriptions from './PatientPrescriptions';
import PatientDocuments from './PatientDocuments';
import PatientMedicalDossier from './PatientMedicalDossier';
import CommunicationRoom from './communication/CommunicationRoom';
import { useNotificationSound } from './useNotificationSound';

// Configuration Axios centralisée avec timeout
const api = axios.create({
  baseURL: `${API_BASE_URL}`,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Intercepteur pour ajouter le token à chaque requête
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Configuration des onglets avec métadonnées
const MENU_CONFIG = {
  dashboard: { priority: 1, icon: 'fa-home', label: 'Accueil', mobileBreakpoint: 'always', group: 'principal' },
  search: { priority: 2, icon: 'fa-search', label: 'RDV', mobileBreakpoint: 'always', group: 'principal' },
  'profile-card': { priority: 3, icon: 'fa-file-alt', label: 'Fiche', mobileBreakpoint: 'always', group: 'principal' },
  'medical-record': { priority: 4, icon: 'fa-notes-medical', label: 'Dossier', mobileBreakpoint: 'lg', group: 'medical' },
  messaging: { priority: 5, icon: 'fa-comments', label: 'Messages', mobileBreakpoint: 'always', group: 'communication', badge: true },
  teleconsultation: { priority: 6, icon: 'fa-video', label: 'Appel', mobileBreakpoint: 'always', group: 'communication' },
  conference: { priority: 7, icon: 'fa-chalkboard-user', label: 'Conférence', mobileBreakpoint: 'lg', group: 'communication' },
  prescriptions: { priority: 8, icon: 'fa-file-prescription', label: 'Ordonnances', mobileBreakpoint: 'md', group: 'medical' },
  documents: { priority: 9, icon: 'fa-folder-open', label: 'Docs', mobileBreakpoint: 'md', group: 'medical' },
  profile: { priority: 10, icon: 'fa-user-edit', label: 'Profil', mobileBreakpoint: 'lg', group: 'account' }
};

const PatientDashboard = () => {
  const navigate = useNavigate();
  
  // État avec persistance dans localStorage pour l'onglet actif
  const [activeTab, setActiveTab] = useState(() => {
    return localStorage.getItem('patientActiveTab') || 'dashboard';
  });
  
  // États pour la responsivité
  const [breakpoint, setBreakpoint] = useState('xl');
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const moreMenuRef = useRef(null);
  const mobileMenuRef = useRef(null);
  
  // ── Masque navbar + tabs quand l'appel vidéo est actif (PC + Mobile) ──
  const [callActive, setCallActive] = useState(false);
  const [chatFullscreen, setChatFullscreen] = useState(false);
  
  // États pour la conférence
  const [isInConferenceRoom, setIsInConferenceRoom] = useState(false);
  const [isConferenceActive, setIsConferenceActive] = useState(false);
  
  const handleCallStatusChange = useCallback((status) => {
    setCallActive(status === 'connected');
  }, []);

  const [user, setUser] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasUnreadMessages, setHasUnreadMessages] = useState(false);
  
  // États pour la recherche de rendez-vous
  const [specialties, setSpecialties] = useState([]);
  const [selectedSpecialty, setSelectedSpecialty] = useState('');
  const [doctors, setDoctors] = useState([]);
  const [selectedDoctor, setSelectedDoctor] = useState('');
  const [availableSlots, setAvailableSlots] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchStep, setSearchStep] = useState(1);
  const [isSearchLoading, setIsSearchLoading] = useState(false);

  // État pour la confirmation d'annulation
  const [cancelModal, setCancelModal] = useState({ isOpen: false, appointment: null });

  // ÉTATS POUR LA MODIFICATION DU PROFIL PATIENT COMPLET
  const [profileData, setProfileData] = useState({
    firstname: '',
    lastname: '',
    email: '',
    address: '',
    phone: '',
    weight: '',
    dateOfBirth: '',
    bloodType: '',
    medicalHistoryNotes: ''
  });
  const [profileMessage, setProfileMessage] = useState('');
  const [isProfileSaving, setIsProfileSaving] = useState(false);

  // État de validation pour les champs du profil
  const [validation, setValidation] = useState({
    firstname: false,
    lastname: false,
    email: false,
    phone: true,
    weight: true,
  });

  // Référence pour vérifier si le composant est monté
  const isMountedRef = useRef(true);

  // Hook pour les sons de notification
  const { playSentSound } = useNotificationSound();

  // Détection responsive intelligente
  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      if (width < 640) setBreakpoint('sm');
      else if (width < 768) setBreakpoint('md');
      else if (width < 1024) setBreakpoint('lg');
      else if (width < 1280) setBreakpoint('xl');
      else setBreakpoint('2xl');
    };
    
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Fermer les menus déroulants quand on clique ailleurs
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target)) {
        setShowMoreMenu(false);
      }
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(event.target) && isMobileMenuOpen) {
        setIsMobileMenuOpen(false);
      }
    };
    
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isMobileMenuOpen]);

  // Persistance de l'onglet actif
  useEffect(() => {
    localStorage.setItem('patientActiveTab', activeTab);
  }, [activeTab]);

  // Détection de l'onglet conférence
  useEffect(() => {
    setIsConferenceActive(activeTab === 'conference' && isInConferenceRoom);
  }, [activeTab, isInConferenceRoom]);

  // Vérification du montage du composant
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Simulation de messages non lus (à connecter avec ton backend)
  useEffect(() => {
    // Ici tu peux faire un appel API pour vérifier les messages non lus
    const checkUnreadMessages = async () => {
      try {
        const res = await api.get('/messages/unread-count');
        if (isMountedRef.current) {
          setHasUnreadMessages(res.data.count > 0);
        }
      } catch (error) {
        console.error('Erreur lors de la vérification des messages:', error);
      }
    };
    
    checkUnreadMessages();
    const interval = setInterval(checkUnreadMessages, 30000); // Vérifie toutes les 30 secondes
    return () => clearInterval(interval);
  }, []);

  // Chargement initial des données
  useEffect(() => {
    const token = localStorage.getItem('token');
    const userType = localStorage.getItem('userType');
    
    if (!token || userType !== 'patient') {
      navigate('/login');
      return;
    }

    const loadInitialData = async () => {
      setIsLoading(true);
      try {
        await Promise.all([
          fetchUserData(),
          fetchPatientAppointments()
        ]);
      } catch (error) {
        console.error('Erreur lors du chargement initial:', error);
      } finally {
        if (isMountedRef.current) {
          setIsLoading(false);
        }
      }
    };

    loadInitialData();
  }, [navigate]);

  // Fonction fetchUserData optimisée
  const fetchUserData = useCallback(async () => {
    try {
      const res = await api.get('/auth/me');
      
      if (isMountedRef.current) {
        setUser(res.data.user);
        
        setProfileData({
          firstname: res.data.user.firstname || '',
          lastname: res.data.user.lastname || '',
          email: res.data.user.email || '',
          address: res.data.user.address || '',
          phone: res.data.user.phone || '',
          weight: res.data.user.weight || '',
          dateOfBirth: res.data.user.dateOfBirth ? res.data.user.dateOfBirth.split('T')[0] : '',
          bloodType: res.data.user.bloodType || '',
          medicalHistoryNotes: res.data.user.medicalHistoryNotes || ''
        });

        setValidation({
          firstname: !!res.data.user.firstname,
          lastname: !!res.data.user.lastname,
          email: !!res.data.user.email,
          phone: res.data.user.phone ? /^[0-9+\s()-]+$/.test(res.data.user.phone) : true,
          weight: res.data.user.weight ? res.data.user.weight > 0 : true,
        });
      }
    } catch (error) {
      console.error('Erreur lors de la récupération des données utilisateur:', error);
      if (error.response?.status === 401 && isMountedRef.current) {
        localStorage.removeItem('token');
        localStorage.removeItem('userType');
        navigate('/login');
      }
    }
  }, [navigate]);

  // Fonction fetchPatientAppointments optimisée
  const fetchPatientAppointments = useCallback(async () => {
    try {
      const res = await api.get('/appointments/patient-appointments');
      if (isMountedRef.current) {
        setAppointments(res.data);
      }
    } catch (error) {
      console.error('Erreur lors de la récupération des rendez-vous:', error);
    }
  }, []);

  // Fonctions de recherche optimisées
  const fetchSpecialties = useCallback(async () => {
    try {
      const res = await api.get('/appointments/specialties');
      if (isMountedRef.current) {
        setSpecialties(res.data);
      }
    } catch (error) {
      console.error('Erreur lors de la récupération des spécialités:', error);
    }
  }, []);

  const fetchDoctorsBySpecialty = useCallback(async (specialty) => {
    setIsSearchLoading(true);
    try {
      const res = await api.get(`/appointments/doctors-by-specialty/${specialty}`);
      if (isMountedRef.current) {
        setDoctors(res.data);
      }
    } catch (error) {
      console.error('Erreur lors de la récupération des médecins:', error);
    } finally {
      if (isMountedRef.current) {
        setIsSearchLoading(false);
      }
    }
  }, []);

  const fetchAvailableSlots = useCallback(async (doctorId) => {
    setIsSearchLoading(true);
    try {
      const res = await api.get(`/appointments/available-slots/${doctorId}`);
      if (isMountedRef.current) {
        setAvailableSlots(res.data);
      }
    } catch (error) {
      console.error('Erreur lors de la récupération des créneaux:', error);
    } finally {
      if (isMountedRef.current) {
        setIsSearchLoading(false);
      }
    }
  }, []);

  // Handlers de recherche
  const handleSpecialtySelect = useCallback(async (specialty) => {
    setSelectedSpecialty(specialty);
    await fetchDoctorsBySpecialty(specialty);
    setSearchStep(2);
  }, [fetchDoctorsBySpecialty]);

  const handleDoctorSelect = useCallback(async (doctorId) => {
    setSelectedDoctor(doctorId);
    await fetchAvailableSlots(doctorId);
    setSearchStep(3);
  }, [fetchAvailableSlots]);

  const handleReserveAppointment = useCallback(async (appointmentId) => {
    try {
      await api.post(`/appointments/reserve/${appointmentId}`, {});
      
      alert('Rendez-vous réservé avec succès !');
      await fetchPatientAppointments();
      
      setSearchStep(1);
      setSelectedSpecialty('');
      setSelectedDoctor('');
      setAvailableSlots([]);
      setIsSearching(false);
    } catch (error) {
      console.error('Erreur lors de la réservation:', error);
      alert('Erreur lors de la réservation: ' + (error.response?.data?.msg || 'Créneau déjà réservé'));
    }
  }, [fetchPatientAppointments]);

  const handleCancelAppointment = useCallback(async (appointmentId) => {
    try {
      await api.post(`/appointments/cancel/${appointmentId}`, {});
      
      alert('Rendez-vous annulé avec succès !');
      await fetchPatientAppointments();
      setCancelModal({ isOpen: false, appointment: null });
    } catch (error) {
      console.error('Erreur lors de l\'annulation:', error);
      alert('Erreur lors de l\'annulation: ' + (error.response?.data?.msg || 'Erreur serveur'));
    }
  }, [fetchPatientAppointments]);

  const openCancelModal = useCallback((appointment) => {
    setCancelModal({ isOpen: true, appointment });
  }, []);

  const startNewAppointmentSearch = useCallback(() => {
    setIsSearching(true);
    setSearchStep(1);
    fetchSpecialties();
  }, [fetchSpecialties]);

  const cancelSearch = useCallback(() => {
    setIsSearching(false);
    setSearchStep(1);
    setSelectedSpecialty('');
    setSelectedDoctor('');
    setAvailableSlots([]);
  }, []);

  // Fonctions de validation du profil
  const validateField = useCallback((name, value) => {
    let isValid = true;
    
    switch(name) {
      case 'email':
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        isValid = emailRegex.test(value);
        break;
      case 'phone':
        const phoneRegex = /^[0-9+\s()-]+$/;
        isValid = value === '' || phoneRegex.test(value);
        break;
      case 'weight':
        isValid = value === '' || (parseFloat(value) > 0 && parseFloat(value) < 500);
        break;
      case 'firstname':
      case 'lastname':
        isValid = value.trim() !== '';
        break;
      default:
        isValid = true;
    }
    
    setValidation(prev => ({ ...prev, [name]: isValid }));
    return isValid;
  }, []);

  const handleProfileChange = useCallback((e) => {
    const { name, value } = e.target;
    setProfileData(prev => ({ ...prev, [name]: value }));
    validateField(name, value);
  }, [validateField]);

  const handleProfileUpdate = useCallback(async (e) => {
    e.preventDefault();
    
    if (!validation.firstname || !validation.lastname || !validation.email || !validation.phone || !validation.weight) {
      setProfileMessage('Veuillez corriger les erreurs dans le formulaire.');
      return;
    }

    setIsProfileSaving(true);
    setProfileMessage('');

    try {
      const dataToSend = {
        ...profileData,
        weight: profileData.weight === '' ? null : parseFloat(profileData.weight),
        dateOfBirth: profileData.dateOfBirth === '' ? null : profileData.dateOfBirth,
        bloodType: profileData.bloodType === '' ? null : profileData.bloodType,
      };
      
      const res = await api.put('/users/profile', dataToSend);
      
      if (isMountedRef.current) {
        setUser(res.data.user);
        setProfileMessage('Profil mis à jour avec succès ! ✅');
        
        setTimeout(() => {
          if (isMountedRef.current) {
            setProfileMessage('');
          }
        }, 3000);
      }
    } catch (err) {
      console.error('Erreur lors de la mise à jour du profil:', err);
      if (isMountedRef.current) {
        if (err.response && err.response.data && err.response.data.msg) {
          setProfileMessage(`Erreur: ${err.response.data.msg}`);
        } else {
          setProfileMessage('Erreur lors de la mise à jour du profil. Veuillez réessayer.');
        }
      }
    } finally {
      if (isMountedRef.current) {
        setIsProfileSaving(false);
      }
    }
  }, [profileData, validation]);

  const handleLogout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('userType');
    localStorage.removeItem('patientActiveTab');
    navigate('/');
  }, [navigate]);

  // Fonctions utilitaires memoïsées
  const formatDate = useCallback((dateString) => {
    return new Date(dateString).toLocaleDateString('fr-FR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }, []);

  const getDoctorName = useCallback((doctorId) => {
    const doctor = doctors.find(d => d._id === doctorId);
    return doctor ? `Dr. ${doctor.firstname} ${doctor.lastname}` : 'Médecin';
  }, [doctors]);

  const canCancelAppointment = useCallback((appointmentDate) => {
    const now = new Date();
    const appointmentTime = new Date(appointmentDate);
    const timeDiff = appointmentTime - now;
    const hoursDiff = timeDiff / (1000 * 60 * 60);
    return hoursDiff >= 24;
  }, []);

  // Statistiques memoïsées des rendez-vous
  const appointmentStats = useMemo(() => {
    const futureAppointments = appointments
      .filter(apt => new Date(apt.date) > new Date())
      .sort((a, b) => new Date(a.date) - new Date(b.date));
      
    const pastAppointments = appointments
      .filter(apt => new Date(apt.date) <= new Date())
      .sort((a, b) => new Date(b.date) - new Date(a.date));

    const nextAppointment = futureAppointments.length > 0 ? futureAppointments[0] : null;

    return { futureAppointments, pastAppointments, nextAppointment };
  }, [appointments]);

  // Filtrage intelligent des onglets selon le breakpoint
  const getVisibleTabs = useCallback(() => {
    const visibleTabs = [];
    const hiddenTabs = [];
    
    Object.entries(MENU_CONFIG).forEach(([key, config]) => {
      let shouldShow = true;
      
      if (breakpoint === 'sm') {
        // Mobile : seulement les onglets essentiels
        shouldShow = ['dashboard', 'search', 'profile-card', 'messaging', 'teleconsultation'].includes(key);
      } else if (breakpoint === 'md') {
        // Tablette : jusqu'à 8 onglets
        shouldShow = config.mobileBreakpoint !== 'lg';
      }
      
      // Toujours afficher l'onglet actif
      if (key === activeTab) shouldShow = true;
      
      if (shouldShow) {
        visibleTabs.push({ key, ...config });
      } else {
        hiddenTabs.push({ key, ...config });
      }
    });
    
    // Trier par priorité
    visibleTabs.sort((a, b) => a.priority - b.priority);
    hiddenTabs.sort((a, b) => a.priority - b.priority);
    
    return { visibleTabs, hiddenTabs };
  }, [breakpoint, activeTab]);

  // Handlers pour la conférence
  const handleEnterConferenceRoom = useCallback(() => {
    setIsInConferenceRoom(true);
  }, []);

  const handleLeaveConferenceRoom = useCallback(() => {
    setIsInConferenceRoom(false);
  }, []);

  // Composant de navigation responsive
  const renderSmartNavigation = useCallback(() => {
    const { visibleTabs, hiddenTabs } = getVisibleTabs();
    
    // Version mobile avec menu hamburger
    if (breakpoint === 'sm') {
      return (
        <div className="mobile-nav">
          <button 
            className="mobile-menu-btn"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            <i className="fas fa-bars"></i>
          </button>
          
          <div className="mobile-nav-center">
            <span className="mobile-tab-label">
              <i className={`fas ${MENU_CONFIG[activeTab]?.icon || 'fa-home'}`}></i>
              <span>{MENU_CONFIG[activeTab]?.label || 'Accueil'}</span>
            </span>
          </div>
          
          {isMobileMenuOpen && (
            <div className="mobile-menu-dropdown" ref={mobileMenuRef}>
              {visibleTabs.map(tab => (
                <button
                  key={tab.key}
                  className={`mobile-menu-item ${activeTab === tab.key ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTab(tab.key);
                    setIsMobileMenuOpen(false);
                  }}
                >
                  <i className={`fas ${tab.icon}`}></i>
                  <span>{tab.label}</span>
                  {tab.badge && hasUnreadMessages && (
                    <span className="notification-dot"></span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      );
    }
    
    // Version desktop/tablette avec navigation horizontale
    return (
      <div className="tab-navigation">
        {visibleTabs.map(tab => (
          <button
            key={tab.key}
            className={`tab-button ${activeTab === tab.key ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
          >
            <i className={`fas ${tab.icon}`}></i>
            {(breakpoint !== 'md' || tab.mobileBreakpoint === 'always') && (
              <span className="tab-label">{tab.label}</span>
            )}
            {tab.badge && hasUnreadMessages && (
              <span className="notification-badge">●</span>
            )}
          </button>
        ))}
        
        {/* Menu "Plus" pour les onglets cachés */}
        {hiddenTabs.length > 0 && (
          <div className="more-menu-container" ref={moreMenuRef}>
            <button 
              className={`tab-button ${showMoreMenu ? 'active' : ''}`}
              onClick={() => setShowMoreMenu(!showMoreMenu)}
            >
              <i className="fas fa-ellipsis-h"></i>
              {breakpoint !== 'md' && <span className="tab-label">Plus</span>}
            </button>
            
            {showMoreMenu && (
              <div className="more-menu-dropdown">
                {hiddenTabs.map(tab => (
                  <button
                    key={tab.key}
                    onClick={() => {
                      setActiveTab(tab.key);
                      setShowMoreMenu(false);
                    }}
                    className="more-menu-item"
                  >
                    <i className={`fas ${tab.icon}`}></i>
                    <span>{tab.label}</span>
                    {tab.badge && hasUnreadMessages && (
                      <span className="notification-dot"></span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }, [breakpoint, activeTab, hasUnreadMessages, showMoreMenu, getVisibleTabs]);

  // Actions rapides contextuelles
  const renderQuickActions = useCallback(() => {
    const quickActions = {
      dashboard: [
        { icon: 'fa-calendar-plus', label: 'Prendre RDV', action: () => setActiveTab('search') },
        { icon: 'fa-comment-medical', label: 'Message', action: () => setActiveTab('messaging') },
        { icon: 'fa-video', label: 'Appel', action: () => setActiveTab('teleconsultation') }
      ],
      'profile-card': [
        { icon: 'fa-edit', label: 'Modifier', action: () => setActiveTab('profile') },
        { icon: 'fa-upload', label: 'Ajouter doc', action: () => setActiveTab('documents') }
      ],
      'medical-record': [
        { icon: 'fa-download', label: 'Exporter', action: () => console.log('Export') },
        { icon: 'fa-share', label: 'Partager', action: () => console.log('Share') }
      ]
    };
    
    const actions = quickActions[activeTab] || [];
    if (actions.length === 0 || breakpoint === 'sm') return null;
    
    return (
      <div className="quick-actions">
        {actions.map((action, idx) => (
          <button key={idx} onClick={action.action} className="quick-action-btn">
            <i className={`fas ${action.icon}`}></i>
            <span>{action.label}</span>
          </button>
        ))}
      </div>
    );
  }, [activeTab, breakpoint]);

  // Rendu de la fiche patient
  const renderPatientCardTab = useCallback(() => (
    <div className="tab-content patient-card">
      <h3 className="tab-title">
        <i className="fas fa-file-alt"></i> Ma Fiche Patient
      </h3>
      
      <div className="card-section">
        <h4 className="section-title">
          <i className="fas fa-id-card"></i> Informations Personnelles
        </h4>
        <div className="info-grid">
          <div className="info-item">
            <span className="info-label">Prénom & Nom:</span>
            <span className="info-value">{user?.firstname} {user?.lastname}</span>
          </div>
          <div className="info-item">
            <span className="info-label">Date de naissance:</span>
            <span className="info-value">
              {user?.dateOfBirth ? new Date(user.dateOfBirth).toLocaleDateString('fr-FR') : 'Non spécifiée'}
            </span>
          </div>
          <div className="info-item">
            <span className="info-label">Email:</span>
            <span className="info-value">{user?.email}</span>
          </div>
          <div className="info-item">
            <span className="info-label">Téléphone:</span>
            <span className="info-value">{user?.phone || 'Non spécifié'}</span>
          </div>
          <div className="info-item info-full">
            <span className="info-label">Adresse:</span>
            <span className="info-value">{user?.address || 'Non spécifiée'}</span>
          </div>
        </div>
      </div>
      
      <div className="card-section">
        <h4 className="section-title">
          <i className="fas fa-notes-medical"></i> Dossier Médical
        </h4>
        <div className="info-grid-medical">
          <div className="info-item">
            <span className="info-label">Groupe sanguin:</span>
            <span className="info-value medical-highlight">{user?.bloodType || 'Inconnu'}</span>
          </div>
          <div className="info-item">
            <span className="info-label">Poids:</span>
            <span className="info-value medical-highlight">{user?.weight ? `${user.weight} kg` : 'Non spécifié'}</span>
          </div>
        </div>
        
        <div className="info-item info-full">
          <span className="info-label">Antécédents / Notes:</span>
          <div className="info-textarea">
            {user?.medicalHistoryNotes || "Aucune note d'antécédents médicaux enregistrée."}
          </div>
        </div>
      </div>

      <div className="edit-profile-btn-container">
        <button onClick={() => setActiveTab('profile')} className="edit-profile-btn">
          <i className="fas fa-edit"></i> Modifier les informations
        </button>
      </div>
    </div>
  ), [user]);

  // Rendu du formulaire de profil
  const renderProfileTab = useCallback(() => (
    <div className="tab-content">
      <h3 className="tab-title">
        <i className="fas fa-user-edit"></i> Modifier mon Profil Patient
      </h3>
      
      {profileMessage && (
        <div className={`profile-message ${profileMessage.includes('succès') ? 'success' : 'error'}`}>
          {profileMessage}
        </div>
      )}

      <form onSubmit={handleProfileUpdate}>
        <div className="form-section">
          <h4 className="section-title">
            <i className="fas fa-id-card"></i> Informations de base
          </h4>
          
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="firstname">Prénom <span className="required">*</span></label>
              <input
                type="text"
                id="firstname"
                name="firstname"
                value={profileData.firstname}
                onChange={handleProfileChange}
                required
                className={!validation.firstname ? 'error' : ''}
              />
              {!validation.firstname && <p className="error-message">Le prénom est requis.</p>}
            </div>

            <div className="form-group">
              <label htmlFor="lastname">Nom <span className="required">*</span></label>
              <input
                type="text"
                id="lastname"
                name="lastname"
                value={profileData.lastname}
                onChange={handleProfileChange}
                required
                className={!validation.lastname ? 'error' : ''}
              />
              {!validation.lastname && <p className="error-message">Le nom est requis.</p>}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="email">Email <span className="required">*</span></label>
            <input
              type="email"
              id="email"
              name="email"
              value={profileData.email}
              onChange={handleProfileChange}
              required
              className={!validation.email ? 'error' : ''}
            />
            {!validation.email && <p className="error-message">Veuillez entrer une adresse email valide.</p>}
          </div>
        </div>

        <div className="form-section">
          <h4 className="section-title">
            <i className="fas fa-address-book"></i> Coordonnées
          </h4>
          
          <div className="form-group">
            <label htmlFor="phone">Téléphone</label>
            <input
              type="tel"
              id="phone"
              name="phone"
              value={profileData.phone}
              onChange={handleProfileChange}
              placeholder="+221 77 123 45 67"
              className={!validation.phone ? 'error' : ''}
            />
            {!validation.phone && <p className="error-message">Format de téléphone invalide.</p>}
          </div>

          <div className="form-group">
            <label htmlFor="address">Adresse</label>
            <textarea
              id="address"
              name="address"
              value={profileData.address}
              onChange={handleProfileChange}
              rows="2"
              placeholder="Votre adresse complète"
            />
          </div>
        </div>

        <div className="form-section">
          <h4 className="section-title">
            <i className="fas fa-heartbeat"></i> Informations médicales
          </h4>
          
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="dateOfBirth">Date de naissance</label>
              <input
                type="date"
                id="dateOfBirth"
                name="dateOfBirth"
                value={profileData.dateOfBirth}
                onChange={handleProfileChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="weight">Poids (kg)</label>
              <input
                type="number"
                id="weight"
                name="weight"
                value={profileData.weight}
                onChange={handleProfileChange}
                min="1"
                max="500"
                step="0.1"
                placeholder="70"
                className={!validation.weight ? 'error' : ''}
              />
              {!validation.weight && <p className="error-message">Poids invalide (1-500 kg).</p>}
            </div>

            <div className="form-group">
              <label htmlFor="bloodType">Groupe sanguin</label>
              <select
                id="bloodType"
                name="bloodType"
                value={profileData.bloodType}
                onChange={handleProfileChange}
              >
                <option value="">Sélectionner</option>
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
                <option value="Inconnu">Inconnu</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="medicalHistoryNotes">Antécédents médicaux / Notes pour les médecins</label>
            <textarea
              id="medicalHistoryNotes"
              name="medicalHistoryNotes"
              value={profileData.medicalHistoryNotes}
              onChange={handleProfileChange}
              rows="4"
              placeholder="Allergies, maladies chroniques, traitements en cours, etc."
            />
            <p className="help-text">
              <i className="fas fa-info-circle"></i> Ces informations sont confidentielles et accessibles uniquement à vos médecins.
            </p>
          </div>
        </div>

        <button 
          type="submit" 
          disabled={!validation.firstname || !validation.lastname || !validation.email || !validation.phone || !validation.weight || isProfileSaving}
          className="submit-btn"
        >
          {isProfileSaving ? (
            <>
              <i className="fas fa-spinner fa-spin"></i> Enregistrement...
            </>
          ) : (
            <>
              <i className="fas fa-save"></i> Enregistrer les modifications
            </>
          )}
        </button>
      </form>
    </div>
  ), [profileData, validation, profileMessage, handleProfileChange, handleProfileUpdate, isProfileSaving]);

  // Rendu des rendez-vous
  const renderAppointmentList = useCallback((appointmentsList, title) => (
    <>
      <h3 className="appointments-title">{title} ({appointmentsList.length})</h3>
      <div className="appointments-list">
        {appointmentsList.length === 0 ? (
          <p className="empty-state">{title.includes("passés") ? "Aucun rendez-vous passé." : "Aucun rendez-vous à venir."}</p>
        ) : (
          appointmentsList.map(appointment => {
            const appointmentDate = new Date(appointment.date);
            const isFuture = appointmentDate > new Date();
            const canCancel = isFuture && canCancelAppointment(appointment.date);
            const doctorFullName = appointment.doctor ? `Dr. ${appointment.doctor.firstname} ${appointment.doctor.lastname}` : 'Médecin Inconnu';
            
            return (
              <div key={appointment._id} className="appointment-card">
                <div className="appointment-info">
                  <h4>Consultation avec {doctorFullName}</h4>
                  <p><i className="fas fa-calendar-alt"></i> {formatDate(appointment.date)}</p>
                </div>
                
                {isFuture && (
                  <div className="action-buttons">
                    <span className={`cancel-status ${canCancel ? 'cancellable' : 'non-cancellable'}`}>
                      {canCancel ? 'Annulable' : 'Non annulable (moins de 24h)'}
                    </span>
                    <button 
                      className="cancel-btn" 
                      onClick={() => openCancelModal(appointment)}
                      disabled={!canCancel}
                    >
                      <i className="fas fa-times"></i> Annuler
                    </button>
                  </div>
                )}
                {!isFuture && (
                  <span className="completed-badge">Terminé</span>
                )}
              </div>
            );
          })
        )}
      </div>
    </>
  ), [formatDate, canCancelAppointment, openCancelModal]);

  // Rendu du tableau de bord
  const renderDashboardTab = useCallback(() => {
    const { futureAppointments, pastAppointments, nextAppointment } = appointmentStats;

    return (
      <>
        <div className="welcome-section">
          <h2>Bienvenue, {user?.firstname} {user?.lastname} !</h2>
          <p>Gérez vos rendez-vous, vos documents et votre profil patient facilement.</p>
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon"><i className="fas fa-calendar-check"></i></div>
            <div>
              <p className="stat-label">Rendez-vous à venir</p>
              <h3 className="stat-value">{futureAppointments.length}</h3>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon"><i className="fas fa-history"></i></div>
            <div>
              <p className="stat-label">Rendez-vous terminés</p>
              <h3 className="stat-value">{pastAppointments.length}</h3>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon"><i className="fas fa-user-md"></i></div>
            <div>
              <p className="stat-label">Prochain rendez-vous</p>
              <h3 className="stat-value">
                {nextAppointment ? formatDate(nextAppointment.date).split(' à ')[0] : 'Aucun'}
              </h3>
            </div>
          </div>
          <div className="stat-card clickable" onClick={() => setActiveTab('documents')}>
            <div className="stat-icon"><i className="fas fa-folder-open"></i></div>
            <div>
              <p className="stat-label">Documents</p>
              <h3 className="stat-value"><i className="fas fa-external-link-alt"></i> Voir</h3>
            </div>
          </div>
        </div>

        {nextAppointment && (
          <div className="next-appointment">
            <h3>Prochain Rendez-vous</h3>
            <div className="appointment-card highlighted">
              <div className="appointment-info">
                <h4>Consultation avec Dr. {nextAppointment.doctor?.firstname} {nextAppointment.doctor?.lastname}</h4>
                <p><i className="fas fa-calendar-day"></i> {formatDate(nextAppointment.date)}</p>
              </div>
            </div>
          </div>
        )}
        
        <div className="tab-content">
          {renderAppointmentList(futureAppointments, "Vos prochains rendez-vous")}
        </div>
      </>
    );
  }, [user, appointmentStats, formatDate, renderAppointmentList]);

  // Rendu de l'onglet de recherche
  const renderSearchAppointmentTab = useCallback(() => (
    <div className="search-container">
      <h3 className="tab-title">
        <i className="fas fa-search"></i> Trouver un Rendez-vous
      </h3>
      
      <div className="search-actions">
        {!isSearching && (
          <button onClick={startNewAppointmentSearch} className="btn-primary">
            <i className="fas fa-plus-circle"></i> Commencer une nouvelle recherche
          </button>
        )}
        {isSearching && (
          <button onClick={cancelSearch} className="btn-secondary">
            <i className="fas fa-undo"></i> Annuler la recherche
          </button>
        )}
      </div>

      {isSearching && (
        <>
          <div className="search-steps">
            <div className={`step ${searchStep >= 1 ? 'active' : ''}`}>
              <div className="step-number">1</div>
              <div className="step-label">Spécialité</div>
            </div>
            <div className={`step ${searchStep >= 2 ? 'active' : ''}`}>
              <div className="step-number">2</div>
              <div className="step-label">Médecin</div>
            </div>
            <div className={`step ${searchStep >= 3 ? 'active' : ''}`}>
              <div className="step-number">3</div>
              <div className="step-label">Créneau</div>
            </div>
          </div>

          {searchStep === 1 && (
            <div className="search-step-content">
              <h4>Sélectionnez une Spécialité:</h4>
              <div className="specialty-grid">
                {specialties.map(specialty => (
                  <button key={specialty} onClick={() => handleSpecialtySelect(specialty)} className="specialty-card">
                    {specialty}
                  </button>
                ))}
              </div>
            </div>
          )}

          {searchStep === 2 && (
            <div className="search-step-content">
              <button onClick={() => setSearchStep(1)} className="back-btn">← Changer de Spécialité</button>
              <h4>Médecins en {selectedSpecialty}:</h4>
              {isSearchLoading ? (
                <div className="loading-spinner"><i className="fas fa-spinner fa-spin"></i><p>Chargement des médecins...</p></div>
              ) : (
                <div className="doctors-grid">
                  {doctors.map(doctor => (
                    <button key={doctor._id} onClick={() => handleDoctorSelect(doctor._id)} className="doctor-card">
                      Dr. {doctor.firstname} {doctor.lastname}
                    </button>
                  ))}
                  {doctors.length === 0 && <p className="error-message">Aucun médecin trouvé pour cette spécialité.</p>}
                </div>
              )}
            </div>
          )}

          {searchStep === 3 && (
            <div className="search-step-content">
              <button onClick={() => setSearchStep(2)} className="back-btn">← Changer de Médecin</button>
              <h4>Créneaux disponibles avec {getDoctorName(selectedDoctor)}:</h4>
              {isSearchLoading ? (
                <div className="loading-spinner"><i className="fas fa-spinner fa-spin"></i><p>Chargement des créneaux...</p></div>
              ) : (
                <div className="slots-grid">
                  {availableSlots.length > 0 ? (
                    availableSlots.map(slot => (
                      <button key={slot._id} onClick={() => handleReserveAppointment(slot._id)} className="slot-button">
                        {formatDate(slot.date)}
                      </button>
                    ))
                  ) : (
                    <p className="error-message">Aucun créneau disponible pour ce médecin.</p>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  ), [isSearching, searchStep, specialties, doctors, availableSlots, selectedSpecialty, selectedDoctor, isSearchLoading, startNewAppointmentSearch, cancelSearch, handleSpecialtySelect, handleDoctorSelect, handleReserveAppointment, getDoctorName, formatDate]);

  // Rendu des onglets standards
  const renderMessagingTab = useCallback(() => (
    <div className={`messaging-fullscreen-wrapper${chatFullscreen ? ' active' : ''}`}>
      <PatientMessaging onChatOpen={(isOpen) => setChatFullscreen(isOpen)} />
    </div>
  ), [chatFullscreen]);

  const renderTeleconsultationTab = useCallback(() => {
    return <PatientCalling setActiveTab={setActiveTab} onCallStatusChange={handleCallStatusChange} />;
  }, [setActiveTab, handleCallStatusChange]);

  const renderConferenceTab = useCallback(() => (
    <div className="conference-wrapper">
      <CommunicationRoom 
        user={user} 
        onEnterRoom={handleEnterConferenceRoom}
        onLeaveRoom={handleLeaveConferenceRoom}
      />
    </div>
  ), [user, handleEnterConferenceRoom, handleLeaveConferenceRoom]);

  const renderPrescriptionsTab = useCallback(() => (
    <div className="tab-content">
      <PatientPrescriptions />
    </div>
  ), []);

  const renderDocumentsTab = useCallback(() => (
    <div className="tab-content">
      <PatientDocuments />
    </div>
  ), []);

  const renderMedicalRecordTab = useCallback(() => (
    <div className="tab-content">
      <PatientMedicalDossier user={user} />
    </div>
  ), [user]);

  // Sélection du contenu à afficher
  const renderTabContent = useCallback(() => {
    switch (activeTab) {
      case 'dashboard': return renderDashboardTab();
      case 'search': return renderSearchAppointmentTab();
      case 'profile-card': return renderPatientCardTab();
      case 'profile': return renderProfileTab();
      case 'messaging': return renderMessagingTab();
      case 'teleconsultation': return renderTeleconsultationTab();
      case 'conference': return renderConferenceTab();
      case 'prescriptions': return renderPrescriptionsTab();
      case 'documents': return renderDocumentsTab();
      case 'medical-record': return renderMedicalRecordTab();
      default: return renderDashboardTab();
    }
  }, [activeTab, renderDashboardTab, renderSearchAppointmentTab, renderPatientCardTab, renderProfileTab, renderMessagingTab, renderTeleconsultationTab, renderConferenceTab, renderPrescriptionsTab, renderDocumentsTab, renderMedicalRecordTab]);

  // Rendu de chargement
  if (isLoading) {
    return (
      <div className="loading-screen">
        <div className="spinner"></div>
        <p>Chargement de votre tableau de bord...</p>
      </div>
    );
  }

  // Rendu principal
  return (
    <>
      <style>{`
        @import url('https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css');
        
        /* Variables et reset */
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        
        body {
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          background: #F9FAFB;
        }
        
        /* Animations */
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(1.1); }
        }
        
        @keyframes slideDown {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        /* Layout principal */
        .dashboard-container {
          min-height: 100vh;
          background: linear-gradient(135deg, #F9FAFB 0%, #F3F4F6 100%);
        }
        
        /* Header */
        .dashboard-header {
          background: linear-gradient(135deg, #3B82F6 0%, #2563EB 100%);
          color: white;
          padding: 1rem 0;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
          position: sticky;
          top: 0;
          z-index: 100;
        }
        
        .header-content {
          max-width: 1200px;
          margin: 0 auto;
          padding: 0 1rem;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        
        .logo {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 1.25rem;
          font-weight: 700;
        }
        
        .logo i {
          font-size: 1.5rem;
        }
        
        .user-menu {
          display: flex;
          align-items: center;
          gap: 1rem;
        }
        
        .avatar {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.2);
          backdrop-filter: blur(10px);
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
          font-size: 1rem;
          cursor: pointer;
          transition: all 0.3s ease;
        }
        
        .avatar:hover {
          background: rgba(255, 255, 255, 0.3);
          transform: scale(1.05);
        }
        
        .logout-btn {
          background: rgba(255, 255, 255, 0.15);
          border: 1px solid rgba(255, 255, 255, 0.3);
          color: white;
          padding: 0.5rem 1rem;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.3s ease;
          font-weight: 500;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }
        
        .logout-btn:hover {
          background: rgba(255, 255, 255, 0.25);
          transform: translateY(-1px);
        }
        
        /* Navigation principale */
        .dashboard-main {
          max-width: 1200px;
          margin: 0 auto;
          padding: 2rem 1rem;
        }
        
        /* Navigation horizontale desktop */
        .tab-navigation {
          display: flex;
          gap: 0.25rem;
          margin-bottom: 2rem;
          background: white;
          padding: 0.5rem;
          border-radius: 12px;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
          overflow-x: auto;
          scrollbar-width: thin;
          position: sticky;
          top: 73px;
          z-index: 99;
        }
        
        .tab-navigation::-webkit-scrollbar {
          height: 4px;
        }
        
        .tab-navigation::-webkit-scrollbar-track {
          background: #F3F4F6;
          border-radius: 10px;
        }
        
        .tab-navigation::-webkit-scrollbar-thumb {
          background: #CBD5E1;
          border-radius: 10px;
        }
        
        .tab-button {
          flex-shrink: 0;
          padding: 0.75rem 1.25rem;
          background: transparent;
          border: none;
          cursor: pointer;
          font-weight: 500;
          color: #6B7280;
          border-radius: 8px;
          transition: all 0.3s ease;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 0.875rem;
        }
        
        .tab-button i {
          font-size: 1rem;
        }
        
        .tab-button:hover {
          background: #F3F4F6;
          color: #374151;
        }
        
        .tab-button.active {
          background: #3B82F6;
          color: white;
          box-shadow: 0 2px 4px rgba(59, 130, 246, 0.3);
        }
        
        /* Menu "Plus" */
        .more-menu-container {
          position: relative;
        }
        
        .more-menu-dropdown {
          position: absolute;
          top: 100%;
          right: 0;
          margin-top: 0.5rem;
          background: white;
          border-radius: 12px;
          box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.02);
          z-index: 1000;
          min-width: 200px;
          overflow: hidden;
          animation: slideDown 0.2s ease;
        }
        
        .more-menu-item {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding: 0.75rem 1rem;
          width: 100%;
          border: none;
          background: white;
          cursor: pointer;
          transition: all 0.2s ease;
          font-size: 0.875rem;
          color: #374151;
        }
        
        .more-menu-item:hover {
          background: #F3F4F6;
        }
        
        .more-menu-item i {
          width: 1.25rem;
          color: #6B7280;
        }
        
        /* Navigation mobile */
        .mobile-nav {
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: white;
          padding: 0.75rem 1rem;
          border-radius: 12px;
          margin-bottom: 1rem;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
          position: relative;
        }
        
        .mobile-menu-btn {
          background: none;
          border: none;
          font-size: 1.5rem;
          color: #3B82F6;
          cursor: pointer;
          padding: 0.5rem;
          border-radius: 8px;
          transition: all 0.2s;
        }
        
        .mobile-menu-btn:active {
          background: #F3F4F6;
        }
        
        .mobile-nav-center {
          flex: 1;
          text-align: center;
        }
        
        .mobile-tab-label {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          font-weight: 600;
          color: #1E293B;
        }
        
        .mobile-menu-dropdown {
          position: absolute;
          top: 100%;
          left: 0;
          right: 0;
          margin-top: 0.5rem;
          background: white;
          border-radius: 12px;
          box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1);
          z-index: 1000;
          max-height: 70vh;
          overflow-y: auto;
          animation: slideDown 0.2s ease;
        }
        
        .mobile-menu-item {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding: 1rem;
          width: 100%;
          border: none;
          background: white;
          cursor: pointer;
          transition: all 0.2s;
          font-size: 1rem;
          border-bottom: 1px solid #F3F4F6;
        }
        
        .mobile-menu-item.active {
          background: #EBF4FF;
          color: #3B82F6;
        }
        
        .mobile-menu-item:active {
          background: #F3F4F6;
        }
        
        /* Badges de notification */
        .notification-badge {
          display: inline-block;
          width: 8px;
          height: 8px;
          background: #EF4444;
          border-radius: 50%;
          margin-left: 4px;
          animation: pulse 2s infinite;
        }
        
        .notification-dot {
          display: inline-block;
          width: 8px;
          height: 8px;
          background: #EF4444;
          border-radius: 50%;
          margin-left: auto;
        }
        
        /* Actions rapides */
        .quick-actions {
          display: flex;
          gap: 0.75rem;
          margin-bottom: 1.5rem;
          flex-wrap: wrap;
        }
        
        .quick-action-btn {
          padding: 0.5rem 1rem;
          border-radius: 20px;
          background: white;
          border: 1px solid #E5E7EB;
          font-size: 0.875rem;
          cursor: pointer;
          transition: all 0.2s;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          color: #374151;
        }
        
        .quick-action-btn:hover {
          background: #F3F4F6;
          transform: translateY(-1px);
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
        }
        
        /* Contenu des onglets */
        .tab-content {
          background: white;
          border-radius: 16px;
          padding: 1.5rem;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
        }
        
        .tab-title {
          color: #3B82F6;
          margin-bottom: 1.5rem;
          border-bottom: 2px solid #EBF4FF;
          padding-bottom: 0.75rem;
          font-size: 1.25rem;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }
        
        /* Section de bienvenue */
        .welcome-section {
          background: linear-gradient(135deg, #EBF4FF 0%, #ECFDF5 100%);
          padding: 2rem;
          border-radius: 16px;
          margin-bottom: 2rem;
          text-align: center;
        }
        
        .welcome-section h2 {
          color: #1E293B;
          margin-bottom: 0.5rem;
          font-size: 1.5rem;
        }
        
        .welcome-section p {
          color: #374151;
        }
        
        /* Grille de statistiques */
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 1rem;
          margin-bottom: 2rem;
        }
        
        .stat-card {
          background: white;
          padding: 1.25rem;
          border-radius: 12px;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
          display: flex;
          align-items: center;
          gap: 1rem;
          transition: all 0.3s ease;
        }
        
        .stat-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
        }
        
        .stat-card.clickable {
          cursor: pointer;
        }
        
        .stat-icon {
          font-size: 2rem;
          color: #3B82F6;
        }
        
        .stat-label {
          color: #6B7280;
          font-size: 0.75rem;
          margin-bottom: 0.25rem;
        }
        
        .stat-value {
          color: #1E293B;
          font-size: 1.5rem;
          font-weight: 700;
        }
        
        /* Cartes de rendez-vous */
        .appointments-title {
          color: #3B82F6;
          margin-bottom: 1rem;
          font-size: 1.125rem;
        }
        
        .appointments-list {
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }
        
        .appointment-card {
          background: white;
          border: 1px solid #E5E7EB;
          border-radius: 12px;
          padding: 1rem;
          display: flex;
          justify-content: space-between;
          align-items: center;
          transition: all 0.3s ease;
        }
        
        .appointment-card:hover {
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
        }
        
        .appointment-card.highlighted {
          border: 2px solid #3B82F6;
          background: #EBF4FF;
        }
        
        .appointment-info h4 {
          color: #1E293B;
          margin-bottom: 0.25rem;
          font-size: 1rem;
        }
        
        .appointment-info p {
          color: #6B7280;
          font-size: 0.875rem;
        }
        
        .appointment-info p i {
          margin-right: 0.4rem;
        }
        
        .action-buttons {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          flex-wrap: wrap;
        }
        
        .cancel-status {
          padding: 0.25rem 0.75rem;
          border-radius: 20px;
          font-size: 0.75rem;
          font-weight: 500;
        }
        
        .cancel-status.cancellable {
          background: #FEF3C7;
          color: #B45309;
        }
        
        .cancel-status.non-cancellable {
          background: #FEE2E2;
          color: #DC2626;
        }
        
        .cancel-btn {
          padding: 0.5rem 1rem;
          border-radius: 8px;
          border: 1px solid #EF4444;
          background: white;
          color: #EF4444;
          cursor: pointer;
          transition: all 0.2s;
          font-size: 0.875rem;
        }
        
        .cancel-btn:hover:not(:disabled) {
          background: #EF4444;
          color: white;
        }
        
        .cancel-btn:disabled {
          border-color: #FCA5A5;
          color: #FCA5A5;
          cursor: not-allowed;
        }
        
        .completed-badge {
          color: #6B7280;
          font-size: 0.875rem;
        }
        
        /* Formulaire de profil */
        .form-section {
          margin-bottom: 2rem;
          padding: 1.5rem;
          background: #F9FAFB;
          border-radius: 12px;
          border: 1px solid #E5E7EB;
        }
        
        .section-title {
          color: #1E293B;
          margin-bottom: 1rem;
          font-size: 1rem;
          font-weight: 600;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          border-bottom: 1px dashed #D1D5DB;
          padding-bottom: 0.5rem;
        }
        
        .section-title i {
          color: #3B82F6;
        }
        
        .form-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
          gap: 1rem;
        }
        
        .form-group {
          margin-bottom: 1rem;
        }
        
        .form-group label {
          display: block;
          margin-bottom: 0.4rem;
          font-weight: 600;
          color: #374151;
          font-size: 0.875rem;
        }
        
        .form-group input,
        .form-group select,
        .form-group textarea {
          width: 100%;
          padding: 0.75rem;
          border-radius: 8px;
          border: 1px solid #D1D5DB;
          font-size: 0.875rem;
          transition: all 0.2s;
        }
        
        .form-group input:focus,
        .form-group select:focus,
        .form-group textarea:focus {
          outline: none;
          border-color: #3B82F6;
          box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
        }
        
        .form-group input.error,
        .form-group select.error,
        .form-group textarea.error {
          border-color: #EF4444;
        }
        
        .required {
          color: #EF4444;
        }
        
        .error-message {
          color: #EF4444;
          font-size: 0.75rem;
          margin-top: 0.25rem;
        }
        
        .help-text {
          font-size: 0.75rem;
          color: #6B7280;
          margin-top: 0.25rem;
        }
        
        .profile-message {
          padding: 0.75rem;
          border-radius: 8px;
          margin-bottom: 1rem;
          font-weight: 500;
        }
        
        .profile-message.success {
          background: #ECFDF5;
          color: #065F46;
          border: 1px solid #A7F3D0;
        }
        
        .profile-message.error {
          background: #FEF2F2;
          color: #EF4444;
          border: 1px solid #FECACA;
        }
        
        .submit-btn {
          width: 100%;
          padding: 1rem;
          border-radius: 8px;
          border: none;
          background: #3B82F6;
          color: white;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s;
          font-size: 1rem;
        }
        
        .submit-btn:hover:not(:disabled) {
          background: #2563EB;
          transform: translateY(-1px);
        }
        
        .submit-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        
        /* Fiche patient */
        .patient-card {
          max-width: 800px;
          margin: 0 auto;
        }
        
        .info-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 1rem;
        }
        
        .info-grid-medical {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
          gap: 1rem;
        }
        
        .info-item {
          display: flex;
          flex-direction: column;
        }
        
        .info-full {
          grid-column: 1 / -1;
        }
        
        .info-label {
          font-weight: 600;
          color: #6B7280;
          font-size: 0.75rem;
          margin-bottom: 0.25rem;
        }
        
        .info-value {
          color: #1F2937;
          font-weight: 500;
          padding: 0.5rem 0;
          border-bottom: 1px dotted #E5E7EB;
        }
        
        .medical-highlight {
          color: #DC2626;
          font-weight: 700;
        }
        
        .info-textarea {
          background: white;
          border: 1px solid #D1D5DB;
          border-radius: 4px;
          padding: 1rem;
          color: #1F2937;
          min-height: 80px;
          white-space: pre-wrap;
        }
        
        .edit-profile-btn-container {
          text-align: center;
          margin-top: 2rem;
        }
        
        .edit-profile-btn {
          padding: 0.75rem 1.5rem;
          border-radius: 8px;
          border: none;
          background: #F59E0B;
          color: white;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s;
        }
        
        .edit-profile-btn:hover {
          background: #D97706;
          transform: translateY(-1px);
        }
        
        /* Recherche de rendez-vous */
        .search-container {
          background: white;
          border-radius: 16px;
          padding: 1.5rem;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
        }
        
        .search-actions {
          margin-bottom: 1.5rem;
        }
        
        .btn-primary {
          padding: 0.75rem 1.5rem;
          border-radius: 8px;
          border: none;
          background: #10B981;
          color: white;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s;
        }
        
        .btn-primary:hover {
          background: #059669;
          transform: translateY(-1px);
        }
        
        .btn-secondary {
          padding: 0.75rem 1.5rem;
          border-radius: 8px;
          border: 1px solid #D1D5DB;
          background: white;
          color: #6B7280;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s;
        }
        
        .btn-secondary:hover {
          background: #F3F4F6;
        }
        
        .search-steps {
          display: flex;
          justify-content: space-between;
          margin-bottom: 2rem;
          position: relative;
          padding: 0 1rem;
        }
        
        .search-steps::before {
          content: '';
          position: absolute;
          top: 20px;
          left: 1rem;
          right: 1rem;
          height: 2px;
          background: #E5E7EB;
          z-index: 1;
        }
        
        .step {
          display: flex;
          flex-direction: column;
          align-items: center;
          position: relative;
          z-index: 2;
          background: white;
          padding: 0 0.5rem;
        }
        
        .step-number {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: #E5E7EB;
          color: #6B7280;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
          margin-bottom: 0.5rem;
        }
        
        .step.active .step-number {
          background: #3B82F6;
          color: white;
        }
        
        .step-label {
          font-size: 0.75rem;
          color: #6B7280;
        }
        
        .step.active .step-label {
          color: #3B82F6;
          font-weight: 600;
        }
        
        .search-step-content {
          margin-top: 2rem;
        }
        
        .back-btn {
          margin-bottom: 1rem;
          padding: 0.5rem 1rem;
          border-radius: 8px;
          border: 1px solid #D1D5DB;
          background: #F3F4F6;
          color: #4B5563;
          cursor: pointer;
          font-size: 0.875rem;
        }
        
        .specialty-grid,
        .doctors-grid,
        .slots-grid {
          display: grid;
          gap: 1rem;
          margin-top: 1rem;
          grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
        }
        
        .specialty-card,
        .doctor-card {
          padding: 1rem;
          border-radius: 12px;
          border: 1px solid #E5E7EB;
          background: #F9FAFB;
          color: #1E293B;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s;
          text-align: center;
        }
        
        .specialty-card:hover,
        .doctor-card:hover {
          border-color: #3B82F6;
          background: #EBF4FF;
          color: #3B82F6;
          transform: translateY(-2px);
        }
        
        .slot-button {
          padding: 1rem;
          border-radius: 8px;
          border: 1px solid #3B82F6;
          background: #EBF4FF;
          color: #1E3A8A;
          font-weight: 600;
          cursor: pointer;
          text-align: center;
          transition: all 0.2s;
        }
        
        .slot-button:hover {
          background: #C3DAFF;
          transform: translateY(-2px);
        }
        
        .loading-spinner {
          text-align: center;
          padding: 2rem;
        }
        
        .loading-spinner i {
          font-size: 2rem;
          color: #3B82F6;
        }
        
        .empty-state {
          color: #6B7280;
          padding: 1rem;
          text-align: center;
        }
        
        /* Messagerie plein écran */
        .messaging-fullscreen-wrapper {
          height: calc(100vh - 180px);
          min-height: 500px;
          border-radius: 12px;
          overflow: hidden;
        }
        
        .messaging-fullscreen-wrapper.active {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          height: 100%;
          width: 100%;
          z-index: 9999;
          border-radius: 0;
        }
        
        /* Conférence */
        .conference-wrapper {
          padding: 0;
          margin: 0;
          border-radius: 0;
          box-shadow: none;
        }
        
        /* États spéciaux (appel actif) */
        .call-active .dashboard-header,
        .call-active .tab-navigation,
        .call-active .quick-actions {
          display: none !important;
        }
        
        .call-active .dashboard-main {
          padding: 0 !important;
          margin: 0 !important;
        }
        
        .conference-active .dashboard-header,
        .conference-active .tab-navigation,
        .conference-active .quick-actions {
          display: none !important;
        }
        
        .conference-active .dashboard-main {
          padding: 0 !important;
          margin: 0 !important;
          height: 100vh !important;
          overflow: hidden !important;
        }
        
        /* Loading screen */
        .loading-screen {
          min-height: 100vh;
          background: #F9FAFB;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
        }
        
        .spinner {
          width: 48px;
          height: 48px;
          border: 3px solid #3B82F6;
          border-top-color: transparent;
          border-radius: 50%;
          animation: spin 1s linear infinite;
          margin-bottom: 1rem;
        }
        
        /* Modal */
        .modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.6);
          display: flex;
          justify-content: center;
          align-items: center;
          z-index: 1000;
        }
        
        .modal-content {
          background: white;
          padding: 1.5rem;
          border-radius: 16px;
          max-width: 450px;
          width: 90%;
          text-align: center;
        }
        
        .modal-actions {
          margin-top: 1.5rem;
          display: flex;
          justify-content: center;
          gap: 1rem;
        }
        
        /* Responsive */
        @media (max-width: 768px) {
          .dashboard-main {
            padding: 1rem;
          }
          
          .tab-content {
            padding: 1rem;
          }
          
          .welcome-section {
            padding: 1.5rem;
          }
          
          .welcome-section h2 {
            font-size: 1.25rem;
          }
          
          .stats-grid {
            grid-template-columns: repeat(2, 1fr);
            gap: 0.75rem;
          }
          
          .stat-card {
            padding: 1rem;
          }
          
          .stat-icon {
            font-size: 1.5rem;
          }
          
          .stat-value {
            font-size: 1.25rem;
          }
          
          .appointment-card {
            flex-direction: column;
            align-items: flex-start;
            gap: 1rem;
          }
          
          .action-buttons {
            width: 100%;
            justify-content: flex-end;
          }
          
          .form-section {
            padding: 1rem;
          }
          
          .specialty-grid,
          .doctors-grid,
          .slots-grid {
            grid-template-columns: 1fr;
          }
          
          .messaging-fullscreen-wrapper {
            height: calc(100vh - 140px);
            min-height: 400px;
          }
        }
        
        @media (max-width: 480px) {
          .stats-grid {
            grid-template-columns: 1fr;
          }
          
          .search-steps {
            padding: 0;
          }
          
          .step-label {
            display: none;
          }
          
          .step-number {
            width: 32px;
            height: 32px;
            font-size: 0.875rem;
          }
        }
      `}</style>
      
      <div className={`dashboard-container${callActive ? ' call-active' : ''}${isConferenceActive ? ' conference-active' : ''}`}>
        <header className="dashboard-header">
          <div className="header-content">
            <div className="logo">
              <i className="fas fa-heartbeat"></i>
              <span>Karangue Santé</span>
            </div>
            <div className="user-menu">
              <div className="avatar">
                {user?.firstname?.[0]}{user?.lastname?.[0]}
              </div>
              <button onClick={handleLogout} className="logout-btn">
                <i className="fas fa-sign-out-alt"></i>
                <span className="logout-text">Déconnexion</span>
              </button>
            </div>
          </div>
        </header>

        <main className="dashboard-main">
          {/* Navigation intelligente */}
          {!isConferenceActive && renderSmartNavigation()}
          
          {/* Actions rapides contextuelles */}
          {!isConferenceActive && renderQuickActions()}
          
          {/* Contenu de l'onglet actif */}
          {renderTabContent()}
        </main>

        {/* Modal de confirmation d'annulation */}
        {cancelModal.isOpen && cancelModal.appointment && (
          <div className="modal-overlay">
            <div className="modal-content">
              <h3 style={{ marginBottom: '1rem', color: '#1E293B' }}>
                Confirmer l'annulation
              </h3>
              <p style={{ color: '#6B7280' }}>
                Êtes-vous sûr de vouloir annuler votre rendez-vous du{' '}
                <strong>{formatDate(cancelModal.appointment?.date)}</strong> avec{' '}
                <strong>Dr. {cancelModal.appointment?.doctor?.firstname} {cancelModal.appointment?.doctor?.lastname}</strong> ?
              </p>
              <p style={{ color: '#EF4444', marginTop: '1rem', fontSize: '0.875rem' }}>
                <i className="fas fa-exclamation-triangle"></i> Cette action est irréversible.
              </p>
              
              <div className="modal-actions">
                <button 
                  className="btn-secondary"
                  onClick={() => setCancelModal({ isOpen: false, appointment: null })}
                >
                  Annuler
                </button>
                <button 
                  className="cancel-btn"
                  onClick={() => handleCancelAppointment(cancelModal.appointment._id)}
                >
                  <i className="fas fa-times"></i> Confirmer l'annulation
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default PatientDashboard;