// DoctorDashboard.js - VERSION OPTIMISÉE PRODUCTION
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from './config';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import DoctorMessaging from './DoctorMessaging';
import DoctorCalling from './DoctorCalling';
import DoctorPrescriptions from './DoctorPrescriptions';
import DoctorDocuments from './DoctorDocuments';
import DoctorCalendar from './DoctorCalendar';
import PatientMedicalProfile from './patients/PatientMedicalProfile';
import CommunicationRoom from './communication/CommunicationRoom';

// Configuration Axios centralisée avec timeout
const api = axios.create({
  baseURL: `${API_BASE_URL}`,
  timeout: 30000, // 30 secondes (correspond à votre variable d'env)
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

const DoctorDashboard = () => {
  const navigate = useNavigate();
  
  // État avec persistance dans localStorage pour l'onglet actif
  const [activeTab, setActiveTab] = useState(() => {
    return localStorage.getItem('doctorActiveTab') || 'dashboard';
  });

  const [isInConferenceRoom, setIsInConferenceRoom]   = useState(false);
  const [isConferenceActive, setIsConferenceActive]   = useState(false);
  
  const [user, setUser] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [patientsWithHistory, setPatientsWithHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false); // Nouvel état pour sync en arrière-plan
  const [todayAppointments, setTodayAppointments] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newAppointmentDate, setNewAppointmentDate] = useState('');
  const [newAppointmentTime, setNewAppointmentTime] = useState('');
  const [message, setMessage] = useState('');
  
  const [showEditModal, setShowEditModal] = useState(false);
  const [currentAppointment, setCurrentAppointment] = useState(null);
  const [editAppointmentDate, setEditAppointmentDate] = useState('');
  const [editAppointmentTime, setEditAppointmentTime] = useState('');

  // États pour la gestion des patients
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [patientAppointments, setPatientAppointments] = useState([]);
  const [showPatientModal, setShowPatientModal] = useState(false);

  const [profileData, setProfileData] = useState({
    firstname: '',
    lastname: '',
    email: '',
    speciality: '',
  });
  const [profileMessage, setProfileMessage] = useState('');

  // État de validation pour chaque champ du profil
  const [validation, setValidation] = useState({
    firstname: false,
    lastname: false,
    email: false,
  });

  // États pour la synchronisation des créneaux
  const [appointmentsFilter, setAppointmentsFilter] = useState('all');
  const [unavailabilities, setUnavailabilities] = useState([]);
  const [lastSyncTime, setLastSyncTime] = useState(new Date());

  // Références pour les intervalles de synchronisation
  const syncIntervalRef = useRef(null);
  const isMountedRef = useRef(true);

  // Configuration de la synchronisation automatique
  const SYNC_INTERVAL = 30000;
  const SYNC_ON_TAB_CHANGE = true;

  // Persistance de l'onglet actif
  useEffect(() => {
    localStorage.setItem('doctorActiveTab', activeTab);
  }, [activeTab]);

  // Fonction pour afficher un message avec gestion automatique
  const showMessage = useCallback((msg, type = 'success') => {
    setMessage(msg);
  }, []);

  // Gestion de la disparition automatique des messages
  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => {
        setMessage('');
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  // Vérification du montage du composant
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Fonction fetchUserData optimisée
  const fetchUserData = useCallback(async () => {
    try {
      const res = await api.get('/auth/me');
      if (isMountedRef.current) {
        setUser(res.data.user);
        setProfileData({
          firstname: res.data.user.firstname,
          lastname: res.data.user.lastname,
          email: res.data.user.email,
          speciality: res.data.user.speciality,
        });
        setValidation({
          firstname: !!res.data.user.firstname,
          lastname: !!res.data.user.lastname,
          email: !!res.data.user.email,
        });
      }
    } catch (error) {
      console.error('Erreur lors de la récupération des données médecin:', error);
      if (error.response?.status === 401 && isMountedRef.current) {
        localStorage.removeItem('token');
        localStorage.removeItem('userType');
        navigate('/login');
      }
    }
  }, [navigate]);

  // Fonction fetchAppointments optimisée
  const fetchAppointments = useCallback(async (isBackgroundSync = false) => {
    if (!isBackgroundSync) {
      setIsSyncing(true);
    }
    
    try {
      const res = await api.get('/appointments/doctor-appointments?all=true');
      
      if (isMountedRef.current) {
        setAppointments(res.data);
        setLastSyncTime(new Date());
        
        const today = new Date().toDateString();
        setTodayAppointments(res.data.filter(apt => 
          new Date(apt.date).toDateString() === today
        ));
        
        if (!isBackgroundSync) {
          showMessage('✅ Créneaux synchronisés avec le calendrier');
        }
      }
    } catch (err) {
      console.error('Erreur lors de la récupération des rendez-vous:', err);
      
      // Fallback sans paramètre all
      try {
        const res = await api.get('/appointments/doctor-appointments');
        if (isMountedRef.current) {
          setAppointments(res.data);
          setLastSyncTime(new Date());
          
          const today = new Date().toDateString();
          setTodayAppointments(res.data.filter(apt => 
            new Date(apt.date).toDateString() === today
          ));
          
          if (!isBackgroundSync) {
            showMessage('✅ Créneaux synchronisés avec le calendrier');
          }
        }
      } catch (retryErr) {
        if (!isBackgroundSync && isMountedRef.current) {
          showMessage('❌ Erreur de synchronisation des créneaux', 'error');
        }
      }
    } finally {
      if (!isBackgroundSync && isMountedRef.current) {
        setIsSyncing(false);
      }
    }
  }, [showMessage]);

  // Fonction fetchPatientsWithHistory optimisée
  const fetchPatientsWithHistory = useCallback(async () => {
    try {
      const res = await api.get('/appointments/patients');
      if (isMountedRef.current) {
        setPatientsWithHistory(res.data);
      }
    } catch (err) {
      console.error('Erreur lors de la récupération des patients:', err);
    }
  }, []);

  // Fonction fetchUnavailabilities optimisée
  const fetchUnavailabilities = useCallback(async (isBackgroundSync = false) => {
    try {
      const res = await api.get('/unavailabilities/doctor');
      if (isMountedRef.current) {
        setUnavailabilities(res.data);
      }
    } catch (err) {
      console.error('Erreur récupération indisponibilités:', err);
    }
  }, []);

  // Fonction refreshSelectedPatient optimisée
  const refreshSelectedPatient = useCallback(async () => {
    if (!selectedPatient || !selectedPatient._id) {
      console.log('⚠️ Aucun patient sélectionné à rafraîchir');
      return;
    }

    try {
      const patientId = selectedPatient._id;
      console.log('🔄 Rechargement du patient:', patientId);
      
      const res = await api.get(`/patients/${patientId}`);
      
      if (res.data && isMountedRef.current) {
        console.log('📦 Réponse API patients/:id:', res.data);
        
        let patientData = null;
        
        if (res.data.patient) {
          patientData = {
            _id: patientId,
            firstname: selectedPatient.firstname,
            lastname: selectedPatient.lastname,
            email: selectedPatient.email,
            phone: selectedPatient.phone,
            dateOfBirth: selectedPatient.dateOfBirth,
            gender: res.data.gender,
            vitalSigns: res.data.patient.vitalSigns || [],
            allergies: res.data.allergies || [],
            medicalHistory: res.data.medicalHistory || [],
            height: selectedPatient.height,
            weight: selectedPatient.weight,
            bloodType: selectedPatient.bloodType,
            address: selectedPatient.address,
            city: selectedPatient.city,
            postalCode: selectedPatient.postalCode,
            country: selectedPatient.country
          };
          
          console.log('✅ Patient rechargé avec', patientData.vitalSigns?.length || 0, 'signes vitaux');
          setSelectedPatient(patientData);
        }
      }
    } catch (err) {
      console.error('❌ Erreur lors du rechargement du patient:', err);
    }
  }, [selectedPatient]);

  // Fonction fetchPatientHistory
  // Utilise ConsultationReport pour avoir le diagnostic, les symptômes et les notes
  const fetchPatientHistory = useCallback(async (patientItem) => {
    try {
      const patientId = patientItem.patient._id;

      // Récupérer les rapports de consultation finalisés via le nouveau système
      const res = await api.get(`/consultation-reports/patient/${patientId}`);

      if (res.data?.success && isMountedRef.current) {
        // Fusionner les rapports avec les rendez-vous pour avoir date + heure
        // Chaque rapport a une référence appointment {date}
        setPatientAppointments(res.data.reports || []);
        setSelectedPatient(res.data.patient || patientItem.patient);
        setShowPatientModal(true);
        showMessage(`📋 Historique chargé pour ${res.data.patient?.firstname || patientItem.patient.firstname} ${res.data.patient?.lastname || patientItem.patient.lastname}`);
      } else {
        // Fallback : afficher sans rapports
        setPatientAppointments([]);
        setSelectedPatient(patientItem.patient);
        setShowPatientModal(true);
      }
    } catch (err) {
      console.error('Erreur lors de la récupération de l\'historique patient:', err);
      setPatientAppointments([]);
      setSelectedPatient(patientItem.patient);
      setShowPatientModal(true);
      showMessage(`⚠️ Historique partiel - ${patientItem.patient.firstname} ${patientItem.patient.lastname}`, 'warning');
    }
  }, [showMessage]);

  // Synchronisation automatique
  const performAutoSync = useCallback(async () => {
    if (!isMountedRef.current || isSyncing) return;
    
    try {
      console.log('🔄 Synchronisation automatique en cours...');
      await Promise.all([
        fetchAppointments(true),
        fetchUnavailabilities(true)
      ]);
    } catch (error) {
      console.error('Erreur lors de la synchronisation automatique:', error);
    }
  }, [fetchAppointments, fetchUnavailabilities, isSyncing]);

  // Démarrage de la synchronisation automatique
  const startAutoSync = useCallback(() => {
    console.log('🚀 Démarrage de la synchronisation automatique');
    
    if (syncIntervalRef.current) {
      clearInterval(syncIntervalRef.current);
    }
    
    syncIntervalRef.current = setInterval(() => {
      performAutoSync();
    }, SYNC_INTERVAL);
    
    // Première sync après 2 secondes
    setTimeout(() => {
      performAutoSync();
    }, 2000);
  }, [performAutoSync]);

  // Arrêt de la synchronisation automatique
  const stopAutoSync = useCallback(() => {
    if (syncIntervalRef.current) {
      clearInterval(syncIntervalRef.current);
      syncIntervalRef.current = null;
    }
  }, []);

  // Synchronisation manuelle
  const handleManualSync = useCallback(async () => {
    if (isSyncing) return;
    
    showMessage('🔄 Synchronisation manuelle en cours...');
    setIsSyncing(true);
    
    try {
      await Promise.all([
        fetchAppointments(false),
        fetchUnavailabilities(false)
      ]);
      showMessage('✅ Synchronisation manuelle terminée !');
    } catch (error) {
      showMessage('❌ Erreur lors de la synchronisation', 'error');
    } finally {
      setIsSyncing(false);
    }
  }, [fetchAppointments, fetchUnavailabilities, isSyncing, showMessage]);

  // Chargement initial optimisé (tous les appels en parallèle)
  useEffect(() => {
    const token = localStorage.getItem('token');
    const userType = localStorage.getItem('userType');
    
    if (!token || userType !== 'medecin') {
      navigate('/login');
      return;
    }

    const loadInitialData = async () => {
      setIsLoading(true);
      try {
        // Tous les appels en parallèle pour un chargement 4x plus rapide
        await Promise.all([
          fetchUserData(),
          fetchAppointments(true),
          fetchPatientsWithHistory(),
          fetchUnavailabilities(true)
        ]);
      } catch (error) {
        console.error('Erreur lors du chargement initial:', error);
      } finally {
        if (isMountedRef.current) {
          setIsLoading(false);
          startAutoSync();
        }
      }
    };

    loadInitialData();

    return () => {
      isMountedRef.current = false;
      stopAutoSync();
    };
  }, [navigate, fetchUserData, fetchAppointments, fetchPatientsWithHistory, fetchUnavailabilities, startAutoSync, stopAutoSync]);

  // Synchronisation lors du changement d'onglet
  useEffect(() => {
    if (SYNC_ON_TAB_CHANGE && !isLoading) {
      performAutoSync();
    }
  }, [activeTab, isLoading, performAutoSync]);

  // ── Plein écran conférence (identique au patient) ─────────────────────────
  useEffect(() => {
    setIsConferenceActive(activeTab === 'conference' && isInConferenceRoom);
  }, [activeTab, isInConferenceRoom]);

  const handleEnterConferenceRoom = useCallback(() => setIsInConferenceRoom(true),  []);
  const handleLeaveConferenceRoom = useCallback(() => setIsInConferenceRoom(false), []);

  // Handlers pour les rendez-vous
  const handleCreateAppointment = async (e) => {
    e.preventDefault();
    try {
      const appointmentDateTime = `${newAppointmentDate}T${newAppointmentTime}:00`;
      const utcDate = new Date(appointmentDateTime).toISOString();
      
      await api.post('/appointments/create', { date: utcDate });
      
      showMessage('Créneau ajouté avec succès !');
      setShowCreateModal(false);
      setNewAppointmentDate('');
      setNewAppointmentTime('');
      fetchAppointments();
    } catch (err) {
      console.error('Erreur lors de la création du créneau:', err);
      showMessage('Erreur lors de la création du créneau.', 'error');
    }
  };

  const handleDeleteAppointment = async (appointmentId) => {
    if (!window.confirm('Êtes-vous sûr de vouloir supprimer ce créneau ?')) return;
    
    try {
      await api.delete(`/appointments/${appointmentId}`);
      showMessage('Créneau supprimé avec succès !');
      fetchAppointments();
    } catch (err) {
      console.error('Erreur lors de la suppression du créneau:', err);
      showMessage('Erreur lors de la suppression du créneau.', 'error');
    }
  };

  const handleEditAppointment = async (e) => {
    e.preventDefault();
    try {
      const appointmentDateTime = `${editAppointmentDate}T${editAppointmentTime}:00`;
      const utcDate = new Date(appointmentDateTime).toISOString();

      await api.put(`/appointments/${currentAppointment._id}`, { date: utcDate });

      showMessage('Créneau mis à jour avec succès !');
      setShowEditModal(false);
      setCurrentAppointment(null);
      fetchAppointments();
    } catch (err) {
      console.error('Erreur lors de la mise à jour du créneau:', err);
      showMessage('Erreur lors de la mise à jour du créneau.', 'error');
    }
  };

  // Validation des champs
  const validateField = (name, value) => {
    let isValid = false;
    if (name === 'email') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      isValid = emailRegex.test(value);
    } else {
      isValid = value.trim() !== '';
    }
    setValidation(prev => ({ ...prev, [name]: isValid }));
  };

  const handleProfileChange = (e) => {
    const { name, value } = e.target;
    setProfileData({ ...profileData, [name]: value });
    validateField(name, value);
  };

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    try {
      const res = await api.put('/users/profile', profileData);
      setUser(res.data.user);
      setProfileMessage('Profil mis à jour avec succès !');
      setActiveTab('dashboard');
    } catch (err) {
      console.error('Erreur lors de la mise à jour du profil:', err);
      if (err.response && err.response.data && err.response.data.msg) {
        setProfileMessage(err.response.data.msg);
      } else {
        setProfileMessage('Erreur lors de la mise à jour du profil.');
      }
    }
  };

  const handleLogout = () => {
    stopAutoSync();
    localStorage.removeItem('token');
    localStorage.removeItem('userType');
    localStorage.removeItem('doctorActiveTab'); // Nettoyage
    navigate('/');
  };

  const formatDate = (dateString) => {
    try {
      return format(new Date(dateString), 'dd/MM/yyyy à HH:mm', { locale: fr });
    } catch {
      return 'Date invalide';
    }
  };

  const calculateAge = (dateOfBirth) => {
    if (!dateOfBirth) return 'N/A';
    try {
      const birthDate = new Date(dateOfBirth);
      const today = new Date();
      let age = today.getFullYear() - birthDate.getFullYear();
      const monthDiff = today.getMonth() - birthDate.getMonth();
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        age--;
      }
      return age;
    } catch {
      return 'N/A';
    }
  };

  const calculateBMI = (weight, height) => {
    if (!weight || !height || height === 0) return null;
    try {
      const heightInMeters = height / 100;
      return (weight / (heightInMeters * heightInMeters)).toFixed(1);
    } catch {
      return null;
    }
  };

  // Fonction pour le statut des créneaux (memoïsée)
  const getAppointmentStatus = useCallback((appointment) => {
    try {
      const appointmentDate = new Date(appointment.date);
      const now = new Date();
      
      if (appointmentDate < now) {
        return { text: 'Expiré', color: '#6B7280', bg: '#F3F4F6' };
      }
      
      if (appointment.patient) {
        return { text: 'Confirmé', color: '#10B981', bg: '#D1FAE5' };
      }
      
      const isUnavailable = unavailabilities?.some(unav => {
        try {
          const unavStart = new Date(unav.startDate);
          const unavEnd = new Date(unav.endDate);
          return appointmentDate >= unavStart && appointmentDate <= unavEnd;
        } catch {
          return false;
        }
      });
      
      if (isUnavailable) {
        return { text: 'Indisponible', color: '#EF4444', bg: '#FEE2E2' };
      }
      
      return { text: 'Disponible', color: '#F59E0B', bg: '#FEF3C7' };
    } catch {
      return { text: 'Inconnu', color: '#6B7280', bg: '#F3F4F6' };
    }
  }, [unavailabilities]);

  // Générer les créneaux virtuels indisponibles (memoïsé)
  const generateVirtualUnavailableSlots = useCallback(() => {
    const virtualSlots = [];
    const now = new Date();
    
    unavailabilities.forEach(unav => {
      try {
        const unavStart = new Date(unav.startDate);
        const unavEnd = new Date(unav.endDate);
        
        if (unavEnd > now) {
          virtualSlots.push({
            _id: `unavailable_${unav._id}`,
            date: unavStart,
            isVirtual: true,
            unavailablePeriod: unav,
            type: 'virtual_unavailable',
            startDate: unavStart,
            endDate: unavEnd,
            reason: unav.reason
          });
        }
      } catch (err) {
        console.warn('Erreur création slot virtuel:', err);
      }
    });
    
    return virtualSlots;
  }, [unavailabilities]);

  // Calculer les statistiques des créneaux (memoïsé)
  const appointmentsStats = useMemo(() => {
    const now = new Date();
    
    const realAppointments = appointments || [];
    const totalReal = realAppointments.length;
    const availableReal = realAppointments.filter(a => !a.patient && new Date(a.date) > now).length;
    const bookedReal = realAppointments.filter(a => a.patient && new Date(a.date) > now).length;
    const pastReal = realAppointments.filter(a => new Date(a.date) < now).length;
    
    const virtualUnavailable = generateVirtualUnavailableSlots();
    const unavailableVirtual = virtualUnavailable.length;
    
    const unavailableInPeriod = realAppointments.filter(a => {
      if (a.patient || new Date(a.date) < now) return false;
      
      return unavailabilities.some(unav => {
        try {
          const unavStart = new Date(unav.startDate);
          const unavEnd = new Date(unav.endDate);
          const aptDate = new Date(a.date);
          return aptDate >= unavStart && aptDate <= unavEnd;
        } catch {
          return false;
        }
      });
    }).length;
    
    const total = totalReal + unavailableVirtual;
    const unavailable = unavailableInPeriod + unavailableVirtual;
    
    return { 
      total, 
      available: Math.max(0, availableReal - unavailableInPeriod),
      booked: bookedReal, 
      past: pastReal, 
      unavailable,
      unavailableInPeriod,
      unavailableVirtual,
      realAppointments: totalReal,
      virtualAppointments: unavailableVirtual
    };
  }, [appointments, unavailabilities, generateVirtualUnavailableSlots]);

  // Rendu du dossier médical
  const renderMedicalRecordTab = useCallback(() => {
    const preparePatientData = (patient) => {
      if (!patient) return null;
      
      return {
        user: {
          _id: patient._id,
          firstname: patient.firstname,
          lastname: patient.lastname,
          email: patient.email,
          phone: patient.phone || '',
          bloodType: patient.bloodType || '',
          dateOfBirth: patient.dateOfBirth || '',
          address: patient.address || '',
          city: patient.city || '',
          postalCode: patient.postalCode || '',
          country: patient.country || 'France'
        },
        patient: {
          _id: patient._id,
          gender: patient.gender || 'Non spécifié',
          height: patient.height || null,
          weight: patient.weight || null,
          primaryDoctor: patient.primaryDoctor || null,
          emergencyContact: patient.emergencyContact || {},
          insuranceNumber: patient.insuranceNumber || '',
          lastUpdated: patient.updatedAt || new Date().toISOString(),
          createdAt: patient.createdAt || new Date().toISOString(),
          medicalHistory: patient.medicalHistory || [],
          allergies: patient.allergies || [],
          treatments: patient.treatments || [],
          vitalSigns: patient.vitalSigns || [],
          vaccinations: patient.vaccinations || []
        },
        stats: {
          age: patient.age || calculateAge(patient.dateOfBirth),
          bmi: calculateBMI(patient.weight, patient.height),
          lastConsultation: patient.lastConsultation || null,
          consultationCount: patient.consultationCount || 0
        }
      };
    };

    const patientData = preparePatientData(selectedPatient);
    
    return (
      <div style={{ 
        backgroundColor: 'white', 
        borderRadius: '12px',
        overflow: 'hidden',
        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
      }}>
        {selectedPatient ? (
          <>
            <div style={{
              padding: '1.5rem 2rem',
              background: 'linear-gradient(135deg, #4F46E5 0%, #3730A3 100%)',
              color: 'white',
              borderBottom: '1px solid rgba(255, 255, 255, 0.1)'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h3 style={{ marginBottom: '0.5rem', fontSize: '1.25rem', fontWeight: '600' }}>
                    <i className="fas fa-file-medical-alt" style={{ marginRight: '0.75rem' }}></i>
                    Dossier Médical - {selectedPatient.firstname} {selectedPatient.lastname}
                  </h3>
                  <div style={{ display: 'flex', gap: '1.5rem', fontSize: '0.875rem', opacity: 0.9 }}>
                    {selectedPatient.email && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <i className="fas fa-envelope"></i> {selectedPatient.email}
                      </span>
                    )}
                    {selectedPatient.phone && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <i className="fas fa-phone"></i> {selectedPatient.phone}
                      </span>
                    )}
                    {selectedPatient.dateOfBirth && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <i className="fas fa-birthday-cake"></i> 
                        {format(new Date(selectedPatient.dateOfBirth), 'dd/MM/yyyy', { locale: fr })}
                      </span>
                    )}
                    {selectedPatient.gender && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <i className="fas fa-user"></i> {selectedPatient.gender}
                      </span>
                    )}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button 
                    onClick={() => setActiveTab('patients')}
                    style={{
                      padding: '0.5rem 1rem',
                      background: 'rgba(255, 255, 255, 0.2)',
                      color: 'white',
                      border: '1px solid rgba(255, 255, 255, 0.3)',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontSize: '0.875rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem'
                    }}
                  >
                    <i className="fas fa-arrow-left"></i> Retour aux patients
                  </button>
                  <button 
                    onClick={() => {
                      setActiveTab('teleconsultation');
                      showMessage('🎥 Préparation de la téléconsultation...');
                    }}
                    style={{
                      padding: '0.5rem 1rem',
                      background: 'rgba(59, 130, 246, 0.8)',
                      color: 'white',
                      border: '1px solid rgba(59, 130, 246, 0.3)',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontSize: '0.875rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem'
                    }}
                  >
                    <i className="fas fa-video"></i> Téléconsultation
                  </button>
                </div>
              </div>
            </div>
            
            <div style={{ padding: '0' }}>
              <PatientMedicalProfile
                patientId={selectedPatient._id}
                patientData={patientData}
                userRole="medecin"
                canEditMedicalData={true}
                canEditPersonalData={false}
                api={api}
                onDataUpdated={async () => {
                  showMessage('✅ Dossier médical mis à jour avec succès');
                  await refreshSelectedPatient();
                  fetchPatientsWithHistory();
                }}
              />
            </div>
          </>
        ) : (
          <div style={{ textAlign: 'center', padding: '4rem 2rem' }}>
            <div style={{
              width: '80px',
              height: '80px',
              margin: '0 auto 1.5rem',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #F3F4F6 0%, #E5E7EB 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <i className="fas fa-file-medical-alt" style={{ fontSize: '2.5rem', color: '#9CA3AF' }}></i>
            </div>
            <h3 style={{ marginBottom: '0.75rem', color: '#374151', fontSize: '1.25rem' }}>
              Aucun patient sélectionné
            </h3>
            <p style={{ color: '#6B7280', marginBottom: '2rem', maxWidth: '500px', margin: '0 auto 2rem' }}>
              Pour accéder au dossier médical complet, veuillez d'abord sélectionner un patient dans la liste.
            </p>
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
              <button 
                onClick={() => setActiveTab('patients')}
                style={{
                  padding: '0.75rem 1.5rem',
                  background: '#10B981',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontWeight: '600',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}
              >
                <i className="fas fa-user-friends"></i> Voir mes patients
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }, [selectedPatient, refreshSelectedPatient, fetchPatientsWithHistory, showMessage]);

  // ── État pour la fiche détail d'un rapport ──────────────────────────────
  const [selectedReport, setSelectedReport] = useState(null);

  // ── Téléchargement PDF d'un rapport via jsPDF (côté client) ─────────────
  const downloadReportPDF = useCallback((report, patient) => {
    // Charger jsPDF dynamiquement depuis CDN si pas encore présent
    const generate = (jsPDF) => {
      const doc = new jsPDF({ unit: 'mm', format: 'a4' });
      const W = 210; // largeur A4
      const margin = 20;
      const contentW = W - margin * 2;
      let y = 20;

      const reportDate = report.appointment?.date
        ? new Date(report.appointment.date)
        : new Date(report.createdAt);

      const fmt = (d) => d.toLocaleDateString('fr-FR', { day:'2-digit', month:'2-digit', year:'numeric' });
      const fmtTime = (d) => d.toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit' });
      const fmtDur = (s) => { const m = Math.floor(s/60); const sec = s%60; return `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`; };

      // ── En-tête ────────────────────────────────────────────────────────
      doc.setFillColor(16, 185, 129); // vert KARANGUE
      doc.rect(0, 0, W, 28, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.text('KARANGUE', margin, 12);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text('Plateforme de téléconsultation médicale', margin, 19);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('COMPTE-RENDU DE CONSULTATION', W - margin, 12, { align: 'right' });
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.text(`${fmt(reportDate)} à ${fmtTime(reportDate)}`, W - margin, 19, { align: 'right' });

      y = 38;
      doc.setTextColor(30, 30, 30);

      // ── Infos patient ──────────────────────────────────────────────────
      doc.setFillColor(243, 244, 246);
      doc.roundedRect(margin, y, contentW, 22, 3, 3, 'F');
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(107, 114, 128);
      doc.text('PATIENT', margin + 4, y + 6);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(30, 30, 30);
      doc.setFontSize(11);
      doc.text(`${patient.firstname} ${patient.lastname}`, margin + 4, y + 13);
      doc.setFontSize(8);
      doc.setTextColor(107, 114, 128);
      if (patient.dateOfBirth) {
        doc.text(`Né(e) le ${fmt(new Date(patient.dateOfBirth))}  •  ${calculateAge(patient.dateOfBirth)} ans`, margin + 4, y + 19);
      }
      if (report.callDuration > 0) {
        doc.text(`Durée : ${fmtDur(report.callDuration)}`, W - margin - 4, y + 13, { align: 'right' });
      }
      y += 30;

      // ── Section helper ─────────────────────────────────────────────────
      const section = (label, value) => {
        if (!value) return;
        doc.setFontSize(7.5);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(107, 114, 128);
        doc.text(label.toUpperCase(), margin, y);
        y += 4;
        doc.setDrawColor(229, 231, 235);
        doc.line(margin, y, margin + contentW, y);
        y += 4;
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(30, 30, 30);
        doc.setFontSize(10);
        const lines = doc.splitTextToSize(value, contentW);
        doc.text(lines, margin, y);
        y += lines.length * 5 + 8;
      };

      section('Motif de consultation', report.chiefComplaint);
      section('Symptômes rapportés',   report.symptoms);
      section('Observations cliniques', report.clinicalFindings);

      // Diagnostic — encadré coloré
      if (report.diagnosisPrimary) {
        doc.setFontSize(7.5);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(107, 114, 128);
        doc.text('DIAGNOSTIC', margin, y);
        y += 4;
        doc.setDrawColor(229, 231, 235);
        doc.line(margin, y, margin + contentW, y);
        y += 4;
        const diagLines = doc.splitTextToSize(report.diagnosisPrimary, contentW - 8);
        doc.setFillColor(240, 253, 244);
        doc.setDrawColor(187, 247, 208);
        doc.roundedRect(margin, y, contentW, diagLines.length * 5 + 8, 2, 2, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(6, 95, 70);
        doc.text(diagLines, margin + 4, y + 6);
        y += diagLines.length * 5 + 16;
      }

      section('Notes pour le patient', report.patientNotes);

      // ── Pied de page ───────────────────────────────────────────────────
      doc.setFontSize(7);
      doc.setTextColor(156, 163, 175);
      doc.text('Document généré automatiquement par KARANGUE – Confidentiel', W / 2, 290, { align: 'center' });

      const filename = `consultation_${patient.lastname}_${fmt(reportDate).replace(/\//g,'-')}.pdf`;
      doc.save(filename);
    };

    // Charger jsPDF depuis CDN si nécessaire
    if (window.jspdf?.jsPDF) {
      generate(window.jspdf.jsPDF);
    } else {
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
      script.onload = () => generate(window.jspdf.jsPDF);
      document.head.appendChild(script);
    }
  }, [calculateAge]);

  // Rendu du modal d'historique patient
  const renderPatientHistoryModal = useCallback(() => {
    if (!showPatientModal || !selectedPatient) return null;
    
    return (
      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000
      }}>
        <div style={{
          backgroundColor: 'white',
          padding: '2rem',
          borderRadius: '12px',
          width: '90%',
          maxWidth: '900px',
          maxHeight: '80vh',
          overflowY: 'auto'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
            <div>
              <h3 style={{ fontWeight: '600', marginBottom: '0.5rem', fontSize: '1.25rem' }}>
                <i className="fas fa-history" style={{ marginRight: '0.5rem' }}></i>
                Historique de {selectedPatient.firstname} {selectedPatient.lastname}
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', color: '#6B7280', fontSize: '0.875rem' }}>
                {selectedPatient.email && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <i className="fas fa-envelope"></i>
                    <span>{selectedPatient.email}</span>
                  </div>
                )}
                {selectedPatient.phone && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <i className="fas fa-phone"></i>
                    <span>{selectedPatient.phone}</span>
                  </div>
                )}
                {selectedPatient.dateOfBirth && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <i className="fas fa-birthday-cake"></i>
                    <span>Né(e) le {format(new Date(selectedPatient.dateOfBirth), 'dd/MM/yyyy', { locale: fr })}</span>
                  </div>
                )}
              </div>
            </div>
            <button 
              onClick={() => {
                setShowPatientModal(false);
                setPatientAppointments([]);
              }}
              style={{ 
                background: 'none', 
                border: 'none', 
                fontSize: '1.25rem', 
                cursor: 'pointer',
                color: '#6B7280',
                padding: '0.5rem'
              }}
              title="Fermer"
            >
              <i className="fas fa-times"></i>
            </button>
          </div>
          
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center',
            marginBottom: '1rem',
            paddingBottom: '0.5rem',
            borderBottom: '1px solid #E5E7EB'
          }}>
            <h4 style={{ fontWeight: '500', color: '#374151' }}>
              Historique des consultations ({patientAppointments.length})
            </h4>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                onClick={() => {
                  setSelectedPatient(selectedPatient);
                  setShowPatientModal(false);
                  setActiveTab('medical-record');
                }}
                style={{
                  padding: '0.5rem 1rem',
                  background: '#4F46E5',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '0.875rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}
              >
                <i className="fas fa-file-medical-alt"></i> Dossier médical
              </button>
              <button
                onClick={() => {
                  setShowPatientModal(false);
                  setActiveTab('messaging');
                  showMessage(`💬 Ouvrir la messagerie avec ${selectedPatient.firstname}`);
                }}
                style={{
                  padding: '0.5rem 1rem',
                  background: '#10B981',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '0.875rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}
              >
                <i className="fas fa-envelope"></i> Envoyer message
              </button>
            </div>
          </div>
          
          {patientAppointments.length > 0 ? (
            <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ backgroundColor: '#F9FAFB', borderBottom: '2px solid #E5E7EB' }}>
                    <th style={{ padding: '0.75rem', textAlign: 'left', fontWeight: '600', color: '#374151' }}>Date</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', fontWeight: '600', color: '#374151' }}>Heure</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', fontWeight: '600', color: '#374151' }}>Statut</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', fontWeight: '600', color: '#374151' }}>Durée</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', fontWeight: '600', color: '#374151' }}>Diagnostic</th>
                    <th style={{ padding: '0.75rem', textAlign: 'center', fontWeight: '600', color: '#374151' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {patientAppointments.map((report, index) => {
                    const reportDate = report.appointment?.date
                      ? new Date(report.appointment.date)
                      : new Date(report.createdAt);

                    const durationFormatted = report.callDuration > 0
                      ? (() => {
                          const m = Math.floor(report.callDuration / 60);
                          const s = report.callDuration % 60;
                          return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
                        })()
                      : null;

                    return (
                      <tr
                        key={report._id || index}
                        style={{
                          borderBottom: '1px solid #E5E7EB',
                          backgroundColor: index % 2 === 0 ? '#FFFFFF' : '#F9FAFB'
                        }}
                      >
                        <td style={{ padding: '0.75rem', fontSize: '0.875rem' }}>
                          {format(reportDate, 'dd/MM/yyyy', { locale: fr })}
                        </td>
                        <td style={{ padding: '0.75rem', fontSize: '0.875rem' }}>
                          {format(reportDate, 'HH:mm', { locale: fr })}
                        </td>
                        <td style={{ padding: '0.75rem' }}>
                          <span style={{
                            padding: '0.25rem 0.6rem', borderRadius: '12px',
                            fontSize: '0.75rem', fontWeight: '500',
                            backgroundColor: '#D1FAE5', color: '#065F46'
                          }}>
                            Terminé
                          </span>
                        </td>
                        <td style={{ padding: '0.75rem', fontSize: '0.875rem' }}>
                          {durationFormatted || <span style={{ color: '#9CA3AF' }}>—</span>}
                        </td>
                        <td style={{ padding: '0.75rem', maxWidth: '180px' }}>
                          {report.diagnosisPrimary
                            ? <span style={{ fontSize: '0.82rem', color: '#374151' }}>
                                {report.diagnosisPrimary.slice(0, 60)}{report.diagnosisPrimary.length > 60 ? '…' : ''}
                              </span>
                            : <span style={{ color: '#D1D5DB', fontSize: '0.8rem', fontStyle: 'italic' }}>—</span>
                          }
                        </td>
                        <td style={{ padding: '0.75rem', textAlign: 'center' }}>
                          <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'center' }}>
                            {/* Voir la fiche complète */}
                            <button
                              onClick={() => setSelectedReport(report)}
                              title="Voir la fiche complète"
                              style={{
                                padding: '0.35rem 0.75rem', borderRadius: '6px', border: 'none',
                                background: '#EFF6FF', color: '#1D4ED8',
                                cursor: 'pointer', fontSize: '0.78rem', fontWeight: '600',
                                display: 'flex', alignItems: 'center', gap: '0.3rem',
                                transition: 'all 0.15s'
                              }}
                              onMouseOver={e => e.currentTarget.style.background = '#DBEAFE'}
                              onMouseOut={e => e.currentTarget.style.background = '#EFF6FF'}
                            >
                              <i className="fas fa-eye"></i> Voir
                            </button>
                            {/* Télécharger PDF */}
                            <button
                              onClick={() => downloadReportPDF(report, selectedPatient)}
                              title="Télécharger en PDF"
                              style={{
                                padding: '0.35rem 0.75rem', borderRadius: '6px', border: 'none',
                                background: '#F0FDF4', color: '#059669',
                                cursor: 'pointer', fontSize: '0.78rem', fontWeight: '600',
                                display: 'flex', alignItems: 'center', gap: '0.3rem',
                                transition: 'all 0.15s'
                              }}
                              onMouseOver={e => e.currentTarget.style.background = '#DCFCE7'}
                              onMouseOut={e => e.currentTarget.style.background = '#F0FDF4'}
                            >
                              <i className="fas fa-download"></i> PDF
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '3rem', color: '#6B7280' }}>
              <i className="fas fa-calendar-alt" style={{ fontSize: '3rem', marginBottom: '1rem', opacity: '0.5' }}></i>
              <h4 style={{ marginBottom: '0.5rem', color: '#374151' }}>
                Aucune consultation enregistrée
              </h4>
              <p style={{ marginBottom: '1.5rem' }}>
                Ce patient n'a pas encore de consultation finalisée dans votre historique.
              </p>
            </div>
          )}
          
          {patientAppointments.length > 0 && (
            <div style={{ 
              marginTop: '1.5rem', 
              padding: '1rem', 
              backgroundColor: '#F0F9FF', 
              borderRadius: '8px',
              border: '1px solid #E0F2FE'
            }}>
              <h5 style={{ marginBottom: '0.5rem', color: '#0369A1' }}>
                <i className="fas fa-chart-bar" style={{ marginRight: '0.5rem' }}></i>
                Statistiques du patient
              </h5>
              <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
                <div>
                  <span style={{ fontSize: '0.875rem', color: '#6B7280' }}>Total consultations:</span>
                  <span style={{ marginLeft: '0.5rem', fontWeight: '600', color: '#374151' }}>
                    {patientAppointments.length}
                  </span>
                </div>
                <div>
                  <span style={{ fontSize: '0.875rem', color: '#6B7280' }}>Avec diagnostic:</span>
                  <span style={{ marginLeft: '0.5rem', fontWeight: '600', color: '#10B981' }}>
                    {patientAppointments.filter(r => r.diagnosisPrimary).length}
                  </span>
                </div>
                <div>
                  <span style={{ fontSize: '0.875rem', color: '#6B7280' }}>Avec ordonnance:</span>
                  <span style={{ marginLeft: '0.5rem', fontWeight: '600', color: '#3B82F6' }}>
                    {patientAppointments.filter(r => r.prescriptionsCount > 0).length}
                  </span>
                </div>
                {selectedPatient.dateOfBirth && (
                  <div>
                    <span style={{ fontSize: '0.875rem', color: '#6B7280' }}>Âge:</span>
                    <span style={{ marginLeft: '0.5rem', fontWeight: '600', color: '#8B5CF6' }}>
                      {calculateAge(selectedPatient.dateOfBirth)} ans
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }, [showPatientModal, selectedPatient, patientAppointments, downloadReportPDF, showMessage]);

  // Rendu des onglets
  const renderConferenceTab = useCallback(() => (
    <div style={{ padding: 0, margin: 0 }}>
      <CommunicationRoom
        user={user}
        onEnterRoom={handleEnterConferenceRoom}
        onLeaveRoom={handleLeaveConferenceRoom}
      />
    </div>
  ), [user, handleEnterConferenceRoom, handleLeaveConferenceRoom]);

  const renderMessagingTab = useCallback(() => (
    <div className="messaging-container">
      <div className="messaging-header">
        <h3 style={{ color: 'white', marginBottom: '0.5rem' }}>
          <i className="fas fa-comments" style={{ marginRight: '0.5rem' }}></i> Messagerie
        </h3>
        <p style={{ color: 'rgba(255, 255, 255, 0.9)', fontSize: '0.875rem' }}>
          Communiquez avec vos patients en toute sécurité
        </p>
      </div>
      
      <DoctorMessaging />
    </div>
  ), []);

  // DoctorCalling est maintenant toujours monté (voir plus bas dans le JSX)
  // Cette fonction ne sert plus qu'à l'en-tête de l'onglet
  const renderTeleconsultationHeader = useCallback(() => (
    <div className="teleconsultation-header">
      <h3 style={{ color: 'white', marginBottom: '0.5rem' }}>
        <i className="fas fa-video" style={{ marginRight: '0.5rem' }}></i> Téléconsultation
      </h3>
      <p style={{ color: 'rgba(255, 255, 255, 0.9)', fontSize: '0.875rem' }}>
        Consultez vos patients à distance en temps réel
      </p>
    </div>
  ), []);

  const renderDocumentsTab = useCallback(() => (
    <DoctorDocuments />
  ), []);

  const renderCalendarTab = useCallback(() => (
    <div className="calendar-container">
      <DoctorCalendar 
        onAppointmentCreated={() => {
          fetchAppointments();
          fetchUnavailabilities();
          showMessage('✅ Calendrier synchronisé avec vos créneaux');
        }}
        onUnavailabilityCreated={() => {
          fetchAppointments();
          fetchUnavailabilities();
          showMessage('✅ Indisponibilités mises à jour');
        }}
      />
    </div>
  ), [fetchAppointments, fetchUnavailabilities, showMessage]);

  // Rendu de l'onglet "Mes créneaux"
  const renderAppointmentsTab = useCallback(() => {
    const combinedAppointments = [...(appointments || [])];
    
    if (appointmentsFilter === 'unavailable' || appointmentsFilter === 'all') {
      const virtualSlots = generateVirtualUnavailableSlots();
      virtualSlots.forEach(virtualSlot => {
        combinedAppointments.push(virtualSlot);
      });
    }
    
    const filteredAppointments = combinedAppointments.filter(item => {
      const now = new Date();
      const itemDate = new Date(item.date || item.startDate);
      
      switch (appointmentsFilter) {
        case 'available':
          return !item.isVirtual && !item.patient && itemDate > now;
        case 'booked':
          return !item.isVirtual && item.patient && itemDate > now;
        case 'past':
          return !item.isVirtual && itemDate < now;
        case 'unavailable':
          if (item.isVirtual) return true;
          if (item.patient || itemDate < now) return false;
          
          return unavailabilities.some(unav => {
            const unavStart = new Date(unav.startDate);
            const unavEnd = new Date(unav.endDate);
            return itemDate >= unavStart && itemDate <= unavEnd;
          });
        default:
          return true;
      }
    });

    filteredAppointments.sort((a, b) => {
      const dateA = new Date(a.date || a.startDate);
      const dateB = new Date(b.date || b.startDate);
      return dateA - dateB;
    });

    return (
      <>
        <div style={{ marginBottom: '2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
            <div>
              <h3 className="text-xl font-bold text-dark">Tous mes créneaux et indisponibilités</h3>
              <p style={{ color: '#6B7280', fontSize: '0.875rem', marginTop: '0.25rem' }}>
                Total: {appointmentsStats.total} éléments • 
                <span style={{ color: '#10B981', marginLeft: '0.5rem' }}>
                  {appointmentsStats.available} disponibles
                </span> • 
                <span style={{ color: '#3B82F6', marginLeft: '0.5rem' }}>
                  {appointmentsStats.booked} réservés
                </span>
                <span style={{ color: '#EF4444', marginLeft: '0.5rem' }}>
                  {appointmentsStats.unavailable} indisponibles
                </span>
              </p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', alignItems: 'flex-end' }}>
              <button 
                onClick={() => {
                  setActiveTab('calendar');
                  showMessage('📅 Accédez au calendrier pour gérer vos créneaux et indisponibilités');
                }}
                className="btn bg-primary text-white hover:bg-green-600"
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              >
                <i className="fas fa-calendar-plus"></i> 
                Gérer via Calendrier
              </button>
            </div>
          </div>
          
          <div style={{ 
            display: 'flex', 
            gap: '0.5rem', 
            marginTop: '0.5rem',
            alignItems: 'center',
            flexWrap: 'wrap' 
          }}>
            <button 
              onClick={handleManualSync}
              disabled={isSyncing}
              style={{
                padding: '0.4rem 0.8rem',
                borderRadius: '6px',
                border: '1px solid #E5E7EB',
                background: isSyncing ? '#F3F4F6' : 'white',
                color: isSyncing ? '#9CA3AF' : '#6B7280',
                cursor: isSyncing ? 'not-allowed' : 'pointer',
                fontSize: '0.75rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.25rem',
                transition: 'all 0.3s ease'
              }}
              title="Synchroniser manuellement avec le calendrier et les indisponibilités"
            >
              <i className={`fas fa-sync-alt ${isSyncing ? 'fa-spin' : ''}`}></i> 
              {isSyncing ? 'Synchronisation...' : 'Synchroniser maintenant'}
            </button>
            <span style={{ fontSize: '0.75rem', color: '#9CA3AF' }}>
              Dernière mise à jour: {lastSyncTime.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        </div>
        
        <div style={{ 
          display: 'flex', 
          gap: '0.75rem', 
          marginBottom: '1.5rem',
          flexWrap: 'wrap' 
        }}>
          {['all', 'available', 'booked', 'unavailable', 'past'].map((filter) => (
            <button 
              key={filter}
              onClick={() => setAppointmentsFilter(filter)}
              style={{
                padding: '0.5rem 1rem',
                borderRadius: '20px',
                border: appointmentsFilter === filter ? `2px solid ${
                  {
                    all: '#10B981',
                    available: '#F59E0B',
                    booked: '#3B82F6',
                    unavailable: '#EF4444',
                    past: '#6B7280'
                  }[filter]
                }` : '1px solid #E5E7EB',
                background: appointmentsFilter === filter ? {
                  all: '#ECFDF5',
                  available: '#FEF3C7',
                  booked: '#DBEAFE',
                  unavailable: '#FEE2E2',
                  past: '#F3F4F6'
                }[filter] : 'white',
                color: appointmentsFilter === filter ? {
                  all: '#065F46',
                  available: '#92400E',
                  booked: '#1E40AF',
                  unavailable: '#991B1B',
                  past: '#374151'
                }[filter] : '#6B7280',
                cursor: 'pointer',
                fontWeight: appointmentsFilter === filter ? '600' : '400',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}
            >
              <i className={`fas ${
                filter === 'all' ? 'fa-list' :
                filter === 'available' ? 'fa-clock' :
                filter === 'booked' ? 'fa-user-check' :
                filter === 'unavailable' ? 'fa-ban' : 'fa-history'
              }`}></i> 
              {filter === 'all' ? 'Tous' :
               filter === 'available' ? 'Disponibles' :
               filter === 'booked' ? 'Réservés' :
               filter === 'unavailable' ? 'Indisponibles' : 'Passés'} 
              ({appointmentsStats[filter] || 0})
            </button>
          ))}
        </div>
        
        {filteredAppointments.length > 0 ? (
          <div>
            <div className="appointments-list">
              {filteredAppointments.map((item, index) => {
                if (item.isVirtual) {
                  const unav = item.unavailablePeriod;
                  const startDate = new Date(unav.startDate);
                  const endDate = new Date(unav.endDate);
                  
                  return (
                    <div key={item._id} className="appointment-card" style={{ borderLeft: '4px solid #EF4444' }}>
                      <div className="appointment-info">
                        <h4 className="text-lg" style={{ color: '#991B1B' }}>
                          <i className="fas fa-calendar-times" style={{ marginRight: '0.5rem' }}></i>
                          Période d'indisponibilité
                        </h4>
                        <div className="appointment-details">
                          <span style={{ color: '#DC2626' }}>
                            <i className="fas fa-calendar-alt"></i> Du {format(startDate, 'dd/MM/yyyy HH:mm', { locale: fr })} 
                            au {format(endDate, 'dd/MM/yyyy HH:mm', { locale: fr })}
                          </span>
                        </div>
                        <div style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: '#6B7280' }}>
                          <strong>Motif:</strong> {unav.reason}
                        </div>
                      </div>
                      <div>
                        <span 
                          className="status-badge" 
                          style={{ 
                            backgroundColor: '#FEE2E2', 
                            color: '#DC2626',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          Indisponible
                        </span>
                      </div>
                    </div>
                  );
                }
                
                const status = getAppointmentStatus(item);
                const isConfirmed = status.text === 'Confirmé';
                
                return (
                  <div key={item._id} className="appointment-card">
                    <div className="appointment-info">
                      <h4 className="text-lg">
                        {isConfirmed && item.patient 
                          ? `${item.patient.firstname} ${item.patient.lastname}`
                          : status.text === 'Expiré' && item.patient
                          ? `${item.patient.firstname} ${item.patient.lastname} (Expiré)`
                          : status.text === 'Disponible' ? 'Créneau disponible' : status.text}
                      </h4>
                      <div className="appointment-details">
                        <span>
                          <i className="fas fa-calendar-alt"></i> {formatDate(item.date)}
                        </span>
                        {item.patient && item.patient.email && (
                          <span style={{ marginLeft: '1rem' }}>
                            <i className="fas fa-envelope"></i> {item.patient.email}
                          </span>
                        )}
                      </div>
                    </div>
                    <div>
                      <span 
                        className="status-badge" 
                        style={{ 
                          backgroundColor: status.bg, 
                          color: status.color,
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {status.text}
                      </span>
                    </div>
                    <div className="action-buttons">
                      {isConfirmed && item.patient && (
                        <>
                          <button 
                            className="btn bg-blue-500 text-white hover:bg-blue-600"
                            onClick={() => {
                              setSelectedPatient(item.patient);
                              setActiveTab('teleconsultation');
                              showMessage('🎥 Préparation de la téléconsultation...');
                            }}
                            title="Lancer une téléconsultation"
                          >
                            <i className="fas fa-video"></i>
                          </button>
                          <button 
                            className="btn bg-primary text-white hover:bg-green-600"
                            onClick={() => {
                              setSelectedPatient(item.patient);
                              setActiveTab('messaging');
                              showMessage(`💬 Ouvrir la messagerie avec ${item.patient.firstname}`);
                            }}
                            title="Envoyer un message"
                          >
                            <i className="fas fa-envelope"></i>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '3rem', color: '#6B7280' }}>
            <i className="fas fa-calendar-alt" style={{ fontSize: '3rem', marginBottom: '1rem', opacity: '0.5' }}></i>
            <h4 style={{ marginBottom: '0.5rem', color: '#374151' }}>
              Aucun créneau trouvé
            </h4>
            <p style={{ marginBottom: '1.5rem' }}>
              {appointmentsFilter === 'all' 
                ? 'Vous n\'avez pas encore créé de créneaux de rendez-vous.'
                : `Aucun créneau ${appointmentsFilter === 'available' ? 'disponible' : 
                  appointmentsFilter === 'booked' ? 'réservé' : 
                  appointmentsFilter === 'unavailable' ? 'indisponible' : 'passé'}.`
              }
            </p>
            <button 
              onClick={() => setActiveTab('calendar')}
              className="btn"
              style={{ 
                backgroundColor: '#10B981', 
                color: 'white', 
                fontWeight: 'bold',
                padding: '0.75rem 1.5rem'
              }}
            >
              <i className="fas fa-calendar-plus"></i> Planifier des créneaux
            </button>
          </div>
        )}
      </>
    );
  }, [appointments, appointmentsFilter, appointmentsStats, generateVirtualUnavailableSlots, getAppointmentStatus, handleManualSync, isSyncing, lastSyncTime, unavailabilities, showMessage]);

  if (isLoading && !user) {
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
            border: '3px solid #10B981',
            borderTopColor: 'transparent',
            margin: '0 auto'
          }}></div>
          <p style={{ marginTop: '1rem', color: '#6B7280' }}>
            Chargement de votre espace médecin...
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
        @import url('https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css');
        
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        
        @keyframes slideIn {
          from { 
            transform: translateX(100%); 
            opacity: 0; 
          }
          to { 
            transform: translateX(0); 
            opacity: 1; 
          }
        }
        
        /* ── Plein écran conférence ─────────────────────────────────── */
        .conference-active .doctor-header   { display: none !important; }
        .conference-active .welcome-section { display: none !important; }
        .conference-active .tabs-header     { display: none !important; }
        .conference-active .doctor-main     { padding: 0 !important; margin: 0 !important; height: 100vh !important; overflow: hidden !important; display: flex !important; flex-direction: column !important; }
        .conference-active .tabs-container  { margin: 0 !important; border-radius: 0 !important; box-shadow: none !important; flex: 1 !important; min-height: 0 !important; overflow: hidden !important; display: flex !important; flex-direction: column !important; }
        .conference-active .tab-content     { padding: 0 !important; margin: 0 !important; flex: 1 !important; min-height: 0 !important; overflow: hidden !important; display: flex !important; flex-direction: column !important; }
        .conference-active .tab-content > div { flex: 1 !important; min-height: 0 !important; height: 100% !important; }

        @media (max-width: 768px) {
          .conference-active .doctor-header   { display: none !important; }
          .conference-active .welcome-section { display: none !important; }
          .conference-active .tabs-header     { display: none !important; }
          .conference-active .doctor-main     { padding: 0 !important; margin: 0 !important; height: 100vh !important; overflow: hidden !important; display: flex !important; flex-direction: column !important; }
          .conference-active .tabs-container  { margin: 0 !important; border-radius: 0 !important; box-shadow: none !important; flex: 1 !important; min-height: 0 !important; overflow: hidden !important; display: flex !important; flex-direction: column !important; }
          .conference-active .tab-content     { padding: 0 !important; margin: 0 !important; flex: 1 !important; min-height: 0 !important; overflow: hidden !important; display: flex !important; flex-direction: column !important; }
          .conference-active .tab-content > div { flex: 1 !important; min-height: 0 !important; height: 100% !important; }
        }

        .doctor-dashboard {
          min-height: 100vh;
          background-color: #F9FAFB;
          font-family: 'Inter', sans-serif;
        }
        
        .doctor-header {
          background: linear-gradient(135deg, #10B981 0%, #059669 100%);
          color: white;
          padding: 1rem 0;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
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
        
        .user-menu {
          display: flex;
          align-items: center;
          gap: 1rem;
        }
        
        .avatar {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background-color: white;
          color: #10B981;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
        }
        
        .logout-btn {
          background: rgba(255, 255, 255, 0.2);
          border: 1px solid rgba(255, 255, 255, 0.3);
          color: white;
          padding: 0.5rem 1rem;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.3s ease;
        }
        
        .logout-btn:hover {
          background: rgba(255, 255, 255, 0.3);
        }
        
        .doctor-main {
          max-width: 1200px;
          margin: 0 auto;
          padding: 2rem 1rem;
        }

        .welcome-section {
          background: linear-gradient(135deg, #D1FAE5 0%, #A7F3D0 100%);
          padding: 2rem;
          border-radius: 12px;
          margin-bottom: 2rem;
          text-align: center;
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
          gap: 1.5rem;
          margin-bottom: 2rem;
        }

        .stat-card {
          background: white;
          padding: 1.5rem;
          border-radius: 12px;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
          display: flex;
          align-items: center;
          gap: 1rem;
          transition: transform 0.3s ease;
        }

        .stat-card:hover {
          transform: translateY(-2px);
        }

        .tabs-container {
          background: white;
          border-radius: 12px;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
          margin-bottom: 2rem;
          overflow: hidden;
        }

        .tabs-header {
          display: flex;
          border-bottom: 1px solid #E5E7EB;
          flex-wrap: wrap;
        }

        .tab {
          padding: 1rem 1.5rem;
          cursor: pointer;
          border-bottom: 3px solid transparent;
          transition: all 0.3s ease;
          font-weight: 500;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          white-space: nowrap;
        }

        .tab:hover {
          background-color: #F9FAFB;
        }

        .tab.active {
          border-bottom-color: #10B981;
          color: #10B981;
          background-color: #ECFDF5;
        }

        .tab-content {
          padding: 2rem;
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
          padding: 1.5rem;
          display: flex;
          justify-content: space-between;
          align-items: center;
          transition: all 0.3s ease;
          position: relative;
        }

        .appointment-card:hover {
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
          border-color: #D1D5DB;
        }

        .appointment-info {
          flex: 1;
          min-width: 0;
        }

        .appointment-info h4 {
          font-weight: 600;
          margin-bottom: 0.5rem;
          color: #1E293B;
          word-wrap: break-word;
        }

        .appointment-details {
          display: flex;
          gap: 1rem;
          color: '#6B7280';
          font-size: 0.875rem;
          flex-wrap: wrap;
        }

        .status-badge {
          padding: 0.25rem 0.75rem;
          border-radius: 20px;
          font-size: 0.75rem;
          font-weight: 500;
          margin-left: 1rem;
          display: inline-block;
        }

        .action-buttons {
          display: flex;
          gap: 0.5rem;
          flex-wrap: wrap;
          justify-content: flex-end;
        }

        .btn {
          padding: 0.5rem 1rem;
          border-radius: 8px;
          border: none;
          cursor: pointer;
          font-weight: 500;
          transition: all 0.3s ease;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          white-space: nowrap;
        }

        .patient-card {
          background: white;
          padding: 1.5rem;
          border-radius: 8px;
          margin-bottom: 1rem;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          display: flex;
          justify-content: space-between;
          align-items: center;
          transition: all 0.3s ease;
        }

        .patient-card:hover {
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
        }

        .patient-info h4 {
          font-weight: 600;
          margin-bottom: 0.5rem;
          color: '#1E293B';
        }

        .patient-details {
          color: '#6B7280';
          font-size: 0.875rem;
        }

        .messaging-container, .teleconsultation-container, .documents-container, .calendar-container, .conference-container {
          background: white;
          border-radius: 12px;
          box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05);
          overflow: hidden;
        }
        
        .messaging-header {
          padding: 1.5rem 2rem;
          border-bottom: 1px solid #E5E7EB;
          background: linear-gradient(135deg, #10B981 0%, #059669 100%);
          color: white;
        }
        
        .teleconsultation-header {
          padding: 1.5rem 2rem;
          border-bottom: 1px solid #E5E7EB;
          background: linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%);
          color: white;
        }
        
        .documents-header {
          padding: 1.5rem 2rem;
          border-bottom: 1px solid #E5E7EB;
          background: linear-gradient(135deg, #6B7280 0%, #4B5563 100%);
          color: white;
        }
        
        .calendar-container {
          background: white;
          border-radius: 12px;
          overflow: hidden;
        }
        
        .conference-header {
          padding: 1.5rem 2rem;
          border-bottom: 1px solid #E5E7EB;
          background: linear-gradient(135deg, #8B5CF6 0%, #7C3AED 100%);
          color: white;
        }
        
        .fa-spin {
          animation: spin 1s linear infinite;
        }

        @media (max-width: 768px) {
          .tabs-header {
            overflow-x: auto;
            padding-bottom: 0.5rem;
          }
          
          .tab {
            padding: 0.75rem 1rem;
            font-size: 0.875rem;
          }
          
          .appointment-card {
            flex-direction: column;
            align-items: flex-start;
            gap: 1rem;
          }
          
          .appointment-info {
            width: 100%;
          }
          
          .status-badge {
            margin-left: 0;
            margin-top: 0.5rem;
          }
          
          .action-buttons {
            width: 100%;
            justify-content: flex-start;
          }
          
          .header-content {
            flex-direction: column;
            gap: 1rem;
            text-align: center;
          }
          
          .user-menu {
            flex-direction: column;
            gap: 0.5rem;
          }
        }
      `}} />
      
      <div className={`doctor-dashboard${isConferenceActive ? ' conference-active' : ''}`}>
        <header className="doctor-header">
          <div className="header-content">
            <div className="logo">
              <i className="fas fa-heartbeat"></i>
              <span>KARANGUE</span>
            </div>
            <div className="user-menu">
              {user && (
                <>
                  <div className="avatar">{user.firstname.charAt(0)}{user.lastname.charAt(0)}</div>
                  <span>Dr. {user.lastname}</span>
                </>
              )}
              <button onClick={handleLogout} className="logout-btn">
                <i className="fas fa-sign-out-alt"></i> Déconnexion
              </button>
            </div>
          </div>
        </header>

        <main className="doctor-main">
          {user && (
            <div className="welcome-section">
              <h1 className="text-3xl font-bold mb-2 text-dark">
                Bonjour Dr. {user.firstname} {user.lastname}
              </h1>
              <p className="text-lg text-gray-700">Bienvenue sur votre espace de gestion des rendez-vous et indisponibilités.</p>
              {selectedPatient && activeTab === 'medical-record' && (
                <div style={{ 
                  marginTop: '1.5rem', 
                  padding: '1rem', 
                  backgroundColor: '#E0E7FF', 
                  borderRadius: '8px',
                  border: '1px solid #C7D2FE',
                  maxWidth: '600px',
                  margin: '1.5rem auto 0'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <span style={{ fontSize: '0.875rem', color: '#4F46E5', fontWeight: '500' }}>
                        <i className="fas fa-user-check" style={{ marginRight: '0.5rem' }}></i>
                        Patient sélectionné : {selectedPatient.firstname} {selectedPatient.lastname}
                      </span>
                    </div>
                    <button 
                      onClick={() => setActiveTab('medical-record')}
                      style={{
                        padding: '0.5rem 1rem',
                        backgroundColor: '#4F46E5',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '0.875rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem'
                      }}
                    >
                      <i className="fas fa-file-medical-alt"></i> Ouvrir le dossier
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="tabs-container">
            <div className="tabs-header">
              <div
                className={`tab ${activeTab === 'dashboard' ? 'active' : ''}`}
                onClick={() => setActiveTab('dashboard')}
              >
                <i className="fas fa-tachometer-alt"></i> Tableau de bord
              </div>
              <div
                className={`tab ${activeTab === 'appointments' ? 'active' : ''}`}
                onClick={() => setActiveTab('appointments')}
              >
                <i className="fas fa-calendar-check"></i> Mes créneaux
              </div>
              <div
                className={`tab ${activeTab === 'calendar' ? 'active' : ''}`}
                onClick={() => setActiveTab('calendar')}
              >
                <i className="fas fa-calendar-alt"></i> Calendrier
              </div>
              <div
                className={`tab ${activeTab === 'teleconsultation' ? 'active' : ''}`}
                onClick={() => setActiveTab('teleconsultation')}
              >
                <i className="fas fa-video"></i> Téléconsultation
              </div>
              <div
                className={`tab ${activeTab === 'conference' ? 'active' : ''}`}
                onClick={() => setActiveTab('conference')}
              >
                <i className="fas fa-video"></i> Conférence
              </div>
              <div
                className={`tab ${activeTab === 'messaging' ? 'active' : ''}`}
                onClick={() => setActiveTab('messaging')}
              >
                <i className="fas fa-comments"></i> Messagerie
              </div>
              <div
                className={`tab ${activeTab === 'profile' ? 'active' : ''}`}
                onClick={() => setActiveTab('profile')}
              >
                <i className="fas fa-user-edit"></i> Profil
              </div>
              <div
                className={`tab ${activeTab === 'patients' ? 'active' : ''}`}
                onClick={() => setActiveTab('patients')}
              >
                <i className="fas fa-user-friends"></i> Mes patients
              </div>
              <div
                className={`tab ${activeTab === 'prescriptions' ? 'active' : ''}`}
                onClick={() => setActiveTab('prescriptions')}
              >
                <i className="fas fa-file-prescription"></i> Ordonnances
              </div>
              <div
                className={`tab ${activeTab === 'documents' ? 'active' : ''}`}
                onClick={() => setActiveTab('documents')}
              >
                <i className="fas fa-folder-medical"></i> Documents
              </div>
              <div
                className={`tab ${activeTab === 'medical-record' ? 'active' : ''}`}
                onClick={() => {
                  if (selectedPatient) {
                    setActiveTab('medical-record');
                  } else {
                    showMessage('⚠️ Sélectionnez d\'abord un patient', 'warning');
                    setActiveTab('patients');
                  }
                }}
                style={{ 
                  opacity: selectedPatient ? 1 : 0.7,
                  cursor: selectedPatient ? 'pointer' : 'not-allowed'
                }}
                title={selectedPatient ? "Ouvrir le dossier médical" : "Sélectionnez d'abord un patient"}
              >
                <i className="fas fa-file-medical-alt"></i> Dossier Médical
              </div>
            </div>

            <div className="tab-content">
              {activeTab === 'dashboard' && (
                <>
                  <h2 className="text-2xl font-bold text-dark mb-4">Aperçu du jour</h2>
                  <div className="stats-grid">
                    <div className="stat-card">
                      <i className="fas fa-calendar-check text-2xl text-primary"></i>
                      <div>
                        <p className="text-gray-500">Rendez-vous du jour</p>
                        <p className="text-2xl font-bold text-dark">{todayAppointments.length}</p>
                      </div>
                    </div>
                    <div className="stat-card">
                      <i className="fas fa-users text-2xl text-secondary"></i>
                      <div>
                        <p className="text-gray-500">Total patients</p>
                        <p className="text-2xl font-bold text-dark">{patientsWithHistory.length}</p>
                      </div>
                    </div>
                    <div className="stat-card">
                      <i className="fas fa-clock text-2xl text-orange-500"></i>
                      <div>
                        <p className="text-gray-500">Créneaux disponibles</p>
                        <p className="text-2xl font-bold text-dark">
                          {appointmentsStats.available}
                        </p>
                      </div>
                    </div>
                    <div className="stat-card">
                      <i className="fas fa-ban text-2xl text-red-500"></i>
                      <div>
                        <p className="text-gray-500">Périodes indisponibles</p>
                        <p className="text-2xl font-bold text-dark">
                          {unavailabilities.filter(u => new Date(u.endDate) > new Date()).length}
                        </p>
                      </div>
                    </div>
                  </div>

                  <h3 className="text-xl font-bold text-dark mb-4">Prochains rendez-vous</h3>
                  {appointments.length > 0 ? (
                    <div className="appointments-list">
                      {appointments
                        .filter(a => new Date(a.date) > new Date())
                        .slice(0, 5)
                        .map(appointment => {
                          const status = getAppointmentStatus(appointment);
                          return (
                            <div key={appointment._id} className="appointment-card">
                              <div className="appointment-info">
                                <h4 className="text-lg">
                                  {status.text === 'Confirmé'
                                    ? `${appointment.patient?.firstname || ''} ${appointment.patient?.lastname || ''}`
                                    : 'Créneau disponible'}
                                </h4>
                                <div className="appointment-details">
                                  <span>
                                    <i className="fas fa-calendar-alt"></i> {formatDate(appointment.date)}
                                  </span>
                                </div>
                              </div>
                              <div>
                                <span 
                                  className="status-badge" 
                                  style={{ 
                                    backgroundColor: status.bg, 
                                    color: status.color 
                                  }}
                                >
                                  {status.text}
                                </span>
                              </div>
                              <div className="action-buttons">
                                {status.text === 'Confirmé' && appointment.patient && (
                                    <button 
                                      className="btn bg-blue-500 text-white hover:bg-blue-600"
                                      onClick={() => {
                                        setSelectedPatient(appointment.patient);
                                        setActiveTab('teleconsultation');
                                      }}
                                    >
                                      <i className="fas fa-video"></i>
                                    </button>
                                )}
                                {status.text === 'Confirmé' && appointment.patient && (
                                    <button 
                                      className="btn bg-primary text-white hover:bg-green-600"
                                      onClick={() => {
                                        setSelectedPatient(appointment.patient);
                                        setActiveTab('messaging');
                                      }}
                                    >
                                      <i className="fas fa-envelope"></i>
                                    </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  ) : (
                    <div style={{ textAlign: 'center', padding: '2rem', color: '#6B7280' }}>
                      <i className="fas fa-calendar-alt" style={{ fontSize: '3rem', marginBottom: '1rem', opacity: '0.5' }}></i>
                      <p>Aucun rendez-vous planifié</p>
                      <button 
                        onClick={() => setActiveTab('calendar')}
                        className="btn"
                        style={{ 
                          marginTop: '1rem',
                          backgroundColor: '#10B981', 
                          color: 'white', 
                          fontWeight: 'bold'
                        }}
                      >
                        <i className="fas fa-calendar-plus"></i> Planifier des créneaux
                      </button>
                    </div>
                  )}
                </>
              )}

              {activeTab === 'appointments' && renderAppointmentsTab()}
              
              {activeTab === 'calendar' && renderCalendarTab()}

              {/* ══ TÉLÉCONSULTATION — toujours monté, jamais démonté ══
                  DoctorCalling reste actif sur tous les onglets pour écouter
                  les appels entrants. On le cache avec display:none ailleurs. */}
              <div style={{ display: activeTab === 'teleconsultation' ? 'block' : 'none' }}>
                <div className="teleconsultation-container">
                  {renderTeleconsultationHeader()}
                  <DoctorCalling
                    selectedPatient={selectedPatient}
                    setActiveTab={setActiveTab}
                    onIncomingCall={() => {
                      if (activeTab !== 'teleconsultation') {
                        setActiveTab('teleconsultation');
                      }
                    }}
                  />
                </div>
              </div>
              
              {activeTab === 'conference' && renderConferenceTab()}
              
              {activeTab === 'messaging' && renderMessagingTab()}
              
              {activeTab === 'profile' && (
                <div style={{ backgroundColor: 'white', padding: '2rem', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}>
                  <h3 className="text-xl font-semibold text-gray-800 mb-4">Modifier le profil</h3>
                  {profileMessage && <p className={`mb-4 text-sm ${profileMessage.includes('succès') ? 'text-green-600' : 'text-red-600'}`}>{profileMessage}</p>}
                  <form onSubmit={handleProfileUpdate}>
                    <div style={{ marginBottom: '1rem', position: 'relative' }}>
                      <label htmlFor="firstname" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>Prénom</label>
                      <input 
                          type="text" 
                          id="firstname" 
                          name="firstname"
                          value={profileData.firstname} 
                          onChange={handleProfileChange} 
                          style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #E5E7EB', paddingRight: '2.5rem' }} 
                      />
                      {profileData.firstname.length > 0 && (
                          <i 
                              className={`fas fa-${validation.firstname ? 'check-circle' : 'times-circle'}`} 
                              style={{ 
                                  position: 'absolute', 
                                  right: '1rem', 
                                  top: '2.5rem', 
                                  color: validation.firstname ? '#10B981' : '#EF4444' 
                              }}
                          ></i>
                      )}
                    </div>
                    <div style={{ marginBottom: '1rem', position: 'relative' }}>
                      <label htmlFor="lastname" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>Nom</label>
                      <input 
                          type="text" 
                          id="lastname" 
                          name="lastname"
                          value={profileData.lastname} 
                          onChange={handleProfileChange} 
                          style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #E5E7EB', paddingRight: '2.5rem' }} 
                      />
                      {profileData.lastname.length > 0 && (
                          <i 
                              className={`fas fa-${validation.lastname ? 'check-circle' : 'times-circle'}`} 
                              style={{ 
                                  position: 'absolute', 
                                  right: '1rem', 
                                  top: '2.5rem', 
                                  color: validation.lastname ? '#10B981' : '#EF4444' 
                              }}
                          ></i>
                      )}
                    </div>
                    <div style={{ marginBottom: '1rem', position: 'relative' }}>
                      <label htmlFor="email" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>Email</label>
                      <input 
                          type="email" 
                          id="email" 
                          name="email"
                          value={profileData.email} 
                          onChange={handleProfileChange} 
                          style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #E5E7EB', paddingRight: '2.5rem' }} 
                      />
                      {profileData.email.length > 0 && (
                          <i 
                              className={`fas fa-${validation.email ? 'check-circle' : 'times-circle'}`} 
                              style={{ 
                                  position: 'absolute', 
                                  right: '1rem', 
                                  top: '2.5rem', 
                                  color: validation.email ? '#10B981' : '#EF4444' 
                              }}
                          ></i>
                      )}
                    </div>
                    <div style={{ marginBottom: '1rem' }}>
                      <label htmlFor="speciality" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>Spécialité</label>
                      <input 
                          type="text" 
                          id="speciality" 
                          name="speciality"
                          value={profileData.speciality} 
                          onChange={handleProfileChange} 
                          style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #E5E7EB' }} 
                      />
                    </div>
                    <button 
                        type="submit" 
                        className="btn"
                        style={{ backgroundColor: '#10B981', color: 'white', fontWeight: 'bold' }}
                        disabled={!validation.firstname || !validation.lastname || !validation.email}
                    >
                        <i className="fas fa-save"></i> Mettre à jour le profil
                    </button>
                  </form>
                </div>
              )}

              {activeTab === 'patients' && (
                <>
                  <h3 className="text-xl font-bold text-dark mb-4">Mes patients ({patientsWithHistory.length})</h3>
                  
                  {patientsWithHistory.length > 0 ? (
                    <div>
                      {patientsWithHistory.map((patientItem, index) => (
                        <div key={index} className="patient-card">
                          <div className="patient-info">
                            <h4 className="text-lg">
                              {patientItem.patient.firstname} {patientItem.patient.lastname}
                            </h4>
                            <div className="patient-details">
                              <span><i className="fas fa-envelope"></i> {patientItem.patient.email}</span>
                              <span style={{ marginLeft: '1rem' }}>
                                <i className="fas fa-calendar-alt"></i> {patientItem.appointments.length} rendez-vous
                              </span>
                              {patientItem.patient.phone && (
                                <span style={{ marginLeft: '1rem' }}>
                                  <i className="fas fa-phone"></i> {patientItem.patient.phone}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="action-buttons">
                            <button 
                              onClick={() => fetchPatientHistory(patientItem)}
                              className="btn bg-primary text-white hover:bg-green-600"
                              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                            >
                              <i className="fas fa-history"></i> Historique
                            </button>
                            <button 
                              onClick={() => {
                                setSelectedPatient(patientItem.patient);
                                setActiveTab('medical-record');
                              }}
                              className="btn bg-indigo-500 text-white hover:bg-indigo-600"
                              title="Ouvrir le dossier médical complet"
                              style={{
                                backgroundColor: '#4F46E5',
                                color: 'white',
                                padding: '0.5rem 1rem',
                                borderRadius: '6px',
                                border: 'none',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.5rem',
                                fontWeight: '500'
                              }}
                            >
                              <i className="fas fa-file-medical-alt"></i> Dossier
                            </button>
                            <button 
                              onClick={() => {
                                setSelectedPatient(patientItem.patient);
                                setActiveTab('messaging');
                              }}
                              className="btn bg-blue-500 text-white hover:bg-blue-600"
                              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                            >
                              <i className="fas fa-envelope"></i> Message
                            </button>
                            <button
                              onClick={() => {
                                setSelectedPatient(patientItem.patient);
                                setActiveTab('prescriptions');
                              }}
                              style={{
                                display: 'flex', alignItems: 'center', gap: '0.5rem',
                                background: '#059669', color: 'white',
                                padding: '0.5rem 1rem', borderRadius: '6px',
                                border: 'none', cursor: 'pointer', fontWeight: '500'
                              }}
                            >
                              <i className="fas fa-prescription-bottle-alt"></i> Prescrire
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ textAlign: 'center', padding: '2rem', color: '#6B7280' }}>
                      <i className="fas fa-user-friends" style={{ fontSize: '3rem', marginBottom: '1rem', opacity: '0.5' }}></i>
                      <p>Aucun patient pour le moment</p>
                      <p style={{ fontSize: '0.875rem', color: '#9CA3AF', marginTop: '0.5rem' }}>
                        Les patients apparaîtront ici après leur premier rendez-vous.
                      </p>
                    </div>
                  )}
                </>
              )}

              {activeTab === 'prescriptions' && (
                <DoctorPrescriptions initialPatientId={selectedPatient?._id || null} />
              )}

              {activeTab === 'documents' && (
                <DoctorDocuments />
              )}

              {activeTab === 'medical-record' && renderMedicalRecordTab()}
            </div>
          </div>

          {/* Message de notification */}
          {message && (
            <div style={{ 
              position: 'fixed', 
              top: '20px', 
              right: '20px', 
              padding: '1rem 1.5rem', 
              borderRadius: '8px', 
              backgroundColor: message.includes('❌') || message.includes('Erreur') ? '#FECACA' : 
                            message.includes('⚠️') ? '#FEF3C7' : '#D1FAE5',
              color: message.includes('❌') || message.includes('Erreur') ? '#DC2626' : 
                    message.includes('⚠️') ? '#92400E' : '#065F46',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
              zIndex: 1000,
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              animation: 'slideIn 0.3s ease-out',
              maxWidth: '400px',
              wordBreak: 'break-word'
            }}>
              <i className={`fas ${
                message.includes('❌') || message.includes('Erreur') ? 'fa-exclamation-triangle' : 
                message.includes('⚠️') ? 'fa-exclamation-triangle' : 
                'fa-check-circle'
              }`}></i>
              <span style={{ flex: 1 }}>{message}</span>
              <button 
                onClick={() => setMessage('')}
                style={{ 
                  background: 'none', 
                  border: 'none', 
                  cursor: 'pointer', 
                  marginLeft: '0.5rem',
                  color: 'inherit',
                  padding: '4px',
                  borderRadius: '50%',
                  width: '24px',
                  height: '24px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
                title="Fermer"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>
          )}
        </main>
      </div>

      {/* MODAL D'HISTORIQUE DES PATIENTS */}
      {renderPatientHistoryModal()}

      {/* ── Sous-modal fiche complète ── */}
      {selectedReport && (
        <div style={{
          position: 'fixed', inset: 0,
          backgroundColor: 'rgba(0,0,0,0.6)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 1100
        }}>
          <div style={{
            background: 'white', borderRadius: '14px',
            width: '90%', maxWidth: '680px',
            maxHeight: '88vh', overflowY: 'auto',
            boxShadow: '0 20px 60px rgba(0,0,0,0.25)'
          }}>
            {/* En-tête fiche */}
            <div style={{
              background: 'linear-gradient(135deg, #10B981, #059669)',
              padding: '1.25rem 1.5rem', borderRadius: '14px 14px 0 0',
              display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start'
            }}>
              <div>
                <div style={{ color: 'white', fontWeight: '700', fontSize: '1rem' }}>
                  ✅ Compte-rendu de consultation
                </div>
                <div style={{ color: 'rgba(255,255,255,0.85)', fontSize: '0.82rem', marginTop: '0.25rem' }}>
                  {selectedPatient?.firstname} {selectedPatient?.lastname}
                  {selectedReport.callDuration > 0 && (() => {
                    const m = Math.floor(selectedReport.callDuration / 60);
                    const s = selectedReport.callDuration % 60;
                    return ` · ${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
                  })()}
                  {selectedReport.appointment?.date && ` · ${format(new Date(selectedReport.appointment.date), 'dd/MM/yyyy à HH:mm', { locale: fr })}`}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <button
                  onClick={() => downloadReportPDF(selectedReport, selectedPatient)}
                  style={{
                    padding: '0.45rem 0.9rem', borderRadius: '8px',
                    background: 'rgba(255,255,255,0.2)', color: 'white',
                    border: '1px solid rgba(255,255,255,0.35)',
                    cursor: 'pointer', fontSize: '0.8rem', fontWeight: '600',
                    display: 'flex', alignItems: 'center', gap: '0.4rem'
                  }}
                >
                  <i className="fas fa-download"></i> Télécharger PDF
                </button>
                <button
                  onClick={() => setSelectedReport(null)}
                  style={{
                    background: 'rgba(255,255,255,0.15)', border: 'none',
                    color: 'white', borderRadius: '8px', cursor: 'pointer',
                    padding: '0.45rem 0.7rem', fontSize: '1rem'
                  }}
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Corps fiche */}
            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {[
                { label: 'Motif de consultation', value: selectedReport.chiefComplaint, icon: '📋' },
                { label: 'Symptômes rapportés',   value: selectedReport.symptoms,       icon: '🤒' },
                { label: 'Observations cliniques', value: selectedReport.clinicalFindings, icon: '🔍' },
              ].map(({ label, value, icon }) => value ? (
                <div key={label} style={{ borderBottom: '1px solid #F3F4F6', paddingBottom: '0.875rem' }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: '700', color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '0.4rem' }}>
                    {icon} {label}
                  </div>
                  <div style={{ fontSize: '0.92rem', color: '#374151', lineHeight: 1.6 }}>{value}</div>
                </div>
              ) : null)}

              {/* Diagnostic — encadré vert */}
              {selectedReport.diagnosisPrimary && (
                <div style={{
                  background: '#F0FDF4', border: '1.5px solid #BBF7D0',
                  borderRadius: '10px', padding: '1rem'
                }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: '700', color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '0.5rem' }}>
                    🔬 Diagnostic
                  </div>
                  <div style={{ fontSize: '1rem', fontWeight: '700', color: '#065F46', lineHeight: 1.5 }}>
                    {selectedReport.diagnosisPrimary}
                  </div>
                </div>
              )}

              {/* Notes pour le patient */}
              {selectedReport.patientNotes && (
                <div style={{ background: '#F8FAFC', borderRadius: '10px', padding: '1rem', border: '1px solid #E2E8F0' }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: '700', color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '0.4rem' }}>
                    💬 Notes pour le patient
                  </div>
                  <div style={{ fontSize: '0.92rem', color: '#374151', lineHeight: 1.6 }}>
                    {selectedReport.patientNotes}
                  </div>
                </div>
              )}

              {/* Aucun contenu */}
              {!selectedReport.chiefComplaint && !selectedReport.symptoms && !selectedReport.clinicalFindings && !selectedReport.diagnosisPrimary && !selectedReport.patientNotes && (
                <div style={{ textAlign: 'center', padding: '2rem', color: '#9CA3AF' }}>
                  <i className="fas fa-file-medical" style={{ fontSize: '2rem', marginBottom: '0.75rem' }}></i>
                  <p>Aucune information saisie pour cette consultation.</p>
                </div>
              )}

              <button
                onClick={() => setSelectedReport(null)}
                style={{
                  marginTop: '0.5rem', padding: '0.7rem',
                  background: '#F3F4F6', border: 'none', borderRadius: '8px',
                  color: '#374151', fontWeight: '600', cursor: 'pointer', fontSize: '0.875rem'
                }}
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL POUR CRÉER UN CRÉNEAU */}
      {showCreateModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div style={{
            backgroundColor: 'white',
            padding: '2rem',
            borderRadius: '12px',
            width: '90%',
            maxWidth: '500px'
          }}>
            <h3 style={{ marginBottom: '1rem', fontWeight: '600' }}>Ajouter un créneau de rendez-vous</h3>
            <form onSubmit={handleCreateAppointment}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>Date</label>
                <input 
                  type="date" 
                  value={newAppointmentDate} 
                  onChange={(e) => setNewAppointmentDate(e.target.value)} 
                  style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #E5E7EB' }} 
                  required 
                />
              </div>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>Heure</label>
                <input 
                  type="time" 
                  value={newAppointmentTime} 
                  onChange={(e) => setNewAppointmentTime(e.target.value)} 
                  style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #E5E7EB' }} 
                  required 
                />
              </div>
              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
                <button 
                  type="button" 
                  onClick={() => setShowCreateModal(false)}
                  className="btn"
                  style={{ backgroundColor: '#6B7280', color: 'white', fontWeight: '500' }}
                >
                  Annuler
                </button>
                <button 
                  type="submit" 
                  className="btn"
                  style={{ backgroundColor: '#2563EB', color: 'white', fontWeight: 'bold' }}
                >
                  Créer le créneau
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL POUR MODIFIER UN CRÉNEAU */}
      {showEditModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div style={{
            backgroundColor: 'white',
            padding: '2rem',
            borderRadius: '12px',
            width: '90%',
            maxWidth: '500px'
          }}>
            <h3 style={{ marginBottom: '1rem', fontWeight: '600' }}>Modifier le créneau de rendez-vous</h3>
            <form onSubmit={handleEditAppointment}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>Date</label>
                <input 
                  type="date" 
                  value={editAppointmentDate} 
                  onChange={(e) => setEditAppointmentDate(e.target.value)} 
                  style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #E5E7EB' }} 
                  required 
                />
              </div>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>Heure</label>
                <input 
                  type="time" 
                  value={editAppointmentTime} 
                  onChange={(e) => setEditAppointmentTime(e.target.value)} 
                  style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #E5E7EB' }} 
                  required 
                />
              </div>
              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
                <button 
                  type="button" 
                  onClick={() => setShowEditModal(false)}
                  className="btn"
                  style={{ backgroundColor: '#6B7280', color: 'white' }}
                >
                  Annuler
                </button>
                <button 
                  type="submit" 
                  className="btn"
                  style={{ backgroundColor: '#2563EB', color: 'white', fontWeight: 'bold' }}
                >
                  Modifier le créneau
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default DoctorDashboard;