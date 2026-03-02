// src/patients/MedicalHistory.js - VERSION OPTIMISÉE FINALE
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  CircularProgress,
  Alert,
  Grid,
  Tooltip,
  Snackbar,
  InputAdornment,
  Fade,
  LinearProgress,
  Divider,
  alpha,
  Skeleton,
  useTheme,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  CalendarToday as CalendarTodayIcon,
  Description as DescriptionIcon,
  Search as SearchIcon,
  Download as DownloadIcon,
  Error as ErrorIcon,
  Refresh as RefreshIcon,
  FilterList as FilterListIcon,
  Clear as ClearIcon,
} from '@mui/icons-material';

// ============================================================================
// CONSTANTS ET CONFIGURATIONS
// ============================================================================

/**
 * Types d'entrées d'historique médical
 */
const MEDICAL_HISTORY_TYPES = [
  { value: 'consultation', label: 'Consultation', color: 'primary' },
  { value: 'hospitalisation', label: 'Hospitalisation', color: 'secondary' },
  { value: 'chirurgie', label: 'Chirurgie', color: 'error' },
  { value: 'vaccination', label: 'Vaccination', color: 'success' },
  { value: 'examen', label: 'Examen', color: 'info' },
  { value: 'traitement', label: 'Traitement', color: 'warning' },
  { value: 'allergie', label: 'Allergie', color: 'error' },
  { value: 'diagnostic', label: 'Diagnostic', color: 'secondary' },
  { value: 'suivi', label: 'Suivi', color: 'primary' },
  { value: 'autre', label: 'Autre', color: 'default' }
];

/**
 * Niveaux de sévérité
 */
const SEVERITY_LEVELS = [
  { value: 'faible', label: 'Faible', color: 'success' },
  { value: 'modérée', label: 'Modérée', color: 'warning' },
  { value: 'élevée', label: 'Élevée', color: 'error' },
  { value: 'critique', label: 'Critique', color: 'error' },
];

/**
 * Règles de validation
 */
const VALIDATION_RULES = {
  maxTitleLength: 200,
  maxDescriptionLength: 2000,
  maxLocationLength: 100,
  requiredFields: ['type', 'title', 'date']
};

// ============================================================================
// COMPOSANT SKELETON POUR LE CHARGEMENT
// ============================================================================

const TableSkeleton = ({ rows = 5, canEdit }) => (
  <>
    {Array.from(new Array(rows)).map((_, index) => (
      <TableRow key={`skeleton-${index}`}>
        <TableCell><Skeleton variant="text" width={80} /></TableCell>
        <TableCell><Skeleton variant="rounded" width={100} height={24} /></TableCell>
        <TableCell>
          <Skeleton variant="text" width={180} />
          <Skeleton variant="text" width={120} />
        </TableCell>
        <TableCell><Skeleton variant="rounded" width={80} height={24} /></TableCell>
        <TableCell><Skeleton variant="text" width={100} /></TableCell>
        {canEdit && (
          <TableCell align="right">
            <Skeleton 
              variant="circular" 
              width={32} 
              height={32} 
              sx={{ display: 'inline-block', mx: 0.5 }} 
            />
            <Skeleton 
              variant="circular" 
              width={32} 
              height={32} 
              sx={{ display: 'inline-block', mx: 0.5 }} 
            />
          </TableCell>
        )}
      </TableRow>
    ))}
  </>
);

// ============================================================================
// COMPOSANT LIGNE MÉMOÏSÉ
// ============================================================================

