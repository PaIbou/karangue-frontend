// components/PatientManagement.js
import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { format, parseISO, differenceInYears } from 'date-fns';
import { fr } from 'date-fns/locale';

const PatientManagement = () => {
  // États principaux
  const [patients, setPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [patientDetails, setPatientDetails] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredPatients, setFilteredPatients] = useState([]);
  const [message, setMessage] = useState('');
  const [isLoadingPatient, setIsLoadingPatient] = useState(false);

  // États pour les modals
  const [showAddAllergyModal, setShowAddAllergyModal] = useState(false);
  const [showAddTreatmentModal, setShowAddTreatmentModal] = useState(false);
  const [showAddVitalSignsModal, setShowAddVitalSignsModal] = useState(false);
  const [showAddMedicalHistoryModal, setShowAddMedicalHistoryModal] = useState(false);
  const [showAddVaccinationModal, setShowAddVaccinationModal] = useState(false);
  const [showAlertDetailsModal, setShowAlertDetailsModal] = useState(false);
  const [showPatientProfileModal, setShowPatientProfileModal] = useState(false);

  // Données des formulaires
  const [newAllergy, setNewAllergy] = useState({
    name: '',
    type: 'médicament',
    severity: 'modérée',
    symptoms: '',
    notes: ''
  });

  const [newTreatment, setNewTreatment] = useState({
    medicationName: '',
    genericName: '',
    dosage: '',
    frequency: '1 fois par jour',
    route: 'orale',
    reason: '',
    instructions: ''
  });

  const [newVitalSigns, setNewVitalSigns] = useState({
    bloodPressureSystolic: '',
    bloodPressureDiastolic: '',
    heartRate: '',
    temperature: '',
    weight: '',
    height: '',
    oxygenSaturation: '',
    bloodSugar: '',
    notes: ''
  });

  const [newMedicalHistory, setNewMedicalHistory] = useState({
    type: 'consultation',
    title: '',
    description: '',
    severity: 'modérée',
    location: ''
  });

  const [newVaccination, setNewVaccination] = useState({
    vaccineName: '',
    lotNumber: '',
    location: '',
    reactions: '',
    brand: ''
  });

  const [selectedAlert, setSelectedAlert] = useState(null);
  const [selectedTimelineEvent, setSelectedTimelineEvent] = useState(null);
  
  // Références pour les requêtes
  const requestRef = useRef(null);

  // Onglets disponibles
  const tabs = [
    { id: 'overview', name: '📋 Vue d\'ensemble', icon: 'fas fa-home' },
    { id: 'allergies', name: '⚠️ Allergies', icon: 'fas fa-allergies' },
    { id: 'treatments', name: '💊 Traitements', icon: 'fas fa-prescription-bottle-alt' },
    { id: 'vitals', name: '📈 Signes vitaux', icon: 'fas fa-heartbeat' },
    { id: 'history', name: '📜 Historique', icon: 'fas fa-history' },
    { id: 'vaccinations', name: '💉 Vaccinations', icon: 'fas fa-syringe' },
    { id: 'timeline', name: '⏱️ Chronologie', icon: 'fas fa-stream' },
    { id: 'alerts', name: '🚨 Alertes', icon: 'fas fa-bell' },
    { id: 'emergency', name: '🆘 Contacts Urgence', icon: 'fas fa-phone-alt' }
  ];

  // Effet pour charger les patients au montage
  useEffect(() => {
    fetchMyPatients();
  }, []);

  // Effet pour filtrer les patients
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredPatients(patients);
    } else {
      const filtered = patients.filter(patient => {
        const fullName = `${patient.user?.firstname || ''} ${patient.user?.lastname || ''}`.toLowerCase();
        const email = patient.user?.email?.toLowerCase() || '';
        const phone = patient.user?.phone?.toLowerCase() || '';
        const query = searchQuery.toLowerCase();
        
        return fullName.includes(query) || 
               email.includes(query) || 
               phone.includes(query) ||
               (patient.bloodType && patient.bloodType.toLowerCase().includes(query));
      });
      setFilteredPatients(filtered);
    }
  }, [searchQuery, patients]);

  // Effet pour effacer les messages après 5 secondes
  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => {
        setMessage('');
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  // Fonction pour afficher un message
  const showMessage = (msg, type = 'success') => {
    setMessage({ text: msg, type });
  };

  // Fonction pour charger les patients du médecin
  const fetchMyPatients = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      
      // Annuler la requête précédente si elle existe
      if (requestRef.current) {
        requestRef.current.cancel();
      }
      
      const response = await axios.get('http://localhost:5000/api/patients/doctor/my-patients', {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 10000
      });
      
      setPatients(response.data.patients || []);
      setFilteredPatients(response.data.patients || []);
      
      if (response.data.patients.length === 0) {
        showMessage('Aucun patient trouvé dans votre liste', 'info');
      }
    } catch (error) {
      console.error('Erreur chargement patients:', error);
      if (error.code === 'ECONNABORTED') {
        showMessage('Délai de connexion dépassé. Vérifiez votre connexion internet.', 'error');
      } else {
        showMessage('Erreur lors du chargement des patients', 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  // Fonction pour charger les détails d'un patient
  const fetchPatientDetails = async (patientId) => {
    try {
      setIsLoadingPatient(true);
      const token = localStorage.getItem('token');
      
      const response = await axios.get(`http://localhost:5000/api/patients/${patientId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      setPatientDetails(response.data);
    } catch (error) {
      console.error('Erreur chargement détails patient:', error);
      showMessage('Erreur lors du chargement du dossier patient', 'error');
    } finally {
      setIsLoadingPatient(false);
    }
  };

  // Fonction pour sélectionner un patient
  const handleSelectPatient = async (patient) => {
    setSelectedPatient(patient);
    setActiveTab('overview');
    await fetchPatientDetails(patient._id || patient.id);
  };

  // Fonction pour ajouter une allergie
  const handleAddAllergy = async () => {
    if (!selectedPatient || !newAllergy.name.trim()) {
      showMessage('Veuillez remplir tous les champs obligatoires', 'error');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `http://localhost:5000/api/patients/${selectedPatient._id || selectedPatient.id}/allergies`,
        newAllergy,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        showMessage('Allergie ajoutée avec succès');
        setShowAddAllergyModal(false);
        setNewAllergy({
          name: '',
          type: 'médicament',
          severity: 'modérée',
          symptoms: '',
          notes: ''
        });
        fetchPatientDetails(selectedPatient._id || selectedPatient.id);
        fetchMyPatients();
      }
    } catch (error) {
      console.error('Erreur ajout allergie:', error);
      showMessage('Erreur lors de l\'ajout de l\'allergie', 'error');
    }
  };

  // Fonction pour ajouter un traitement
  const handleAddTreatment = async () => {
    if (!selectedPatient || !newTreatment.medicationName.trim()) {
      showMessage('Veuillez remplir tous les champs obligatoires', 'error');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `http://localhost:5000/api/patients/${selectedPatient._id || selectedPatient.id}/treatments`,
        newTreatment,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        if (response.data.interactions && response.data.interactions.length > 0) {
          showMessage(`Traitement ajouté. Attention: ${response.data.interactions.length} interaction(s) détectée(s)`, 'warning');
        } else {
          showMessage('Traitement ajouté avec succès');
        }
        setShowAddTreatmentModal(false);
        setNewTreatment({
          medicationName: '',
          genericName: '',
          dosage: '',
          frequency: '1 fois par jour',
          route: 'orale',
          reason: '',
          instructions: ''
        });
        fetchPatientDetails(selectedPatient._id || selectedPatient.id);
        fetchMyPatients();
      }
    } catch (error) {
      console.error('Erreur ajout traitement:', error);
      showMessage('Erreur lors de l\'ajout du traitement', 'error');
    }
  };

  // Fonction pour ajouter des signes vitaux
  const handleAddVitalSigns = async () => {
    if (!selectedPatient) {
      showMessage('Veuillez sélectionner un patient', 'error');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const vitalSignsData = {
        bloodPressure: newVitalSigns.bloodPressureSystolic && newVitalSigns.bloodPressureDiastolic ? {
          systolic: parseInt(newVitalSigns.bloodPressureSystolic),
          diastolic: parseInt(newVitalSigns.bloodPressureDiastolic)
        } : undefined,
        heartRate: newVitalSigns.heartRate ? parseInt(newVitalSigns.heartRate) : undefined,
        temperature: newVitalSigns.temperature ? parseFloat(newVitalSigns.temperature) : undefined,
        weight: newVitalSigns.weight ? parseFloat(newVitalSigns.weight) : undefined,
        height: newVitalSigns.height ? parseInt(newVitalSigns.height) : undefined,
        oxygenSaturation: newVitalSigns.oxygenSaturation ? parseInt(newVitalSigns.oxygenSaturation) : undefined,
        bloodSugar: newVitalSigns.bloodSugar ? parseFloat(newVitalSigns.bloodSugar) : undefined,
        notes: newVitalSigns.notes
      };

      const response = await axios.post(
        `http://localhost:5000/api/patients/${selectedPatient._id || selectedPatient.id}/vital-signs`,
        vitalSignsData,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        showMessage('Signes vitaux enregistrés avec succès');
        setShowAddVitalSignsModal(false);
        setNewVitalSigns({
          bloodPressureSystolic: '',
          bloodPressureDiastolic: '',
          heartRate: '',
          temperature: '',
          weight: '',
          height: '',
          oxygenSaturation: '',
          bloodSugar: '',
          notes: ''
        });
        fetchPatientDetails(selectedPatient._id || selectedPatient.id);
      }
    } catch (error) {
      console.error('Erreur ajout signes vitaux:', error);
      showMessage('Erreur lors de l\'enregistrement des signes vitaux', 'error');
    }
  };

  // Fonction pour acquitter une alerte
  const handleAcknowledgeAlert = async (alertId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.put(
        `http://localhost:5000/api/patients/${selectedPatient._id || selectedPatient.id}/alerts/${alertId}/acknowledge`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        showMessage('Alerte acquittée avec succès');
        fetchPatientDetails(selectedPatient._id || selectedPatient.id);
      }
    } catch (error) {
      console.error('Erreur acquittement alerte:', error);
      showMessage('Erreur lors de l\'acquittement de l\'alerte', 'error');
    }
  };

  // Fonction pour calculer l'âge
  const calculateAge = (dateOfBirth) => {
    if (!dateOfBirth) return 'Inconnu';
    const birthDate = parseISO(dateOfBirth);
    const age = differenceInYears(new Date(), birthDate);
    return `${age} ans`;
  };

  // Fonction pour obtenir la couleur selon la sévérité
  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'critique':
      case 'anaphylaxie':
        return '#DC2626';
      case 'sévère':
      case 'élevée':
        return '#EF4444';
      case 'modérée':
      case 'moyenne':
        return '#F59E0B';
      case 'faible':
      case 'légère':
        return '#10B981';
      default:
        return '#6B7280';
    }
  };

  // Fonction pour obtenir l'icône selon la sévérité
  const getSeverityIcon = (severity) => {
    switch (severity) {
      case 'critique':
      case 'anaphylaxie':
        return 'fas fa-skull-crossbones';
      case 'sévère':
      case 'élevée':
        return 'fas fa-exclamation-triangle';
      case 'modérée':
      case 'moyenne':
        return 'fas fa-exclamation-circle';
      case 'faible':
      case 'légère':
        return 'fas fa-info-circle';
      default:
        return 'fas fa-circle';
    }
  };

  // Rendu de l'onglet Vue d'ensemble
  const renderOverviewTab = () => {
    if (!patientDetails) return null;

    const { patient, stats, criticalAlerts = [], timeline = [] } = patientDetails;
    const user = patient?.user;

    return (
      <div className="overview-container">
        {/* En-tête patient */}
        <div className="patient-header-card">
          <div className="patient-basic-info">
            <div className="patient-avatar-large">
              {user?.firstname?.charAt(0)}{user?.lastname?.charAt(0)}
            </div>
            <div className="patient-main-info">
              <h2>Dr. {user?.firstname} {user?.lastname}</h2>
              <div className="patient-meta">
                <span className="meta-item">
                  <i className="fas fa-birthday-cake"></i>
                  {calculateAge(user?.dateOfBirth || patient?.dateOfBirth)}
                </span>
                <span className="meta-item">
                  <i className="fas fa-tint"></i>
                  {patient?.bloodType || 'Groupe sanguin inconnu'}
                </span>
                <span className="meta-item">
                  <i className="fas fa-user-md"></i>
                  {patient?.gender === 'homme' ? 'Homme' : 
                   patient?.gender === 'femme' ? 'Femme' : patient?.gender || 'Non spécifié'}
                </span>
                {patient?.primaryDoctor && (
                  <span className="meta-item">
                    <i className="fas fa-stethoscope"></i>
                    Dr. {patient.primaryDoctor.firstname} {patient.primaryDoctor.lastname}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Statistiques rapides */}
          <div className="quick-stats">
            <div className="stat-item">
              <div className="stat-value">{stats?.totalAllergies || 0}</div>
              <div className="stat-label">Allergies</div>
            </div>
            <div className="stat-item">
              <div className="stat-value">{stats?.activeTreatments || 0}</div>
              <div className="stat-label">Traitements actifs</div>
            </div>
            <div className="stat-item">
              <div className="stat-value">{stats?.chronicConditions || 0}</div>
              <div className="stat-label">Maladies chroniques</div>
            </div>
            <div className="stat-item">
              <div className="stat-value">{criticalAlerts.length}</div>
              <div className="stat-label">Alertes critiques</div>
            </div>
          </div>
        </div>

        {/* Alertes critiques en haut */}
        {criticalAlerts.length > 0 && (
          <div className="critical-alerts-section">
            <div className="section-header">
              <h3>
                <i className="fas fa-exclamation-triangle" style={{ color: '#DC2626' }}></i>
                Alertes Critiques
              </h3>
              <button 
                className="btn-view-all"
                onClick={() => setActiveTab('alerts')}
              >
                Voir toutes
              </button>
            </div>
            <div className="alerts-grid">
              {criticalAlerts.slice(0, 3).map((alert, index) => (
                <div 
                  key={index} 
                  className="alert-card critical"
                  onClick={() => {
                    setSelectedAlert(alert);
                    setShowAlertDetailsModal(true);
                  }}
                >
                  <div className="alert-icon">
                    <i className={getSeverityIcon(alert.priority)}></i>
                  </div>
                  <div className="alert-content">
                    <h4>{alert.title}</h4>
                    <p className="alert-description">{alert.description}</p>
                    <div className="alert-meta">
                      <span className="alert-priority" style={{ color: getSeverityColor(alert.priority) }}>
                        {alert.priority}
                      </span>
                      <span className="alert-date">
                        {format(parseISO(alert.createdAt), 'dd/MM/yyyy HH:mm', { locale: fr })}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Grille d'actions rapides */}
        <div className="quick-actions-section">
          <h3>Actions Rapides</h3>
          <div className="quick-actions-grid">
            <button 
              className="quick-action-btn"
              onClick={() => setShowAddVitalSignsModal(true)}
            >
              <i className="fas fa-heartbeat"></i>
              <span>Signes vitaux</span>
            </button>
            <button 
              className="quick-action-btn"
              onClick={() => setShowAddTreatmentModal(true)}
            >
              <i className="fas fa-prescription-bottle-alt"></i>
              <span>Nouveau traitement</span>
            </button>
            <button 
              className="quick-action-btn"
              onClick={() => setShowAddAllergyModal(true)}
            >
              <i className="fas fa-allergies"></i>
              <span>Ajouter allergie</span>
            </button>
            <button 
              className="quick-action-btn"
              onClick={() => setShowAddMedicalHistoryModal(true)}
            >
              <i className="fas fa-file-medical"></i>
              <span>Historique médical</span>
            </button>
            <button 
              className="quick-action-btn"
              onClick={() => setActiveTab('timeline')}
            >
              <i className="fas fa-stream"></i>
              <span>Voir chronologie</span>
            </button>
            <button 
              className="quick-action-btn"
              onClick={() => setShowPatientProfileModal(true)}
            >
              <i className="fas fa-user-edit"></i>
              <span>Modifier profil</span>
            </button>
          </div>
        </div>

        {/* Derniers événements */}
        <div className="recent-events-section">
          <div className="section-header">
            <h3>Derniers Événements</h3>
            <button 
              className="btn-view-all"
              onClick={() => setActiveTab('timeline')}
            >
              Voir toute la chronologie
            </button>
          </div>
          <div className="timeline-preview">
            {timeline.slice(0, 5).map((event, index) => (
              <div 
                key={index} 
                className="timeline-item-preview"
                onClick={() => {
                  setSelectedTimelineEvent(event);
                  // On pourrait ouvrir un modal ici pour plus de détails
                }}
              >
                <div className="timeline-icon" style={{ color: event.color }}>
                  <i className={event.icon}></i>
                </div>
                <div className="timeline-content">
                  <div className="timeline-header">
                    <h4>{event.title}</h4>
                    <span className="timeline-date">
                      {format(parseISO(event.date), 'dd/MM/yyyy HH:mm', { locale: fr })}
                    </span>
                  </div>
                  <p className="timeline-description">{event.description}</p>
                  <span className="timeline-type">{event.type}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Signes vitaux récents */}
        {patient?.vitalSigns && patient.vitalSigns.length > 0 && (
          <div className="recent-vitals-section">
            <h3>Derniers Signes Vitaux</h3>
            <div className="vitals-cards">
              {[...patient.vitalSigns]
                .sort((a, b) => new Date(b.date) - new Date(a.date))
                .slice(0, 3)
                .map((vital, index) => (
                  <div key={index} className="vital-card">
                    <div className="vital-header">
                      <h4>Signes vitaux</h4>
                      <span className="vital-date">
                        {format(parseISO(vital.date), 'dd/MM/yyyy HH:mm', { locale: fr })}
                      </span>
                    </div>
                    <div className="vital-values">
                      {vital.bloodPressure && (
                        <div className="vital-item">
                          <span className="vital-label">Tension</span>
                          <span className="vital-value">
                            {vital.bloodPressure.systolic}/{vital.bloodPressure.diastolic} mmHg
                          </span>
                        </div>
                      )}
                      {vital.heartRate && (
                        <div className="vital-item">
                          <span className="vital-label">FC</span>
                          <span className="vital-value">{vital.heartRate} bpm</span>
                        </div>
                      )}
                      {vital.temperature && (
                        <div className="vital-item">
                          <span className="vital-label">Température</span>
                          <span className="vital-value">{vital.temperature}°C</span>
                        </div>
                      )}
                      {vital.weight && (
                        <div className="vital-item">
                          <span className="vital-label">Poids</span>
                          <span className="vital-value">{vital.weight} kg</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  // Rendu de l'onglet Allergies
  const renderAllergiesTab = () => {
    if (!patientDetails?.patient?.allergies) return null;

    const allergies = patientDetails.patient.allergies;

    return (
      <div className="allergies-container">
        <div className="section-header">
          <h3>Allergies du Patient</h3>
          <button 
            className="btn-primary"
            onClick={() => setShowAddAllergyModal(true)}
          >
            <i className="fas fa-plus"></i> Ajouter une allergie
          </button>
        </div>

        {allergies.length === 0 ? (
          <div className="empty-state">
            <i className="fas fa-allergies fa-3x"></i>
            <p>Aucune allergie enregistrée</p>
            <button 
              className="btn-primary"
              onClick={() => setShowAddAllergyModal(true)}
            >
              Ajouter la première allergie
            </button>
          </div>
        ) : (
          <div className="allergies-grid">
            {allergies.map((allergy, index) => (
              <div 
                key={index} 
                className="allergy-card"
                style={{ borderLeftColor: getSeverityColor(allergy.severity) }}
              >
                <div className="allergy-header">
                  <div className="allergy-title">
                    <h4>{allergy.name}</h4>
                    <span className="allergy-type">{allergy.type}</span>
                  </div>
                  <div className="allergy-severity" style={{ color: getSeverityColor(allergy.severity) }}>
                    <i className={getSeverityIcon(allergy.severity)}></i>
                    {allergy.severity}
                  </div>
                </div>
                
                <div className="allergy-details">
                  {allergy.symptoms && (
                    <div className="allergy-detail">
                      <strong>Symptômes:</strong> {allergy.symptoms}
                    </div>
                  )}
                  {allergy.diagnosedDate && (
                    <div className="allergy-detail">
                      <strong>Diagnostiquée le:</strong> {format(parseISO(allergy.diagnosedDate), 'dd/MM/yyyy', { locale: fr })}
                    </div>
                  )}
                  {allergy.notes && (
                    <div className="allergy-detail">
                      <strong>Notes:</strong> {allergy.notes}
                    </div>
                  )}
                </div>

                <div className="allergy-actions">
                  <button 
                    className="btn-icon"
                    title="Modifier"
                  >
                    <i className="fas fa-edit"></i>
                  </button>
                  <button 
                    className="btn-icon btn-danger"
                    title="Supprimer"
                    onClick={async () => {
                      if (window.confirm(`Supprimer l'allergie "${allergy.name}" ?`)) {
                        try {
                          const token = localStorage.getItem('token');
                          await axios.delete(
                            `http://localhost:5000/api/patients/${selectedPatient._id || selectedPatient.id}/allergies/${allergy._id}`,
                            { headers: { Authorization: `Bearer ${token}` } }
                          );
                          showMessage('Allergie supprimée avec succès');
                          fetchPatientDetails(selectedPatient._id || selectedPatient.id);
                        } catch (error) {
                          console.error('Erreur suppression allergie:', error);
                          showMessage('Erreur lors de la suppression', 'error');
                        }
                      }
                    }}
                  >
                    <i className="fas fa-trash"></i>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Statistiques des allergies */}
        {allergies.length > 0 && (
          <div className="allergy-stats">
            <h4>Statistiques des Allergies</h4>
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-value">{allergies.length}</div>
                <div className="stat-label">Total allergies</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">
                  {allergies.filter(a => a.severity === 'sévère' || a.severity === 'anaphylaxie').length}
                </div>
                <div className="stat-label">Sévères/Critiques</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">
                  {allergies.filter(a => a.type === 'médicament').length}
                </div>
                <div className="stat-label">Médicamenteuses</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">
                  {allergies.filter(a => a.type === 'aliment').length}
                </div>
                <div className="stat-label">Alimentaires</div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  // Rendu de l'onglet Traitements
  const renderTreatmentsTab = () => {
    if (!patientDetails?.patient?.currentTreatments) return null;

    const treatments = patientDetails.patient.currentTreatments;
    const activeTreatments = treatments.filter(t => t.active);
    const inactiveTreatments = treatments.filter(t => !t.active);

    return (
      <div className="treatments-container">
        <div className="section-header">
          <h3>Traitements du Patient</h3>
          <div className="header-actions">
            <button 
              className="btn-primary"
              onClick={() => setShowAddTreatmentModal(true)}
            >
              <i className="fas fa-plus"></i> Nouveau traitement
            </button>
          </div>
        </div>

        {/* Traitements actifs */}
        {activeTreatments.length > 0 && (
          <>
            <h4 className="section-subtitle">Traitements Actifs ({activeTreatments.length})</h4>
            <div className="treatments-grid">
              {activeTreatments.map((treatment, index) => (
                <div key={index} className="treatment-card active">
                  <div className="treatment-header">
                    <div className="treatment-title">
                      <h4>{treatment.medicationName}</h4>
                      {treatment.genericName && (
                        <span className="treatment-generic">({treatment.genericName})</span>
                      )}
                    </div>
                    <div className="treatment-status active">Actif</div>
                  </div>
                  
                  <div className="treatment-details">
                    <div className="treatment-detail">
                      <strong>Dosage:</strong> {treatment.dosage}
                    </div>
                    <div className="treatment-detail">
                      <strong>Fréquence:</strong> {treatment.frequency}
                    </div>
                    <div className="treatment-detail">
                      <strong>Voie d'administration:</strong> {treatment.route}
                    </div>
                    {treatment.startDate && (
                      <div className="treatment-detail">
                        <strong>Débuté le:</strong> {format(parseISO(treatment.startDate), 'dd/MM/yyyy', { locale: fr })}
                      </div>
                    )}
                    {treatment.reason && (
                      <div className="treatment-detail">
                        <strong>Motif:</strong> {treatment.reason}
                      </div>
                    )}
                    {treatment.instructions && (
                      <div className="treatment-detail">
                        <strong>Instructions:</strong> {treatment.instructions}
                      </div>
                    )}
                  </div>

                  <div className="treatment-actions">
                    <button 
                      className="btn-icon"
                      title="Modifier"
                    >
                      <i className="fas fa-edit"></i>
                    </button>
                    <button 
                      className="btn-icon btn-warning"
                      title="Terminer le traitement"
                      onClick={async () => {
                        if (window.confirm(`Terminer le traitement "${treatment.medicationName}" ?`)) {
                          try {
                            const token = localStorage.getItem('token');
                            await axios.put(
                              `http://localhost:5000/api/patients/${selectedPatient._id || selectedPatient.id}/treatments/${treatment._id}/end`,
                              {},
                              { headers: { Authorization: `Bearer ${token}` } }
                            );
                            showMessage('Traitement terminé avec succès');
                            fetchPatientDetails(selectedPatient._id || selectedPatient.id);
                          } catch (error) {
                            console.error('Erreur fin traitement:', error);
                            showMessage('Erreur lors de la fin du traitement', 'error');
                          }
                        }
                      }}
                    >
                      <i className="fas fa-stop-circle"></i>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Traitements inactifs */}
        {inactiveTreatments.length > 0 && (
          <>
            <h4 className="section-subtitle">Traitements Terminés ({inactiveTreatments.length})</h4>
            <div className="treatments-grid">
              {inactiveTreatments.slice(0, 5).map((treatment, index) => (
                <div key={index} className="treatment-card inactive">
                  <div className="treatment-header">
                    <div className="treatment-title">
                      <h4>{treatment.medicationName}</h4>
                    </div>
                    <div className="treatment-status inactive">Terminé</div>
                  </div>
                  
                  <div className="treatment-details">
                    <div className="treatment-detail">
                      <strong>Dosage:</strong> {treatment.dosage}
                    </div>
                    <div className="treatment-detail">
                      <strong>Période:</strong> {format(parseISO(treatment.startDate), 'dd/MM/yyyy', { locale: fr })} - 
                      {treatment.endDate ? format(parseISO(treatment.endDate), 'dd/MM/yyyy', { locale: fr }) : 'En cours'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {treatments.length === 0 && (
          <div className="empty-state">
            <i className="fas fa-prescription-bottle-alt fa-3x"></i>
            <p>Aucun traitement enregistré</p>
            <button 
              className="btn-primary"
              onClick={() => setShowAddTreatmentModal(true)}
            >
              Ajouter le premier traitement
            </button>
          </div>
        )}
      </div>
    );
  };

  // Rendu de l'onglet Signes vitaux
  const renderVitalsTab = () => {
    if (!patientDetails?.patient?.vitalSigns) return null;

    const vitalSigns = patientDetails.patient.vitalSigns;
    const sortedVitals = [...vitalSigns].sort((a, b) => new Date(b.date) - new Date(a.date));

    return (
      <div className="vitals-container">
        <div className="section-header">
          <h3>Signes Vitaux du Patient</h3>
          <button 
            className="btn-primary"
            onClick={() => setShowAddVitalSignsModal(true)}
          >
            <i className="fas fa-plus"></i> Nouvelle mesure
          </button>
        </div>

        {sortedVitals.length === 0 ? (
          <div className="empty-state">
            <i className="fas fa-heartbeat fa-3x"></i>
            <p>Aucun signe vital enregistré</p>
            <button 
              className="btn-primary"
              onClick={() => setShowAddVitalSignsModal(true)}
            >
              Ajouter la première mesure
            </button>
          </div>
        ) : (
          <>
            {/* Dernière mesure en surbrillance */}
            {sortedVitals[0] && (
              <div className="latest-vitals-card">
                <h4>Dernière Mesure</h4>
                <div className="latest-vitals-content">
                  <div className="latest-vitals-values">
                    {sortedVitals[0].bloodPressure && (
                      <div className="vital-value-large">
                        <div className="value">{sortedVitals[0].bloodPressure.systolic}/{sortedVitals[0].bloodPressure.diastolic}</div>
                        <div className="label">mmHg</div>
                      </div>
                    )}
                    {sortedVitals[0].heartRate && (
                      <div className="vital-value-large">
                        <div className="value">{sortedVitals[0].heartRate}</div>
                        <div className="label">bpm</div>
                      </div>
                    )}
                    {sortedVitals[0].temperature && (
                      <div className="vital-value-large">
                        <div className="value">{sortedVitals[0].temperature}</div>
                        <div className="label">°C</div>
                      </div>
                    )}
                    {sortedVitals[0].weight && (
                      <div className="vital-value-large">
                        <div className="value">{sortedVitals[0].weight}</div>
                        <div className="label">kg</div>
                      </div>
                    )}
                  </div>
                  <div className="latest-vitals-meta">
                    <div className="vital-date">
                      <i className="fas fa-clock"></i>
                      {format(parseISO(sortedVitals[0].date), 'dd/MM/yyyy HH:mm', { locale: fr })}
                    </div>
                    {sortedVitals[0].notes && (
                      <div className="vital-notes">
                        <strong>Notes:</strong> {sortedVitals[0].notes}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Historique des mesures */}
            <div className="vitals-history">
              <h4>Historique des Mesures</h4>
              <div className="vitals-table-container">
                <table className="vitals-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Tension</th>
                      <th>FC</th>
                      <th>Temp.</th>
                      <th>Poids</th>
                      <th>Taile</th>
                      <th>IMC</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedVitals.map((vital, index) => (
                      <tr key={index}>
                        <td>{format(parseISO(vital.date), 'dd/MM HH:mm', { locale: fr })}</td>
                        <td>
                          {vital.bloodPressure ? 
                            `${vital.bloodPressure.systolic}/${vital.bloodPressure.diastolic}` : '-'}
                        </td>
                        <td>{vital.heartRate || '-'}</td>
                        <td>{vital.temperature ? `${vital.temperature}°C` : '-'}</td>
                        <td>{vital.weight ? `${vital.weight} kg` : '-'}</td>
                        <td>{vital.height ? `${vital.height} cm` : '-'}</td>
                        <td>{vital.bmi || '-'}</td>
                        <td className="vital-notes-cell">
                          {vital.notes ? (
                            <span title={vital.notes}>
                              <i className="fas fa-sticky-note"></i>
                            </span>
                          ) : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    );
  };

  // Rendu de l'onglet Historique médical
  const renderHistoryTab = () => {
    if (!patientDetails?.patient?.medicalHistory) return null;

    const medicalHistory = patientDetails.patient.medicalHistory;
    const sortedHistory = [...medicalHistory].sort((a, b) => new Date(b.date) - new Date(a.date));

    return (
      <div className="history-container">
        <div className="section-header">
          <h3>Historique Médical</h3>
          <button 
            className="btn-primary"
            onClick={() => setShowAddMedicalHistoryModal(true)}
          >
            <i className="fas fa-plus"></i> Nouvelle entrée
          </button>
        </div>

        {sortedHistory.length === 0 ? (
          <div className="empty-state">
            <i className="fas fa-history fa-3x"></i>
            <p>Aucun historique médical enregistré</p>
            <button 
              className="btn-primary"
              onClick={() => setShowAddMedicalHistoryModal(true)}
            >
              Ajouter la première entrée
            </button>
          </div>
        ) : (
          <div className="history-timeline">
            {sortedHistory.map((entry, index) => (
              <div 
                key={index} 
                className="history-item"
                style={{ borderLeftColor: getSeverityColor(entry.severity) }}
              >
                <div className="history-date">
                  {format(parseISO(entry.date), 'dd/MM/yyyy', { locale: fr })}
                </div>
                <div className="history-content">
                  <div className="history-header">
                    <div className="history-title">
                      <h4>{entry.title}</h4>
                      <span className="history-type">{entry.type}</span>
                    </div>
                    <div className="history-severity" style={{ color: getSeverityColor(entry.severity) }}>
                      <i className={getSeverityIcon(entry.severity)}></i>
                      {entry.severity}
                    </div>
                  </div>
                  
                  {entry.description && (
                    <div className="history-description">
                      {entry.description}
                    </div>
                  )}
                  
                  {entry.location && (
                    <div className="history-location">
                      <i className="fas fa-map-marker-alt"></i> {entry.location}
                    </div>
                  )}
                  
                  {entry.doctor && (
                    <div className="history-doctor">
                      <i className="fas fa-user-md"></i> 
                      Dr. {entry.doctor?.firstname} {entry.doctor?.lastname}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  // Rendu de l'onglet Vaccinations
  const renderVaccinationsTab = () => {
    if (!patientDetails?.patient?.vaccinations) return null;

    const vaccinations = patientDetails.patient.vaccinations;
    const sortedVaccinations = [...vaccinations].sort((a, b) => new Date(b.date) - new Date(a.date));

    return (
      <div className="vaccinations-container">
        <div className="section-header">
          <h3>Vaccinations</h3>
          <button 
            className="btn-primary"
            onClick={() => setShowAddVaccinationModal(true)}
          >
            <i className="fas fa-plus"></i> Nouvelle vaccination
          </button>
        </div>

        {sortedVaccinations.length === 0 ? (
          <div className="empty-state">
            <i className="fas fa-syringe fa-3x"></i>
            <p>Aucune vaccination enregistrée</p>
            <button 
              className="btn-primary"
              onClick={() => setShowAddVaccinationModal(true)}
            >
              Ajouter la première vaccination
            </button>
          </div>
        ) : (
          <div className="vaccinations-grid">
            {sortedVaccinations.map((vaccination, index) => (
              <div key={index} className="vaccination-card">
                <div className="vaccination-header">
                  <div className="vaccination-title">
                    <h4>{vaccination.vaccineName}</h4>
                    {vaccination.brand && (
                      <span className="vaccination-brand">({vaccination.brand})</span>
                    )}
                  </div>
                  <div className="vaccination-date">
                    {format(parseISO(vaccination.date), 'dd/MM/yyyy', { locale: fr })}
                  </div>
                </div>
                
                <div className="vaccination-details">
                  {vaccination.lotNumber && (
                    <div className="vaccination-detail">
                      <strong>Lot:</strong> {vaccination.lotNumber}
                    </div>
                  )}
                  {vaccination.location && (
                    <div className="vaccination-detail">
                      <strong>Lieu:</strong> {vaccination.location}
                    </div>
                  )}
                  {vaccination.nextDueDate && (
                    <div className="vaccination-detail">
                      <strong>Rappel le:</strong> {format(parseISO(vaccination.nextDueDate), 'dd/MM/yyyy', { locale: fr })}
                    </div>
                  )}
                  {vaccination.reactions && (
                    <div className="vaccination-detail">
                      <strong>Réactions:</strong> {vaccination.reactions}
                    </div>
                  )}
                  {vaccination.administeredBy && (
                    <div className="vaccination-detail">
                      <strong>Administrée par:</strong> Dr. {vaccination.administeredBy?.firstname} {vaccination.administeredBy?.lastname}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  // Rendu de l'onglet Chronologie
  const renderTimelineTab = () => {
    if (!patientDetails?.timeline) return null;

    const timeline = patientDetails.timeline;

    return (
      <div className="timeline-container">
        <div className="section-header">
          <h3>Chronologie Médicale</h3>
          <div className="timeline-filters">
            <select className="filter-select">
              <option value="all">Tous les événements</option>
              <option value="historique">Historique</option>
              <option value="traitement">Traitements</option>
              <option value="signes_vitaux">Signes vitaux</option>
              <option value="vaccination">Vaccinations</option>
              <option value="alerte">Alertes</option>
            </select>
          </div>
        </div>

        {timeline.length === 0 ? (
          <div className="empty-state">
            <i className="fas fa-stream fa-3x"></i>
            <p>Aucun événement enregistré</p>
          </div>
        ) : (
          <div className="timeline">
            {timeline.map((event, index) => (
              <div 
                key={index} 
                className="timeline-item"
                onClick={() => setSelectedTimelineEvent(event)}
              >
                <div className="timeline-marker" style={{ backgroundColor: event.color }}>
                  <i className={event.icon}></i>
                </div>
                <div className="timeline-content">
                  <div className="timeline-header">
                    <h4>{event.title}</h4>
                    <span className="timeline-date">
                      {format(parseISO(event.date), 'dd/MM/yyyy HH:mm', { locale: fr })}
                    </span>
                  </div>
                  <p className="timeline-description">{event.description}</p>
                  <div className="timeline-tags">
                    <span className="timeline-type">{event.type}</span>
                    {event.subtype && <span className="timeline-subtype">{event.subtype}</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  // Rendu de l'onglet Alertes
  const renderAlertsTab = () => {
    if (!patientDetails?.patient?.medicalAlerts) return null;

    const medicalAlerts = patientDetails.patient.medicalAlerts;
    const activeAlerts = medicalAlerts.filter(alert => alert.active && !alert.acknowledged);
    const acknowledgedAlerts = medicalAlerts.filter(alert => alert.acknowledged);
    const inactiveAlerts = medicalAlerts.filter(alert => !alert.active);

    return (
      <div className="alerts-container">
        <div className="section-header">
          <h3>Alertes Médicales</h3>
        </div>

        {/* Alertes actives non acquittées */}
        {activeAlerts.length > 0 && (
          <>
            <h4 className="section-subtitle">Alertes Actives ({activeAlerts.length})</h4>
            <div className="alerts-grid">
              {activeAlerts.map((alert, index) => (
                <div 
                  key={index} 
                  className="alert-card"
                  style={{ borderLeftColor: getSeverityColor(alert.priority) }}
                >
                  <div className="alert-icon" style={{ color: getSeverityColor(alert.priority) }}>
                    <i className={getSeverityIcon(alert.priority)}></i>
                  </div>
                  <div className="alert-content">
                    <div className="alert-header">
                      <h4>{alert.title}</h4>
                      <div className="alert-actions">
                        <button 
                          className="btn-icon btn-success"
                          title="Acquitter"
                          onClick={() => handleAcknowledgeAlert(alert._id)}
                        >
                          <i className="fas fa-check"></i>
                        </button>
                        <button 
                          className="btn-icon"
                          title="Détails"
                          onClick={() => {
                            setSelectedAlert(alert);
                            setShowAlertDetailsModal(true);
                          }}
                        >
                          <i className="fas fa-info-circle"></i>
                        </button>
                      </div>
                    </div>
                    <p className="alert-description">{alert.description}</p>
                    <div className="alert-meta">
                      <span className="alert-priority" style={{ color: getSeverityColor(alert.priority) }}>
                        <i className={getSeverityIcon(alert.priority)}></i> {alert.priority}
                      </span>
                      <span className="alert-type">{alert.type}</span>
                      <span className="alert-date">
                        {format(parseISO(alert.createdAt), 'dd/MM/yyyy HH:mm', { locale: fr })}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Alertes acquittées */}
        {acknowledgedAlerts.length > 0 && (
          <>
            <h4 className="section-subtitle">Alertes Acquittées ({acknowledgedAlerts.length})</h4>
            <div className="alerts-grid">
              {acknowledgedAlerts.map((alert, index) => (
                <div key={index} className="alert-card acknowledged">
                  <div className="alert-icon">
                    <i className="fas fa-check-circle"></i>
                  </div>
                  <div className="alert-content">
                    <h4>{alert.title}</h4>
                    <p className="alert-description">{alert.description}</p>
                    <div className="alert-meta">
                      <span className="alert-priority">{alert.priority}</span>
                      <span className="alert-acknowledged">
                        Acquittée le: {alert.acknowledgedAt ? format(parseISO(alert.acknowledgedAt), 'dd/MM/yyyy HH:mm', { locale: fr }) : '-'}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {medicalAlerts.length === 0 && (
          <div className="empty-state">
            <i className="fas fa-bell-slash fa-3x"></i>
            <p>Aucune alerte médicale</p>
            <p className="empty-state-subtitle">
              Les alertes sont générées automatiquement lors de l'ajout d'allergies sévères ou d'interactions médicamenteuses
            </p>
          </div>
        )}
      </div>
    );
  };

  // Rendu de l'onglet Contacts Urgence
  const renderEmergencyTab = () => {
    if (!patientDetails?.patient?.emergencyContacts) return null;

    const emergencyContacts = patientDetails.patient.emergencyContacts || [];

    return (
      <div className="emergency-container">
        <div className="section-header">
          <h3>Contacts d'Urgence</h3>
          <button className="btn-primary">
            <i className="fas fa-plus"></i> Ajouter un contact
          </button>
        </div>

        {emergencyContacts.length === 0 ? (
          <div className="empty-state">
            <i className="fas fa-phone-alt fa-3x"></i>
            <p>Aucun contact d'urgence enregistré</p>
            <button className="btn-primary">
              Ajouter le premier contact
            </button>
          </div>
        ) : (
          <div className="emergency-grid">
            {emergencyContacts.map((contact, index) => (
              <div key={index} className="emergency-card">
                <div className="emergency-header">
                  <div className="emergency-name">
                    <h4>{contact.name}</h4>
                    <span className="emergency-relationship">{contact.relationship}</span>
                  </div>
                  {contact.priority && (
                    <div className="emergency-priority">
                      Priorité {contact.priority}
                    </div>
                  )}
                </div>
                
                <div className="emergency-details">
                  <div className="emergency-detail">
                    <i className="fas fa-phone"></i>
                    <span>{contact.phone}</span>
                  </div>
                  {contact.email && (
                    <div className="emergency-detail">
                      <i className="fas fa-envelope"></i>
                      <span>{contact.email}</span>
                    </div>
                  )}
                  {contact.address && (
                    <div className="emergency-detail">
                      <i className="fas fa-home"></i>
                      <span>{contact.address}</span>
                    </div>
                  )}
                </div>

                <div className="emergency-actions">
                  <button className="btn-icon" title="Appeler">
                    <i className="fas fa-phone"></i>
                  </button>
                  <button className="btn-icon" title="Envoyer SMS">
                    <i className="fas fa-sms"></i>
                  </button>
                  <button className="btn-icon" title="Modifier">
                    <i className="fas fa-edit"></i>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Instructions d'urgence */}
        <div className="emergency-instructions">
          <h4>Instructions en cas d'urgence</h4>
          <div className="instructions-content">
            <p>En cas d'urgence médicale, contacter immédiatement:</p>
            <ul>
              <li>Le SAMU (15) ou les pompiers (18)</li>
              <li>Le médecin traitant si disponible</li>
              <li>Les contacts d'urgence listés ci-dessus</li>
            </ul>
            <p>
              <strong>Important:</strong> Présenter les informations médicales critiques 
              (allergies sévères, traitements en cours, conditions chroniques) aux secours.
            </p>
          </div>
        </div>
      </div>
    );
  };

  // Rendu de la sélection de patient (quand aucun patient n'est sélectionné)
  const renderPatientSelection = () => (
    <div className="no-patient-selected">
      <div className="empty-state-large">
        <i className="fas fa-user-injured fa-5x"></i>
        <h3>Sélectionnez un patient</h3>
        <p>Choisissez un patient dans la liste pour accéder à son dossier médical complet</p>
        <div className="empty-state-actions">
          <button 
            className="btn-primary"
            onClick={fetchMyPatients}
            disabled={loading}
          >
            <i className="fas fa-sync"></i> Actualiser la liste
          </button>
        </div>
      </div>
    </div>
  );

  // Rendu principal
  return (
    <div className="patient-management">
      <style jsx>{`
        .patient-management {
          display: flex;
          height: calc(100vh - 200px);
          background: #F9FAFB;
          font-family: 'Inter', sans-serif;
        }

        /* Sidebar styles */
        .sidebar {
          width: 320px;
          background: white;
          border-right: 1px solid #E5E7EB;
          display: flex;
          flex-direction: column;
        }

        .sidebar-header {
          padding: 1.5rem;
          border-bottom: 1px solid #E5E7EB;
        }

        .sidebar-header h3 {
          margin: 0 0 1rem 0;
          color: #1E293B;
        }

        .search-container {
          position: relative;
        }

        .search-input {
          width: 100%;
          padding: 0.75rem 1rem 0.75rem 2.5rem;
          border: 1px solid #E5E7EB;
          border-radius: 8px;
          font-size: 0.875rem;
        }

        .search-icon {
          position: absolute;
          left: 0.75rem;
          top: 50%;
          transform: translateY(-50%);
          color: #6B7280;
        }

        .patient-list {
          flex: 1;
          overflow-y: auto;
          padding: 1rem;
        }

        .patient-item {
          display: flex;
          align-items: center;
          padding: 1rem;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.3s ease;
          margin-bottom: 0.5rem;
        }

        .patient-item:hover {
          background: #F3F4F6;
        }

        .patient-item.active {
          background: #ECFDF5;
          border: 1px solid #10B981;
        }

        .patient-avatar {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: linear-gradient(135deg, #10B981 0%, #059669 100%);
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
          margin-right: 1rem;
        }

        .patient-info h4 {
          margin: 0 0 0.25rem 0;
          color: #1E293B;
          font-size: 0.875rem;
          font-weight: 600;
        }

        .patient-info p {
          margin: 0;
          color: #6B7280;
          font-size: 0.75rem;
        }

        /* Main content styles */
        .main-content {
          flex: 1;
          overflow-y: auto;
          padding: 2rem;
        }

        .patient-header-card {
          background: white;
          border-radius: 12px;
          padding: 2rem;
          margin-bottom: 1.5rem;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
        }

        .patient-basic-info {
          display: flex;
          align-items: center;
          margin-bottom: 1.5rem;
        }

        .patient-avatar-large {
          width: 80px;
          height: 80px;
          border-radius: 50%;
          background: linear-gradient(135deg, #10B981 0%, #059669 100%);
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 2rem;
          font-weight: 600;
          margin-right: 1.5rem;
        }

        .patient-main-info h2 {
          margin: 0 0 0.5rem 0;
          color: #1E293B;
        }

        .patient-meta {
          display: flex;
          flex-wrap: wrap;
          gap: 1rem;
        }

        .meta-item {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          color: #6B7280;
          font-size: 0.875rem;
        }

        .quick-stats {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 1rem;
        }

        .stat-item {
          text-align: center;
          padding: 1rem;
          background: #F9FAFB;
          border-radius: 8px;
          border: 1px solid #E5E7EB;
        }

        .stat-value {
          font-size: 1.5rem;
          font-weight: 700;
          color: #1E293B;
          margin-bottom: 0.25rem;
        }

        .stat-label {
          font-size: 0.75rem;
          color: #6B7280;
        }

        /* Tabs navigation */
        .tabs-navigation {
          display: flex;
          gap: 0.5rem;
          margin-bottom: 1.5rem;
          overflow-x: auto;
          padding-bottom: 0.5rem;
        }

        .tab-btn {
          padding: 0.75rem 1rem;
          border: none;
          background: white;
          border-radius: 8px;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 0.875rem;
          white-space: nowrap;
          transition: all 0.3s ease;
          border: 1px solid #E5E7EB;
        }

        .tab-btn:hover {
          background: #F3F4F6;
        }

        .tab-btn.active {
          background: #10B981;
          color: white;
          border-color: #10B981;
        }

        /* Section styles */
        .section-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1.5rem;
        }

        .section-header h3 {
          margin: 0;
          color: #1E293B;
        }

        .btn-primary {
          padding: 0.75rem 1.5rem;
          background: #10B981;
          color: white;
          border: none;
          border-radius: 8px;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-weight: 500;
          transition: background 0.3s ease;
        }

        .btn-primary:hover {
          background: #059669;
        }

        /* Critical alerts section */
        .critical-alerts-section {
          margin-bottom: 2rem;
        }

        .alerts-grid {
          display: grid;
          gap: 1rem;
        }

        .alert-card {
          display: flex;
          background: white;
          border-radius: 8px;
          padding: 1rem;
          border-left: 4px solid;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
          cursor: pointer;
          transition: transform 0.2s ease;
        }

        .alert-card:hover {
          transform: translateY(-2px);
        }

        .alert-card.critical {
          border-left-color: #DC2626;
        }

        .alert-icon {
          margin-right: 1rem;
          font-size: 1.5rem;
        }

        .alert-content {
          flex: 1;
        }

        .alert-content h4 {
          margin: 0 0 0.5rem 0;
          color: #1E293B;
        }

        .alert-description {
          margin: 0 0 0.5rem 0;
          color: #6B7280;
          font-size: 0.875rem;
        }

        .alert-meta {
          display: flex;
          gap: 1rem;
          font-size: 0.75rem;
          color: #6B7280;
        }

        /* Quick actions */
        .quick-actions-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
          gap: 1rem;
        }

        .quick-action-btn {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 1.5rem 1rem;
          background: white;
          border: 1px solid #E5E7EB;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.3s ease;
        }

        .quick-action-btn:hover {
          background: #F9FAFB;
          border-color: #10B981;
        }

        .quick-action-btn i {
          font-size: 1.5rem;
          margin-bottom: 0.5rem;
          color: #10B981;
        }

        /* Timeline preview */
        .timeline-preview {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }

        .timeline-item-preview {
          display: flex;
          align-items: flex-start;
          padding: 1rem;
          background: white;
          border-radius: 8px;
          cursor: pointer;
          transition: background 0.3s ease;
        }

        .timeline-item-preview:hover {
          background: #F9FAFB;
        }

        .timeline-icon {
          margin-right: 1rem;
          font-size: 1.25rem;
        }

        .timeline-content {
          flex: 1;
        }

        .timeline-header {
          display: flex;
          justify-content: space-between;
          margin-bottom: 0.25rem;
        }

        .timeline-header h4 {
          margin: 0;
          font-size: 0.875rem;
          color: #1E293B;
        }

        .timeline-date {
          font-size: 0.75rem;
          color: #6B7280;
        }

        .timeline-description {
          margin: 0;
          font-size: 0.75rem;
          color: #6B7280;
        }

        /* Modal styles */
        .modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          padding: 1rem;
        }

        .modal-content {
          background: white;
          border-radius: 12px;
          width: 100%;
          max-width: 500px;
          max-height: 90vh;
          overflow-y: auto;
        }

        .modal-header {
          padding: 1.5rem;
          border-bottom: 1px solid #E5E7EB;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .modal-header h3 {
          margin: 0;
          color: #1E293B;
        }

        .modal-body {
          padding: 1.5rem;
        }

        .form-group {
          margin-bottom: 1.5rem;
        }

        .form-group label {
          display: block;
          margin-bottom: 0.5rem;
          font-weight: 500;
          color: #374151;
        }

        .form-control {
          width: 100%;
          padding: 0.75rem;
          border: 1px solid #D1D5DB;
          border-radius: 6px;
          font-size: 0.875rem;
        }

        .form-control:focus {
          outline: none;
          border-color: #10B981;
          box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.1);
        }

        .modal-footer {
          padding: 1.5rem;
          border-top: 1px solid #E5E7EB;
          display: flex;
          justify-content: flex-end;
          gap: 0.75rem;
        }

        .btn-secondary {
          padding: 0.75rem 1.5rem;
          background: #6B7280;
          color: white;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          font-weight: 500;
        }

        .btn-secondary:hover {
          background: #4B5563;
        }

        /* Message styles */
        .message {
          position: fixed;
          top: 1rem;
          right: 1rem;
          padding: 1rem 1.5rem;
          border-radius: 8px;
          display: flex;
          align-items: center;
          gap: 0.75rem;
          z-index: 1001;
          animation: slideIn 0.3s ease-out;
        }

        .message.success {
          background: #D1FAE5;
          color: #065F46;
          border: 1px solid #10B981;
        }

        .message.error {
          background: #FEE2E2;
          color: #991B1B;
          border: 1px solid #EF4444;
        }

        .message.warning {
          background: #FEF3C7;
          color: #92400E;
          border: 1px solid #F59E0B;
        }

        .message.info {
          background: #DBEAFE;
          color: #1E40AF;
          border: 1px solid #3B82F6;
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

        /* Empty state */
        .empty-state {
          text-align: center;
          padding: 3rem 2rem;
          color: #6B7280;
        }

        .empty-state i {
          margin-bottom: 1rem;
          opacity: 0.5;
        }

        .empty-state p {
          margin-bottom: 1.5rem;
        }

        /* Loading state */
        .loading {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          height: 200px;
        }

        .spinner {
          width: 40px;
          height: 40px;
          border: 3px solid #E5E7EB;
          border-top-color: #10B981;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }

        /* Responsive */
        @media (max-width: 1024px) {
          .patient-management {
            flex-direction: column;
          }
          
          .sidebar {
            width: 100%;
            height: 300px;
          }
        }

        @media (max-width: 768px) {
          .quick-stats {
            grid-template-columns: repeat(2, 1fr);
          }
          
          .tabs-navigation {
            flex-wrap: wrap;
          }
          
          .main-content {
            padding: 1rem;
          }
        }
      `}</style>

      {/* Sidebar */}
      <div className="sidebar">
        <div className="sidebar-header">
          <h3>Mes Patients ({patients.length})</h3>
          <div className="search-container">
            <i className="fas fa-search search-icon"></i>
            <input
              type="text"
              className="search-input"
              placeholder="Rechercher un patient..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="patient-list">
          {loading ? (
            <div className="loading">
              <div className="spinner"></div>
              <p>Chargement des patients...</p>
            </div>
          ) : filteredPatients.length === 0 ? (
            <div className="empty-state">
              <i className="fas fa-user-friends"></i>
              <p>Aucun patient trouvé</p>
            </div>
          ) : (
            filteredPatients.map((patient) => (
              <div
                key={patient.id || patient._id}
                className={`patient-item ${
                  selectedPatient?.id === patient.id || selectedPatient?._id === patient._id ? 'active' : ''
                }`}
                onClick={() => handleSelectPatient(patient)}
              >
                <div className="patient-avatar">
                  {patient.user?.firstname?.charAt(0)}{patient.user?.lastname?.charAt(0)}
                </div>
                <div className="patient-info">
                  <h4>{patient.user?.firstname} {patient.user?.lastname}</h4>
                  <p>
                    {calculateAge(patient.user?.dateOfBirth || patient.dateOfBirth)}
                    {patient.criticalAlerts > 0 && (
                      <span style={{ color: '#EF4444', marginLeft: '0.5rem' }}>
                        • {patient.criticalAlerts} alerte(s)
                      </span>
                    )}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="main-content">
        {selectedPatient ? (
          <>
            {/* Tabs Navigation */}
            <div className="tabs-navigation">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  <i className={tab.icon}></i>
                  <span>{tab.name}</span>
                </button>
              ))}
            </div>

            {/* Tab Content */}
            {isLoadingPatient ? (
              <div className="loading">
                <div className="spinner"></div>
                <p>Chargement du dossier patient...</p>
              </div>
            ) : (
              <div className="tab-content">
                {activeTab === 'overview' && renderOverviewTab()}
                {activeTab === 'allergies' && renderAllergiesTab()}
                {activeTab === 'treatments' && renderTreatmentsTab()}
                {activeTab === 'vitals' && renderVitalsTab()}
                {activeTab === 'history' && renderHistoryTab()}
                {activeTab === 'vaccinations' && renderVaccinationsTab()}
                {activeTab === 'timeline' && renderTimelineTab()}
                {activeTab === 'alerts' && renderAlertsTab()}
                {activeTab === 'emergency' && renderEmergencyTab()}
              </div>
            )}
          </>
        ) : (
          renderPatientSelection()
        )}
      </div>

      {/* Modals */}
      {/* Modal Ajouter Allergie */}
      {showAddAllergyModal && (
        <div className="modal-overlay" onClick={() => setShowAddAllergyModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Ajouter une allergie</h3>
              <button onClick={() => setShowAddAllergyModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>Nom de l'allergie *</label>
                <input
                  type="text"
                  className="form-control"
                  value={newAllergy.name}
                  onChange={(e) => setNewAllergy({...newAllergy, name: e.target.value})}
                  placeholder="Ex: Penicilline, Arachides..."
                />
              </div>
              <div className="form-group">
                <label>Type d'allergie</label>
                <select
                  className="form-control"
                  value={newAllergy.type}
                  onChange={(e) => setNewAllergy({...newAllergy, type: e.target.value})}
                >
                  <option value="médicament">Médicament</option>
                  <option value="aliment">Aliment</option>
                  <option value="environnement">Environnement</option>
                  <option value="insecte">Insecte</option>
                  <option value="latex">Latex</option>
                  <option value="autre">Autre</option>
                </select>
              </div>
              <div className="form-group">
                <label>Sévérité</label>
                <select
                  className="form-control"
                  value={newAllergy.severity}
                  onChange={(e) => setNewAllergy({...newAllergy, severity: e.target.value})}
                >
                  <option value="légère">Légère</option>
                  <option value="modérée">Modérée</option>
                  <option value="sévère">Sévère</option>
                  <option value="anaphylaxie">Anaphylaxie</option>
                </select>
              </div>
              <div className="form-group">
                <label>Symptômes</label>
                <textarea
                  className="form-control"
                  rows="3"
                  value={newAllergy.symptoms}
                  onChange={(e) => setNewAllergy({...newAllergy, symptoms: e.target.value})}
                  placeholder="Décrivez les symptômes observés..."
                />
              </div>
              <div className="form-group">
                <label>Notes additionnelles</label>
                <textarea
                  className="form-control"
                  rows="2"
                  value={newAllergy.notes}
                  onChange={(e) => setNewAllergy({...newAllergy, notes: e.target.value})}
                  placeholder="Informations supplémentaires..."
                />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowAddAllergyModal(false)}>
                Annuler
              </button>
              <button className="btn-primary" onClick={handleAddAllergy}>
                Ajouter l'allergie
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Ajouter Traitement */}
      {showAddTreatmentModal && (
        <div className="modal-overlay" onClick={() => setShowAddTreatmentModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Ajouter un traitement</h3>
              <button onClick={() => setShowAddTreatmentModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>Nom du médicament *</label>
                <input
                  type="text"
                  className="form-control"
                  value={newTreatment.medicationName}
                  onChange={(e) => setNewTreatment({...newTreatment, medicationName: e.target.value})}
                  placeholder="Ex: Paracétamol 500mg"
                />
              </div>
              <div className="form-group">
                <label>Nom générique</label>
                <input
                  type="text"
                  className="form-control"
                  value={newTreatment.genericName}
                  onChange={(e) => setNewTreatment({...newTreatment, genericName: e.target.value})}
                  placeholder="Ex: Acetaminophen"
                />
              </div>
              <div className="form-group">
                <label>Dosage *</label>
                <input
                  type="text"
                  className="form-control"
                  value={newTreatment.dosage}
                  onChange={(e) => setNewTreatment({...newTreatment, dosage: e.target.value})}
                  placeholder="Ex: 1 comprimé"
                />
              </div>
              <div className="form-group">
                <label>Fréquence *</label>
                <select
                  className="form-control"
                  value={newTreatment.frequency}
                  onChange={(e) => setNewTreatment({...newTreatment, frequency: e.target.value})}
                >
                  <option value="1 fois par jour">1 fois par jour</option>
                  <option value="2 fois par jour">2 fois par jour</option>
                  <option value="3 fois par jour">3 fois par jour</option>
                  <option value="4 fois par jour">4 fois par jour</option>
                  <option value="Au besoin">Au besoin</option>
                  <option value="Hebdomadaire">Hebdomadaire</option>
                  <option value="Mensuel">Mensuel</option>
                </select>
              </div>
              <div className="form-group">
                <label>Voie d'administration</label>
                <select
                  className="form-control"
                  value={newTreatment.route}
                  onChange={(e) => setNewTreatment({...newTreatment, route: e.target.value})}
                >
                  <option value="orale">Orale</option>
                  <option value="intraveineuse">Intraveineuse</option>
                  <option value="intramusculaire">Intramusculaire</option>
                  <option value="sous-cutanée">Sous-cutanée</option>
                  <option value="topique">Topique</option>
                  <option value="inhalée">Inhalée</option>
                  <option value="autre">Autre</option>
                </select>
              </div>
              <div className="form-group">
                <label>Motif de prescription</label>
                <textarea
                  className="form-control"
                  rows="2"
                  value={newTreatment.reason}
                  onChange={(e) => setNewTreatment({...newTreatment, reason: e.target.value})}
                  placeholder="Pourquoi ce médicament est-il prescrit?"
                />
              </div>
              <div className="form-group">
                <label>Instructions spéciales</label>
                <textarea
                  className="form-control"
                  rows="2"
                  value={newTreatment.instructions}
                  onChange={(e) => setNewTreatment({...newTreatment, instructions: e.target.value})}
                  placeholder="Instructions à suivre par le patient..."
                />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowAddTreatmentModal(false)}>
                Annuler
              </button>
              <button className="btn-primary" onClick={handleAddTreatment}>
                Ajouter le traitement
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Ajouter Signes Vitaux */}
      {showAddVitalSignsModal && (
        <div className="modal-overlay" onClick={() => setShowAddVitalSignsModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Enregistrer les signes vitaux</h3>
              <button onClick={() => setShowAddVitalSignsModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label>Tension artérielle (systolique)</label>
                  <input
                    type="number"
                    className="form-control"
                    value={newVitalSigns.bloodPressureSystolic}
                    onChange={(e) => setNewVitalSigns({...newVitalSigns, bloodPressureSystolic: e.target.value})}
                    placeholder="120"
                  />
                </div>
                <div className="form-group">
                  <label>Tension artérielle (diastolique)</label>
                  <input
                    type="number"
                    className="form-control"
                    value={newVitalSigns.bloodPressureDiastolic}
                    onChange={(e) => setNewVitalSigns({...newVitalSigns, bloodPressureDiastolic: e.target.value})}
                    placeholder="80"
                  />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label>Fréquence cardiaque (bpm)</label>
                  <input
                    type="number"
                    className="form-control"
                    value={newVitalSigns.heartRate}
                    onChange={(e) => setNewVitalSigns({...newVitalSigns, heartRate: e.target.value})}
                    placeholder="72"
                  />
                </div>
                <div className="form-group">
                  <label>Température (°C)</label>
                  <input
                    type="number"
                    step="0.1"
                    className="form-control"
                    value={newVitalSigns.temperature}
                    onChange={(e) => setNewVitalSigns({...newVitalSigns, temperature: e.target.value})}
                    placeholder="37.0"
                  />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label>Poids (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    className="form-control"
                    value={newVitalSigns.weight}
                    onChange={(e) => setNewVitalSigns({...newVitalSigns, weight: e.target.value})}
                    placeholder="70.5"
                  />
                </div>
                <div className="form-group">
                  <label>Taille (cm)</label>
                  <input
                    type="number"
                    className="form-control"
                    value={newVitalSigns.height}
                    onChange={(e) => setNewVitalSigns({...newVitalSigns, height: e.target.value})}
                    placeholder="175"
                  />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label>Saturation O₂ (%)</label>
                  <input
                    type="number"
                    className="form-control"
                    value={newVitalSigns.oxygenSaturation}
                    onChange={(e) => setNewVitalSigns({...newVitalSigns, oxygenSaturation: e.target.value})}
                    placeholder="98"
                  />
                </div>
                <div className="form-group">
                  <label>Glycémie (g/L)</label>
                  <input
                    type="number"
                    step="0.1"
                    className="form-control"
                    value={newVitalSigns.bloodSugar}
                    onChange={(e) => setNewVitalSigns({...newVitalSigns, bloodSugar: e.target.value})}
                    placeholder="1.0"
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Notes</label>
                <textarea
                  className="form-control"
                  rows="3"
                  value={newVitalSigns.notes}
                  onChange={(e) => setNewVitalSigns({...newVitalSigns, notes: e.target.value})}
                  placeholder="Observations, contexte, etc..."
                />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowAddVitalSignsModal(false)}>
                Annuler
              </button>
              <button className="btn-primary" onClick={handleAddVitalSigns}>
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Détails Alerte */}
      {showAlertDetailsModal && selectedAlert && (
        <div className="modal-overlay" onClick={() => setShowAlertDetailsModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Détails de l'alerte</h3>
              <button onClick={() => setShowAlertDetailsModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="alert-details">
                <div className="alert-header" style={{ borderLeftColor: getSeverityColor(selectedAlert.priority) }}>
                  <h4>{selectedAlert.title}</h4>
                  <div className="alert-priority" style={{ color: getSeverityColor(selectedAlert.priority) }}>
                    <i className={getSeverityIcon(selectedAlert.priority)}></i> {selectedAlert.priority}
                  </div>
                </div>
                <div className="alert-description">
                  <p>{selectedAlert.description}</p>
                </div>
                <div className="alert-meta-details">
                  <div className="meta-item">
                    <strong>Type:</strong> {selectedAlert.type}
                  </div>
                  <div className="meta-item">
                    <strong>Créée le:</strong> {format(parseISO(selectedAlert.createdAt), 'dd/MM/yyyy HH:mm', { locale: fr })}
                  </div>
                  {selectedAlert.acknowledged && (
                    <>
                      <div className="meta-item">
                        <strong>Acquittée le:</strong> {format(parseISO(selectedAlert.acknowledgedAt), 'dd/MM/yyyy HH:mm', { locale: fr })}
                      </div>
                      <div className="meta-item">
                        <strong>Acquittée par:</strong> Dr. {selectedAlert.acknowledgedBy?.firstname} {selectedAlert.acknowledgedBy?.lastname}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
            <div className="modal-footer">
              {!selectedAlert.acknowledged && (
                <button 
                  className="btn-primary" 
                  onClick={() => {
                    handleAcknowledgeAlert(selectedAlert._id);
                    setShowAlertDetailsModal(false);
                  }}
                >
                  <i className="fas fa-check"></i> Acquitter l'alerte
                </button>
              )}
              <button className="btn-secondary" onClick={() => setShowAlertDetailsModal(false)}>
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Messages */}
      {message && (
        <div className={`message ${message.type}`}>
          <i className={`fas ${
            message.type === 'success' ? 'fa-check-circle' :
            message.type === 'error' ? 'fa-exclamation-circle' :
            message.type === 'warning' ? 'fa-exclamation-triangle' : 'fa-info-circle'
          }`}></i>
          <span>{message.text}</span>
          <button onClick={() => setMessage('')} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
            <i className="fas fa-times"></i>
          </button>
        </div>
      )}
    </div>
  );
};

export default PatientManagement;