// PatientDashboard.js - VERSION COMPLÈTE AVEC SIDEBAR MODERNE (STYLE HEMATRACE)
// Intègre : Dashboard, RDV, Profil, Messagerie, Téléconsultation, Conférence, Ordonnances, Documents, Dossier médical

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

const PatientDashboard = () => {
  const navigate = useNavigate();
  
  // États principaux
  const [activeTab, setActiveTab] = useState(() => localStorage.getItem('patientActiveTab') || 'dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [callActive, setCallActive] = useState(false);
  const [chatFullscreen, setChatFullscreen] = useState(false);
  const [isInConferenceRoom, setIsInConferenceRoom] = useState(false);
  
  // États recherche RDV
  const [specialties, setSpecialties] = useState([]);
  const [selectedSpecialty, setSelectedSpecialty] = useState('');
  const [doctors, setDoctors] = useState([]);
  const [selectedDoctor, setSelectedDoctor] = useState('');
  const [availableSlots, setAvailableSlots] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchStep, setSearchStep] = useState(1);
  const [isSearchLoading, setIsSearchLoading] = useState(false);
  
  // Modal annulation
  const [cancelModal, setCancelModal] = useState({ isOpen: false, appointment: null });
  
  // État profil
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
  
  // Persistance onglet
  useEffect(() => {
    localStorage.setItem('patientActiveTab', activeTab);
  }, [activeTab]);
  
  // Vérification auth
  useEffect(() => {
    const token = localStorage.getItem('token');
    const userType = localStorage.getItem('userType');
    if (!token || userType !== 'patient') navigate('/login');
  }, [navigate]);
  
  // Chargement initial
  useEffect(() => {
    isMountedRef.current = true;
    const loadData = async () => {
      setIsLoading(true);
      try {
        await Promise.all([fetchUserData(), fetchPatientAppointments()]);
      } catch (error) {
        console.error('Erreur chargement:', error);
      } finally {
        if (isMountedRef.current) setIsLoading(false);
      }
    };
    loadData();
    return () => { isMountedRef.current = false; };
  }, []);
  
  // Fermer sidebar sur clic extérieur (mobile)
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (sidebarOpen && !e.target.closest('.modern-sidebar') && !e.target.closest('.menu-toggle')) {
        setSidebarOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [sidebarOpen]);
  
  // API Calls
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
          dateOfBirth: res.data.user.dateOfBirth?.split('T')[0] || '',
          bloodType: res.data.user.bloodType || '',
          medicalHistoryNotes: res.data.user.medicalHistoryNotes || ''
        });
        setValidation({
          firstname: !!res.data.user.firstname,
          lastname: !!res.data.user.lastname,
          email: !!res.data.user.email,
          phone: true, weight: true
        });
      }
    } catch (error) {
      if (error.response?.status === 401) {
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
      console.error('Erreur RDV:', error);
    }
  }, []);
  
  const fetchSpecialties = useCallback(async () => {
    try {
      const res = await api.get('/appointments/specialties');
      if (isMountedRef.current) setSpecialties(res.data);
    } catch (error) {
      console.error('Erreur spécialités:', error);
    }
  }, []);
  
  const fetchDoctorsBySpecialty = useCallback(async (specialty) => {
    setIsSearchLoading(true);
    try {
      const res = await api.get(`/appointments/doctors-by-specialty/${specialty}`);
      if (isMountedRef.current) setDoctors(res.data);
    } catch (error) {
      console.error('Erreur médecins:', error);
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
      console.error('Erreur créneaux:', error);
    } finally {
      if (isMountedRef.current) setIsSearchLoading(false);
    }
  }, []);
  
  // Handlers RDV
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
      alert('Erreur: ' + (error.response?.data?.msg || 'Erreur serveur'));
    }
  }, [fetchPatientAppointments]);
  
  // Handlers Profil
  const validateField = useCallback((name, value) => {
    let isValid = true;
    switch(name) {
      case 'email': isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value); break;
      case 'phone': isValid = value === '' || /^[0-9+\s()-]+$/.test(value); break;
      case 'weight': isValid = value === '' || (parseFloat(value) > 0 && parseFloat(value) < 500); break;
      case 'firstname': case 'lastname': isValid = value.trim() !== ''; break;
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
      };
      const res = await api.put('/users/profile', dataToSend);
      if (isMountedRef.current) {
        setUser(res.data.user);
        setProfileMessage('Profil mis à jour avec succès ! ✅');
        setTimeout(() => setProfileMessage(''), 3000);
      }
    } catch (err) {
      setProfileMessage(`Erreur: ${err.response?.data?.msg || 'Veuillez réessayer.'}`);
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
  
  const handleCallStatusChange = useCallback((status) => {
    setCallActive(status === 'connected');
  }, []);
  
  // Utilitaires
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
    const hoursDiff = (new Date(appointmentDate) - new Date()) / (1000 * 60 * 60);
    return hoursDiff >= 24;
  }, []);
  
  // Statistiques RDV
  const appointmentStats = useMemo(() => {
    const future = appointments.filter(apt => new Date(apt.date) > new Date()).sort((a,b) => new Date(a.date) - new Date(b.date));
    const past = appointments.filter(apt => new Date(apt.date) <= new Date()).sort((a,b) => new Date(b.date) - new Date(a.date));
    return { futureAppointments: future, pastAppointments: past, nextAppointment: future[0] || null };
  }, [appointments]);
  
  // Configuration menu sidebar
  const menuItems = [
    { key: 'dashboard', label: 'Tableau de bord', icon: 'home' },
    { key: 'search', label: 'Prendre Rendez-vous', icon: 'calendar-plus' },
    { key: 'profile-card', label: 'Ma Fiche Patient', icon: 'id-card' },
    { key: 'medical-record', label: 'Dossier Médical', icon: 'folder-medical' },
    { key: 'messaging', label: 'Messagerie', icon: 'comments' },
    { key: 'teleconsultation', label: 'Téléconsultation', icon: 'video' },
    { key: 'conference', label: 'Conférence', icon: 'users' },
    { key: 'prescriptions', label: 'Ordonnances', icon: 'prescription-bottle' },
    { key: 'documents', label: 'Documents', icon: 'file-alt' },
    { key: 'profile', label: 'Paramètres', icon: 'cog' }
  ];
  
  const getCurrentTabLabel = () => {
    const item = menuItems.find(i => i.key === activeTab);
    return item ? item.label : 'Tableau de bord';
  };
  
  // Rendu Dashboard avec cartes
  const renderDashboardTab = useCallback(() => {
    const { futureAppointments, pastAppointments, nextAppointment } = appointmentStats;
    
    return (
      <>
        {/* Cartes statistiques */}
        <div className="stats-grid-modern">
          <div className="stat-card-modern">
            <div className="stat-info">
              <h4>Prochains RDV</h4>
              <div className="stat-number">{futureAppointments.length}</div>
            </div>
            <div className="stat-icon"><i className="fas fa-calendar-check"></i></div>
          </div>
          <div className="stat-card-modern">
            <div className="stat-info">
              <h4>Consultations terminées</h4>
              <div className="stat-number">{pastAppointments.length}</div>
            </div>
            <div className="stat-icon"><i className="fas fa-history"></i></div>
          </div>
          <div className="stat-card-modern">
            <div className="stat-info">
              <h4>Documents</h4>
              <div className="stat-number">-</div>
            </div>
            <div className="stat-icon"><i className="fas fa-folder-open"></i></div>
          </div>
        </div>
        
        {/* Accès rapide */}
        <div className="quick-access">
          <h3 className="section-title-modern"><i className="fas fa-bolt"></i> Accès rapide</h3>
          <div className="quick-grid">
            <button onClick={() => setActiveTab('search')} className="quick-card">
              <i className="fas fa-calendar-plus"></i><span>Prendre RDV</span>
            </button>
            <button onClick={() => setActiveTab('messaging')} className="quick-card">
              <i className="fas fa-comment-dots"></i><span>Messagerie</span>
            </button>
            <button onClick={() => setActiveTab('teleconsultation')} className="quick-card">
              <i className="fas fa-video"></i><span>Appel Vidéo</span>
            </button>
          </div>
        </div>
        
        {/* Bienvenue */}
        <div className="welcome-card">
          <div className="welcome-content">
            <h3>Bienvenue, {user?.firstname} {user?.lastname} !</h3>
            <p>Gérez vos rendez-vous, consultez vos documents et communiquez avec vos médecins.</p>
          </div>
          <div className="welcome-icon"><i className="fas fa-stethoscope"></i></div>
        </div>
        
        {/* Prochain RDV */}
        {nextAppointment && (
          <div className="next-appointment-card">
            <h4><i className="fas fa-calendar-alt"></i> Prochain rendez-vous</h4>
            <div className="next-appointment-details">
              <div className="doctor-name">Dr. {nextAppointment.doctor?.firstname} {nextAppointment.doctor?.lastname}</div>
              <div className="appointment-date">{formatDate(nextAppointment.date)}</div>
            </div>
          </div>
        )}
        
        {/* Liste RDV */}
        <div className="appointments-section">
          <h3 className="section-title-modern">Vos rendez-vous à venir</h3>
          {futureAppointments.length === 0 ? (
            <p className="empty-state">Aucun rendez-vous programmé.</p>
          ) : (
            futureAppointments.map(apt => (
              <div key={apt._id} className="appointment-card-modern">
                <div className="appointment-info">
                  <h4>Dr. {apt.doctor?.firstname} {apt.doctor?.lastname}</h4>
                  <p><i className="fas fa-calendar-alt"></i> {formatDate(apt.date)}</p>
                </div>
                {canCancelAppointment(apt.date) && (
                  <button className="btn-cancel" onClick={() => setCancelModal({ isOpen: true, appointment: apt })}>
                    Annuler
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </>
    );
  }, [user, appointmentStats, formatDate, canCancelAppointment]);
  
  // Rendu recherche RDV
  const renderSearchTab = useCallback(() => (
    <div className="search-container-modern">
      <h2><i className="fas fa-search"></i> Trouver un rendez-vous</h2>
      {!isSearching ? (
        <button className="btn-primary" onClick={() => { setIsSearching(true); fetchSpecialties(); }}>
          <i className="fas fa-plus-circle"></i> Nouvelle recherche
        </button>
      ) : (
        <>
          <div className="search-steps">
            <div className={`step ${searchStep >= 1 ? 'active' : ''}`}><span>1</span> Spécialité</div>
            <div className={`step ${searchStep >= 2 ? 'active' : ''}`}><span>2</span> Médecin</div>
            <div className={`step ${searchStep >= 3 ? 'active' : ''}`}><span>3</span> Créneau</div>
          </div>
          
          {searchStep === 1 && (
            <div className="specialties-grid">
              {specialties.map(spec => (
                <button key={spec} onClick={() => handleSpecialtySelect(spec)} className="specialty-card">
                  {spec}
                </button>
              ))}
            </div>
          )}
          
          {searchStep === 2 && (
            <>
              <button className="btn-back" onClick={() => setSearchStep(1)}>← Changer spécialité</button>
              <div className="doctors-grid">
                {doctors.map(doc => (
                  <button key={doc._id} onClick={() => handleDoctorSelect(doc._id)} className="doctor-card">
                    Dr. {doc.firstname} {doc.lastname}
                  </button>
                ))}
              </div>
            </>
          )}
          
          {searchStep === 3 && (
            <>
              <button className="btn-back" onClick={() => setSearchStep(2)}>← Changer médecin</button>
              <div className="slots-grid">
                {availableSlots.map(slot => (
                  <button key={slot._id} onClick={() => handleReserveAppointment(slot._id)} className="slot-card">
                    {formatDate(slot.date)}
                  </button>
                ))}
              </div>
            </>
          )}
          
          <button className="btn-secondary" onClick={() => { setIsSearching(false); setSearchStep(1); }}>
            Annuler la recherche
          </button>
        </>
      )}
    </div>
  ), [isSearching, searchStep, specialties, doctors, availableSlots, fetchSpecialties, handleSpecialtySelect, handleDoctorSelect, handleReserveAppointment, formatDate]);
  
  // Rendu Fiche Patient
  const renderPatientCardTab = useCallback(() => (
    <div className="patient-card-modern">
      <h2><i className="fas fa-file-alt"></i> Ma Fiche Patient</h2>
      <div className="info-group">
        <div className="info-row"><label>Prénom & Nom</label><span>{user?.firstname} {user?.lastname}</span></div>
        <div className="info-row"><label>Date de naissance</label><span>{user?.dateOfBirth ? new Date(user.dateOfBirth).toLocaleDateString('fr-FR') : 'Non spécifiée'}</span></div>
        <div className="info-row"><label>Email</label><span>{user?.email}</span></div>
        <div className="info-row"><label>Téléphone</label><span>{user?.phone || 'Non spécifié'}</span></div>
        <div className="info-row"><label>Adresse</label><span>{user?.address || 'Non spécifiée'}</span></div>
        <div className="info-row"><label>Groupe sanguin</label><span className="blood-type">{user?.bloodType || 'Inconnu'}</span></div>
        <div className="info-row"><label>Poids</label><span>{user?.weight ? `${user.weight} kg` : 'Non spécifié'}</span></div>
        <div className="info-row full"><label>Antécédents médicaux</label><div className="notes">{user?.medicalHistoryNotes || 'Aucune note'}</div></div>
      </div>
      <button className="btn-primary" onClick={() => setActiveTab('profile')}>Modifier mes informations</button>
    </div>
  ), [user]);
  
  // Rendu Profil (formulaire)
  const renderProfileTab = useCallback(() => (
    <div className="profile-form-modern">
      <h2><i className="fas fa-user-edit"></i> Modifier mon profil</h2>
      {profileMessage && <div className={`alert ${profileMessage.includes('succès') ? 'success' : 'error'}`}>{profileMessage}</div>}
      <form onSubmit={handleProfileUpdate}>
        <div className="form-grid">
          <div className="form-field"><label>Prénom *</label><input name="firstname" value={profileData.firstname} onChange={handleProfileChange} required /></div>
          <div className="form-field"><label>Nom *</label><input name="lastname" value={profileData.lastname} onChange={handleProfileChange} required /></div>
          <div className="form-field"><label>Email *</label><input type="email" name="email" value={profileData.email} onChange={handleProfileChange} required /></div>
          <div className="form-field"><label>Téléphone</label><input name="phone" value={profileData.phone} onChange={handleProfileChange} /></div>
          <div className="form-field full"><label>Adresse</label><textarea name="address" value={profileData.address} onChange={handleProfileChange} rows="2"></textarea></div>
          <div className="form-field"><label>Date de naissance</label><input type="date" name="dateOfBirth" value={profileData.dateOfBirth} onChange={handleProfileChange} /></div>
          <div className="form-field"><label>Poids (kg)</label><input type="number" name="weight" value={profileData.weight} onChange={handleProfileChange} step="0.1" /></div>
          <div className="form-field"><label>Groupe sanguin</label><select name="bloodType" value={profileData.bloodType} onChange={handleProfileChange}><option value="">Sélectionner</option><option>A+</option><option>A-</option><option>B+</option><option>B-</option><option>AB+</option><option>AB-</option><option>O+</option><option>O-</option></select></div>
          <div className="form-field full"><label>Antécédents médicaux</label><textarea name="medicalHistoryNotes" value={profileData.medicalHistoryNotes} onChange={handleProfileChange} rows="4" placeholder="Allergies, maladies chroniques..."></textarea></div>
        </div>
        <button type="submit" className="btn-primary" disabled={isProfileSaving}>{isProfileSaving ? 'Enregistrement...' : 'Enregistrer les modifications'}</button>
      </form>
    </div>
  ), [profileData, profileMessage, isProfileSaving, handleProfileChange, handleProfileUpdate]);
  
  // Autres onglets
  const renderMessagingTab = useCallback(() => <PatientMessaging onChatOpen={setChatFullscreen} />, []);
  const renderTeleconsultationTab = useCallback(() => <PatientCalling setActiveTab={setActiveTab} onCallStatusChange={handleCallStatusChange} />, []);
  const renderConferenceTab = useCallback(() => <CommunicationRoom user={user} onEnterRoom={() => setIsInConferenceRoom(true)} onLeaveRoom={() => setIsInConferenceRoom(false)} />, [user]);
  const renderPrescriptionsTab = useCallback(() => <PatientPrescriptions />, []);
  const renderDocumentsTab = useCallback(() => <PatientDocuments />, []);
  const renderMedicalRecordTab = useCallback(() => <PatientMedicalDossier user={user} />, [user]);
  
  const renderTabContent = useCallback(() => {
    switch(activeTab) {
      case 'dashboard': return renderDashboardTab();
      case 'search': return renderSearchTab();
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
  }, [activeTab, renderDashboardTab, renderSearchTab, renderPatientCardTab, renderProfileTab, renderMessagingTab, renderTeleconsultationTab, renderConferenceTab, renderPrescriptionsTab, renderDocumentsTab, renderMedicalRecordTab]);
  
  // Loading
  if (isLoading) return (
    <div className="loading-screen">
      <div className="spinner"></div>
      <p>Chargement de votre espace patient...</p>
    </div>
  );
  
  const isFullscreenMode = (activeTab === 'teleconsultation' && callActive) || (activeTab === 'conference' && isInConferenceRoom);
  
  return (
    <>
      <style>{`
        /* IMPORTS */
        @import url('https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css');
        
        /* VARIABLES */
        :root {
          --primary: #2563EB;
          --primary-dark: #1E3A5F;
          --primary-light: #3B82F6;
          --secondary: #10B981;
          --danger: #EF4444;
          --warning: #F59E0B;
          --gray-50: #F9FAFB;
          --gray-100: #F3F4F6;
          --gray-200: #E5E7EB;
          --gray-600: #6B7280;
          --gray-800: #1F2937;
          --shadow-sm: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
          --shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
          --shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
          --radius-md: 12px;
          --radius-lg: 20px;
        }
        
        * { margin: 0; padding: 0; box-sizing: border-box; }
        
        body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: var(--gray-50); }
        
        /* LAYOUT PRINCIPAL */
        .modern-dashboard { display: flex; min-height: 100vh; background: var(--gray-100); }
        
        /* SIDEBAR */
        .modern-sidebar {
          width: 280px;
          background: linear-gradient(180deg, var(--primary-dark) 0%, #0F2B44 100%);
          color: white;
          display: flex;
          flex-direction: column;
          position: fixed;
          height: 100vh;
          left: 0;
          top: 0;
          box-shadow: var(--shadow-lg);
          z-index: 100;
          transition: transform 0.3s ease;
        }
        
        .sidebar-header { padding: 1.8rem 1.5rem; border-bottom: 1px solid rgba(255,255,255,0.1); margin-bottom: 1.5rem; }
        .logo { display: flex; align-items: baseline; gap: 6px; font-size: 1.5rem; font-weight: 700; }
        .logo i { font-size: 1.8rem; color: var(--primary-light); }
        .logo-badge { font-size: 0.7rem; background: var(--primary-light); padding: 2px 8px; border-radius: 20px; margin-left: 4px; }
        
        .sidebar-menu { flex: 1; padding: 0 1rem; display: flex; flex-direction: column; gap: 0.3rem; }
        .menu-item {
          display: flex; align-items: center; gap: 12px; padding: 12px 16px;
          border-radius: var(--radius-md); border: none; background: transparent;
          color: #B0C4DE; cursor: pointer; font-size: 0.95rem; font-weight: 500;
          transition: all 0.2s ease; width: 100%; text-align: left;
        }
        .menu-item i { width: 22px; font-size: 1.1rem; }
        .menu-item:hover { background: rgba(96, 165, 250, 0.15); color: white; }
        .menu-item.active { background: rgba(59, 130, 246, 0.2); color: var(--primary-light); border-left: 3px solid var(--primary-light); }
        
        .sidebar-footer { padding: 1.5rem; border-top: 1px solid rgba(255,255,255,0.1); margin-top: auto; }
        .user-info-sidebar { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
        .avatar-small { width: 42px; height: 42px; background: var(--primary-light); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 600; font-size: 1rem; }
        .user-details { display: flex; flex-direction: column; }
        .user-name { font-weight: 600; font-size: 0.9rem; }
        .user-role { font-size: 0.7rem; opacity: 0.7; }
        .logout-btn-sidebar {
          width: 100%; padding: 10px; background: rgba(239,68,68,0.2); border: 1px solid rgba(239,68,68,0.3);
          border-radius: 8px; color: #FCA5A5; cursor: pointer; transition: all 0.2s;
          display: flex; align-items: center; justify-content: center; gap: 8px;
        }
        .logout-btn-sidebar:hover { background: rgba(239,68,68,0.3); color: var(--danger); }
        
        /* MAIN CONTENT */
        .main-content { flex: 1; margin-left: 280px; display: flex; flex-direction: column; min-height: 100vh; }
        
        /* TOPBAR */
        .modern-topbar {
          background: white; padding: 1rem 2rem; display: flex; justify-content: space-between;
          align-items: center; border-bottom: 1px solid var(--gray-200); position: sticky; top: 0; z-index: 99;
        }
        .breadcrumb { display: flex; align-items: center; gap: 8px; color: var(--gray-600); font-size: 0.9rem; }
        .breadcrumb i { font-size: 0.7rem; }
        .breadcrumb .active { color: var(--gray-800); font-weight: 600; }
        .menu-toggle { display: none; background: none; border: none; font-size: 1.5rem; cursor: pointer; color: var(--gray-600); }
        .topbar-actions { display: flex; align-items: center; gap: 1.5rem; }
        .notifications { position: relative; cursor: pointer; color: var(--gray-600); font-size: 1.2rem; }
        .notification-dot { position: absolute; top: -4px; right: -4px; width: 8px; height: 8px; background: var(--danger); border-radius: 50%; border: 2px solid white; }
        
        /* CONTENT AREA */
        .dashboard-content { padding: 2rem; }
        
        /* CARDS STATISTIQUES */
        .stats-grid-modern { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1.5rem; margin-bottom: 2rem; }
        .stat-card-modern {
          background: white; border-radius: var(--radius-lg); padding: 1.5rem;
          display: flex; align-items: center; justify-content: space-between;
          box-shadow: var(--shadow-sm); transition: transform 0.2s, box-shadow 0.2s;
        }
        .stat-card-modern:hover { transform: translateY(-2px); box-shadow: var(--shadow-md); }
        .stat-info h4 { color: var(--gray-600); font-size: 0.8rem; font-weight: 500; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.5px; }
        .stat-number { font-size: 2rem; font-weight: 700; color: var(--gray-800); }
        .stat-icon { width: 50px; height: 50px; background: #EBF4FF; border-radius: 15px; display: flex; align-items: center; justify-content: center; color: var(--primary-light); font-size: 1.5rem; }
        
        /* ACCÈS RAPIDE */
        .quick-access { margin-bottom: 2rem; }
        .section-title-modern { font-size: 1.1rem; font-weight: 600; color: var(--gray-800); margin-bottom: 1rem; display: flex; align-items: center; gap: 8px; }
        .quick-grid { display: flex; gap: 1rem; flex-wrap: wrap; }
        .quick-card {
          flex: 1; min-width: 140px; background: white; border: 1px solid var(--gray-200); border-radius: var(--radius-md);
          padding: 1rem; display: flex; flex-direction: column; align-items: center; gap: 10px;
          cursor: pointer; transition: all 0.2s; background: white;
        }
        .quick-card:hover { border-color: var(--primary-light); box-shadow: var(--shadow-md); transform: translateY(-2px); }
        .quick-card i { font-size: 1.8rem; color: var(--primary-light); }
        .quick-card span { font-weight: 500; color: var(--gray-800); }
        
        /* WELCOME CARD */
        .welcome-card {
          background: linear-gradient(135deg, var(--primary-dark) 0%, var(--primary) 100%);
          border-radius: var(--radius-lg); padding: 1.8rem; margin-bottom: 2rem;
          display: flex; justify-content: space-between; align-items: center; color: white;
        }
        .welcome-content h3 { font-size: 1.3rem; margin-bottom: 0.5rem; }
        .welcome-content p { opacity: 0.9; font-size: 0.9rem; }
        .welcome-icon i { font-size: 3rem; opacity: 0.3; }
        
        /* NEXT APPOINTMENT */
        .next-appointment-card {
          background: white; border-radius: var(--radius-lg); padding: 1.5rem; margin-bottom: 2rem;
          border-left: 4px solid var(--primary-light); box-shadow: var(--shadow-sm);
        }
        .next-appointment-card h4 { color: var(--gray-600); font-size: 0.9rem; margin-bottom: 0.8rem; display: flex; align-items: center; gap: 8px; }
        .doctor-name { font-weight: 700; font-size: 1.1rem; color: var(--gray-800); margin-bottom: 0.3rem; }
        .appointment-date { color: var(--primary-light); font-size: 0.9rem; }
        
        /* APPOINTMENTS LIST */
        .appointments-section { background: white; border-radius: var(--radius-lg); padding: 1.5rem; margin-bottom: 1.5rem; }
        .appointment-card-modern {
          display: flex; justify-content: space-between; align-items: center;
          padding: 1rem; border-bottom: 1px solid var(--gray-200);
        }
        .appointment-card-modern:last-child { border-bottom: none; }
        .appointment-info h4 { font-weight: 600; color: var(--gray-800); margin-bottom: 0.3rem; }
        .appointment-info p { font-size: 0.85rem; color: var(--gray-600); }
        .btn-cancel { background: none; border: 1px solid var(--danger); color: var(--danger); padding: 6px 16px; border-radius: 20px; cursor: pointer; transition: all 0.2s; }
        .btn-cancel:hover { background: var(--danger); color: white; }
        .empty-state { color: var(--gray-600); text-align: center; padding: 2rem; }
        
        /* SEARCH TAB */
        .search-container-modern { background: white; border-radius: var(--radius-lg); padding: 2rem; }
        .search-container-modern h2 { font-size: 1.3rem; margin-bottom: 1.5rem; color: var(--gray-800); }
        .btn-primary { background: var(--primary-light); color: white; border: none; padding: 10px 24px; border-radius: var(--radius-md); cursor: pointer; font-weight: 500; transition: all 0.2s; display: inline-flex; align-items: center; gap: 8px; }
        .btn-primary:hover { background: var(--primary); transform: translateY(-1px); }
        .btn-secondary { background: var(--gray-200); color: var(--gray-600); border: none; padding: 8px 20px; border-radius: var(--radius-md); cursor: pointer; margin-top: 1.5rem; }
        .btn-back { background: none; border: none; color: var(--primary-light); cursor: pointer; margin-bottom: 1rem; display: flex; align-items: center; gap: 6px; }
        .search-steps { display: flex; justify-content: center; gap: 2rem; margin-bottom: 2rem; }
        .step { display: flex; flex-direction: column; align-items: center; gap: 6px; color: var(--gray-600); }
        .step span { width: 32px; height: 32px; background: var(--gray-200); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 600; }
        .step.active { color: var(--primary-light); }
        .step.active span { background: var(--primary-light); color: white; }
        .specialties-grid, .doctors-grid, .slots-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 1rem; margin: 1.5rem 0; }
        .specialty-card, .doctor-card, .slot-card { padding: 1rem; border: 1px solid var(--gray-200); border-radius: var(--radius-md); background: var(--gray-50); cursor: pointer; transition: all 0.2s; text-align: center; }
        .specialty-card:hover, .doctor-card:hover, .slot-card:hover { border-color: var(--primary-light); background: #EBF4FF; transform: translateY(-2px); }
        
        /* PATIENT CARD */
        .patient-card-modern { background: white; border-radius: var(--radius-lg); padding: 2rem; }
        .patient-card-modern h2 { margin-bottom: 1.5rem; color: var(--gray-800); }
        .info-group { display: flex; flex-direction: column; gap: 1rem; margin-bottom: 2rem; }
        .info-row { display: grid; grid-template-columns: 180px 1fr; padding: 0.8rem 0; border-bottom: 1px solid var(--gray-200); }
        .info-row label { font-weight: 600; color: var(--gray-600); }
        .info-row span { color: var(--gray-800); }
        .blood-type { font-weight: 700; color: var(--primary-light); }
        .notes { background: var(--gray-50); padding: 0.8rem; border-radius: var(--radius-md); color: var(--gray-600); font-style: italic; }
        
        /* PROFILE FORM */
        .profile-form-modern { background: white; border-radius: var(--radius-lg); padding: 2rem; }
        .profile-form-modern h2 { margin-bottom: 1.5rem; }
        .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 1rem; margin-bottom: 2rem; }
        .form-field.full { grid-column: span 2; }
        .form-field label { display: block; margin-bottom: 0.4rem; font-weight: 500; color: var(--gray-600); font-size: 0.85rem; }
        .form-field input, .form-field select, .form-field textarea { width: 100%; padding: 0.75rem; border: 1px solid var(--gray-200); border-radius: var(--radius-md); font-family: inherit; transition: border 0.2s; }
        .form-field input:focus, .form-field select:focus, .form-field textarea:focus { outline: none; border-color: var(--primary-light); }
        .alert { padding: 0.8rem; border-radius: var(--radius-md); margin-bottom: 1rem; }
        .alert.success { background: #D1FAE5; color: #065F46; }
        .alert.error { background: #FEE2E2; color: #991B1B; }
        
        /* LOADING */
        .loading-screen { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; background: var(--gray-100); }
        .spinner { width: 50px; height: 50px; border: 3px solid var(--gray-200); border-top-color: var(--primary-light); border-radius: 50%; animation: spin 1s linear infinite; margin-bottom: 1rem; }
        @keyframes spin { to { transform: rotate(360deg); } }
        
        /* FULLSCREEN MODES */
        .fullscreen-mode .modern-sidebar { display: none; }
        .fullscreen-mode .main-content { margin-left: 0; }
        .fullscreen-mode .modern-topbar { display: none; }
        .fullscreen-mode .dashboard-content { padding: 0; height: 100vh; }
        
        /* RESPONSIVE */
        @media (max-width: 768px) {
          .modern-sidebar { transform: translateX(-100%); }
          .modern-sidebar.open { transform: translateX(0); }
          .main-content { margin-left: 0; }
          .menu-toggle { display: block; }
          .modern-topbar { padding: 0.8rem 1rem; }
          .dashboard-content { padding: 1rem; }
          .stats-grid-modern { gap: 1rem; }
          .form-grid { grid-template-columns: 1fr; }
          .form-field.full { grid-column: span 1; }
          .info-row { grid-template-columns: 1fr; gap: 4px; }
          .search-steps { gap: 1rem; }
          .step { font-size: 0.7rem; }
        }
      `}</style>
      
      <div className={`modern-dashboard ${isFullscreenMode ? 'fullscreen-mode' : ''}`}>
        {/* SIDEBAR */}
        <aside className={`modern-sidebar ${sidebarOpen ? 'open' : ''}`}>
          <div className="sidebar-header">
            <div className="logo">
              <i className="fas fa-heartbeat"></i>
              <span>Karangue</span>
              <span className="logo-badge">Santé</span>
            </div>
          </div>
          
          <nav className="sidebar-menu">
            {menuItems.map(item => (
              <button
                key={item.key}
                className={`menu-item ${activeTab === item.key ? 'active' : ''}`}
                onClick={() => { setActiveTab(item.key); setSidebarOpen(false); }}
              >
                <i className={`fas fa-${item.icon}`}></i>
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
          
          <div className="sidebar-footer">
            <div className="user-info-sidebar">
              <div className="avatar-small">
                {user?.firstname?.[0]}{user?.lastname?.[0]}
              </div>
              <div className="user-details">
                <span className="user-name">{user?.firstname} {user?.lastname}</span>
                <span className="user-role">Patient</span>
              </div>
            </div>
            <button onClick={handleLogout} className="logout-btn-sidebar">
              <i className="fas fa-sign-out-alt"></i> Déconnexion
            </button>
          </div>
        </aside>
        
        {/* MAIN CONTENT */}
        <div className="main-content">
          <header className="modern-topbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <button className="menu-toggle" onClick={() => setSidebarOpen(!sidebarOpen)}>
                <i className="fas fa-bars"></i>
              </button>
              <div className="breadcrumb">
                <span>Accueil</span>
                <i className="fas fa-chevron-right"></i>
                <span className="active">{getCurrentTabLabel()}</span>
              </div>
            </div>
            <div className="topbar-actions">
              <div className="notifications">
                <i className="fas fa-bell"></i>
                <span className="notification-dot"></span>
              </div>
            </div>
          </header>
          
          <main className="dashboard-content">
            {renderTabContent()}
          </main>
        </div>
      </div>
      
      {/* Modal annulation */}
      {cancelModal.isOpen && cancelModal.appointment && (
        <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div style={{ background: 'white', padding: '2rem', borderRadius: '20px', maxWidth: '450px', width: '90%', textAlign: 'center' }}>
            <h3 style={{ marginBottom: '1rem' }}>Confirmer l'annulation</h3>
            <p>Annuler le rendez-vous du {formatDate(cancelModal.appointment.date)} ?</p>
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', marginTop: '1.5rem' }}>
              <button className="btn-secondary" onClick={() => setCancelModal({ isOpen: false, appointment: null })}>Retour</button>
              <button className="btn-cancel" style={{ background: '#EF4444', color: 'white', border: 'none', padding: '8px 20px', borderRadius: '8px' }} onClick={() => handleCancelAppointment(cancelModal.appointment._id)}>Confirmer</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default PatientDashboard;