const MedicalHistoryRow = React.memo(({ 
  entry, 
  canEditMedicalData, 
  saving, 
  onEdit, 
  onDelete,
  formatDate 
}) => {
  const theme = useTheme();
  
  return (
    <TableRow key={entry._id} hover>
      <TableCell>
        <Tooltip title={new Date(entry.date).toLocaleString('fr-FR')}>
          <Typography variant="body2">
            {formatDate(entry.date)}
          </Typography>
        </Tooltip>
      </TableCell>
      <TableCell>
        <Chip
          label={MEDICAL_HISTORY_TYPES.find(t => t.value === entry.type)?.label || entry.type}
          color={MEDICAL_HISTORY_TYPES.find(t => t.value === entry.type)?.color || 'default'}
          size="small"
        />
      </TableCell>
      <TableCell>
        <Tooltip title={entry.description || 'Aucune description'}>
          <Typography variant="body2" fontWeight="medium">
            {entry.title}
          </Typography>
        </Tooltip>
        {entry.description && (
          <Typography variant="caption" color="text.secondary" display="block">
            {entry.description.length > 50 
              ? `${entry.description.substring(0, 50)}...` 
              : entry.description}
          </Typography>
        )}
      </TableCell>
      <TableCell>
        <Chip
          label={SEVERITY_LEVELS.find(s => s.value === entry.severity)?.label || entry.severity}
          color={SEVERITY_LEVELS.find(s => s.value === entry.severity)?.color || 'default'}
          size="small"
          variant="outlined"
        />
      </TableCell>
      <TableCell>
        <Typography variant="caption" color="text.secondary">
          {entry.location || '-'}
        </Typography>
      </TableCell>
      {canEditMedicalData && (
        <TableCell align="right">
          <Tooltip title="Modifier">
            <IconButton
              size="small"
              onClick={() => onEdit(entry)}
              disabled={saving}
              color="primary"
            >
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Supprimer">
            <IconButton
              size="small"
              onClick={() => onDelete(entry)}
              disabled={saving}
              color="error"
            >
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </TableCell>
      )}
    </TableRow>
  );
});

MedicalHistoryRow.displayName = 'MedicalHistoryRow';

MedicalHistoryRow.propTypes = {
  entry: PropTypes.object.isRequired,
  canEditMedicalData: PropTypes.bool.isRequired,
  saving: PropTypes.bool.isRequired,
  onEdit: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
  formatDate: PropTypes.func.isRequired,
};

// ============================================================================
// COMPOSANT PRINCIPAL
// ============================================================================

/**
 * Composant MedicalHistory - Version optimisée pour performance
 */
