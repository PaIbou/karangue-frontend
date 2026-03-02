// src/patients/PatientMedicalProfile.js - VERSION PRODUCTION CORRIGÉE
import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Typography,
  Paper,
  Tabs,
  Tab,
  CircularProgress,
  Alert,
  Grid,
  Card,
  CardContent,
  Chip,
  Button,
  Divider,
  Tooltip,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import MedicalHistory from './MedicalHistory';
import Allergies from './Allergies';
import Treatments from './Treatments';
import VitalSigns from './VitalSigns';
import Vaccinations from './Vaccinations';
import MedicalServicesIcon from '@mui/icons-material/MedicalServices';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import LocalHospitalIcon from '@mui/icons-material/LocalHospital';
import MonitorHeartIcon from '@mui/icons-material/MonitorHeart';
import VaccineIcon from '@mui/icons-material/Vaccines';
import RefreshIcon from '@mui/icons-material/Refresh';
import PersonIcon from '@mui/icons-material/Person';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import CloseIcon from '@mui/icons-material/Close';
import PrintIcon from '@mui/icons-material/Print';

/**
 * 🎯 Composant principal du dossier médical patient - VERSION PRODUCTION
 * 
 * Améliorations :
 * 1. Accepte `patientData` comme prop optionnelle
 * 2. Gère le rechargement intelligent
 * 3. Meilleure gestion d'erreurs
 * 4. Interface utilisateur améliorée
 * 5. INTÉGRATION COMPLÈTE DES ORDONNANCES (ÉTAPE 4)
 */
