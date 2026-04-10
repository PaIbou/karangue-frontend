// PatientDashboard.js - VERSION PROFESSIONNELLE AVEC THÈME MÉDICAL MODERNE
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
  
  // État pour l'onglet actif
  const [activeTab, setActiveTab] = useState(() => {
    return localStorage.getItem('patientActiveTab') || 'dashboard';
  });
  
  // Sidebar collapsed state
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  // États pour la conférence
  const [callActive, setCallActive] = useState(false);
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

  const isMountedRef = React.useRef(true);
  const { playSentSound } = useNotificationSound();

  // Persistance de l'onglet actif
  useEffect(() => {
    localStorage.setItem('patientActiveTab', activeTab);
  }, [activeTab]);

  useEffect(() => {
    setIsConferenceActive(activeTab === 'conference' && isInConferenceRoom);
  }, [activeTab, isInConferenceRoom]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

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
      console.error('Erreur:', error);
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
      if (isMountedRef.current) {
        setAppointments(res.data);
      }
    } catch (error) {
      console.error('Erreur:', error);
    }
  }, []);

  const fetchSpecialties = useCallback(async () => {
    try {
      const res = await api.get('/appointments/specialties');
      if (isMountedRef.current) {
        setSpecialties(res.data);
      }
    } catch (error) {
      console.error('Erreur:', error);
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
      console.error('Erreur:', error);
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
      console.error('Erreur:', error);
    } finally {
      if (isMountedRef.current) {
        setIsSearchLoading(false);
      }
    }
  }, []);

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
      console.error('Erreur:', error);
      alert('Erreur: ' + (error.response?.data?.msg || 'Créneau déjà réservé'));
    }
  }, [fetchPatientAppointments]);

  const handleCancelAppointment = useCallback(async (appointmentId) => {
    try {
      await api.post(`/appointments/cancel/${appointmentId}`, {});
      alert('Rendez-vous annulé avec succès !');
      await fetchPatientAppointments();
      setCancelModal({ isOpen: false, appointment: null });
    } catch (error) {
      console.error('Erreur:', error);
      alert('Erreur: ' + (error.response?.data?.msg || 'Erreur serveur'));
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
      setProfileMessage('Veuillez corriger les erreurs.');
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
      console.error('Erreur:', err);
      setProfileMessage('Erreur lors de la mise à jour.');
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

  const handleEnterConferenceRoom = useCallback(() => {
    setIsInConferenceRoom(true);
  }, []);

  const handleLeaveConferenceRoom = useCallback(() => {
    setIsInConferenceRoom(false);
  }, []);

  // Menu items pour la sidebar
  const menuItems = [
    { id: 'dashboard', label: 'Tableau de bord', icon: '📊', color: '#3B82F6' },
    { id: 'search', label: 'Prendre RDV', icon: '📅', color: '#10B981' },
    { id: 'profile-card', label: 'Ma Fiche', icon: '📋', color: '#8B5CF6' },
    { id: 'medical-record', label: 'Dossier Médical', icon: '🏥', color: '#EF4444' },
    { id: 'profile', label: 'Mon Profil', icon: '👤', color: '#F59E0B' },
    { id: 'messaging', label: 'Messagerie', icon: '💬', color: '#06B6D4' },
    { id: 'teleconsultation', label: 'Téléconsultation', icon: '🎥', color: '#EC4899' },
    { id: 'conference', label: 'Conférence', icon: '📹', color: '#14B8A6' },
    { id: 'prescriptions', label: 'Ordonnances', icon: '📄', color: '#F97316' },
    { id: 'documents', label: 'Documents', icon: '📁', color: '#6366F1' },
  ];

  // Rendu du tableau de bord modernisé
  const renderDashboardTab = useCallback(() => {
    const { futureAppointments, pastAppointments, nextAppointment } = appointmentStats;

    return (
      <div className="dashboard-modern">
        {/* En-tête de bienvenue */}
        <div className="welcome-header">
          <div className="welcome-text">
            <h1>
              Bonjour, {user?.firstname} {user?.lastname}
              <span className="wave-emoji">👋</span>
            </h1>
            <p>Bienvenue sur votre espace santé. Gérez vos consultations et votre dossier médical.</p>
          </div>
          <div className="date-badge">
            {new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
          </div>
        </div>

        {/* Cartes statistiques */}
        <div className="stats-grid-modern">
          <div className="stat-card-modern blue">
            <div className="stat-icon">📅</div>
            <div className="stat-info">
              <h3>{futureAppointments.length}</h3>
              <p>Rendez-vous à venir</p>
            </div>
          </div>
          <div className="stat-card-modern green">
            <div className="stat-icon">✅</div>
            <div className="stat-info">
              <h3>{pastAppointments.length}</h3>
              <p>Consultations terminées</p>
            </div>
          </div>
          <div className="stat-card-modern orange">
            <div className="stat-icon">🏥</div>
            <div className="stat-info">
              <h3>{(user?.medicalHistoryNotes?.length > 0 ? '✓' : '📋')}</h3>
              <p>Dossier médical</p>
            </div>
          </div>
          <div className="stat-card-modern purple">
            <div className="stat-icon">💬</div>
            <div className="stat-info">
              <h3>✓</h3>
              <p>Messagerie active</p>
            </div>
          </div>
        </div>

        {/* Section accès rapide */}
        <div className="quick-access-section">
          <h2 className="section-title-modern">
            <span className="title-icon">⚡</span>
            Accès rapide
          </h2>
          <div className="quick-access-grid">
            <div className="quick-card" onClick={() => setActiveTab('search')}>
              <div className="quick-icon">📅</div>
              <h4>Prendre RDV</h4>
              <p>Réservez une consultation</p>
            </div>
            <div className="quick-card" onClick={() => setActiveTab('messaging')}>
              <div className="quick-icon">💬</div>
              <h4>Messagerie</h4>
              <p>Contactez votre médecin</p>
            </div>
            <div className="quick-card" onClick={() => setActiveTab('teleconsultation')}>
              <div className="quick-icon">🎥</div>
              <h4>Téléconsultation</h4>
              <p>Consultez à distance</p>
            </div>
            <div className="quick-card" onClick={() => setActiveTab('documents')}>
              <div className="quick-icon">📁</div>
              <h4>Documents</h4>
              <p>Vos résultats</p>
            </div>
          </div>
        </div>

        {/* Prochain rendez-vous */}
        {nextAppointment && (
          <div className="next-appointment-section">
            <h2 className="section-title-modern">
              <span className="title-icon">⏰</span>
              Prochain rendez-vous
            </h2>
            <div className="next-appointment-card">
              <div className="appointment-doctor-info">
                <div className="doctor-avatar">
                  👨‍⚕️
                </div>
                <div>
                  <h3>Dr. {nextAppointment.doctor?.firstname} {nextAppointment.doctor?.lastname}</h3>
                  <p>{nextAppointment.doctor?.specialty || 'Médecin généraliste'}</p>
                </div>
              </div>
              <div className="appointment-datetime">
                <div className="datetime-icon">📅</div>
                <div>
                  <p className="date">{new Date(nextAppointment.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
                  <p className="time">{new Date(nextAppointment.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</p>
                </div>
              </div>
              <button className="btn-modern-outline" onClick={() => setActiveTab('teleconsultation')}>
                Rejoindre
              </button>
            </div>
          </div>
        )}

        {/* Liste des rendez-vous */}
        <div className="appointments-section">
          <h2 className="section-title-modern">
            <span className="title-icon">📋</span>
            Vos rendez-vous
          </h2>
          <div className="appointments-table">
            <div className="table-header">
              <span>Médecin</span>
              <span>Date & Heure</span>
              <span>Statut</span>
              <span>Action</span>
            </div>
            {futureAppointments.slice(0, 5).map(appointment => (
              <div key={appointment._id} className="table-row">
                <span className="doctor-name">
                  Dr. {appointment.doctor?.firstname} {appointment.doctor?.lastname}
                </span>
                <span className="appointment-date">
                  {new Date(appointment.date).toLocaleDateString('fr-FR')} à {new Date(appointment.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                </span>
                <span className="status-badge confirmed">Confirmé</span>
                <button 
                  className="action-btn cancel" 
                  onClick={() => openCancelModal(appointment)}
                  disabled={!canCancelAppointment(appointment.date)}
                >
                  Annuler
                </button>
              </div>
            ))}
            {futureAppointments.length === 0 && (
              <div className="empty-state">
                <p>Aucun rendez-vous programmé</p>
                <button className="btn-modern-primary" onClick={() => setActiveTab('search')}>
                  Prendre un rendez-vous
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }, [user, appointmentStats, formatDate, canCancelAppointment, openCancelModal]);

  // Rendu simplifié des autres onglets (pour la concision, garder la logique existante)
  const renderSearchAppointmentTab = useCallback(() => (
    <div className="search-container-modern">
      <h2 className="section-title-modern">
        <span className="title-icon">🔍</span>
        Trouver un rendez-vous
      </h2>
      
      {!isSearching ? (
        <div className="search-start">
          <button className="btn-modern-primary large" onClick={startNewAppointmentSearch}>
            + Commencer une recherche
          </button>
        </div>
      ) : (
        <>
          <div className="steps-modern">
            <div className={`step-modern ${searchStep >= 1 ? 'active' : ''}`}>
              <div className="step-circle">1</div>
              <span>Spécialité</span>
            </div>
            <div className={`step-modern ${searchStep >= 2 ? 'active' : ''}`}>
              <div className="step-circle">2</div>
              <span>Médecin</span>
            </div>
            <div className={`step-modern ${searchStep >= 3 ? 'active' : ''}`}>
              <div className="step-circle">3</div>
              <span>Creneau</span>
            </div>
          </div>

          {searchStep === 1 && (
            <div className="specialties-grid-modern">
              {specialties.map(specialty => (
                <button key={specialty} onClick={() => handleSpecialtySelect(specialty)} className="specialty-card-modern">
                  {specialty}
                </button>
              ))}
            </div>
          )}

          {searchStep === 2 && (
            <>
              <button className="back-btn" onClick={() => setSearchStep(1)}>← Retour</button>
              <div className="doctors-grid-modern">
                {doctors.map(doctor => (
                  <button key={doctor._id} onClick={() => handleDoctorSelect(doctor._id)} className="doctor-card-modern">
                    Dr. {doctor.firstname} {doctor.lastname}
                    <small>{doctor.specialty}</small>
                  </button>
                ))}
              </div>
            </>
          )}

          {searchStep === 3 && (
            <>
              <button className="back-btn" onClick={() => setSearchStep(2)}>← Retour</button>
              <div className="slots-grid-modern">
                {availableSlots.map(slot => (
                  <button key={slot._id} onClick={() => handleReserveAppointment(slot._id)} className="slot-card-modern">
                    {formatDate(slot.date)}
                  </button>
                ))}
              </div>
            </>
          )}

          <button className="cancel-search-btn" onClick={cancelSearch}>Annuler la recherche</button>
        </>
      )}
    </div>
  ), [isSearching, searchStep, specialties, doctors, availableSlots, isSearchLoading, startNewAppointmentSearch, cancelSearch, handleSpecialtySelect, handleDoctorSelect, handleReserveAppointment, formatDate]);

  const renderPatientCardTab = useCallback(() => (
    <div className="profile-card-modern">
      <h2 className="section-title-modern">
        <span className="title-icon">📋</span>
        Ma Fiche Patient
      </h2>
      <div className="info-grid-modern">
        <div className="info-group">
          <label>Prénom & Nom</label>
          <p>{user?.firstname} {user?.lastname}</p>
        </div>
        <div className="info-group">
          <label>Email</label>
          <p>{user?.email}</p>
        </div>
        <div className="info-group">
          <label>Téléphone</label>
          <p>{user?.phone || 'Non spécifié'}</p>
        </div>
        <div className="info-group">
          <label>Adresse</label>
          <p>{user?.address || 'Non spécifiée'}</p>
        </div>
        <div className="info-group">
          <label>Date de naissance</label>
          <p>{user?.dateOfBirth ? new Date(user.dateOfBirth).toLocaleDateString('fr-FR') : 'Non spécifiée'}</p>
        </div>
        <div className="info-group">
          <label>Groupe sanguin</label>
          <p className="blood-type">{user?.bloodType || 'Inconnu'}</p>
        </div>
        <div className="info-group full-width">
          <label>Antécédents médicaux</label>
          <p className="medical-notes">{user?.medicalHistoryNotes || 'Aucune note'}</p>
        </div>
      </div>
      <button className="btn-modern-primary" onClick={() => setActiveTab('profile')}>
        Modifier mon profil
      </button>
    </div>
  ), [user]);

  const renderProfileTab = useCallback(() => (
    <div className="profile-edit-modern">
      <h2 className="section-title-modern">
        <span className="title-icon">✏️</span>
        Modifier mon profil
      </h2>
      {profileMessage && <div className={`alert-modern ${profileMessage.includes('succès') ? 'success' : 'error'}`}>{profileMessage}</div>}
      <form onSubmit={handleProfileUpdate}>
        <div className="form-grid-modern">
          <div className="form-group">
            <label>Prénom *</label>
            <input type="text" name="firstname" value={profileData.firstname} onChange={handleProfileChange} className={!validation.firstname ? 'error' : ''} />
          </div>
          <div className="form-group">
            <label>Nom *</label>
            <input type="text" name="lastname" value={profileData.lastname} onChange={handleProfileChange} className={!validation.lastname ? 'error' : ''} />
          </div>
          <div className="form-group full-width">
            <label>Email *</label>
            <input type="email" name="email" value={profileData.email} onChange={handleProfileChange} className={!validation.email ? 'error' : ''} />
          </div>
          <div className="form-group">
            <label>Téléphone</label>
            <input type="tel" name="phone" value={profileData.phone} onChange={handleProfileChange} />
          </div>
          <div className="form-group">
            <label>Adresse</label>
            <textarea name="address" value={profileData.address} onChange={handleProfileChange} rows="2" />
          </div>
          <div className="form-group">
            <label>Date de naissance</label>
            <input type="date" name="dateOfBirth" value={profileData.dateOfBirth} onChange={handleProfileChange} />
          </div>
          <div className="form-group">
            <label>Poids (kg)</label>
            <input type="number" name="weight" value={profileData.weight} onChange={handleProfileChange} className={!validation.weight ? 'error' : ''} />
          </div>
          <div className="form-group">
            <label>Groupe sanguin</label>
            <select name="bloodType" value={profileData.bloodType} onChange={handleProfileChange}>
              <option value="">Sélectionner</option>
              <option value="A+">A+</option>
              <option value="A-">A-</option>
              <option value="B+">B+</option>
              <option value="B-">B-</option>
              <option value="AB+">AB+</option>
              <option value="AB-">AB-</option>
              <option value="O+">O+</option>
              <option value="O-">O-</option>
            </select>
          </div>
          <div className="form-group full-width">
            <label>Antécédents médicaux</label>
            <textarea name="medicalHistoryNotes" value={profileData.medicalHistoryNotes} onChange={handleProfileChange} rows="4" />
          </div>
        </div>
        <button type="submit" className="btn-modern-primary" disabled={isProfileSaving}>
          {isProfileSaving ? 'Enregistrement...' : 'Enregistrer les modifications'}
        </button>
      </form>
    </div>
  ), [profileData, validation, profileMessage, handleProfileChange, handleProfileUpdate, isProfileSaving]);

  const renderMessagingTab = useCallback(() => <PatientMessaging />, []);
  const renderTeleconsultationTab = useCallback(() => <PatientCalling setActiveTab={setActiveTab} onCallStatusChange={handleCallStatusChange} />, [setActiveTab, handleCallStatusChange]);
  const renderConferenceTab = useCallback(() => (
    <CommunicationRoom user={user} onEnterRoom={handleEnterConferenceRoom} onLeaveRoom={handleLeaveConferenceRoom} />
  ), [user, handleEnterConferenceRoom, handleLeaveConferenceRoom]);
  const renderPrescriptionsTab = useCallback(() => <PatientPrescriptions />, []);
  const renderDocumentsTab = useCallback(() => <PatientDocuments />, []);
  const renderMedicalRecordTab = useCallback(() => <PatientMedicalDossier user={user} />, [user]);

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

  if (isLoading) {
    return (
      <div className="loading-modern">
        <div className="spinner"></div>
        <p>Chargement de votre espace santé...</p>
      </div>
    );
  }

  return (
    <>
      <style>{`
        /* Font & Reset */
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap');
        
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }

        body {
          font-family: 'Inter', sans-serif;
          background: #F1F5F9;
        }

        /* Layout Principal avec Sidebar */
        .app-layout {
          display: flex;
          min-height: 100vh;
          background: #F1F5F9;
        }

        /* Sidebar Moderne */
        .sidebar-modern {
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

        .sidebar-modern.collapsed {
          width: 80px;
        }

        .sidebar-modern.collapsed .menu-item span:not(.menu-icon),
        .sidebar-modern.collapsed .logo-text,
        .sidebar-modern.collapsed .version {
          display: none;
        }

        .sidebar-modern.collapsed .menu-item {
          justify-content: center;
          padding: 12px;
        }

        .sidebar-modern.collapsed .menu-icon {
          margin-right: 0;
          font-size: 1.5rem;
        }

        /* Logo */
        .logo-modern {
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

        /* Footer Sidebar */
        .sidebar-footer {
          margin-top: auto;
          padding: 20px;
          border-top: 1px solid rgba(255,255,255,0.1);
          font-size: 0.75rem;
          text-align: center;
          color: rgba(255,255,255,0.5);
        }

        /* Main Content */
        .main-content {
          flex: 1;
          margin-left: 280px;
          transition: margin-left 0.3s ease;
          min-height: 100vh;
        }

        .main-content.sidebar-collapsed {
          margin-left: 80px;
        }

        /* Header Moderne */
        .header-modern {
          background: white;
          padding: 16px 32px;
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

        .header-right {
          display: flex;
          align-items: center;
          gap: 20px;
        }

        .user-info-modern {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .user-avatar {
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

        .logout-btn-modern {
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

        .logout-btn-modern:hover {
          background: #FEF2F2;
        }

        /* Content Area */
        .content-area {
          padding: 32px;
        }

        /* ========== STYLES DES ONGLETS ========== */
        
        /* Dashboard Moderne */
        .dashboard-modern {
          max-width: 1400px;
          margin: 0 auto;
        }

        .welcome-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 32px;
        }

        .welcome-text h1 {
          font-size: 1.75rem;
          font-weight: 700;
          color: #1E293B;
          margin-bottom: 8px;
        }

        .wave-emoji {
          margin-left: 8px;
        }

        .welcome-text p {
          color: #64748B;
        }

        .date-badge {
          background: white;
          padding: 8px 16px;
          border-radius: 40px;
          font-size: 0.875rem;
          color: #64748B;
          box-shadow: 0 1px 2px rgba(0,0,0,0.05);
        }

        .stats-grid-modern {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 20px;
          margin-bottom: 32px;
        }

        .stat-card-modern {
          background: white;
          padding: 20px;
          border-radius: 16px;
          display: flex;
          align-items: center;
          gap: 16px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
          transition: transform 0.2s, box-shadow 0.2s;
        }

        .stat-card-modern:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);
        }

        .stat-icon {
          width: 48px;
          height: 48px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.5rem;
        }

        .stat-card-modern.blue .stat-icon { background: #EFF6FF; }
        .stat-card-modern.green .stat-icon { background: #ECFDF5; }
        .stat-card-modern.orange .stat-icon { background: #FFF7ED; }
        .stat-card-modern.purple .stat-icon { background: #F5F3FF; }

        .stat-info h3 {
          font-size: 1.5rem;
          font-weight: 700;
          color: #1E293B;
        }

        .stat-info p {
          font-size: 0.875rem;
          color: #64748B;
        }

        .section-title-modern {
          font-size: 1.25rem;
          font-weight: 600;
          color: #1E293B;
          margin-bottom: 20px;
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .title-icon {
          font-size: 1.25rem;
        }

        .quick-access-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 20px;
          margin-bottom: 32px;
        }

        .quick-card {
          background: white;
          padding: 20px;
          border-radius: 16px;
          text-align: center;
          cursor: pointer;
          transition: all 0.2s;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }

        .quick-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1);
        }

        .quick-icon {
          font-size: 2rem;
          margin-bottom: 12px;
        }

        .quick-card h4 {
          font-size: 1rem;
          font-weight: 600;
          margin-bottom: 4px;
          color: #1E293B;
        }

        .quick-card p {
          font-size: 0.75rem;
          color: #64748B;
        }

        .next-appointment-card {
          background: linear-gradient(135deg, #3B82F6, #2563EB);
          border-radius: 16px;
          padding: 24px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 16px;
          margin-bottom: 32px;
        }

        .appointment-doctor-info {
          display: flex;
          align-items: center;
          gap: 16px;
          color: white;
        }

        .doctor-avatar {
          width: 56px;
          height: 56px;
          background: rgba(255,255,255,0.2);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.75rem;
        }

        .appointment-doctor-info h3 {
          font-size: 1.125rem;
          font-weight: 600;
          margin-bottom: 4px;
        }

        .appointment-doctor-info p {
          font-size: 0.875rem;
          opacity: 0.9;
        }

        .appointment-datetime {
          display: flex;
          align-items: center;
          gap: 12px;
          color: white;
        }

        .datetime-icon {
          font-size: 1.5rem;
        }

        .appointment-datetime .date {
          font-weight: 600;
        }

        .appointment-datetime .time {
          font-size: 0.875rem;
          opacity: 0.9;
        }

        .btn-modern-outline {
          background: rgba(255,255,255,0.2);
          border: 1px solid rgba(255,255,255,0.3);
          padding: 10px 24px;
          border-radius: 40px;
          color: white;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
        }

        .btn-modern-outline:hover {
          background: rgba(255,255,255,0.3);
        }

        .appointments-table {
          background: white;
          border-radius: 16px;
          overflow: hidden;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }

        .table-header {
          display: grid;
          grid-template-columns: 2fr 2fr 1fr 1fr;
          background: #F8FAFC;
          padding: 16px 20px;
          font-weight: 600;
          color: #475569;
          border-bottom: 1px solid #E2E8F0;
        }

        .table-row {
          display: grid;
          grid-template-columns: 2fr 2fr 1fr 1fr;
          padding: 16px 20px;
          align-items: center;
          border-bottom: 1px solid #F1F5F9;
        }

        .table-row:hover {
          background: #F8FAFC;
        }

        .doctor-name {
          font-weight: 500;
          color: #1E293B;
        }

        .status-badge {
          display: inline-block;
          padding: 4px 12px;
          border-radius: 40px;
          font-size: 0.75rem;
          font-weight: 600;
          width: fit-content;
        }

        .status-badge.confirmed {
          background: #DCFCE7;
          color: #166534;
        }

        .action-btn {
          padding: 6px 12px;
          border-radius: 8px;
          border: none;
          font-size: 0.75rem;
          cursor: pointer;
          width: fit-content;
        }

        .action-btn.cancel {
          background: #FEF2F2;
          color: #EF4444;
        }

        .action-btn.cancel:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .empty-state {
          text-align: center;
          padding: 48px;
          color: #64748B;
        }

        .btn-modern-primary {
          background: #3B82F6;
          color: white;
          border: none;
          padding: 10px 24px;
          border-radius: 40px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
        }

        .btn-modern-primary:hover {
          background: #2563EB;
          transform: translateY(-1px);
        }

        .btn-modern-primary.large {
          padding: 14px 32px;
          font-size: 1rem;
        }

        /* Styles Recherche */
        .search-container-modern {
          background: white;
          border-radius: 16px;
          padding: 32px;
          max-width: 900px;
          margin: 0 auto;
        }

        .search-start {
          text-align: center;
          padding: 40px;
        }

        .steps-modern {
          display: flex;
          justify-content: center;
          gap: 48px;
          margin-bottom: 32px;
        }

        .step-modern {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
          opacity: 0.5;
        }

        .step-modern.active {
          opacity: 1;
        }

        .step-circle {
          width: 40px;
          height: 40px;
          background: #E2E8F0;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
          color: #64748B;
        }

        .step-modern.active .step-circle {
          background: #3B82F6;
          color: white;
        }

        .specialties-grid-modern,
        .doctors-grid-modern,
        .slots-grid-modern {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
          gap: 16px;
          margin: 24px 0;
        }

        .specialty-card-modern,
        .doctor-card-modern,
        .slot-card-modern {
          padding: 16px;
          border: 1px solid #E2E8F0;
          border-radius: 12px;
          background: white;
          cursor: pointer;
          transition: all 0.2s;
          text-align: center;
        }

        .specialty-card-modern:hover,
        .doctor-card-modern:hover,
        .slot-card-modern:hover {
          border-color: #3B82F6;
          background: #EFF6FF;
          transform: translateY(-2px);
        }

        .doctor-card-modern {
          display: flex;
          flex-direction: column;
        }

        .doctor-card-modern small {
          font-size: 0.75rem;
          color: #64748B;
          margin-top: 4px;
        }

        .back-btn {
          background: none;
          border: none;
          color: #3B82F6;
          cursor: pointer;
          margin-bottom: 16px;
          font-weight: 500;
        }

        .cancel-search-btn {
          background: none;
          border: 1px solid #E2E8F0;
          padding: 8px 16px;
          border-radius: 8px;
          cursor: pointer;
          margin-top: 24px;
          width: 100%;
        }

        /* Profile Card */
        .profile-card-modern {
          background: white;
          border-radius: 16px;
          padding: 32px;
          max-width: 800px;
          margin: 0 auto;
        }

        .info-grid-modern {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 24px;
          margin-bottom: 32px;
        }

        .info-group {
          border-bottom: 1px solid #E2E8F0;
          padding-bottom: 12px;
        }

        .info-group.full-width {
          grid-column: span 2;
        }

        .info-group label {
          font-size: 0.75rem;
          color: #64748B;
          display: block;
          margin-bottom: 4px;
        }

        .info-group p {
          font-weight: 500;
          color: #1E293B;
        }

        .blood-type {
          color: #EF4444;
          font-weight: 600;
        }

        .medical-notes {
          background: #F8FAFC;
          padding: 12px;
          border-radius: 8px;
          font-style: italic;
        }

        /* Profile Edit */
        .profile-edit-modern {
          background: white;
          border-radius: 16px;
          padding: 32px;
          max-width: 800px;
          margin: 0 auto;
        }

        .form-grid-modern {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 20px;
          margin-bottom: 32px;
        }

        .form-group.full-width {
          grid-column: span 2;
        }

        .form-group label {
          display: block;
          margin-bottom: 8px;
          font-weight: 500;
          color: #475569;
        }

        .form-group input,
        .form-group select,
        .form-group textarea {
          width: 100%;
          padding: 10px 14px;
          border: 1px solid #E2E8F0;
          border-radius: 10px;
          font-family: inherit;
          transition: all 0.2s;
        }

        .form-group input:focus,
        .form-group select:focus,
        .form-group textarea:focus {
          outline: none;
          border-color: #3B82F6;
          box-shadow: 0 0 0 3px rgba(59,130,246,0.1);
        }

        .form-group input.error {
          border-color: #EF4444;
        }

        .alert-modern {
          padding: 12px 16px;
          border-radius: 10px;
          margin-bottom: 20px;
        }

        .alert-modern.success {
          background: #DCFCE7;
          color: #166534;
        }

        .alert-modern.error {
          background: #FEF2F2;
          color: #EF4444;
        }

        /* Loading */
        .loading-modern {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 100vh;
          gap: 16px;
        }

        .spinner {
          width: 48px;
          height: 48px;
          border: 3px solid #E2E8F0;
          border-top-color: #3B82F6;
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        /* Modal */
        .modal-overlay-modern {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0,0,0,0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
        }

        .modal-content-modern {
          background: white;
          padding: 32px;
          border-radius: 20px;
          max-width: 450px;
          width: 90%;
          text-align: center;
        }

        .modal-actions-modern {
          display: flex;
          gap: 16px;
          justify-content: center;
          margin-top: 24px;
        }

        /* Responsive */
        @media (max-width: 1024px) {
          .stats-grid-modern,
          .quick-access-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }

        @media (max-width: 768px) {
          .sidebar-modern {
            transform: translateX(-100%);
            position: fixed;
            z-index: 200;
          }
          
          .sidebar-modern.mobile-open {
            transform: translateX(0);
          }
          
          .main-content {
            margin-left: 0 !important;
          }
          
          .menu-toggle {
            display: block;
          }
          
          .search-bar input {
            width: 150px;
          }
          
          .stats-grid-modern,
          .quick-access-grid {
            grid-template-columns: 1fr;
          }
          
          .table-header,
          .table-row {
            grid-template-columns: 1fr;
            gap: 8px;
          }
          
          .table-header {
            display: none;
          }
          
          .table-row {
            padding: 16px;
          }
          
          .next-appointment-card {
            flex-direction: column;
            text-align: center;
          }
          
          .appointment-datetime {
            justify-content: center;
          }
          
          .info-grid-modern,
          .form-grid-modern {
            grid-template-columns: 1fr;
          }
          
          .info-group.full-width,
          .form-group.full-width {
            grid-column: span 1;
          }
          
          .content-area {
            padding: 16px;
          }
        }

        /* Styles pour conférence active */
        .conference-active .sidebar-modern,
        .conference-active .header-modern {
          display: none !important;
        }
        
        .conference-active .main-content {
          margin-left: 0 !important;
        }
        
        .conference-active .content-area {
          padding: 0 !important;
        }

        .call-active .sidebar-modern,
        .call-active .header-modern {
          display: none !important;
        }
        
        .call-active .main-content {
          margin-left: 0 !important;
        }
        
        .call-active .content-area {
          padding: 0 !important;
        }
      `}</style>

      <div className={`app-layout ${isConferenceActive ? 'conference-active' : ''} ${callActive ? 'call-active' : ''}`}>
        {/* Sidebar Moderne */}
        <div className={`sidebar-modern ${sidebarCollapsed ? 'collapsed' : ''} ${mobileMenuOpen ? 'mobile-open' : ''}`}>
          <div className="logo-modern">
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
          <header className="header-modern">
            <div className="header-left">
              <button className="menu-toggle" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
                ☰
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
            <div className="header-right">
              <div className="user-info-modern">
                <div className="user-avatar">
                  {user?.firstname?.[0]}{user?.lastname?.[0]}
                </div>
                <span>{user?.firstname} {user?.lastname}</span>
              </div>
              <button className="logout-btn-modern" onClick={handleLogout}>
                <span>🚪</span> Déconnexion
              </button>
            </div>
          </header>
          
          <div className="content-area">
            {renderTabContent()}
          </div>
        </div>
      </div>

      {/* Modal d'annulation */}
      {cancelModal.isOpen && cancelModal.appointment && (
        <div className="modal-overlay-modern">
          <div className="modal-content-modern">
            <h3 style={{ marginBottom: '16px' }}>Confirmer l'annulation</h3>
            <p>
              Annuler le rendez-vous du{' '}
              <strong>{formatDate(cancelModal.appointment.date)}</strong> avec{' '}
              <strong>Dr. {cancelModal.appointment?.doctor?.firstname} {cancelModal.appointment?.doctor?.lastname}</strong> ?
            </p>
            <div className="modal-actions-modern">
              <button className="btn-modern-outline" style={{ color: '#64748B', borderColor: '#E2E8F0' }} onClick={() => setCancelModal({ isOpen: false, appointment: null })}>
                Non, annuler
              </button>
              <button className="btn-modern-primary" style={{ background: '#EF4444' }} onClick={() => handleCancelAppointment(cancelModal.appointment._id)}>
                Oui, confirmer
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default PatientDashboard;