const MedicalHistory = ({
  patientId,
  patientData,
  onDataUpdated,
  canEditMedicalData,
  api,
  showSnackbar: externalShowSnackbar
}) => {
  // ============================================================================
  // ÉTATS
  // ============================================================================
  const [medicalHistory, setMedicalHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [saving, setSaving] = useState(false);
  
  // Recherche et filtres avec debounce
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  
  // Confirmation suppression
  const [deleteDialog, setDeleteDialog] = useState({
    open: false,
    entryId: null,
    entryTitle: ''
  });
  
  // Snackbar interne
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: '',
    severity: 'success'
  });
  
  // Validation formulaire
  const [formErrors, setFormErrors] = useState({});
  
  // États formulaire
  const [formData, setFormData] = useState({
    type: 'consultation',
    title: '',
    description: '',
    severity: 'modérée',
    location: '',
    date: new Date().toISOString().split('T')[0],
  });

  const theme = useTheme();
  
  // État pour le rendu progressif
  const [isMounted, setIsMounted] = useState(false);

  // ============================================================================
  // DEBOUNCE SUR LA RECHERCHE (300ms)
  // ============================================================================
  
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(searchInput);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput]);

  // ============================================================================
  // CHARGEMENT INITIAL - VERSION OPTIMISÉE
  // ============================================================================
  
  /**
   * Fonction de chargement des données - OPTIMISÉE
   */
  const loadMedicalHistory = useCallback(async (forceRefresh = false) => {
    try {
      setLoading(true);
      setError(null);
      
      // Utiliser le cache uniquement au premier chargement
      const hasPatientData = patientData?.patient?.medicalHistory && patientData.patient.medicalHistory.length > 0;
      const isInitialLoad = medicalHistory.length === 0;
      
      if (!forceRefresh && hasPatientData && isInitialLoad) {
        console.log('📋 Utilisation INITIALE des données patientData.patient.medicalHistory');
        setMedicalHistory(patientData.patient.medicalHistory);
        setLoading(false);
        return;
      }

      console.log(`📥 CHARGEMENT API historique médical pour patient ${patientId}`, {
        forceRefresh,
        hasPatientData,
        cacheLength: medicalHistory.length
      });
      
      let historyData = [];
      let apiSource = 'unknown';
      
      try {
        // Essayer d'abord avec la nouvelle méthode API structurée
        if (api.patients?.getMedicalHistory) {
          console.log('🔄 Tentative avec api.patients.getMedicalHistory');
          const result = await api.patients.getMedicalHistory(patientId);
          
          if (result.success && Array.isArray(result.data)) {
            historyData = result.data;
            apiSource = 'getMedicalHistory';
            console.log(`✅ ${historyData.length} entrées chargées via getMedicalHistory`);
          } else {
            console.warn('⚠️ getMedicalHistory retourné un format inattendu:', result);
          }
        }
        
        // Fallback si la nouvelle API ne retourne rien
        if (historyData.length === 0) {
          console.log('🔄 Fallback: chargement via GET /patients/:id');
          const response = await api.get(`/patients/${patientId}`);
          
          if (response.status === 200 && response.data) {
            // Essayer différents formats de réponse
            if (response.data?.patient?.medicalHistory) {
              historyData = response.data.patient.medicalHistory;
              apiSource = 'patient.medicalHistory';
            } else if (response.data?.medicalHistory) {
              historyData = response.data.medicalHistory;
              apiSource = 'medicalHistory';
            } else if (response.data?.data?.patient?.medicalHistory) {
              historyData = response.data.data.patient.medicalHistory;
              apiSource = 'data.patient.medicalHistory';
            }
            console.log(`✅ ${historyData.length} entrées chargées via ${apiSource}`);
          }
        }
        
      } catch (apiError) {
        console.error('❌ Erreur API:', apiError);
        // En cas d'erreur API, utiliser les données disponibles
        if (patientData?.patient?.medicalHistory) {
          historyData = patientData.patient.medicalHistory;
          apiSource = 'patientData fallback';
          console.log(`⚠️ Fallback aux données patientData: ${historyData.length} entrées`);
        }
      }
      
      setMedicalHistory(historyData);
      console.log(`📊 Chargement terminé: ${historyData.length} entrées (source: ${apiSource})`);
      
    } catch (err) {
      console.error('❌ Erreur critique chargement historique médical:', err);
      setError(err.message || 'Impossible de charger l\'historique médical');
      setMedicalHistory([]);
    } finally {
      setLoading(false);
    }
  }, [patientId, patientData, api]);

  // Chargement initial et montage
  useEffect(() => {
    setIsMounted(true);
    
    if (patientId) {
      loadMedicalHistory();
    }
  }, [patientId, loadMedicalHistory]);

  // ============================================================================
  // MÉMOISATION DES CALCULS LOURDS
  // ============================================================================

  /**
   * Formater la date - MÉMOÏSÉ
   */
  const formatDate = useCallback((dateString) => {
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return 'Date invalide';
      
      return date.toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      });
    } catch {
      return 'Date invalide';
    }
  }, []);

  /**
   * Sanitize les inputs - MÉMOÏSÉ
   */
  const sanitizeInput = useCallback((input) => {
    if (typeof input !== 'string') return input;
    return input.replace(/[<>]/g, '').replace(/javascript:/gi, '').trim();
  }, []);

  /**
   * Afficher un message Snackbar - MÉMOÏSÉ
   */
  const showSnackbarMessage = useCallback((message, severity = 'success') => {
    if (externalShowSnackbar) {
      externalShowSnackbar(message, severity);
    } else {
      setSnackbar({ open: true, message, severity });
    }
  }, [externalShowSnackbar]);

  // ============================================================================
  // CALCULS MÉMOÏSÉS
  // ============================================================================

  /**
   * Historique filtré - MÉMOÏSÉ
   */
  const filteredHistory = useMemo(() => {
    let filtered = medicalHistory;

    // Filtrer par type
    if (filterType !== 'all') {
      filtered = filtered.filter(entry => entry.type === filterType);
    }

    // Recherche textuelle
    if (searchTerm.trim()) {
      const search = searchTerm.toLowerCase();
      filtered = filtered.filter(entry =>
        entry.title.toLowerCase().includes(search) ||
        entry.description?.toLowerCase().includes(search) ||
        entry.location?.toLowerCase().includes(search)
      );
    }

    return filtered;
  }, [medicalHistory, filterType, searchTerm]);

  /**
   * Statistiques - MÉMOÏSÉES
   */
  const statistics = useMemo(() => {
    if (medicalHistory.length === 0) {
      return { total: 0, consultations: 0, hospitalisations: 0, vaccinations: 0, chirurgies: 0 };
    }
    
    return {
      total: medicalHistory.length,
      consultations: medicalHistory.filter(e => e.type === 'consultation').length,
      hospitalisations: medicalHistory.filter(e => e.type === 'hospitalisation').length,
      vaccinations: medicalHistory.filter(e => e.type === 'vaccination').length,
      chirurgies: medicalHistory.filter(e => e.type === 'chirurgie').length,
    };
  }, [medicalHistory]);

  // ============================================================================
  // HANDLERS FORMULAIRE - OPTIMISÉS
  // ============================================================================

  /**
   * Validation du formulaire - MÉMOÏSÉE
   */
  const validateForm = useCallback(() => {
    const errors = {};
    
    if (!formData.title?.trim()) {
      errors.title = 'Le titre est requis';
    } else if (formData.title.length > VALIDATION_RULES.maxTitleLength) {
      errors.title = `Maximum ${VALIDATION_RULES.maxTitleLength} caractères`;
    }
    
    if (!formData.date) {
      errors.date = 'La date est requise';
    } else {
      const inputDate = new Date(formData.date);
      const today = new Date();
      today.setHours(23, 59, 59, 999);
      
      if (isNaN(inputDate.getTime())) {
        errors.date = 'Date invalide';
      } else if (inputDate > today) {
        errors.date = 'La date ne peut pas être dans le futur';
      }
    }
    
    if (formData.description && formData.description.length > VALIDATION_RULES.maxDescriptionLength) {
      errors.description = `Maximum ${VALIDATION_RULES.maxDescriptionLength} caractères`;
    }
    
    if (formData.location && formData.location.length > VALIDATION_RULES.maxLocationLength) {
      errors.location = `Maximum ${VALIDATION_RULES.maxLocationLength} caractères`;
    }
    
    return errors;
  }, [formData]);

  const handleInputChange = useCallback((e) => {
    const { name, value } = e.target;
    const sanitized = sanitizeInput(value);
    
    setFormData(prev => ({
      ...prev,
      [name]: sanitized
    }));
    
    // Validation en temps réel
    if (formErrors[name]) {
      setFormErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  }, [sanitizeInput, formErrors]);

  const handleOpenDialog = useCallback(() => {
    setFormData({
      type: 'consultation',
      title: '',
      description: '',
      severity: 'modérée',
      location: '',
      date: new Date().toISOString().split('T')[0],
    });
    setFormErrors({});
    setEditingEntry(null);
    setOpenDialog(true);
  }, []);

  const handleEditEntry = useCallback((entry) => {
    setFormData({
      type: entry.type,
      title: entry.title,
      description: entry.description || '',
      severity: entry.severity || 'modérée',
      location: entry.location || '',
      date: entry.date ? new Date(entry.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
    });
    setFormErrors({});
    setEditingEntry(entry);
    setOpenDialog(true);
  }, []);

  const handleCloseDialog = useCallback(() => {
    if (!saving) {
      setOpenDialog(false);
      setEditingEntry(null);
      setFormData({
        type: 'consultation',
        title: '',
        description: '',
        severity: 'modérée',
        location: '',
        date: new Date().toISOString().split('T')[0],
      });
      setFormErrors({});
    }
  }, [saving]);

  // ============================================================================
  // CRUD OPERATIONS
  // ============================================================================

  /**
   * SAUVEGARDER (CREATE ou UPDATE)
   */
  const handleSaveEntry = async () => {
    try {
      // Validation
      const errors = validateForm();
      if (Object.keys(errors).length > 0) {
        setFormErrors(errors);
        showSnackbarMessage('Veuillez corriger les erreurs du formulaire', 'error');
        return;
      }

      setSaving(true);

      const entryData = {
        type: formData.type,
        title: formData.title,
        description: formData.description,
        severity: formData.severity,
        location: formData.location,
        date: formData.date,
      };

      let response;
      let apiMethod = 'unknown';

      if (editingEntry) {
        // MISE À JOUR
        console.log(`📝 Mise à jour entrée ${editingEntry._id}`);
        
        try {
          if (api.patients?.updateMedicalHistory) {
            response = await api.patients.updateMedicalHistory(
              patientId,
              editingEntry._id,
              entryData
            );
            apiMethod = 'updateMedicalHistory';
          } else {
            // Fallback à l'ancienne méthode
            response = await api.put(
              `/patients/${patientId}/medical-history/${editingEntry._id}`,
              entryData
            );
            apiMethod = 'api.put legacy';
          }
        } catch (updateError) {
          console.error('❌ Erreur lors de la mise à jour:', updateError);
          throw updateError;
        }
      } else {
        // CRÉATION
        console.log('➕ Création nouvelle entrée');
        
        try {
          if (api.patients?.addMedicalHistory) {
            response = await api.patients.addMedicalHistory(patientId, entryData);
            apiMethod = 'addMedicalHistory';
          } else {
            // Fallback à l'ancienne méthode
            response = await api.post(
              `/patients/${patientId}/medical-history`,
              entryData
            );
            apiMethod = 'api.post legacy';
          }
        } catch (createError) {
          console.error('❌ Erreur lors de la création:', createError);
          throw createError;
        }
      }

      console.log(`📦 Réponse API (${apiMethod}):`, {
        status: response.status,
        data: response.data
      });

      if (response.status === 200 || response.status === 201) {
        // FORCER le rechargement depuis l'API
        console.log('🔄 FORCE Rechargement API après sauvegarde...');
        await loadMedicalHistory(true);
        
        // Notifier le parent pour synchronisation globale
        if (onDataUpdated) {
          console.log('📢 Notification parent: onDataUpdated()');
          onDataUpdated();
        }
        
        handleCloseDialog();
        showSnackbarMessage(
          editingEntry ? 'Entrée mise à jour avec succès' : 'Entrée créée avec succès',
          'success'
        );
      } else {
        throw new Error(`Erreur serveur: ${response.status} - ${JSON.stringify(response.data)}`);
      }
      
    } catch (err) {
      console.error('❌ Erreur sauvegarde:', err);
      showSnackbarMessage(
        err.response?.data?.message || err.message || 'Erreur lors de la sauvegarde',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  /**
   * SUPPRIMER
   */
  const handleDeleteConfirm = async () => {
    try {
      setSaving(true);
      
      console.log(`🗑️ Suppression entrée ${deleteDialog.entryId}`);
      
      let response;
      let apiMethod = 'unknown';
      
      try {
        if (api.patients?.deleteMedicalHistory) {
          response = await api.patients.deleteMedicalHistory(
            patientId,
            deleteDialog.entryId
          );
          apiMethod = 'deleteMedicalHistory';
        } else {
          // Fallback à l'ancienne méthode
          response = await api.delete(
            `/patients/${patientId}/medical-history/${deleteDialog.entryId}`
          );
          apiMethod = 'api.delete legacy';
        }
      } catch (deleteError) {
        console.error('❌ Erreur lors de la suppression:', deleteError);
        throw deleteError;
      }

      console.log(`📦 Réponse API (${apiMethod}):`, {
        status: response.status,
        data: response.data
      });

      if (response.status === 200) {
        // FORCER le rechargement depuis l'API
        console.log('🔄 FORCE Rechargement API après suppression...');
        await loadMedicalHistory(true);
        
        // Notifier le parent pour synchronisation globale
        if (onDataUpdated) {
          console.log('📢 Notification parent: onDataUpdated()');
          onDataUpdated();
        }
        
        setDeleteDialog({ open: false, entryId: null, entryTitle: '' });
        showSnackbarMessage('Entrée supprimée avec succès', 'success');
      } else {
        throw new Error(`Erreur serveur: ${response.status} - ${JSON.stringify(response.data)}`);
      }
      
    } catch (err) {
      console.error('❌ Erreur suppression:', err);
      showSnackbarMessage(
        err.response?.data?.message || err.message || 'Erreur lors de la suppression',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClick = useCallback((entry) => {
    setDeleteDialog({
      open: true,
      entryId: entry._id,
      entryTitle: entry.title
    });
  }, []);

  // ============================================================================
  // EXPORT CSV COMPLET
  // ============================================================================

  const handleExport = useCallback(() => {
    try {
      const csvHeaders = ['Date', 'Type', 'Titre', 'Description', 'Sévérité', 'Localisation'];
      const csvRows = filteredHistory.map(entry => [
        formatDate(entry.date),
        MEDICAL_HISTORY_TYPES.find(t => t.value === entry.type)?.label || entry.type,
        entry.title,
        entry.description || '',
        SEVERITY_LEVELS.find(s => s.value === entry.severity)?.label || entry.severity,
        entry.location || ''
      ]);

      const csvContent = [
        csvHeaders.join(','),
        ...csvRows.map(row => row.map(cell => `"${cell}"`).join(','))
      ].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `historique_medical_${new Date().toISOString().split('T')[0]}.csv`;
      link.click();

      showSnackbarMessage('Export CSV généré avec succès', 'success');
    } catch (err) {
      console.error('❌ Erreur export:', err);
      showSnackbarMessage('Erreur lors de l\'export', 'error');
    }
  }, [filteredHistory, formatDate, showSnackbarMessage]);

  // ============================================================================
  // RENDU PROGRESSIF AVEC SKELETON
  // ============================================================================

  // Rendu skeleton pendant le chargement initial
  if (!isMounted || (loading && medicalHistory.length === 0)) {
    return (
      <Box>
        {/* En-tête skeleton */}
        <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Skeleton variant="circular" width={40} height={40} />
            <Skeleton variant="text" width={200} height={40} />
          </Box>
          <Skeleton variant="rounded" width={150} height={36} />
        </Box>
        
        {/* Barre de recherche skeleton */}
        <Paper sx={{ p: 2, mb: 3 }}>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <Skeleton variant="rounded" height={40} />
            </Grid>
            <Grid item xs={12} sm={4}>
              <Skeleton variant="rounded" height={40} />
            </Grid>
            <Grid item xs={12} sm={2}>
              <Skeleton variant="rounded" height={40} />
            </Grid>
          </Grid>
        </Paper>
        
        {/* Tableau skeleton */}
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Date</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Titre</TableCell>
                <TableCell>Sévérité</TableCell>
                <TableCell>Localisation</TableCell>
                {canEditMedicalData && <TableCell align="right">Actions</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              <TableSkeleton rows={5} canEdit={canEditMedicalData} />
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    );
  }

  if (error && medicalHistory.length === 0) {
    return (
      <Box sx={{ mb: 2 }}>
        <Alert 
          severity="error"
          action={
            <Button 
              color="inherit" 
              size="small"
              onClick={() => loadMedicalHistory(true)}
            >
              Réessayer
            </Button>
          }
        >
          <Typography variant="body2" fontWeight="medium">
            {error}
          </Typography>
          <Typography variant="caption" display="block" sx={{ mt: 0.5 }}>
            Impossible de charger l'historique médical
          </Typography>
        </Alert>
      </Box>
    );
  }

  return (
    <Box>
      {/* En-tête */}
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Typography variant="h5" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <DescriptionIcon color="primary" />
            Historique Médical
          </Typography>
          <Tooltip title="Recharger depuis l'API">
            <IconButton 
              onClick={() => loadMedicalHistory(true)} 
              size="small"
              disabled={loading}
              color="primary"
            >
              <RefreshIcon />
            </IconButton>
          </Tooltip>
          <Typography variant="caption" color="text.secondary">
            {medicalHistory.length} entrée{medicalHistory.length !== 1 ? 's' : ''}
          </Typography>
        </Box>
        
        {canEditMedicalData && (
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleOpenDialog}
            disabled={loading || saving}
          >
            Nouvelle entrée
          </Button>
        )}
      </Box>

      {/* Barre de recherche et filtres */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              placeholder="Rechercher dans l'historique..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon />
                  </InputAdornment>
                ),
                endAdornment: searchInput && (
                  <InputAdornment position="end">
                    <IconButton 
                      size="small" 
                      onClick={() => setSearchInput('')}
                      edge="end"
                    >
                      <ClearIcon fontSize="small" />
                    </IconButton>
                  </InputAdornment>
                )
              }}
              size="small"
            />
          </Grid>
          <Grid item xs={12} sm={4}>
            <TextField
              select
              fullWidth
              label="Filtrer par type"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              size="small"
            >
              <MenuItem value="all">Tous les types</MenuItem>
              {MEDICAL_HISTORY_TYPES.map(type => (
                <MenuItem key={type.value} value={type.value}>
                  {type.label}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid item xs={12} sm={2}>
            <Button
              fullWidth
              variant="outlined"
              startIcon={<DownloadIcon />}
              onClick={handleExport}
              disabled={filteredHistory.length === 0}
              size="small"
            >
              Export CSV
            </Button>
          </Grid>
        </Grid>
      </Paper>

      {/* Statistiques */}
      {statistics.total > 0 && (
        <Box sx={{ mb: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Chip label={`Total: ${statistics.total}`} color="primary" size="small" />
          {statistics.consultations > 0 && (
            <Chip label={`Consultations: ${statistics.consultations}`} variant="outlined" size="small" />
          )}
          {statistics.hospitalisations > 0 && (
            <Chip label={`Hospitalisations: ${statistics.hospitalisations}`} variant="outlined" size="small" />
          )}
          {statistics.vaccinations > 0 && (
            <Chip label={`Vaccinations: ${statistics.vaccinations}`} variant="outlined" size="small" />
          )}
          {statistics.chirurgies > 0 && (
            <Chip label={`Chirurgies: ${statistics.chirurgies}`} variant="outlined" size="small" />
          )}
          <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto', alignSelf: 'center' }}>
            {filteredHistory.length} entrée{filteredHistory.length !== 1 ? 's' : ''} filtrée{filteredHistory.length !== 1 ? 's' : ''}
          </Typography>
        </Box>
      )}

      {/* Tableau */}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Date</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Titre</TableCell>
              <TableCell>Sévérité</TableCell>
              <TableCell>Localisation</TableCell>
              {canEditMedicalData && <TableCell align="right">Actions</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredHistory.length === 0 ? (
              <TableRow>
                <TableCell colSpan={canEditMedicalData ? 6 : 5} align="center">
                  <Box sx={{ py: 3 }}>
                    <DescriptionIcon color="disabled" sx={{ fontSize: 40, mb: 1 }} />
                    <Typography variant="body2" color="text.secondary">
                      {medicalHistory.length === 0 
                        ? 'Aucune entrée dans l\'historique médical' 
                        : 'Aucune entrée ne correspond aux filtres'}
                    </Typography>
                  </Box>
                </TableCell>
              </TableRow>
            ) : (
              filteredHistory.map((entry) => (
                <MedicalHistoryRow
                  key={entry._id}
                  entry={entry}
                  canEditMedicalData={canEditMedicalData}
                  saving={saving}
                  onEdit={handleEditEntry}
                  onDelete={handleDeleteClick}
                  formatDate={formatDate}
                />
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Dialogue d'ajout/modification - Rendu conditionnel */}
      {openDialog && (
        <Dialog 
          open={openDialog} 
          onClose={handleCloseDialog} 
          maxWidth="sm" 
          fullWidth
          TransitionComponent={Fade}
          disableEscapeKeyDown={saving}
        >
          {saving && <LinearProgress sx={{ position: 'absolute', top: 0, left: 0, right: 0 }} />}
          
          <DialogTitle>
            {editingEntry ? 'Modifier l\'entrée' : 'Nouvelle entrée historique'}
          </DialogTitle>
          
          <DialogContent sx={{ pt: 3 }}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  select
                  fullWidth
                  label="Type d'entrée"
                  name="type"
                  value={formData.type}
                  onChange={handleInputChange}
                  required
                  error={!!formErrors.type}
                  helperText={formErrors.type}
                  disabled={saving}
                >
                  {MEDICAL_HISTORY_TYPES.map(type => (
                    <MenuItem key={type.value} value={type.value}>
                      {type.label}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  type="date"
                  label="Date"
                  name="date"
                  value={formData.date}
                  onChange={handleInputChange}
                  required
                  error={!!formErrors.date}
                  helperText={formErrors.date}
                  InputLabelProps={{ shrink: true }}
                  inputProps={{
                    max: new Date().toISOString().split('T')[0]
                  }}
                  disabled={saving}
                />
              </Grid>
              
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Titre *"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  required
                  error={!!formErrors.title}
                  helperText={formErrors.title || `${formData.title.length}/${VALIDATION_RULES.maxTitleLength} caractères`}
                  placeholder="Ex: Consultation de suivi cardiologique"
                  inputProps={{
                    maxLength: VALIDATION_RULES.maxTitleLength
                  }}
                  disabled={saving}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <TextField
                  select
                  fullWidth
                  label="Sévérité"
                  name="severity"
                  value={formData.severity}
                  onChange={handleInputChange}
                  error={!!formErrors.severity}
                  helperText={formErrors.severity}
                  disabled={saving}
                >
                  {SEVERITY_LEVELS.map(level => (
                    <MenuItem key={level.value} value={level.value}>
                      {level.label}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Localisation"
                  name="location"
                  value={formData.location}
                  onChange={handleInputChange}
                  placeholder="Ex: Hôpital Saint-Louis, Paris"
                  inputProps={{
                    maxLength: VALIDATION_RULES.maxLocationLength
                  }}
                  disabled={saving}
                />
              </Grid>
              
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  multiline
                  rows={4}
                  label="Description"
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  error={!!formErrors.description}
                  helperText={formErrors.description || `${formData.description.length}/${VALIDATION_RULES.maxDescriptionLength} caractères`}
                  placeholder="Détails de l'événement médical, observations, prescriptions..."
                  inputProps={{
                    maxLength: VALIDATION_RULES.maxDescriptionLength
                  }}
                  disabled={saving}
                />
              </Grid>
            </Grid>
          </DialogContent>
          
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button 
              onClick={handleCloseDialog} 
              disabled={saving}
              color="inherit"
            >
              Annuler
            </Button>
            <Button 
              onClick={handleSaveEntry} 
              variant="contained"
              disabled={saving}
              startIcon={saving ? <CircularProgress size={20} /> : null}
            >
              {saving ? 'Enregistrement...' : (editingEntry ? 'Modifier' : 'Ajouter')}
            </Button>
          </DialogActions>
        </Dialog>
      )}

      {/* Dialogue de suppression - Rendu conditionnel */}
      {deleteDialog.open && (
        <Dialog
          open={deleteDialog.open}
          onClose={() => !saving && setDeleteDialog({ open: false, entryId: null, entryTitle: '' })}
          TransitionComponent={Fade}
          disableEscapeKeyDown={saving}
        >
          {saving && <LinearProgress sx={{ position: 'absolute', top: 0, left: 0, right: 0 }} />}
          
          <DialogTitle sx={{ pb: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <ErrorIcon color="error" />
              <Typography variant="h6">
                Confirmer la suppression
              </Typography>
            </Box>
          </DialogTitle>
          
          <DialogContent>
            <Typography sx={{ mb: 2 }}>
              Êtes-vous sûr de vouloir supprimer l'entrée <strong>"{deleteDialog.entryTitle}"</strong> ?
            </Typography>
            <Alert 
              severity="warning" 
              sx={{ backgroundColor: alpha(theme.palette.warning.main, 0.08) }}
              icon={false}
            >
              <Typography variant="body2">
                ⚠️ Cette action est irréversible. Toutes les données associées seront définitivement perdues.
              </Typography>
            </Alert>
          </DialogContent>
          
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button 
              onClick={() => setDeleteDialog({ open: false, entryId: null, entryTitle: '' })}
              disabled={saving}
            >
              Annuler
            </Button>
            <Button 
              onClick={handleDeleteConfirm} 
              color="error" 
              variant="contained"
              disabled={saving}
              startIcon={saving ? <CircularProgress size={20} color="inherit" /> : <DeleteIcon />}
            >
              {saving ? 'Suppression...' : 'Supprimer'}
            </Button>
          </DialogActions>
        </Dialog>
      )}

      {/* Snackbar interne */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          severity={snackbar.severity}
          sx={{ width: '100%' }}
          elevation={6}
          variant="filled"
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

// ============================================================================
// PROPTYPES
// ============================================================================

MedicalHistory.propTypes = {
  patientId: PropTypes.string.isRequired,
  patientData: PropTypes.shape({
    patient: PropTypes.shape({
      medicalHistory: PropTypes.array,
    }),
    user: PropTypes.shape({
      id: PropTypes.string,
      name: PropTypes.string,
    }),
  }).isRequired,
  onDataUpdated: PropTypes.func,
  canEditMedicalData: PropTypes.bool.isRequired,
  api: PropTypes.shape({
    get: PropTypes.func,
    post: PropTypes.func,
    put: PropTypes.func,
    delete: PropTypes.func,
    patients: PropTypes.shape({
      getMedicalHistory: PropTypes.func,
      addMedicalHistory: PropTypes.func,
      updateMedicalHistory: PropTypes.func,
      deleteMedicalHistory: PropTypes.func,
    }),
  }).isRequired,
  showSnackbar: PropTypes.func,
};

MedicalHistory.defaultProps = {
  onDataUpdated: () => {},
  showSnackbar: null,
};

export default MedicalHistory;