const PatientMedicalProfile = ({ 
  patientId, 
  patientData: initialPatientData = null, 
  userRole = 'patient',
  canEditMedicalData = false,
  canEditPersonalData = false,
  api = null,
  onDataUpdated = () => {}
}) => {
  const [activeTab, setActiveTab] = useState(0);
  const [patient, setPatient] = useState(initialPatientData);
  const [loading, setLoading] = useState(!initialPatientData);
  const [error, setError] = useState(null);
  const [medicalSummary, setMedicalSummary] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // ==================== ÉTATS POUR LA GESTION DES ORDONNANCES (ÉTAPE 4) ====================
  const [selectedPrescriptionId, setSelectedPrescriptionId] = useState(null);
  const [showPrescriptionModal, setShowPrescriptionModal] = useState(false);
  const [prescriptionData, setPrescriptionData] = useState(null);
  const [isLoadingPrescription, setIsLoadingPrescription] = useState(false);

  // Créer une instance API si non fournie
  const apiInstance = api || {
    get: async (url) => {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${process.env.REACT_APP_API_URL || 'http://localhost:5000/api'}${url}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );
      return response.json();
    }
  };

  /**
   * Charge les données complètes du patient
   */
  const loadPatientData = useCallback(async () => {
    // Si patientData est fourni et complet, l'utiliser directement
    if (patient && patient.user && patient.patient && patient.stats) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      console.log('📥 Chargement des données patient:', patientId);

      // Récupérer le profil complet
      const response = await apiInstance.get(`/patients/${patientId}/full-profile`);
      
      if (response.success) {
        const patientData = response.data;
        console.log('✅ Données patient chargées:', patientData);
        
        setPatient(patientData);
        setLastUpdated(new Date());
        
        // Charger les statistiques additionnelles
        await loadMedicalSummary();
        
        onDataUpdated();
      } else {
        setError(response.message || 'Erreur lors du chargement des données');
        
        // Si on a des données initiales, les utiliser
        if (initialPatientData) {
          setPatient(initialPatientData);
          setLoading(false);
        }
      }
    } catch (err) {
      console.error('❌ Erreur chargement patient:', err);
      setError(
        err.response?.data?.message || 
        err.message || 
        'Impossible de charger les données du patient'
      );
      
      // Fallback aux données initiales
      if (initialPatientData) {
        setPatient(initialPatientData);
        setLoading(false);
      }
    } finally {
      setLoading(false);
    }
  }, [patientId, initialPatientData, apiInstance, onDataUpdated]);

  /**
   * Charge le résumé médical
   */
  const loadMedicalSummary = async () => {
    try {
      const response = await apiInstance.get(`/patients/${patientId}/medical-summary`);
      if (response.success) {
        setMedicalSummary(response.data);
      }
    } catch (err) {
      console.warn('⚠️ Résumé médical non disponible:', err);
    }
  };

  /**
   * Rafraîchir manuellement les données
   */
  const handleRefresh = () => {
    setRefreshTrigger(prev => prev + 1);
    showMessage('🔄 Rafraîchissement en cours...');
  };

  /**
   * Afficher un message temporaire
   */
  const showMessage = (message, type = 'info') => {
    // Implémentation simple - à adapter avec votre système de notification
    console.log(`[${type.toUpperCase()}] ${message}`);
  };

  // Chargement initial
  useEffect(() => {
    if (patientId) {
      loadPatientData();
    }
  }, [patientId, loadPatientData, refreshTrigger]);

  /**
   * Gère le rafraîchissement des données après une modification
   */
  const handleDataUpdated = () => {
    loadPatientData();
    if (onDataUpdated) {
      onDataUpdated();
    }
    showMessage('✅ Dossier mis à jour avec succès', 'success');
  };

  // ==================== FONCTIONS POUR LA GESTION DES ORDONNANCES (ÉTAPE 4) ====================

  /**
   * FONCTION : Ouverture d'ordonnance depuis un traitement (ÉTAPE 4)
   */
  const handleViewPrescriptionFromTreatment = useCallback(async (prescriptionId) => {
    if (!prescriptionId) {
      setError('ID d\'ordonnance non valide');
      return;
    }
    
    setIsLoadingPrescription(true);
    setSelectedPrescriptionId(prescriptionId);
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/prescriptions/${prescriptionId}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error(`Erreur HTTP: ${response.status}`);
      }
      
      const data = await response.json();
      setPrescriptionData(data);
      setShowPrescriptionModal(true);
      showMessage('✅ Ordonnance chargée avec succès', 'success');
      
    } catch (error) {
      console.error('❌ Erreur chargement ordonnance:', error);
      setError('Impossible de charger l\'ordonnance');
    } finally {
      setIsLoadingPrescription(false);
    }
  }, []);

  /**
   * FONCTION : Fermeture de la modale
   */
  const handleClosePrescriptionModal = useCallback(() => {
    setShowPrescriptionModal(false);
    setSelectedPrescriptionId(null);
    setPrescriptionData(null);
  }, []);

  // États de chargement
  if (loading) {
    return (
      <Box sx={{ 
        display: 'flex', 
        flexDirection: 'column',
        justifyContent: 'center', 
        alignItems: 'center', 
        minHeight: 400,
        p: 3 
      }}>
        <CircularProgress size={60} />
        <Typography variant="body1" sx={{ mt: 3, color: 'text.secondary' }}>
          Chargement du dossier médical...
        </Typography>
        <Typography variant="caption" sx={{ mt: 1, color: 'text.disabled' }}>
          Patient ID: {patientId}
        </Typography>
      </Box>
    );
  }

  // États d'erreur
  if (error && !patient) {
    return (
      <Alert 
        severity="error" 
        sx={{ 
          mt: 2,
          '& .MuiAlert-message': { width: '100%' }
        }}
      >
        <Typography variant="h6" gutterBottom>
          Erreur de chargement
        </Typography>
        <Typography variant="body2" paragraph>
          {error}
        </Typography>
        <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
          <Button 
            variant="contained" 
            color="error"
            onClick={loadPatientData}
            startIcon={<RefreshIcon />}
          >
            Réessayer
          </Button>
          <Button 
            variant="outlined"
            onClick={() => window.location.reload()}
          >
            Recharger la page
          </Button>
        </Box>
      </Alert>
    );
  }

  // État vide
  if (!patient) {
    return (
      <Alert severity="info" sx={{ mt: 2 }}>
        <Typography variant="h6">Aucun dossier médical trouvé</Typography>
        <Typography variant="body2">
          Ce patient n'a pas encore de dossier médical enregistré.
        </Typography>
        <Button 
          variant="outlined" 
          sx={{ mt: 2 }}
          onClick={loadPatientData}
        >
          Rechercher à nouveau
        </Button>
      </Alert>
    );
  }

  // Vérifier la structure des données
  if (!patient.user || !patient.patient) {
    console.warn('⚠️ Structure de données patient incorrecte:', patient);
    
    // Essayer de corriger la structure
    const correctedPatient = {
      user: patient.user || patient,
      patient: patient.patient || patient,
      stats: patient.stats || {
        age: calculateAge(patient.dateOfBirth),
        bmi: calculateBMI(patient.weight, patient.height)
      }
    };
    
    setPatient(correctedPatient);
  }

  // Fonctions utilitaires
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
      const bmi = (weight / (heightInMeters * heightInMeters)).toFixed(1);
      return parseFloat(bmi);
    } catch {
      return null;
    }
  };

  const getBMIStatus = (bmi) => {
    if (!bmi) return { label: 'Non calculé', color: 'default' };
    if (bmi < 18.5) return { label: 'Insuffisance pondérale', color: 'warning' };
    if (bmi < 25) return { label: 'Normal', color: 'success' };
    if (bmi < 30) return { label: 'Surpoids', color: 'warning' };
    return { label: 'Obésité', color: 'error' };
  };

  const tabs = [
    { 
      label: 'Historique Médical', 
      icon: <MedicalServicesIcon />, 
      component: MedicalHistory,
      badge: medicalSummary?.totalConditions || 0
    },
    { 
      label: 'Allergies', 
      icon: <WarningAmberIcon />, 
      component: Allergies,
      badge: medicalSummary?.totalAllergies || 0
    },
    { 
      label: 'Traitements', 
      icon: <LocalHospitalIcon />, 
      component: Treatments,
      badge: medicalSummary?.totalTreatments || 0
    },
    { 
      label: 'Signes Vitaux', 
      icon: <MonitorHeartIcon />, 
      component: VitalSigns,
      badge: medicalSummary?.hasRecentVitals ? '✓' : '!'
    },
    { 
      label: 'Vaccinations', 
      icon: <VaccineIcon />, 
      component: Vaccinations,
      badge: patient.patient?.vaccinations?.length || 0
    },
  ];

  const ActiveComponent = tabs[activeTab].component;
  const patientAge = calculateAge(patient.user?.dateOfBirth || patient.patient?.dateOfBirth);
  const patientBMI = calculateBMI(patient.patient?.weight, patient.patient?.height);
  const bmiStatus = getBMIStatus(patientBMI);

  return (
    <Box sx={{ width: '100%' }}>
      {/* En-tête avec informations patient */}
      <Paper sx={{ p: 3, mb: 3, backgroundColor: '#f8f9fa', position: 'relative' }}>
        {/* Bouton de rafraîchissement */}
        <Tooltip title="Rafraîchir les données">
          <IconButton
            sx={{ 
              position: 'absolute', 
              top: 16, 
              right: 16,
              backgroundColor: 'white',
              boxShadow: 1,
              '&:hover': { backgroundColor: 'grey.100' }
            }}
            onClick={handleRefresh}
            size="small"
          >
            <RefreshIcon />
          </IconButton>
        </Tooltip>

        <Grid container spacing={3}>
          <Grid item xs={12}>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
              <PersonIcon sx={{ mr: 1, color: 'primary.main' }} />
              <Typography variant="h4" component="h1">
                {patient.user?.firstname} {patient.user?.lastname}
              </Typography>
              <Chip 
                label={`ID: ${patientId.substring(0, 8)}...`} 
                size="small" 
                sx={{ ml: 2 }}
                variant="outlined"
              />
            </Box>
            
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
              {patient.user?.gender && (
                <Chip 
                  label={`Genre: ${patient.user.gender}`} 
                  color="primary" 
                  variant="outlined" 
                  size="small"
                />
              )}
              
              {patientAge && patientAge !== 'N/A' && (
                <Chip 
                  label={`Âge: ${patientAge} ans`} 
                  variant="outlined" 
                  size="small"
                />
              )}
              
              {patient.user?.bloodType && (
                <Chip 
                  label={`Groupe sanguin: ${patient.user.bloodType}`} 
                  variant="outlined" 
                  size="small"
                  color={patient.user.bloodType ? 'primary' : 'default'}
                />
              )}
              
              {patientBMI && (
                <Tooltip title={bmiStatus.label}>
                  <Chip 
                    label={`IMC: ${patientBMI}`} 
                    variant="outlined" 
                    size="small"
                    color={bmiStatus.color}
                  />
                </Tooltip>
              )}
              
              {patient.patient?.height && patient.patient?.weight && (
                <Chip 
                  label={`${patient.patient.height}cm / ${patient.patient.weight}kg`} 
                  variant="outlined" 
                  size="small"
                />
              )}
            </Box>
            
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6} md={3}>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <CalendarTodayIcon fontSize="small" />
                    Date de naissance:
                  </Box>
                </Typography>
                <Typography variant="body1">
                  {patient.user?.dateOfBirth ? 
                    new Date(patient.user.dateOfBirth).toLocaleDateString('fr-FR') : 
                    'Non renseignée'
                  }
                </Typography>
              </Grid>
              
              <Grid item xs={12} sm={6} md={3}>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <i className="fas fa-envelope" style={{ fontSize: '0.875rem' }}></i>
                    Email:
                  </Box>
                </Typography>
                <Typography variant="body1">
                  {patient.user?.email || 'Non renseigné'}
                </Typography>
              </Grid>
              
              <Grid item xs={12} sm={6} md={3}>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <i className="fas fa-phone" style={{ fontSize: '0.875rem' }}></i>
                    Téléphone:
                  </Box>
                </Typography>
                <Typography variant="body1">
                  {patient.user?.phone || patient.patient?.phone || 'Non renseigné'}
                </Typography>
              </Grid>
              
              {patient.patient?.primaryDoctor && (
                <Grid item xs={12} sm={6} md={3}>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    Médecin traitant:
                  </Typography>
                  <Typography variant="body1">
                    Dr. {patient.patient.primaryDoctor.firstname} {patient.patient.primaryDoctor.lastname}
                    {patient.patient.primaryDoctor.speciality && 
                      ` - ${patient.patient.primaryDoctor.speciality}`
                    }
                  </Typography>
                </Grid>
              )}
            </Grid>
          </Grid>
        </Grid>

        {/* Statistiques médicales */}
        {medicalSummary && (
          <Box sx={{ mt: 3 }}>
            <Divider sx={{ mb: 2 }} />
            <Typography variant="h6" gutterBottom>
              Résumé médical
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={6} sm={3}>
                <Paper sx={{ p: 2, textAlign: 'center', height: '100%' }}>
                  <Typography variant="h4" color="primary">
                    {medicalSummary.totalConditions || 0}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Maladies chroniques
                  </Typography>
                </Paper>
              </Grid>
              <Grid item xs={6} sm={3}>
                <Paper sx={{ p: 2, textAlign: 'center', height: '100%' }}>
                  <Typography variant="h4" color="error">
                    {medicalSummary.totalAllergies || 0}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Allergies
                  </Typography>
                </Paper>
              </Grid>
              <Grid item xs={6} sm={3}>
                <Paper sx={{ p: 2, textAlign: 'center', height: '100%' }}>
                  <Typography variant="h4" color="secondary">
                    {medicalSummary.totalTreatments || 0}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Traitements actifs
                  </Typography>
                </Paper>
              </Grid>
              <Grid item xs={6} sm={3}>
                <Paper sx={{ 
                  p: 2, 
                  textAlign: 'center', 
                  height: '100%',
                  border: medicalSummary.hasRecentVitals ? '2px solid #4caf50' : '2px solid #ff9800'
                }}>
                  <Typography variant="h4" color={medicalSummary.hasRecentVitals ? "success" : "warning"}>
                    {medicalSummary.hasRecentVitals ? "✓" : "!"}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Signes vitaux
                  </Typography>
                  <Typography variant="caption" color={medicalSummary.hasRecentVitals ? "success.main" : "warning.main"}>
                    {medicalSummary.hasRecentVitals ? "à jour" : "à actualiser"}
                  </Typography>
                </Paper>
              </Grid>
            </Grid>
          </Box>
        )}
      </Paper>

      {/* Navigation par onglets */}
      <Paper sx={{ mb: 3, position: 'relative' }}>
        <Tabs
          value={activeTab}
          onChange={(e, newValue) => setActiveTab(newValue)}
          variant="scrollable"
          scrollButtons="auto"
          aria-label="onglets dossier médical"
          sx={{
            '& .MuiTab-root': {
              minHeight: 60,
              py: 1
            }
          }}
        >
          {tabs.map((tab, index) => (
            <Tab
              key={index}
              icon={tab.icon}
              iconPosition="start"
              label={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {tab.label}
                  {tab.badge > 0 && (
                    <Chip 
                      label={tab.badge} 
                      size="small" 
                      color={
                        index === 0 ? "primary" : 
                        index === 1 ? "error" : 
                        index === 2 ? "secondary" : 
                        index === 3 ? (tab.badge === '✓' ? "success" : "warning") : 
                        "default"
                      }
                      sx={{ height: 20, fontSize: '0.7rem' }}
                    />
                  )}
                </Box>
              }
              id={`patient-tab-${index}`}
              aria-controls={`patient-tabpanel-${index}`}
            />
          ))}
        </Tabs>
      </Paper>

      {/* Contenu de l'onglet actif */}
      <Paper sx={{ p: 3, minHeight: 400 }}>
        {error && patient && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            Certaines données peuvent être incomplètes: {error}
          </Alert>
        )}
        
        <ActiveComponent
          patientId={patientId}
          patientData={patient}
          onDataUpdated={handleDataUpdated}
          onViewPrescription={handleViewPrescriptionFromTreatment}
          canEditMedicalData={canEditMedicalData}
          canEditPersonalData={canEditPersonalData}
          userRole={userRole}
          api={apiInstance}
        />
      </Paper>

      {/* MODALE DE VISUALISATION D'ORDONNANCE (ÉTAPE 4) */}
      <Dialog
        open={showPrescriptionModal}
        onClose={handleClosePrescriptionModal}
        maxWidth="md"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 2,
            maxHeight: '90vh'
          }
        }}
      >
        <DialogTitle sx={{ 
          backgroundColor: '#8B5CF6', 
          color: 'white',
          py: 2,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ReceiptLongIcon />
            <Typography variant="h6" fontWeight="bold">
              Ordonnance Médicale
            </Typography>
          </Box>
          <IconButton
            onClick={handleClosePrescriptionModal}
            sx={{ color: 'white' }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        
        <DialogContent sx={{ p: 3 }}>
          {isLoadingPrescription ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
              <CircularProgress />
            </Box>
          ) : prescriptionData ? (
            <>
              {/* En-tête de l'ordonnance */}
              <Box sx={{ mb: 4 }}>
                <Grid container spacing={2}>
                  <Grid item xs={6}>
                    <Typography variant="body2" color="text.secondary">
                      Patient
                    </Typography>
                    <Typography variant="body1" fontWeight="bold">
                      {prescriptionData.patient?.firstname} {prescriptionData.patient?.lastname}
                    </Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="body2" color="text.secondary">
                      Prescription n°
                    </Typography>
                    <Typography variant="body1" fontWeight="bold">
                      {prescriptionData.prescriptionNumber}
                    </Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="body2" color="text.secondary">
                      Médecin prescripteur
                    </Typography>
                    <Typography variant="body1">
                      {prescriptionData.doctor?.firstname} {prescriptionData.doctor?.lastname}
                    </Typography>
                    {prescriptionData.doctor?.speciality && (
                      <Typography variant="caption" color="text.secondary">
                        {prescriptionData.doctor.speciality}
                      </Typography>
                    )}
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="body2" color="text.secondary">
                      Date de prescription
                    </Typography>
                    <Typography variant="body1">
                      {new Date(prescriptionData.createdAt).toLocaleDateString('fr-FR')}
                    </Typography>
                  </Grid>
                </Grid>
              </Box>

              {/* Diagnostic */}
              {prescriptionData.diagnosis && (
                <Box sx={{ mb: 3, p: 2, backgroundColor: '#F3F4F6', borderRadius: 1 }}>
                  <Typography variant="subtitle2" fontWeight="bold" color="#1E293B" gutterBottom>
                    Diagnostic
                  </Typography>
                  <Typography variant="body1">
                    {prescriptionData.diagnosis}
                  </Typography>
                </Box>
              )}

              {/* Médicaments */}
              <Typography variant="subtitle2" fontWeight="bold" color="#1E293B" gutterBottom>
                Médicaments prescrits
              </Typography>
              {prescriptionData.medications?.map((med, index) => (
                <Box
                  key={index}
                  sx={{
                    mb: 2,
                    p: 2,
                    border: '1px solid #E5E7EB',
                    borderRadius: 1,
                    backgroundColor: 'white'
                  }}
                >
                  <Typography variant="body1" fontWeight="bold" color="#1E293B" gutterBottom>
                    {med.name}
                  </Typography>
                  <Grid container spacing={2}>
                    <Grid item xs={3}>
                      <Typography variant="caption" color="text.secondary">
                        Dosage
                      </Typography>
                      <Typography variant="body2">
                        {med.dosage}
                      </Typography>
                    </Grid>
                    <Grid item xs={3}>
                      <Typography variant="caption" color="text.secondary">
                        Fréquence
                      </Typography>
                      <Typography variant="body2">
                        {med.frequency}
                      </Typography>
                    </Grid>
                    <Grid item xs={3}>
                      <Typography variant="caption" color="text.secondary">
                        Durée
                      </Typography>
                      <Typography variant="body2">
                        {med.duration}
                      </Typography>
                    </Grid>
                    <Grid item xs={3}>
                      <Typography variant="caption" color="text.secondary">
                        Statut
                      </Typography>
                      <Typography variant="body2">
                        {prescriptionData.status === 'issued' ? 'Émise' : 
                         prescriptionData.status === 'draft' ? 'Brouillon' : 'Annulée'}
                      </Typography>
                    </Grid>
                  </Grid>
                  {med.instructions && (
                    <Box sx={{ mt: 1 }}>
                      <Typography variant="caption" color="text.secondary">
                        Instructions particulières
                      </Typography>
                      <Typography variant="body2">
                        {med.instructions}
                      </Typography>
                    </Box>
                  )}
                </Box>
              ))}

              {/* Instructions générales */}
              {prescriptionData.instructions && (
                <Box sx={{ mt: 3, p: 2, backgroundColor: '#EFF6FF', borderRadius: 1 }}>
                  <Typography variant="subtitle2" fontWeight="bold" color="#1E40AF" gutterBottom>
                    Instructions générales
                  </Typography>
                  <Typography variant="body1">
                    {prescriptionData.instructions}
                  </Typography>
                </Box>
              )}

              {/* Signature numérique */}
              {prescriptionData.digitalSignature && (
                <Box sx={{ mt: 3, p: 2, border: '1px solid #10B981', borderRadius: 1 }}>
                  <Typography variant="subtitle2" fontWeight="bold" color="#065F46" gutterBottom>
                    Signature numérique
                  </Typography>
                  <Typography variant="body2">
                    Signé par: {prescriptionData.digitalSignature.doctorName}
                  </Typography>
                  <Typography variant="body2">
                    N° licence: {prescriptionData.digitalSignature.licenseNumber}
                  </Typography>
                  <Typography variant="body2">
                    Date: {new Date(prescriptionData.digitalSignature.signedAt).toLocaleDateString('fr-FR')}
                  </Typography>
                </Box>
              )}
            </>
          ) : (
            <Box sx={{ textAlign: 'center', py: 8 }}>
              <Typography color="text.secondary">
                Impossible de charger les données de l'ordonnance
              </Typography>
            </Box>
          )}
        </DialogContent>
        
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button 
            onClick={handleClosePrescriptionModal}
            variant="outlined"
          >
            Fermer
          </Button>
          {prescriptionData && (
            <Button 
              variant="contained"
              startIcon={<PrintIcon />}
              onClick={() => window.print()}
              sx={{ ml: 1 }}
            >
              Imprimer
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* Pied de page avec métadonnées */}
      <Box sx={{ 
        mt: 2, 
        display: 'flex', 
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 1
      }}>
        <Typography variant="caption" color="text.secondary">
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <i className="fas fa-shield-alt" style={{ fontSize: '0.75rem' }}></i>
            Données sécurisées • 
            <i className="fas fa-user-md" style={{ fontSize: '0.75rem', marginLeft: '0.5rem' }}></i>
            Permissions: {userRole.toUpperCase()} • 
            <i className="fas fa-clock" style={{ fontSize: '0.75rem', marginLeft: '0.5rem' }}></i>
            Session: {new Date().toLocaleDateString('fr-FR')}
          </Box>
        </Typography>
        
        <Button
          size="small"
          startIcon={<RefreshIcon />}
          onClick={handleRefresh}
          variant="text"
          sx={{ fontSize: '0.75rem' }}
        >
          Rafraîchir
        </Button>
      </Box>
    </Box>
  );
};

export default PatientMedicalProfile;