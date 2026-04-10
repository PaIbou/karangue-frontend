// PatientDashboard.js - VERSION COMPLÈTE AVEC MENU RESPONSIVE PROFESSIONNEL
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

// Configuration Axios centralisée
const api = axios.create({
  baseURL: `${API_BASE_URL}`,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' }
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Configuration des onglets
const TABS = [
  { id: 'dashboard', label: 'Tableau de bord', icon: 'fa-home', mobileOrder: 1 },
  { id: 'search', label: 'Prendre Rendez-vous', icon: 'fa-search', mobileOrder: 2 },
  { id: 'profile-card', label: 'Ma Fiche Patient', icon: 'fa-file-alt', mobileOrder: 3 },
  { id: 'medical-record', label: 'Dossier Médical', icon: 'fa-notes-medical', mobileOrder: 4 },
  { id: 'profile', label: 'Modifier Profil', icon: 'fa-user-edit', mobileOrder: 5 },
  { id: 'messaging', label: 'Messagerie', icon: 'fa-comments', mobileOrder: 6 },
  { id: 'teleconsultation', label: 'Téléconsultation', icon: 'fa-video', mobileOrder: 7 },
  { id: 'conference', label: 'Conférence', icon: 'fa-video', mobileOrder: 8, isHighlight: true },
  { id: 'prescriptions', label: 'Ordonnances', icon: 'fa-file-prescription', mobileOrder: 9 },
  { id: 'documents', label: 'Documents', icon: 'fa-folder-open', mobileOrder: 10 }
];

const PatientDashboard = () => {
  const navigate = useNavigate();
  
  // États principaux
  const [activeTab, setActiveTab] = useState(() => {
    return localStorage.getItem('patientActiveTab') || 'dashboard';
  });
  
  // États pour le menu responsive
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [chatFullscreen, setChatFullscreen] = useState(false);
  
  // États pour les appels et conférence
  const [callActive, setCallActive] = useState(false);
  const [isInConferenceRoom, setIsInConferenceRoom] = useState(false);
  const [isConferenceActive, setIsConferenceActive] = useState(false);
  
  // États utilisateur et rendez-vous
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

  // État pour la confirmation d'annulation
  const [cancelModal, setCancelModal] = useState({ isOpen: false, appointment: null });

  // États pour le profil
  const [profileData, setProfileData] = useState({
    firstname: '', lastname: '', email: '', address: '', phone: '',
    weight: '', dateOfBirth: '', bloodType: '', medicalHistoryNotes: ''
  });
  const [profileMessage, setProfileMessage] = useState('');
  const [isProfileSaving, setIsProfileSaving] = useState(false);
  const [validation, setValidation] = useState({
    firstname: false, lastname: false, email: false, phone: true, weight: true
  });

  const isMountedRef = React.useRef(true);
  const { playSentSound } = useNotificationSound();

  // Détection responsive
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Fermer le menu mobile au changement d'onglet
  useEffect(() => {
    setIsMobileMenuOpen(false);
    localStorage.setItem('patientActiveTab', activeTab);
  }, [activeTab]);

  useEffect(() => {
    setIsConferenceActive(activeTab === 'conference' && isInConferenceRoom);
  }, [activeTab, isInConferenceRoom]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => { isMountedRef.current = false; };
  }, []);

  // Handlers pour les appels et conférence
  const handleCallStatusChange = useCallback((status) => {
    setCallActive(status === 'connected');
  }, []);

  const handleEnterConferenceRoom = useCallback(() => setIsInConferenceRoom(true), []);
  const handleLeaveConferenceRoom = useCallback(() => setIsInConferenceRoom(false), []);

  // Chargement initial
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
        await Promise.all([fetchUserData(), fetchPatientAppointments()]);
      } catch (error) {
        console.error('Erreur chargement initial:', error);
      } finally {
        if (isMountedRef.current) setIsLoading(false);
      }
    };

    loadInitialData();
  }, [navigate]);

  // Fonctions API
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
      console.error('Erreur récupération utilisateur:', error);
      if (error.response?.status === 401 && isMountedRef.current) {
        localStorage.removeItem('token');
        localStorage.removeItem('userType');
        navigate('/login');
      }
    }
  }, [navigate]);

  const fetchPatientAppointments = useCallback(async () => {
    try {
      const res = await api.get('/appointments/patient-appointments');
      if (isMountedRef.current) setAppointments(res.data);
    } catch (error) {
      console.error('Erreur récupération rendez-vous:', error);
    }
  }, []);

  const fetchSpecialties = useCallback(async () => {
    try {
      const res = await api.get('/appointments/specialties');
      if (isMountedRef.current) setSpecialties(res.data);
    } catch (error) {
      console.error('Erreur récupération spécialités:', error);
    }
  }, []);

  const fetchDoctorsBySpecialty = useCallback(async (specialty) => {
    setIsSearchLoading(true);
    try {
      const res = await api.get(`/appointments/doctors-by-specialty/${specialty}`);
      if (isMountedRef.current) setDoctors(res.data);
    } catch (error) {
      console.error('Erreur récupération médecins:', error);
    } finally {
      if (isMountedRef.current) setIsSearchLoading(false);
    }
  }, []);

  const fetchAvailableSlots = useCallback(async (doctorId) => {
    setIsSearchLoading(true);
    try {
      const res = await api.get(`/appointments/available-slots/${doctorId}`);
      if (isMountedRef.current) setAvailableSlots(res.data);
    } catch (error) {
      console.error('Erreur récupération créneaux:', error);
    } finally {
      if (isMountedRef.current) setIsSearchLoading(false);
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
      console.error('Erreur réservation:', error);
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
      console.error('Erreur annulation:', error);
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

  // Validation profil
  const validateField = useCallback((name, value) => {
    let isValid = true;
    switch(name) {
      case 'email':
        isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
        break;
      case 'phone':
        isValid = value === '' || /^[0-9+\s()-]+$/.test(value);
        break;
      case 'weight':
        isValid = value === '' || (parseFloat(value) > 0 && parseFloat(value) < 500);
        break;
      case 'firstname':
      case 'lastname':
        isValid = value.trim() !== '';
        break;
      default: isValid = true;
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
    if (!validation.firstname || !validation.lastname || !validation.email) {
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
          if (isMountedRef.current) setProfileMessage('');
        }, 3000);
      }
    } catch (err) {
      console.error('Erreur mise à jour profil:', err);
      if (isMountedRef.current) {
        setProfileMessage(`Erreur: ${err.response?.data?.msg || 'Erreur lors de la mise à jour'}`);
      }
    } finally {
      if (isMountedRef.current) setIsProfileSaving(false);
    }
  }, [profileData, validation]);

  const handleLogout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('userType');
    localStorage.removeItem('patientActiveTab');
    navigate('/');
  }, [navigate]);

  // Fonctions utilitaires
  const formatDate = useCallback((dateString) => {
    return new Date(dateString).toLocaleDateString('fr-FR', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  }, []);

  const getDoctorName = useCallback((doctorId) => {
    const doctor = doctors.find(d => d._id === doctorId);
    return doctor ? `Dr. ${doctor.firstname} ${doctor.lastname}` : 'Médecin';
  }, [doctors]);

  const canCancelAppointment = useCallback((appointmentDate) => {
    const timeDiff = new Date(appointmentDate) - new Date();
    return timeDiff / (1000 * 60 * 60) >= 24;
  }, []);

  // Statistiques rendez-vous
  const appointmentStats = useMemo(() => {
    const futureAppointments = appointments
      .filter(apt => new Date(apt.date) > new Date())
      .sort((a, b) => new Date(a.date) - new Date(b.date));
    const pastAppointments = appointments
      .filter(apt => new Date(apt.date) <= new Date())
      .sort((a, b) => new Date(b.date) - new Date(a.date));
    return { futureAppointments, pastAppointments, nextAppointment: futureAppointments[0] || null };
  }, [appointments]);

  // ==================== RENDU DES ONGLETS (COMPLET) ====================

  // Rendu fiche patient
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
        <button onClick={() => setActiveTab('profile')} className="edit-profile-btn">
          <i className="fas fa-edit" style={{ marginRight: '0.5rem' }}></i> Modifier les informations
        </button>
      </div>

      <style>{`
        .card-section { padding: 1.5rem; background-color: #F9FAFB; border-radius: 8px; border: 1px solid #E5E7EB; margin-bottom: 1.5rem; }
        .section-title { color: #1E293B; margin-bottom: 1.5rem; font-size: 1.1rem; font-weight: 600; border-bottom: 1px dashed #D1D5DB; padding-bottom: 0.5rem; }
        .section-title i { color: #3B82F6; margin-right: 0.5rem; }
        .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem 2rem; }
        .info-grid-medical { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
        .info-item { display: flex; flex-direction: column; }
        .info-full { grid-column: 1 / -1; }
        .info-label { font-weight: 600; color: #6B7280; font-size: 0.875rem; margin-bottom: 0.25rem; }
        .info-value { color: #1F2937; font-weight: 500; padding: 0.5rem 0; border-bottom: 1px dotted #E5E7EB; }
        .medical-highlight { color: #DC2626; font-weight: 700; }
        .info-textarea { background-color: white; border: 1px solid #D1D5DB; border-radius: 4px; padding: 1rem; color: #1F2937; min-height: 80px; white-space: pre-wrap; }
        .edit-profile-btn { padding: 0.75rem 1.5rem; border-radius: 8px; border: none; background-color: #F59E0B; color: white; font-weight: 600; cursor: pointer; transition: all 0.3s ease; font-size: 1rem; }
        .edit-profile-btn:hover { background-color: #D97706; transform: translateY(-1px); }
        @media (max-width: 640px) { .info-grid { grid-template-columns: 1fr; } .info-grid-medical { grid-template-columns: 1fr; } }
      `}</style>
    </div>
  ), [user]);

  // Rendu formulaire profil
  const renderProfileTab = useCallback(() => (
    <div className="tab-content" style={{ maxWidth: '800px', margin: '0 auto' }}>
      <h3 style={{ color: '#3B82F6', marginBottom: '1.5rem', borderBottom: '2px solid #EBF4FF', paddingBottom: '0.5rem' }}>
        <i className="fas fa-user-edit" style={{ marginRight: '0.5rem' }}></i> Modifier mon Profil Patient
      </h3>
      
      {profileMessage && (
        <div className={`profile-message ${profileMessage.includes('succès') ? 'success' : 'error'}`}>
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
              <input type="text" id="firstname" name="firstname" value={profileData.firstname}
                onChange={handleProfileChange} required
                style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', 
                  border: `1px solid ${validation.firstname ? '#D1D5DB' : '#EF4444'}` }} />
              {!validation.firstname && <p style={{ color: '#EF4444', fontSize: '0.75rem', marginTop: '0.25rem' }}>Le prénom est requis.</p>}
            </div>
            <div>
              <label htmlFor="lastname" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600', color: '#374151' }}>
                Nom <span style={{ color: '#EF4444' }}>*</span>
              </label>
              <input type="text" id="lastname" name="lastname" value={profileData.lastname}
                onChange={handleProfileChange} required
                style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', 
                  border: `1px solid ${validation.lastname ? '#D1D5DB' : '#EF4444'}` }} />
              {!validation.lastname && <p style={{ color: '#EF4444', fontSize: '0.75rem', marginTop: '0.25rem' }}>Le nom est requis.</p>}
            </div>
          </div>

          <div style={{ marginTop: '1rem' }}>
            <label htmlFor="email" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600', color: '#374151' }}>
              Email <span style={{ color: '#EF4444' }}>*</span>
            </label>
            <input type="email" id="email" name="email" value={profileData.email}
              onChange={handleProfileChange} required
              style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', 
                border: `1px solid ${validation.email ? '#D1D5DB' : '#EF4444'}` }} />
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
            <input type="tel" id="phone" name="phone" value={profileData.phone}
              onChange={handleProfileChange} placeholder="+221 77 123 45 67"
              style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', 
                border: `1px solid ${validation.phone ? '#D1D5DB' : '#EF4444'}` }} />
            {!validation.phone && <p style={{ color: '#EF4444', fontSize: '0.75rem', marginTop: '0.25rem' }}>Format de téléphone invalide.</p>}
          </div>

          <div>
            <label htmlFor="address" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600', color: '#374151' }}>
              Adresse
            </label>
            <textarea id="address" name="address" value={profileData.address}
              onChange={handleProfileChange} rows="2" placeholder="Votre adresse complète"
              style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #D1D5DB', resize: 'vertical' }} />
          </div>
        </div>

        <div style={{ marginBottom: '2rem', padding: '1.5rem', backgroundColor: '#F9FAFB', borderRadius: '8px' }}>
          <h4 style={{ color: '#1E293B', marginBottom: '1rem', fontSize: '1.1rem', fontWeight: '600' }}>
            <i className="fas fa-heartbeat" style={{ marginRight: '0.5rem', color: '#3B82F6' }}></i>
            Informations médicales
          </h4>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
            <div>
              <label htmlFor="dateOfBirth" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600', color: '#374151' }}>
                Date de naissance
              </label>
              <input type="date" id="dateOfBirth" name="dateOfBirth" value={profileData.dateOfBirth}
                onChange={handleProfileChange}
                style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #D1D5DB' }} />
            </div>
            <div>
              <label htmlFor="weight" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600', color: '#374151' }}>
                Poids (kg)
              </label>
              <input type="number" id="weight" name="weight" value={profileData.weight}
                onChange={handleProfileChange} min="1" max="500" step="0.1" placeholder="70"
                style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', 
                  border: `1px solid ${validation.weight ? '#D1D5DB' : '#EF4444'}` }} />
              {!validation.weight && <p style={{ color: '#EF4444', fontSize: '0.75rem', marginTop: '0.25rem' }}>Poids invalide (1-500 kg).</p>}
            </div>
            <div>
              <label htmlFor="bloodType" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600', color: '#374151' }}>
                Groupe sanguin
              </label>
              <select id="bloodType" name="bloodType" value={profileData.bloodType}
                onChange={handleProfileChange}
                style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #D1D5DB', backgroundColor: 'white' }}>
                <option value="">Sélectionner</option>
                <option value="A+">A+</option><option value="A-">A-</option>
                <option value="B+">B+</option><option value="B-">B-</option>
                <option value="AB+">AB+</option><option value="AB-">AB-</option>
                <option value="O+">O+</option><option value="O-">O-</option>
                <option value="Inconnu">Inconnu</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="medicalHistoryNotes" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600', color: '#374151' }}>
              Antécédents médicaux / Notes pour les médecins
            </label>
            <textarea id="medicalHistoryNotes" name="medicalHistoryNotes" value={profileData.medicalHistoryNotes}
              onChange={handleProfileChange} rows="4" placeholder="Allergies, maladies chroniques, traitements en cours, etc."
              style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #D1D5DB', resize: 'vertical' }} />
            <p style={{ fontSize: '0.75rem', color: '#6B7280', marginTop: '0.25rem' }}>
              <i className="fas fa-info-circle"></i> Ces informations sont confidentielles et accessibles uniquement à vos médecins.
            </p>
          </div>
        </div>

        <button type="submit" disabled={!validation.firstname || !validation.lastname || !validation.email || isProfileSaving}
          style={{ width: '100%', padding: '1rem', borderRadius: '8px', border: 'none', backgroundColor: '#3B82F6', 
            color: 'white', fontWeight: '600', cursor: 'pointer', opacity: (!validation.firstname || !validation.lastname || !validation.email || isProfileSaving) ? 0.6 : 1,
            transition: 'all 0.3s ease', fontSize: '1rem' }}>
          {isProfileSaving ? <><i className="fas fa-spinner fa-spin" style={{ marginRight: '0.5rem' }}></i> Enregistrement...</>
            : <><i className="fas fa-save" style={{ marginRight: '0.5rem' }}></i> Enregistrer les modifications</>}
        </button>
      </form>

      <style>{`
        .profile-message { padding: 0.75rem; border-radius: 8px; margin-bottom: 1rem; font-weight: 500; }
        .profile-message.success { background-color: #ECFDF5; color: #065F46; border: 1px solid #A7F3D0; }
        .profile-message.error { background-color: #FEF2F2; color: #EF4444; border: 1px solid #FECACA; }
      `}</style>
    </div>
  ), [profileData, validation, profileMessage, handleProfileChange, handleProfileUpdate, isProfileSaving]);

  // Rendu liste rendez-vous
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
                    <span className={`cancel-status ${canCancel ? 'cancellable' : 'non-cancellable'}`}>
                      {canCancel ? 'Annulable' : 'Non annulable (moins de 24h)'}
                    </span>
                    <button className="btn-cancel" onClick={() => openCancelModal(appointment)} disabled={!canCancel}>
                      <i className="fas fa-times"></i> Annuler
                    </button>
                  </div>
                )}
                {!isFuture && <span style={{ color: '#6B7280', fontSize: '0.875rem' }}>Terminé</span>}
              </div>
            );
          })
        )}
      </div>
      <style>{`
        .appointment-card { background: white; border: 1px solid #E5E7EB; border-radius: 8px; padding: 1rem; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem; transition: all 0.3s ease; }
        .appointment-card:hover { box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); }
        .appointment-info { flex: 1; }
        .action-buttons { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
        .cancel-status { padding: 0.25rem 0.75rem; border-radius: 20px; font-size: 0.75rem; font-weight: 500; }
        .cancel-status.cancellable { background-color: #FEF3C7; color: #B45309; }
        .cancel-status.non-cancellable { background-color: #FEE2E2; color: #DC2626; }
        .btn-cancel { padding: 0.5rem 1rem; border-radius: 8px; border: 1px solid #EF4444; background-color: white; color: #EF4444; cursor: pointer; transition: all 0.2s ease; }
        .btn-cancel:hover:not(:disabled) { background-color: #EF4444; color: white; }
        .btn-cancel:disabled { border-color: #FCA5A5; color: #FCA5A5; cursor: not-allowed; }
        @media (max-width: 640px) { .appointment-card { flex-direction: column; align-items: flex-start; } .action-buttons { width: 100%; justify-content: flex-end; } }
      `}</style>
    </>
  ), [formatDate, canCancelAppointment, openCancelModal]);

  // Rendu tableau de bord
  const renderDashboardTab = useCallback(() => {
    const { futureAppointments, pastAppointments, nextAppointment } = appointmentStats;
    return (
      <>
        <div className="welcome-section">
          <h2 style={{ color: '#1E293B', marginBottom: '0.5rem' }}>
            Bienvenue, {user?.firstname} {user?.lastname} !
          </h2>
          <p style={{ color: '#374151' }}>Gérez vos rendez-vous, vos documents et votre profil patient facilement.</p>
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <div style={{ color: '#3B82F6', fontSize: '1.5rem' }}><i className="fas fa-calendar-check"></i></div>
            <div><p style={{ color: '#6B7280', fontSize: '0.875rem', marginBottom: '0.25rem' }}>Rendez-vous à venir</p><h3 style={{ color: '#1E293B' }}>{futureAppointments.length}</h3></div>
          </div>
          <div className="stat-card">
            <div style={{ color: '#10B981', fontSize: '1.5rem' }}><i className="fas fa-history"></i></div>
            <div><p style={{ color: '#6B7280', fontSize: '0.875rem', marginBottom: '0.25rem' }}>Rendez-vous terminés</p><h3 style={{ color: '#1E293B' }}>{pastAppointments.length}</h3></div>
          </div>
          <div className="stat-card">
            <div style={{ color: '#F59E0B', fontSize: '1.5rem' }}><i className="fas fa-user-md"></i></div>
            <div><p style={{ color: '#6B7280', fontSize: '0.875rem', marginBottom: '0.25rem' }}>Prochain rendez-vous</p><h3 style={{ color: '#1E293B' }}>{nextAppointment ? formatDate(nextAppointment.date).split(' à ')[0] : 'Aucun'}</h3></div>
          </div>
          <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => setActiveTab('documents')}>
            <div style={{ color: '#8B5CF6', fontSize: '1.5rem' }}><i className="fas fa-folder-open"></i></div>
            <div><p style={{ color: '#6B7280', fontSize: '0.875rem', marginBottom: '0.25rem' }}>Documents</p><h3 style={{ color: '#1E293B' }}><i className="fas fa-external-link-alt" style={{ fontSize: '0.8rem', marginRight: '0.25rem' }}></i>Voir</h3></div>
          </div>
        </div>

        {nextAppointment && (
          <div className="tab-content" style={{ marginBottom: '2rem' }}>
            <h3 style={{ color: '#3B82F6', marginBottom: '1rem' }}>Prochain Rendez-vous</h3>
            <div className="next-appointment-card">
              <h4 style={{ color: '#1E293B', fontWeight: '700', marginBottom: '0.5rem' }}>
                Consultation avec Dr. {nextAppointment.doctor?.firstname} {nextAppointment.doctor?.lastname}
              </h4>
              <p style={{ color: '#3B82F6', fontSize: '1rem', fontWeight: '600' }}>
                <i className="fas fa-calendar-day" style={{ marginRight: '0.5rem' }}></i>
                {formatDate(nextAppointment.date)}
              </p>
            </div>
          </div>
        )}
        
        <div className="tab-content">{renderAppointmentList(futureAppointments, "Vos prochains rendez-vous")}</div>
      </>
    );
  }, [user, appointmentStats, formatDate, renderAppointmentList]);

  // Rendu recherche rendez-vous
  const renderSearchAppointmentTab = useCallback(() => (
    <div className="search-container">
      <h3 style={{ color: '#3B82F6', marginBottom: '1.5rem' }}>
        <i className="fas fa-search" style={{ marginRight: '0.5rem' }}></i> Trouver un Rendez-vous
      </h3>
      
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
        {!isSearching && (
          <button onClick={startNewAppointmentSearch} className="btn-new-search">
            <i className="fas fa-plus-circle" style={{ marginRight: '0.5rem' }}></i> Commencer une nouvelle recherche
          </button>
        )}
        {isSearching && (
          <button onClick={cancelSearch} className="btn-cancel-search">
            <i className="fas fa-undo" style={{ marginRight: '0.5rem' }}></i> Annuler la recherche
          </button>
        )}
      </div>

      {isSearching && (
        <>
          <div className="search-steps">
            <div className={`step ${searchStep >= 1 ? 'active' : ''}`}><div className="step-number">1</div><div className="step-label">Spécialité</div></div>
            <div className={`step ${searchStep >= 2 ? 'active' : ''}`}><div className="step-number">2</div><div className="step-label">Médecin</div></div>
            <div className={`step ${searchStep >= 3 ? 'active' : ''}`}><div className="step-number">3</div><div className="step-label">Créneau</div></div>
          </div>

          {searchStep === 1 && (
            <div className="tab-content" style={{ marginTop: '2rem' }}>
              <h4 style={{ color: '#1E293B', marginBottom: '1rem' }}>Sélectionnez une Spécialité:</h4>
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
            <div className="tab-content" style={{ marginTop: '2rem' }}>
              <button onClick={() => setSearchStep(1)} className="btn-back">← Changer de Spécialité</button>
              <h4 style={{ color: '#1E293B', marginBottom: '1rem' }}>Médecins en {selectedSpecialty}:</h4>
              {isSearchLoading ? (
                <div className="loading-spinner-container"><i className="fas fa-spinner fa-spin" style={{ fontSize: '2rem', color: '#3B82F6' }}></i><p>Chargement des médecins...</p></div>
              ) : (
                <div className="doctors-grid">
                  {doctors.map(doctor => (
                    <button key={doctor._id} onClick={() => handleDoctorSelect(doctor._id)} className="doctor-card">
                      Dr. {doctor.firstname} {doctor.lastname}
                    </button>
                  ))}
                  {doctors.length === 0 && <p style={{ color: '#EF4444', fontStyle: 'italic' }}>Aucun médecin trouvé pour cette spécialité.</p>}
                </div>
              )}
            </div>
          )}

          {searchStep === 3 && (
            <div className="tab-content" style={{ marginTop: '2rem' }}>
              <button onClick={() => setSearchStep(2)} className="btn-back">← Changer de Médecin</button>
              <h4 style={{ color: '#1E293B', marginBottom: '1rem' }}>Créneaux disponibles avec {getDoctorName(selectedDoctor)}:</h4>
              {isSearchLoading ? (
                <div className="loading-spinner-container"><i className="fas fa-spinner fa-spin" style={{ fontSize: '2rem', color: '#3B82F6' }}></i><p>Chargement des créneaux...</p></div>
              ) : (
                <div className="slots-grid">
                  {availableSlots.length > 0 ? (
                    availableSlots.map(slot => (
                      <button key={slot._id} onClick={() => handleReserveAppointment(slot._id)} className="slot-button">
                        {formatDate(slot.date)}
                      </button>
                    ))
                  ) : (
                    <p style={{ color: '#EF4444', fontStyle: 'italic' }}>Aucun créneau disponible pour ce médecin.</p>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}
      <style>{`
        .search-container { background: white; border-radius: 12px; padding: 2rem; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); }
        .search-steps { display: flex; justify-content: space-between; margin-bottom: 2rem; position: relative; padding: 0 1rem; }
        .search-steps::before { content: ''; position: absolute; top: 20px; left: 1rem; right: 1rem; height: 2px; background: #E5E7EB; z-index: 1; }
        .step { display: flex; flex-direction: column; align-items: center; position: relative; z-index: 2; }
        .step-number { width: 40px; height: 40px; border-radius: 50%; background: #E5E7EB; color: #6B7280; display: flex; align-items: center; justify-content: center; font-weight: 600; margin-bottom: 0.5rem; }
        .step.active .step-number { background: #3B82F6; color: white; }
        .step-label { font-size: 0.875rem; color: #6B7280; }
        .step.active .step-label { color: #3B82F6; font-weight: 600; }
        .specialty-grid, .doctors-grid, .slots-grid { display: grid; gap: 1rem; margin-top: 1rem; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); }
        .specialty-card, .doctor-card, .slot-button { padding: 1rem; border-radius: 8px; border: 1px solid #E5E7EB; background: #F9FAFB; font-weight: 500; cursor: pointer; transition: all 0.2s ease; text-align: center; }
        .specialty-card:hover, .doctor-card:hover, .slot-button:hover { border-color: #3B82F6; background: #EBF4FF; color: #3B82F6; transform: translateY(-2px); }
        .btn-new-search { padding: 0.75rem 1.5rem; border-radius: 8px; border: none; background: #10B981; color: white; font-weight: 600; cursor: pointer; transition: all 0.3s ease; }
        .btn-new-search:hover { background: #059669; transform: translateY(-1px); }
        .btn-cancel-search, .btn-back { padding: 0.75rem 1.5rem; border-radius: 8px; border: 1px solid #D1D5DB; background: white; color: #6B7280; font-weight: 600; cursor: pointer; transition: all 0.3s ease; }
        .btn-cancel-search:hover, .btn-back:hover { background: #F3F4F6; }
        .loading-spinner-container { text-align: center; padding: 2rem; }
        @media (max-width: 640px) { .search-container { padding: 1rem; } .step-label { font-size: 0.7rem; } .step-number { width: 32px; height: 32px; } }
      `}</style>
    </div>
  ), [isSearching, searchStep, specialties, doctors, availableSlots, selectedSpecialty, selectedDoctor, isSearchLoading, startNewAppointmentSearch, cancelSearch, handleSpecialtySelect, handleDoctorSelect, handleReserveAppointment, getDoctorName, formatDate]);

  // Rendu messagerie
  const renderMessagingTab = useCallback(() => (
    <div className={`messaging-fullscreen-wrapper${chatFullscreen ? ' messaging-fullscreen-wrapper--active' : ''}`}>
      <PatientMessaging onChatOpen={(isOpen) => setChatFullscreen(isOpen)} />
    </div>
  ), [chatFullscreen]);

  // Rendu téléconsultation
  const renderTeleconsultationTab = useCallback(() => {
    return <PatientCalling setActiveTab={setActiveTab} onCallStatusChange={handleCallStatusChange} />;
  }, [setActiveTab, handleCallStatusChange]);

  // Rendu conférence
  const renderConferenceTab = useCallback(() => (
    <div className="tab-content conference-tab">
      <CommunicationRoom 
        user={user} 
        onEnterRoom={handleEnterConferenceRoom}
        onLeaveRoom={handleLeaveConferenceRoom}
      />
    </div>
  ), [user, handleEnterConferenceRoom, handleLeaveConferenceRoom]);

  // Rendu ordonnances
  const renderPrescriptionsTab = useCallback(() => (
    <div className="tab-content"><PatientPrescriptions /></div>
  ), []);

  // Rendu documents
  const renderDocumentsTab = useCallback(() => (
    <div className="tab-content"><PatientDocuments /></div>
  ), []);

  // Rendu dossier médical
  const renderMedicalRecordTab = useCallback(() => (
    <div className="tab-content"><PatientMedicalDossier user={user} /></div>
  ), [user]);

  // Sélection du contenu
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

  // ==================== COMPOSANTS MENU ====================

  const DesktopMenu = () => (
    <div className="tab-navigation">
      {TABS.map(tab => (
        <button
          key={tab.id}
          className={`tab-button ${activeTab === tab.id ? 'active' : ''} ${tab.isHighlight ? 'highlight' : ''}`}
          onClick={() => setActiveTab(tab.id)}
        >
          <i className={`fas ${tab.icon}`}></i>
          <span>{tab.label}</span>
        </button>
      ))}
    </div>
  );

  const MobileMenu = () => (
    <>
      <div className="mobile-header">
        <div className="mobile-logo">
          <i className="fas fa-heartbeat"></i>
          <span>Karangue Santé</span>
        </div>
        <div className="mobile-header-actions">
          <div className="mobile-avatar">{user?.firstname?.[0]}{user?.lastname?.[0]}</div>
          <button className={`mobile-menu-toggle ${isMobileMenuOpen ? 'open' : ''}`} onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} aria-label="Menu">
            <span></span><span></span><span></span>
          </button>
        </div>
      </div>

      <div className={`mobile-menu-overlay ${isMobileMenuOpen ? 'open' : ''}`} onClick={() => setIsMobileMenuOpen(false)} />
      
      <nav className={`mobile-nav ${isMobileMenuOpen ? 'open' : ''}`}>
        <div className="mobile-nav-header">
          <div className="mobile-nav-user">
            <div className="mobile-nav-avatar">{user?.firstname?.[0]}{user?.lastname?.[0]}</div>
            <div className="mobile-nav-user-info">
              <span className="mobile-nav-name">{user?.firstname} {user?.lastname}</span>
              <span className="mobile-nav-email">{user?.email}</span>
            </div>
          </div>
        </div>
        <div className="mobile-nav-items">
          {TABS.map(tab => (
            <button key={tab.id} className={`mobile-nav-item ${activeTab === tab.id ? 'active' : ''}`} onClick={() => setActiveTab(tab.id)}>
              <i className={`fas ${tab.icon}`}></i>
              <span>{tab.label}</span>
              {activeTab === tab.id && <i className="fas fa-chevron-right mobile-nav-arrow"></i>}
            </button>
          ))}
        </div>
        <div className="mobile-nav-footer">
          <button onClick={handleLogout} className="mobile-logout-btn">
            <i className="fas fa-sign-out-alt"></i><span>Déconnexion</span>
          </button>
        </div>
      </nav>

      <div className="mobile-bottom-nav">
        {TABS.slice(0, 4).map(tab => (
          <button key={tab.id} className={`mobile-bottom-nav-item ${activeTab === tab.id ? 'active' : ''}`} onClick={() => setActiveTab(tab.id)}>
            <i className={`fas ${tab.icon}`}></i>
            <span>{tab.label.split(' ')[0]}</span>
          </button>
        ))}
        <button className="mobile-bottom-nav-item mobile-more-btn" onClick={() => setIsMobileMenuOpen(true)}>
          <i className="fas fa-ellipsis-h"></i><span>Plus</span>
        </button>
      </div>
    </>
  );

  // ==================== RENDU PRINCIPAL ====================

  if (isLoading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Chargement de votre tableau de bord...</p>
      </div>
    );
  }

  const shouldHideNavigation = callActive || isConferenceActive;

  return (
    <>
      <style>{`
        /* Reset et variables */
        * { margin: 0; padding: 0; box-sizing: border-box; }
        :root {
          --primary: #3B82F6; --primary-dark: #2563EB; --primary-light: #EBF4FF;
          --success: #10B981; --warning: #F59E0B; --danger: #EF4444;
          --gray-50: #F9FAFB; --gray-100: #F3F4F6; --gray-200: #E5E7EB;
          --gray-300: #D1D5DB; --gray-400: #9CA3AF; --gray-500: #6B7280;
          --gray-600: #4B5563; --gray-700: #374151; --gray-800: #1F2937;
          --shadow-sm: 0 1px 2px 0 rgba(0,0,0,0.05);
          --shadow-md: 0 4px 6px -1px rgba(0,0,0,0.1);
          --shadow-lg: 0 10px 15px -3px rgba(0,0,0,0.1);
          --radius-sm: 0.375rem; --radius-md: 0.5rem; --radius-lg: 0.75rem; --radius-xl: 1rem;
          --transition: all 0.2s ease;
        }
        body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: var(--gray-50); }

        /* Loading */
        .loading-container { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; background: var(--gray-50); }
        .loading-spinner { width: 48px; height: 48px; border: 3px solid var(--gray-200); border-top-color: var(--primary); border-radius: 50%; animation: spin 1s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }

        /* Dashboard Container */
        .dashboard-container { min-height: 100vh; background: var(--gray-50); }

        /* Header Desktop */
        .dashboard-header { background: linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%); color: white; padding: 1rem 0; box-shadow: var(--shadow-md); position: sticky; top: 0; z-index: 100; }
        .header-content { max-width: 1280px; margin: 0 auto; padding: 0 1.5rem; display: flex; justify-content: space-between; align-items: center; }
        .logo { display: flex; align-items: center; gap: 0.5rem; font-size: 1.25rem; font-weight: 700; }
        .logo i { font-size: 1.5rem; }
        .user-menu { display: flex; align-items: center; gap: 1rem; }
        .avatar { width: 40px; height: 40px; border-radius: 50%; background: rgba(255,255,255,0.2); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; font-weight: 600; }
        .logout-btn { background: rgba(255,255,255,0.15); border: 1px solid rgba(255,255,255,0.3); color: white; padding: 0.5rem 1rem; border-radius: var(--radius-md); cursor: pointer; transition: var(--transition); display: flex; align-items: center; gap: 0.5rem; font-weight: 500; }
        .logout-btn:hover { background: rgba(255,255,255,0.25); transform: translateY(-1px); }

        /* Navigation Tabs Desktop */
        .tab-navigation { display: flex; gap: 0.25rem; margin-bottom: 2rem; border-bottom: 1px solid var(--gray-200); overflow-x: auto; scrollbar-width: thin; -webkit-overflow-scrolling: touch; }
        .tab-navigation::-webkit-scrollbar { height: 4px; }
        .tab-navigation::-webkit-scrollbar-track { background: var(--gray-100); border-radius: 4px; }
        .tab-navigation::-webkit-scrollbar-thumb { background: var(--gray-300); border-radius: 4px; }
        .tab-button { flex-shrink: 0; padding: 0.875rem 1.25rem; background: none; border: none; cursor: pointer; font-weight: 500; color: var(--gray-600); border-bottom: 2px solid transparent; transition: var(--transition); display: flex; align-items: center; gap: 0.5rem; font-size: 0.875rem; }
        .tab-button:hover { color: var(--primary); background: var(--primary-light); }
        .tab-button.active { color: var(--primary); border-bottom-color: var(--primary); }
        .tab-button.highlight { background: linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%); color: white; border-radius: var(--radius-md) var(--radius-md) 0 0; }
        .tab-button.highlight.active { background: linear-gradient(135deg, var(--primary-dark) 0%, var(--primary) 100%); }

        /* Mobile Styles */
        @media (max-width: 768px) {
          .dashboard-header { display: none; }
          .mobile-header { background: linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%); color: white; padding: 1rem; display: flex; justify-content: space-between; align-items: center; position: sticky; top: 0; z-index: 100; }
          .mobile-logo { display: flex; align-items: center; gap: 0.5rem; font-weight: 700; font-size: 1.125rem; }
          .mobile-header-actions { display: flex; align-items: center; gap: 1rem; }
          .mobile-avatar { width: 36px; height: 36px; border-radius: 50%; background: rgba(255,255,255,0.2); display: flex; align-items: center; justify-content: center; font-weight: 600; }
          .mobile-menu-toggle { width: 40px; height: 40px; background: rgba(255,255,255,0.15); border: none; border-radius: var(--radius-md); cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px; }
          .mobile-menu-toggle span { width: 20px; height: 2px; background: white; transition: var(--transition); }
          .mobile-menu-toggle.open span:nth-child(1) { transform: rotate(45deg) translate(5px, 5px); }
          .mobile-menu-toggle.open span:nth-child(2) { opacity: 0; }
          .mobile-menu-toggle.open span:nth-child(3) { transform: rotate(-45deg) translate(5px, -5px); }
          .mobile-menu-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); z-index: 199; opacity: 0; visibility: hidden; transition: var(--transition); }
          .mobile-menu-overlay.open { opacity: 1; visibility: visible; }
          .mobile-nav { position: fixed; top: 0; right: -100%; width: 85%; max-width: 320px; height: 100%; background: white; z-index: 200; transition: right 0.3s ease; display: flex; flex-direction: column; box-shadow: var(--shadow-lg); }
          .mobile-nav.open { right: 0; }
          .mobile-nav-header { padding: 1.5rem; background: linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%); color: white; }
          .mobile-nav-user { display: flex; align-items: center; gap: 1rem; }
          .mobile-nav-avatar { width: 48px; height: 48px; border-radius: 50%; background: rgba(255,255,255,0.2); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 1.125rem; }
          .mobile-nav-user-info { display: flex; flex-direction: column; gap: 0.25rem; }
          .mobile-nav-name { font-weight: 600; font-size: 1rem; }
          .mobile-nav-email { font-size: 0.75rem; opacity: 0.8; }
          .mobile-nav-items { flex: 1; overflow-y: auto; padding: 0.5rem 0; }
          .mobile-nav-item { display: flex; align-items: center; gap: 1rem; padding: 1rem 1.5rem; width: 100%; background: none; border: none; cursor: pointer; font-size: 1rem; color: var(--gray-700); transition: var(--transition); text-align: left; position: relative; }
          .mobile-nav-item:hover { background: var(--gray-50); }
          .mobile-nav-item.active { background: var(--primary-light); color: var(--primary); font-weight: 500; }
          .mobile-nav-arrow { margin-left: auto; font-size: 0.75rem; color: var(--gray-400); }
          .mobile-nav-footer { padding: 1rem 1.5rem; border-top: 1px solid var(--gray-200); }
          .mobile-logout-btn { display: flex; align-items: center; gap: 1rem; width: 100%; padding: 0.75rem 1rem; background: #FEE2E2; border: none; border-radius: var(--radius-md); color: var(--danger); font-weight: 500; cursor: pointer; transition: var(--transition); }
          .mobile-logout-btn:hover { background: #FECACA; }
          .mobile-bottom-nav { position: fixed; bottom: 0; left: 0; right: 0; background: white; display: flex; justify-content: space-around; align-items: center; padding: 0.5rem 0.75rem; box-shadow: 0 -2px 10px rgba(0,0,0,0.05); border-top: 1px solid var(--gray-200); z-index: 90; }
          .mobile-bottom-nav-item { display: flex; flex-direction: column; align-items: center; gap: 0.25rem; background: none; border: none; cursor: pointer; padding: 0.5rem; border-radius: var(--radius-md); transition: var(--transition); color: var(--gray-500); }
          .mobile-bottom-nav-item i { font-size: 1.25rem; }
          .mobile-bottom-nav-item span { font-size: 0.7rem; font-weight: 500; }
          .mobile-bottom-nav-item.active { color: var(--primary); background: var(--primary-light); }
          .dashboard-main { padding: 1rem; padding-bottom: 70px; }
        }

        /* Main Content */
        .dashboard-main { max-width: 1280px; margin: 0 auto; padding: 2rem 1.5rem; }

        /* Cache navigation pendant appel/conférence */
        .call-active .dashboard-header, .call-active .tab-navigation,
        .call-active .mobile-header, .call-active .mobile-bottom-nav,
        .conference-active .dashboard-header, .conference-active .tab-navigation,
        .conference-active .mobile-header, .conference-active .mobile-bottom-nav {
          display: none !important;
        }
        .call-active .dashboard-main, .conference-active .dashboard-main {
          padding: 0 !important; margin: 0 !important;
          height: 100vh !important; overflow: hidden !important;
        }
        .conference-tab { padding: 0 !important; margin: 0 !important; height: 100% !important; }

        /* Welcome Section */
        .welcome-section { background: linear-gradient(135deg, var(--primary-light) 0%, #ECFDF5 100%); padding: 2rem; border-radius: var(--radius-lg); margin-bottom: 2rem; text-align: center; }
        .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 1.5rem; margin-bottom: 2rem; }
        .stat-card { background: white; padding: 1.5rem; border-radius: var(--radius-lg); box-shadow: var(--shadow-sm); display: flex; align-items: center; gap: 1rem; transition: var(--transition); border: 1px solid var(--gray-200); }
        .stat-card:hover { transform: translateY(-2px); box-shadow: var(--shadow-md); }
        .tab-content { background: white; border-radius: var(--radius-lg); padding: 2rem; box-shadow: var(--shadow-sm); border: 1px solid var(--gray-200); }
        .next-appointment-card { border: 2px solid var(--primary); background: var(--primary-light); border-radius: 8px; padding: 1rem; }

        /* Modal */
        .modal-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.6); display: flex; justify-content: center; align-items: center; z-index: 1000; }
        .modal-content { background: white; padding: 2rem; border-radius: var(--radius-lg); max-width: 450px; width: 90%; text-align: center; }
        .modal-actions { margin-top: 1.5rem; display: flex; justify-content: center; gap: 1rem; }
        .btn-secondary { padding: 0.75rem 1.5rem; border-radius: var(--radius-md); background: var(--gray-200); border: none; color: var(--gray-700); font-weight: 600; cursor: pointer; }
        .btn-danger { padding: 0.75rem 1.5rem; border-radius: var(--radius-md); border: none; background: var(--danger); color: white; font-weight: 600; cursor: pointer; }

        /* Messagerie fullscreen */
        .messaging-fullscreen-wrapper { height: calc(100vh - 180px); min-height: 500px; border-radius: var(--radius-lg); overflow: hidden; }
        @media (max-width: 768px) {
          .messaging-fullscreen-wrapper { height: calc(100vh - 160px); min-height: 400px; }
          .messaging-fullscreen-wrapper--active { position: fixed !important; top: 0; left: 0; right: 0; bottom: 0; height: 100% !important; width: 100% !important; z-index: 9999 !important; border-radius: 0 !important; }
        }

        /* Responsive */
        @media (max-width: 640px) {
          .dashboard-main { padding: 1rem; padding-bottom: 70px; }
          .tab-content { padding: 1.5rem; }
          .stats-grid { gap: 1rem; }
          .stat-card { padding: 1rem; }
          .welcome-section { padding: 1.5rem; }
        }
      `}</style>

      <div className={`dashboard-container ${callActive ? 'call-active' : ''} ${isConferenceActive ? 'conference-active' : ''}`}>
        <header className="dashboard-header">
          <div className="header-content">
            <div className="logo"><i className="fas fa-heartbeat"></i><span>Karangue Santé</span></div>
            <div className="user-menu">
              <div className="avatar">{user?.firstname?.[0]}{user?.lastname?.[0]}</div>
              <button onClick={handleLogout} className="logout-btn"><i className="fas fa-sign-out-alt"></i><span>Déconnexion</span></button>
            </div>
          </div>
        </header>

        <main className="dashboard-main">
          {!shouldHideNavigation && (isMobile ? <MobileMenu /> : <DesktopMenu />)}
          {renderTabContent()}
        </main>

        {cancelModal.isOpen && cancelModal.appointment && (
          <div className="modal-overlay">
            <div className="modal-content">
              <h3 style={{ marginBottom: '1rem' }}>Confirmer l'annulation</h3>
              <p>Annuler votre rendez-vous du <strong>{formatDate(cancelModal.appointment?.date)}</strong> avec <strong>Dr. {cancelModal.appointment?.doctor?.firstname} {cancelModal.appointment?.doctor?.lastname}</strong> ?</p>
              <div className="modal-actions">
                <button className="btn-secondary" onClick={() => setCancelModal({ isOpen: false, appointment: null })}>Retour</button>
                <button className="btn-danger" onClick={() => handleCancelAppointment(cancelModal.appointment._id)}>Confirmer</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default PatientDashboard;