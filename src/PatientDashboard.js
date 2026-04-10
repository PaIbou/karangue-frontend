// PatientDashboard.js - VERSION PROFESSIONNELLE AVEC SIDEBAR
// TOUTES les fonctionnalités originales sont conservées
import React, { useState, useEffect, useCallback, useMemo } from 'react';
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

const PatientDashboard = () => {
  const navigate = useNavigate();
  
  // État avec persistance dans localStorage pour l'onglet actif
  const [activeTab, setActiveTab] = useState(() => {
    return localStorage.getItem('patientActiveTab') || 'dashboard';
  });
  
  // Nouveaux états pour la sidebar
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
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
  
  // États pour la recherche de rendez-vous
  const [specialties, setSpecialties] = useState([]);
  const [selectedSpecialty, setSelectedSpecialty] = useState('');
  const [doctors, setDoctors] = useState([]);
  const [selectedDoctor, setSelectedDoctor] = useState('');
  const [availableSlots, setAvailableSlots] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchStep, setSearchStep] = useState(1);
  const [isSearchLoading, setIsSearchLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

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
  const isMountedRef = React.useRef(true);

  // Hook pour les sons de notification
  const { playSentSound } = useNotificationSound();

  // Persistance de l'onglet actif
  useEffect(() => {
    localStorage.setItem('patientActiveTab', activeTab);
  }, [activeTab]);

  // Détection de l'état conférence
  useEffect(() => {
    setIsConferenceActive(activeTab === 'conference' && isInConferenceRoom);
  }, [activeTab, isInConferenceRoom]);

  // Gestion du responsive pour la sidebar
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 768) {
        setSidebarCollapsed(true);
      } else {
        setSidebarCollapsed(false);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Vérification du montage du composant
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Chargement initial des données (parallélisé)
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

  // Handlers pour la conférence
  const handleEnterConferenceRoom = useCallback(() => {
    setIsInConferenceRoom(true);
  }, []);

  const handleLeaveConferenceRoom = useCallback(() => {
    setIsInConferenceRoom(false);
  }, []);

  // Menu items pour la sidebar
  const menuItems = [
    { id: 'dashboard', label: 'Tableau de bord', icon: '📊' },
    { id: 'search', label: 'Prendre Rendez-vous', icon: '📅' },
    { id: 'profile-card', label: 'Ma Fiche Patient', icon: '📋' },
    { id: 'medical-record', label: 'Dossier Médical', icon: '🏥' },
    { id: 'profile', label: 'Modifier Profil', icon: '👤' },
    { id: 'messaging', label: 'Messagerie', icon: '💬' },
    { id: 'teleconsultation', label: 'Téléconsultation', icon: '🎥' },
    { id: 'conference', label: 'Conférence', icon: '📹' },
    { id: 'prescriptions', label: 'Ordonnances', icon: '📄' },
    { id: 'documents', label: 'Documents', icon: '📁' },
  ];

  // ========== TOUS LES RENDUS ORIGINAUX SONT CONSERVÉS ==========
  
  // Rendu de la fiche patient (version originale)
  const renderPatientCardTab = useCallback(() => (
    <div className="tab-content patient-card" style={{ maxWidth: '800px', margin: '0 auto' }}>
      <h3 style={{ color: '#3B82F6', marginBottom: '1.5rem', borderBottom: '2px solid #EBF4FF', paddingBottom: '0.5rem' }}>
        <i className="fas fa-file-alt" style={{ marginRight: '0.5rem' }}></i> Ma Fiche Patient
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
      
      <div className="card-section" style={{ marginTop: '2rem' }}>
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
        
        <div className="info-item info-full" style={{ marginTop: '1.5rem' }}>
            <span className="info-label">Antécédents / Notes:</span>
            <div className="info-textarea">
              {user?.medicalHistoryNotes || "Aucune note d'antécédents médicaux enregistrée."}
            </div>
        </div>
      </div>

      <div style={{ textAlign: 'center', marginTop: '2rem' }}>
        <button 
          onClick={() => setActiveTab('profile')}
          style={{ 
            padding: '0.75rem 1.5rem', 
            borderRadius: '8px', 
            border: 'none', 
            backgroundColor: '#F59E0B', 
            color: 'white', 
            fontWeight: '600', 
            cursor: 'pointer',
            transition: 'background-color 0.3s ease',
            fontSize: '1rem'
          }}
        >
          <i className="fas fa-edit" style={{ marginRight: '0.5rem' }}></i> Modifier les informations
        </button>
      </div>

      <style>{`
        .card-section {
          padding: 1.5rem;
          background-color: #F9FAFB;
          border-radius: 8px;
          border: 1px solid #E5E7EB;
          margin-bottom: 1.5rem;
        }
        .section-title {
          color: #1E293B;
          margin-bottom: 1.5rem;
          font-size: 1.1rem;
          font-weight: 600;
          border-bottom: 1px dashed #D1D5DB;
          padding-bottom: 0.5rem;
        }
        .section-title i {
          color: #3B82F6;
          margin-right: 0.5rem;
        }
        .info-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1rem 2rem;
        }
        .info-grid-medical {
          display: grid;
          grid-template-columns: 1fr 1fr;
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
          font-size: 0.875rem;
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
          background-color: white;
          border: 1px solid #D1D5DB;
          border-radius: 4px;
          padding: 1rem;
          color: #1F2937;
          min-height: 80px;
          white-space: pre-wrap;
          font-style: ${!user?.medicalHistoryNotes ? 'italic' : 'normal'};
          color: ${!user?.medicalHistoryNotes ? '#9CA3AF' : '#1F2937'};
        }
      `}</style>
    </div>
  ), [user]);

  // Rendu du formulaire de profil (version originale)
  const renderProfileTab = useCallback(() => (
    <div className="tab-content" style={{ maxWidth: '800px', margin: '0 auto' }}>
      <h3 style={{ color: '#3B82F6', marginBottom: '1.5rem', borderBottom: '2px solid #EBF4FF', paddingBottom: '0.5rem' }}>
        <i className="fas fa-user-edit" style={{ marginRight: '0.5rem' }}></i> Modifier mon Profil Patient
      </h3>
      
      {profileMessage && (
        <div style={{ 
          padding: '0.75rem', 
          borderRadius: '8px', 
          marginBottom: '1rem', 
          backgroundColor: profileMessage.includes('succès') ? '#ECFDF5' : '#FEF2F2', 
          color: profileMessage.includes('succès') ? '#065F46' : '#EF4444', 
          border: `1px solid ${profileMessage.includes('succès') ? '#A7F3D0' : '#FECACA'}`,
          fontWeight: '500'
        }}>
          {profileMessage}
        </div>
      )}

      <form onSubmit={handleProfileUpdate}>
        <div style={{ marginBottom: '2rem', padding: '1.5rem', backgroundColor: '#F9FAFB', borderRadius: '8px' }}>
          <h4 style={{ color: '#1E293B', marginBottom: '1rem', fontSize: '1.1rem', fontWeight: '600' }}>
            <i className="fas fa-id-card" style={{ marginRight: '0.5rem', color: '#3B82F6' }}></i>
            Informations de base
          </h4>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div>
              <label htmlFor="firstname" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600', color: '#374151' }}>
                Prénom <span style={{ color: '#EF4444' }}>*</span>
              </label>
              <input
                type="text"
                id="firstname"
                name="firstname"
                value={profileData.firstname}
                onChange={handleProfileChange}
                required
                style={{ 
                  width: '100%', 
                  padding: '0.75rem', 
                  borderRadius: '8px', 
                  border: `1px solid ${validation.firstname ? '#D1D5DB' : '#EF4444'}`,
                  boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.05)',
                }}
              />
              {!validation.firstname && <p style={{ color: '#EF4444', fontSize: '0.75rem', marginTop: '0.25rem' }}>Le prénom est requis.</p>}
            </div>

            <div>
              <label htmlFor="lastname" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600', color: '#374151' }}>
                Nom <span style={{ color: '#EF4444' }}>*</span>
              </label>
              <input
                type="text"
                id="lastname"
                name="lastname"
                value={profileData.lastname}
                onChange={handleProfileChange}
                required
                style={{ 
                  width: '100%', 
                  padding: '0.75rem', 
                  borderRadius: '8px', 
                  border: `1px solid ${validation.lastname ? '#D1D5DB' : '#EF4444'}`,
                  boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.05)',
                }}
              />
              {!validation.lastname && <p style={{ color: '#EF4444', fontSize: '0.75rem', marginTop: '0.25rem' }}>Le nom est requis.</p>}
            </div>
          </div>

          <div style={{ marginTop: '1rem' }}>
            <label htmlFor="email" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600', color: '#374151' }}>
              Email <span style={{ color: '#EF4444' }}>*</span>
            </label>
            <input
              type="email"
              id="email"
              name="email"
              value={profileData.email}
              onChange={handleProfileChange}
              required
              style={{ 
                width: '100%', 
                padding: '0.75rem', 
                borderRadius: '8px', 
                border: `1px solid ${validation.email ? '#D1D5DB' : '#EF4444'}`,
                boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.05)',
              }}
            />
            {!validation.email && <p style={{ color: '#EF4444', fontSize: '0.75rem', marginTop: '0.25rem' }}>Veuillez entrer une adresse email valide.</p>}
          </div>
        </div>

        <div style={{ marginBottom: '2rem', padding: '1.5rem', backgroundColor: '#F9FAFB', borderRadius: '8px' }}>
          <h4 style={{ color: '#1E293B', marginBottom: '1rem', fontSize: '1.1rem', fontWeight: '600' }}>
            <i className="fas fa-address-book" style={{ marginRight: '0.5rem', color: '#3B82F6' }}></i>
            Coordonnées
          </h4>
          
          <div style={{ marginBottom: '1rem' }}>
            <label htmlFor="phone" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600', color: '#374151' }}>
              Téléphone
            </label>
            <input
              type="tel"
              id="phone"
              name="phone"
              value={profileData.phone}
              onChange={handleProfileChange}
              placeholder="+221 77 123 45 67"
              style={{ 
                width: '100%', 
                padding: '0.75rem', 
                borderRadius: '8px', 
                border: `1px solid ${validation.phone ? '#D1D5DB' : '#EF4444'}`,
                boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.05)',
              }}
            />
            {!validation.phone && <p style={{ color: '#EF4444', fontSize: '0.75rem', marginTop: '0.25rem' }}>Format de téléphone invalide.</p>}
          </div>

          <div>
            <label htmlFor="address" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600', color: '#374151' }}>
              Adresse
            </label>
            <textarea
              id="address"
              name="address"
              value={profileData.address}
              onChange={handleProfileChange}
              rows="2"
              placeholder="Votre adresse complète"
              style={{ 
                width: '100%', 
                padding: '0.75rem', 
                borderRadius: '8px', 
                border: '1px solid #D1D5DB',
                boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.05)',
                fontFamily: 'inherit',
                resize: 'vertical'
              }}
            />
          </div>
        </div>

        <div style={{ marginBottom: '2rem', padding: '1.5rem', backgroundColor: '#F9FAFB', borderRadius: '8px' }}>
          <h4 style={{ color: '#1E293B', marginBottom: '1rem', fontSize: '1.1rem', fontWeight: '600' }}>
            <i className="fas fa-heartbeat" style={{ marginRight: '0.5rem', color: '#3B82F6' }}></i>
            Informations médicales
          </h4>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
            <div>
              <label htmlFor="dateOfBirth" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600', color: '#374151' }}>
                Date de naissance
              </label>
              <input
                type="date"
                id="dateOfBirth"
                name="dateOfBirth"
                value={profileData.dateOfBirth}
                onChange={handleProfileChange}
                style={{ 
                  width: '100%', 
                  padding: '0.75rem', 
                  borderRadius: '8px', 
                  border: '1px solid #D1D5DB',
                  boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.05)',
                }}
              />
            </div>

            <div>
              <label htmlFor="weight" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600', color: '#374151' }}>
                Poids (kg)
              </label>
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
                style={{ 
                  width: '100%', 
                  padding: '0.75rem', 
                  borderRadius: '8px', 
                  border: `1px solid ${validation.weight ? '#D1D5DB' : '#EF4444'}`,
                  boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.05)',
                }}
              />
              {!validation.weight && <p style={{ color: '#EF4444', fontSize: '0.75rem', marginTop: '0.25rem' }}>Poids invalide (1-500 kg).</p>}
            </div>

            <div>
              <label htmlFor="bloodType" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600', color: '#374151' }}>
                Groupe sanguin
              </label>
              <select
                id="bloodType"
                name="bloodType"
                value={profileData.bloodType}
                onChange={handleProfileChange}
                style={{ 
                  width: '100%', 
                  padding: '0.75rem', 
                  borderRadius: '8px', 
                  border: '1px solid #D1D5DB',
                  boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.05)',
                  backgroundColor: 'white'
                }}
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

          <div>
            <label htmlFor="medicalHistoryNotes" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600', color: '#374151' }}>
              Antécédents médicaux / Notes pour les médecins
            </label>
            <textarea
              id="medicalHistoryNotes"
              name="medicalHistoryNotes"
              value={profileData.medicalHistoryNotes}
              onChange={handleProfileChange}
              rows="4"
              placeholder="Allergies, maladies chroniques, traitements en cours, etc."
              style={{ 
                width: '100%', 
                padding: '0.75rem', 
                borderRadius: '8px', 
                border: '1px solid #D1D5DB',
                boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.05)',
                fontFamily: 'inherit',
                resize: 'vertical'
              }}
            />
            <p style={{ fontSize: '0.75rem', color: '#6B7280', marginTop: '0.25rem' }}>
              <i className="fas fa-info-circle"></i> Ces informations sont confidentielles et accessibles uniquement à vos médecins.
            </p>
          </div>
        </div>

        <button 
          type="submit" 
          disabled={!validation.firstname || !validation.lastname || !validation.email || !validation.phone || !validation.weight || isProfileSaving}
          style={{ 
            width: '100%', 
            padding: '1rem', 
            borderRadius: '8px', 
            border: 'none', 
            backgroundColor: '#3B82F6', 
            color: 'white', 
            fontWeight: '600', 
            cursor: 'pointer',
            opacity: (!validation.firstname || !validation.lastname || !validation.email || !validation.phone || !validation.weight || isProfileSaving) ? 0.6 : 1,
            transition: 'all 0.3s ease',
            fontSize: '1rem'
          }}
        >
          {isProfileSaving ? (
            <>
              <i className="fas fa-spinner fa-spin" style={{ marginRight: '0.5rem' }}></i> Enregistrement...
            </>
          ) : (
            <>
              <i className="fas fa-save" style={{ marginRight: '0.5rem' }}></i> Enregistrer les modifications
            </>
          )}
        </button>
      </form>
    </div>
  ), [profileData, validation, profileMessage, handleProfileChange, handleProfileUpdate, isProfileSaving]);

  // Rendu des rendez-vous (version originale)
  const renderAppointmentList = useCallback((appointmentsList, title) => (
    <>
      <h3 style={{ color: '#3B82F6', marginBottom: '1rem' }}>{title} ({appointmentsList.length})</h3>
      <div className="appointments-list">
        {appointmentsList.length === 0 ? (
          <p style={{ color: '#6B7280', padding: '1rem', textAlign: 'center' }}>
            {title.includes("passés") ? "Aucun rendez-vous passé." : "Aucun rendez-vous à venir."}
          </p>
        ) : (
          appointmentsList.map(appointment => {
            const appointmentDate = new Date(appointment.date);
            const isFuture = appointmentDate > new Date();
            const canCancel = isFuture && canCancelAppointment(appointment.date);
            const doctorFullName = appointment.doctor ? `Dr. ${appointment.doctor.firstname} ${appointment.doctor.lastname}` : 'Médecin Inconnu';
            
            return (
              <div key={appointment._id} className="appointment-card">
                <div className="appointment-info">
                  <h4 style={{ color: '#1E293B', fontWeight: '600', marginBottom: '0.25rem' }}>
                    Consultation avec {doctorFullName}
                  </h4>
                  <p style={{ color: '#6B7280', fontSize: '0.875rem' }}>
                    <i className="fas fa-calendar-alt" style={{ marginRight: '0.4rem' }}></i>
                    {formatDate(appointment.date)}
                  </p>
                </div>
                
                {isFuture && (
                  <div className="action-buttons">
                    <span 
                      style={{ 
                        padding: '0.25rem 0.75rem', 
                        borderRadius: '20px', 
                        fontSize: '0.75rem', 
                        fontWeight: '500',
                        backgroundColor: canCancel ? '#FEF3C7' : '#FEE2E2',
                        color: canCancel ? '#B45309' : '#DC2626',
                        marginRight: '0.5rem'
                      }}
                    >
                      {canCancel ? 'Annulable' : 'Non annulable (moins de 24h)'}
                    </span>
                    <button 
                      className="btn-danger-outline" 
                      onClick={() => openCancelModal(appointment)}
                      disabled={!canCancel}
                      style={{ 
                        padding: '0.5rem 1rem', 
                        borderRadius: '8px', 
                        border: `1px solid ${canCancel ? '#EF4444' : '#FCA5A5'}`,
                        backgroundColor: 'white',
                        color: canCancel ? '#EF4444' : '#FCA5A5',
                        cursor: canCancel ? 'pointer' : 'not-allowed',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      <i className="fas fa-times"></i> Annuler
                    </button>
                  </div>
                )}
                {!isFuture && (
                  <span style={{ color: '#6B7280', fontSize: '0.875rem' }}>Terminé</span>
                )}
              </div>
            );
          })
        )}
      </div>
    </>
  ), [formatDate, canCancelAppointment, openCancelModal]);

  // Rendu du tableau de bord (version originale améliorée visuellement)
  const renderDashboardTab = useCallback(() => {
    const { futureAppointments, pastAppointments, nextAppointment } = appointmentStats;

    return (
      <>
        <div className="welcome-section">
          <h2 style={{ color: '#1E293B', marginBottom: '0.5rem' }}>
            Bienvenue, {user?.firstname} {user?.lastname} !
          </h2>
          <p style={{ color: '#374151' }}>
            Gérez vos rendez-vous, vos documents et votre profil patient facilement.
          </p>
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <div style={{ color: '#3B82F6', fontSize: '1.5rem' }}><i className="fas fa-calendar-check"></i></div>
            <div>
              <p style={{ color: '#6B7280', fontSize: '0.875rem', marginBottom: '0.25rem' }}>Rendez-vous à venir</p>
              <h3 style={{ color: '#1E293B' }}>{futureAppointments.length}</h3>
            </div>
          </div>
          <div className="stat-card">
            <div style={{ color: '#10B981', fontSize: '1.5rem' }}><i className="fas fa-history"></i></div>
            <div>
              <p style={{ color: '#6B7280', fontSize: '0.875rem', marginBottom: '0.25rem' }}>Rendez-vous terminés</p>
              <h3 style={{ color: '#1E293B' }}>{pastAppointments.length}</h3>
            </div>
          </div>
          <div className="stat-card">
            <div style={{ color: '#F59E0B', fontSize: '1.5rem' }}><i className="fas fa-user-md"></i></div>
            <div>
              <p style={{ color: '#6B7280', fontSize: '0.875rem', marginBottom: '0.25rem' }}>Prochain rendez-vous</p>
              <h3 style={{ color: '#1E293B' }}>
                {nextAppointment ? formatDate(nextAppointment.date).split(' à ')[0] : 'Aucun'}
              </h3>
            </div>
          </div>
          <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => setActiveTab('documents')}>
            <div style={{ color: '#8B5CF6', fontSize: '1.5rem' }}><i className="fas fa-folder-open"></i></div>
            <div>
              <p style={{ color: '#6B7280', fontSize: '0.875rem', marginBottom: '0.25rem' }}>Documents</p>
              <h3 style={{ color: '#1E293B' }}>
                <i className="fas fa-external-link-alt" style={{ fontSize: '0.8rem', marginRight: '0.25rem' }}></i>
                Voir
              </h3>
            </div>
          </div>
        </div>

        {nextAppointment && (
          <div className="tab-content" style={{ marginBottom: '2rem' }}>
            <h3 style={{ color: '#3B82F6', marginBottom: '1rem' }}>Prochain Rendez-vous</h3>
            <div className="appointment-card" style={{ border: '2px solid #3B82F6', backgroundColor: '#EBF4FF' }}>
              <div className="appointment-info">
                <h4 style={{ color: '#1E293B', fontWeight: '700', marginBottom: '0.5rem' }}>
                  Consultation avec Dr. {nextAppointment.doctor?.firstname} {nextAppointment.doctor?.lastname}
                </h4>
                <p style={{ color: '#3B82F6', fontSize: '1rem', fontWeight: '600' }}>
                  <i className="fas fa-calendar-day" style={{ marginRight: '0.5rem' }}></i>
                  {formatDate(nextAppointment.date)}
                </p>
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

  // Rendu de l'onglet de recherche (version originale)
  const renderSearchAppointmentTab = useCallback(() => (
    <div className="search-container">
      <h3 style={{ color: '#3B82F6', marginBottom: '1.5rem' }}>
        <i className="fas fa-search" style={{ marginRight: '0.5rem' }}></i> Trouver un Rendez-vous
      </h3>
      
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
        {!isSearching && (
          <button 
            onClick={startNewAppointmentSearch}
            style={{ 
              padding: '0.75rem 1.5rem', 
              borderRadius: '8px', 
              border: 'none', 
              backgroundColor: '#10B981', 
              color: 'white', 
              fontWeight: '600', 
              cursor: 'pointer',
              transition: 'background-color 0.3s ease',
            }}
          >
            <i className="fas fa-plus-circle" style={{ marginRight: '0.5rem' }}></i> Commencer une nouvelle recherche
          </button>
        )}
        {isSearching && (
          <button 
            onClick={cancelSearch}
            style={{ 
              padding: '0.75rem 1.5rem', 
              borderRadius: '8px', 
              border: '1px solid #D1D5DB', 
              backgroundColor: 'white', 
              color: '#6B7280', 
              fontWeight: '600', 
              cursor: 'pointer',
              transition: 'background-color 0.3s ease',
            }}
          >
            <i className="fas fa-undo" style={{ marginRight: '0.5rem' }}></i> Annuler la recherche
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
            <div className="tab-content" style={{ marginTop: '2rem' }}>
              <h4 style={{ color: '#1E293B', marginBottom: '1rem' }}>Sélectionnez une Spécialité:</h4>
              <div className="specialty-grid">
                {specialties.map(specialty => (
                  <button 
                    key={specialty} 
                    onClick={() => handleSpecialtySelect(specialty)}
                    className="specialty-card"
                  >
                    {specialty}
                  </button>
                ))}
              </div>
            </div>
          )}

          {searchStep === 2 && (
            <div className="tab-content" style={{ marginTop: '2rem' }}>
              <button 
                onClick={() => setSearchStep(1)} 
                style={{ 
                  marginBottom: '1rem', 
                  padding: '0.5rem 1rem', 
                  borderRadius: '8px', 
                  border: '1px solid #D1D5DB', 
                  backgroundColor: '#F3F4F6', 
                  color: '#4B5563', 
                  cursor: 'pointer', 
                  fontSize: '0.875rem' 
                }}
              >
                ← Changer de Spécialité
              </button>
              <h4 style={{ color: '#1E293B', marginBottom: '1rem' }}>Médecins en {selectedSpecialty}:</h4>
              {isSearchLoading ? (
                <div style={{ textAlign: 'center', padding: '2rem' }}>
                  <i className="fas fa-spinner fa-spin" style={{ fontSize: '2rem', color: '#3B82F6' }}></i>
                  <p style={{ marginTop: '1rem', color: '#6B7280' }}>Chargement des médecins...</p>
                </div>
              ) : (
                <div className="doctors-grid">
                  {doctors.map(doctor => (
                    <button 
                      key={doctor._id} 
                      onClick={() => handleDoctorSelect(doctor._id)}
                      className="doctor-card"
                    >
                      Dr. {doctor.firstname} {doctor.lastname}
                    </button>
                  ))}
                  {doctors.length === 0 && (
                    <p style={{ color: '#EF4444', fontStyle: 'italic' }}>
                      Aucun médecin trouvé pour cette spécialité.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {searchStep === 3 && (
            <div className="tab-content" style={{ marginTop: '2rem' }}>
              <button 
                onClick={() => setSearchStep(2)} 
                style={{ 
                  marginBottom: '1rem', 
                  padding: '0.5rem 1rem', 
                  borderRadius: '8px', 
                  border: '1px solid #D1D5DB', 
                  backgroundColor: '#F3F4F6', 
                  color: '#4B5563', 
                  cursor: 'pointer', 
                  fontSize: '0.875rem' 
                }}
              >
                ← Changer de Médecin
              </button>
              <h4 style={{ color: '#1E293B', marginBottom: '1rem' }}>Créneaux disponibles avec {getDoctorName(selectedDoctor)}:</h4>
              {isSearchLoading ? (
                <div style={{ textAlign: 'center', padding: '2rem' }}>
                  <i className="fas fa-spinner fa-spin" style={{ fontSize: '2rem', color: '#3B82F6' }}></i>
                  <p style={{ marginTop: '1rem', color: '#6B7280' }}>Chargement des créneaux...</p>
                </div>
              ) : (
                <div className="slots-grid">
                  {availableSlots.length > 0 ? (
                    availableSlots.map(slot => (
                      <button 
                        key={slot._id} 
                        onClick={() => handleReserveAppointment(slot._id)}
                        className="slot-button"
                        style={{
                          padding: '1rem',
                          borderRadius: '8px',
                          border: '1px solid #3B82F6',
                          backgroundColor: '#EBF4FF',
                          color: '#1E3A8A',
                          fontWeight: '600',
                          cursor: 'pointer',
                          textAlign: 'center',
                          transition: 'background-color 0.2s ease',
                        }}
                      >
                        {formatDate(slot.date)}
                      </button>
                    ))
                  ) : (
                    <p style={{ color: '#EF4444', fontStyle: 'italic' }}>
                      Aucun créneau disponible pour ce médecin.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  ), [isSearching, searchStep, specialties, doctors, availableSlots, selectedSpecialty, selectedDoctor, isSearchLoading, startNewAppointmentSearch, cancelSearch, handleSpecialtySelect, handleDoctorSelect, handleReserveAppointment, getDoctorName, formatDate]);

  // Rendu de la messagerie (version originale)
  const renderMessagingTab = useCallback(() => (
    <div className={`messaging-fullscreen-wrapper${chatFullscreen ? ' messaging-fullscreen-wrapper--active' : ''}`}>
      <PatientMessaging onChatOpen={(isOpen) => setChatFullscreen(isOpen)} />
    </div>
  ), [chatFullscreen]);

  // Rendu de la téléconsultation (version originale)
  const renderTeleconsultationTab = useCallback(() => {
    return <PatientCalling setActiveTab={setActiveTab} onCallStatusChange={handleCallStatusChange} />;
  }, [setActiveTab, handleCallStatusChange]);

  // Rendu de la conférence (version originale)
  const renderConferenceTab = useCallback(() => (
    <div className="tab-content" style={{ padding: 0, margin: 0, borderRadius: 0, boxShadow: 'none' }}>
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
      case 'dashboard':
        return renderDashboardTab();
      case 'search':
        return renderSearchAppointmentTab();
      case 'profile-card':
        return renderPatientCardTab();
      case 'profile':
        return renderProfileTab();
      case 'messaging':
        return renderMessagingTab();
      case 'teleconsultation':
        return renderTeleconsultationTab();
      case 'conference':
        return renderConferenceTab();
      case 'prescriptions':
        return renderPrescriptionsTab();
      case 'documents':
        return renderDocumentsTab();
      case 'medical-record':
        return renderMedicalRecordTab();
      default:
        return renderDashboardTab();
    }
  }, [activeTab, renderDashboardTab, renderSearchAppointmentTab, renderPatientCardTab, renderProfileTab, renderMessagingTab, renderTeleconsultationTab, renderConferenceTab, renderPrescriptionsTab, renderDocumentsTab, renderMedicalRecordTab]);

  // Rendu de chargement
  if (isLoading) {
    return (
      <div style={{ 
        minHeight: '100vh', 
        backgroundColor: '#F9FAFB', 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        fontFamily: 'Inter, sans-serif'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ 
            animation: 'spin 1s linear infinite',
            borderRadius: '50%',
            height: '48px',
            width: '48px',
            border: '3px solid #3B82F6',
            borderTopColor: 'transparent',
            margin: '0 auto'
          }}></div>
          <p style={{ marginTop: '1rem', color: '#6B7280' }}>
            Chargement de votre tableau de bord...
          </p>
        </div>
      </div>
    );
  }

  // Rendu principal avec la nouvelle sidebar
  return (
    <>
      <style>{`
        @import url('https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css');
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
        
        /* Reset et variables */
        * { margin: 0; padding: 0; box-sizing: border-box; }
        
        /* Layout principal avec sidebar */
        .dashboard-layout {
          display: flex;
          min-height: 100vh;
          background: #F1F5F9;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        }
        
        /* ========== SIDEBAR STYLES ========== */
        .sidebar {
          width: 280px;
          background: linear-gradient(180deg, #0F172A 0%, #1E293B 100%);
          color: white;
          display: flex;
          flex-direction: column;
          transition: all 0.3s ease;
          position: fixed;
          height: 100vh;
          overflow-y: auto;
          z-index: 100;
        }
        
        .sidebar.collapsed {
          width: 80px;
        }
        
        .sidebar.collapsed .menu-item span:not(.menu-icon),
        .sidebar.collapsed .logo-text,
        .sidebar.collapsed .sidebar-footer p {
          display: none;
        }
        
        .sidebar.collapsed .menu-item {
          justify-content: center;
          padding: 12px;
        }
        
        .sidebar.collapsed .menu-icon {
          margin-right: 0;
          font-size: 1.5rem;
        }
        
        .sidebar.collapsed .logo-area {
          justify-content: center;
        }
        
        /* Logo */
        .logo-area {
          padding: 24px 20px;
          display: flex;
          align-items: center;
          gap: 12px;
          border-bottom: 1px solid rgba(255,255,255,0.1);
          margin-bottom: 24px;
        }
        
        .logo-icon {
          font-size: 2rem;
        }
        
        .logo-text h2 {
          font-size: 1.25rem;
          font-weight: 700;
          margin: 0;
        }
        
        .logo-text p {
          font-size: 0.7rem;
          opacity: 0.7;
          margin: 0;
        }
        
        /* Menu Items */
        .menu-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 20px;
          margin: 4px 12px;
          border-radius: 12px;
          cursor: pointer;
          transition: all 0.2s ease;
          color: rgba(255,255,255,0.7);
        }
        
        .menu-item:hover {
          background: rgba(255,255,255,0.1);
          color: white;
        }
        
        .menu-item.active {
          background: #3B82F6;
          color: white;
        }
        
        .menu-icon {
          font-size: 1.25rem;
          width: 24px;
        }
        
        .menu-item span:not(.menu-icon) {
          font-size: 0.9rem;
          font-weight: 500;
        }
        
        /* Sidebar Footer */
        .sidebar-footer {
          margin-top: auto;
          padding: 20px;
          border-top: 1px solid rgba(255,255,255,0.1);
          font-size: 0.75rem;
          text-align: center;
          color: rgba(255,255,255,0.5);
        }
        
        /* ========== MAIN CONTENT ========== */
        .main-content {
          flex: 1;
          margin-left: 280px;
          transition: margin-left 0.3s ease;
          min-height: 100vh;
        }
        
        .main-content.sidebar-collapsed {
          margin-left: 80px;
        }
        
        /* Header */
        .dashboard-header {
          background: white;
          padding: 16px 24px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
          position: sticky;
          top: 0;
          z-index: 99;
        }
        
        .header-left {
          display: flex;
          align-items: center;
          gap: 20px;
        }
        
        .menu-toggle {
          background: none;
          border: none;
          font-size: 1.5rem;
          cursor: pointer;
          color: #64748B;
          display: none;
        }
        
        .sidebar-toggle {
          background: none;
          border: none;
          font-size: 1.25rem;
          cursor: pointer;
          color: #64748B;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 8px;
          border-radius: 8px;
          transition: background 0.2s;
        }
        
        .sidebar-toggle:hover {
          background: #F1F5F9;
        }
        
        .search-bar {
          display: flex;
          align-items: center;
          background: #F1F5F9;
          border-radius: 40px;
          padding: 8px 16px;
          gap: 8px;
        }
        
        .search-bar span {
          color: #94A3B8;
        }
        
        .search-bar input {
          border: none;
          background: none;
          outline: none;
          width: 250px;
          font-size: 0.9rem;
        }
        
        .user-menu {
          display: flex;
          align-items: center;
          gap: 20px;
        }
        
        .user-info {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        
        .avatar {
          width: 40px;
          height: 40px;
          background: linear-gradient(135deg, #3B82F6, #2563EB);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
          color: white;
        }
        
        .logout-btn {
          background: none;
          border: none;
          color: #EF4444;
          cursor: pointer;
          font-weight: 500;
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 16px;
          border-radius: 8px;
          transition: all 0.2s;
        }
        
        .logout-btn:hover {
          background: #FEF2F2;
        }
        
        /* Content Area */
        .content-area {
          padding: 24px;
          max-width: 1400px;
          margin: 0 auto;
        }
        
        /* ========== STYLES EXISTANTS CONSERVÉS ========== */
        .dashboard-container { min-height: 100vh; background-color: #F9FAFB; font-family: 'Inter', sans-serif; }
        
        /* Masquer header + sidebar pendant l'appel vidéo */
        @media (max-width: 768px) {
          .call-active .sidebar,
          .call-active .dashboard-header { display: none !important; }
          .call-active .main-content { margin-left: 0 !important; }
          .call-active .content-area { padding: 0 !important; margin: 0 !important; }
          
          .conference-active .sidebar,
          .conference-active .dashboard-header { display: none !important; }
          .conference-active .main-content { margin-left: 0 !important; }
          .conference-active .content-area { padding: 0 !important; margin: 0 !important; height: 100vh !important; overflow: hidden !important; }
          .conference-active .tab-content { padding: 0 !important; margin: 0 !important; flex: 1 !important; min-height: 0 !important; border-radius: 0 !important; box-shadow: none !important; overflow: hidden !important; display: flex !important; flex-direction: column !important; }
        }
        
        /* Version desktop aussi */
        .conference-active .sidebar,
        .conference-active .dashboard-header { display: none !important; }
        .conference-active .main-content { margin-left: 0 !important; }
        .conference-active .content-area { padding: 0 !important; margin: 0 !important; height: 100vh !important; overflow: hidden !important; display: flex !important; flex-direction: column !important; }
        .conference-active .tab-content { padding: 0 !important; margin: 0 !important; flex: 1 !important; min-height: 0 !important; border-radius: 0 !important; box-shadow: none !important; overflow: hidden !important; display: flex !important; flex-direction: column !important; }
        .conference-active .tab-content > div { flex: 1 !important; min-height: 0 !important; height: 100% !important; }
        
        .call-active .sidebar,
        .call-active .dashboard-header { display: none !important; }
        .call-active .main-content { margin-left: 0 !important; }
        .call-active .content-area { padding: 0 !important; margin: 0 !important; }
        
        .welcome-section { background: linear-gradient(135deg, #EBF4FF 0%, #ECFDF5 100%); padding: 2rem; border-radius: 12px; margin-bottom: 2rem; text-align: center; } 
        .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 1.5rem; margin-bottom: 2rem; } 
        .stat-card { background: white; padding: 1.5rem; border-radius: 12px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); display: flex; align-items: center; gap: 1rem; transition: transform 0.3s ease; } 
        .stat-card:hover { transform: translateY(-2px); }
        .tab-content { background: white; border-radius: 12px; padding: 2rem; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); } 
        .search-container { background: white; border-radius: 12px; padding: 2rem; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); margin-bottom: 2rem; }
        .search-steps { display: flex; justify-content: space-between; margin-bottom: 2rem; position: relative; padding: 0 1rem; } 
        .search-steps::before { content: ''; position: absolute; top: 20px; left: 1rem; right: 1rem; height: 2px; background: #E5E7EB; z-index: 1; } 
        .step { display: flex; flex-direction: column; align-items: center; position: relative; z-index: 2; } 
        .step-number { width: 40px; height: 40px; border-radius: 50%; background: #E5E7EB; color: #6B7280; display: flex; align-items: center; justify-content: center; font-weight: 600; margin-bottom: 0.5rem; } 
        .step.active .step-number { background: #3B82F6; color: white; } 
        .step-label { font-size: 0.875rem; color: #6B7280; } 
        .step.active .step-label { color: #3B82F6; font-weight: 600; } 
        .specialty-grid, .doctors-grid, .slots-grid { display: grid; gap: 1rem; margin-top: 1rem; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); }
        .specialty-card, .doctor-card { padding: 1.5rem; border-radius: 12px; border: 1px solid #E5E7EB; background-color: #F9FAFB; color: #1E293B; font-weight: 600; cursor: pointer; transition: all 0.2s ease; text-align: center; }
        .specialty-card:hover, .doctor-card:hover { border-color: #3B82F6; background-color: #EBF4FF; color: #3B82F6; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); }
        .slots-grid button:hover { background-color: #C3DAFF !important; }
        .appointments-list { display: flex; flex-direction: column; gap: 1rem; }
        
        /* Messagerie plein écran */
        .messaging-fullscreen-wrapper {
          height: calc(100vh - 180px);
          min-height: 500px;
          border-radius: 12px;
          overflow: hidden;
        }
        @media (max-width: 768px) {
          .messaging-fullscreen-wrapper {
            height: calc(100vh - 160px);
            min-height: 400px;
            border-radius: 8px;
            overflow: hidden;
          }
          .messaging-fullscreen-wrapper--active {
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            right: 0 !important;
            bottom: 0 !important;
            height: 100% !important;
            width: 100% !important;
            z-index: 9999 !important;
            border-radius: 0 !important;
          }
        }
        
        .appointment-card { background: white; border: 1px solid #E5E7EB; border-radius: 8px; padding: 1.5rem; display: flex; justify-content: space-between; align-items: center; transition: all 0.3s ease; } 
        .appointment-card:hover { box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); }
        .appointment-info { flex: 1; }
        
        .modal-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0, 0, 0, 0.6); display: flex; justify-content: center; align-items: center; z-index: 1000; } 
        .modal-content { background: white; padding: 2rem; border-radius: 12px; max-width: 450px; width: 90%; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05); text-align: center; } 
        .modal-actions { margin-top: 1.5rem; display: flex; justify-content: center; gap: 1rem; } 
        .btn-secondary { padding: 0.75rem 1.5rem; border-radius: 8px; background-color: #E5E7EB; border: none; color: #374151; font-weight: 600; cursor: pointer; transition: background-color 0.2s; }
        .btn-danger { padding: 0.75rem 1.5rem; border-radius: 8px; border: none; background-color: #EF4444; color: white; font-weight: 600; cursor: pointer; transition: background-color 0.2s; }
        .btn-danger-outline:disabled { border-color: #FCA5A5 !important; color: #FCA5A5 !important; cursor: not-allowed !important; }
        
        /* Responsive */
        @media (max-width: 768px) {
          .sidebar {
            transform: translateX(-100%);
            position: fixed;
            z-index: 200;
          }
          .sidebar.mobile-open {
            transform: translateX(0);
          }
          .main-content {
            margin-left: 0 !important;
          }
          .menu-toggle {
            display: block;
          }
          .sidebar-toggle {
            display: none;
          }
          .search-bar input {
            width: 150px;
          }
          .stats-grid {
            grid-template-columns: 1fr;
          }
          .content-area {
            padding: 16px;
          }
        }
        
        @media (min-width: 769px) and (max-width: 1024px) {
          .stats-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }
      `}</style>
      
      <div className={`dashboard-layout ${callActive ? 'call-active' : ''} ${isConferenceActive ? 'conference-active' : ''}`}>
        {/* Sidebar */}
        <div className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''} ${mobileMenuOpen ? 'mobile-open' : ''}`}>
          <div className="logo-area">
            <div className="logo-icon">🏥</div>
            <div className="logo-text">
              <h2>Karangue Santé</h2>
              <p>Espace Patient</p>
            </div>
          </div>
          
          <div className="menu-items">
            {menuItems.map(item => (
              <div 
                key={item.id}
                className={`menu-item ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
              >
                <span className="menu-icon">{item.icon}</span>
                <span>{item.label}</span>
              </div>
            ))}
          </div>
          
          <div className="sidebar-footer">
            <p>© 2024 Karangue Santé</p>
            <p>Tous droits réservés</p>
          </div>
        </div>
        
        {/* Main Content */}
        <div className={`main-content ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
          <header className="dashboard-header">
            <div className="header-left">
              <button className="menu-toggle" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
                ☰
              </button>
              <button 
                className="sidebar-toggle" 
                onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                title={sidebarCollapsed ? "Développer le menu" : "Réduire le menu"}
              >
                {sidebarCollapsed ? '→' : '←'}
              </button>
              <div className="search-bar">
                <span>🔍</span>
                <input 
                  type="text" 
                  placeholder="Rechercher..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
            <div className="user-menu">
              <div className="user-info">
                <div className="avatar">
                  {user?.firstname?.[0]}{user?.lastname?.[0]}
                </div>
                <span>{user?.firstname} {user?.lastname}</span>
              </div>
              <button onClick={handleLogout} className="logout-btn">
                <i className="fas fa-sign-out-alt"></i> Déconnexion
              </button>
            </div>
          </header>
          
          <div className="content-area">
            {renderTabContent()}
          </div>
        </div>
      </div>
      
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
                className="btn-danger"
                onClick={() => handleCancelAppointment(cancelModal.appointment._id)}
              >
                <i className="fas fa-times"></i> Confirmer l'annulation
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default PatientDashboard;