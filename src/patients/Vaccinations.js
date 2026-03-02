// src/patients/Vaccinations.js - VERSION COMPLÈTE OPTIMISÉE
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
  FormControlLabel,
  Checkbox,
  FormControl,
  InputLabel,
  Select,
  Autocomplete,
  Avatar,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  CalendarToday as CalendarTodayIcon,
  Vaccines as VaccinesIcon,
  Search as SearchIcon,
  Download as DownloadIcon,
  Error as ErrorIcon,
  Refresh as RefreshIcon,
  FilterList as FilterListIcon,
  Clear as ClearIcon,
  CheckCircle as CheckCircleIcon,
  Warning as WarningIcon,
  Schedule as ScheduleIcon,
  LocalHospital as LocalHospitalIcon,
} from '@mui/icons-material';

// ============================================================================
// CONSTANTS ET CONFIGURATIONS
// ============================================================================

/**
 * Catégories de vaccins
 */
const VACCINE_CATEGORIES = [
  { value: 'OBLIGATOIRE', label: 'Obligatoire', color: 'error' },
  { value: 'RECOMMANDÉ', label: 'Recommandé', color: 'warning' },
  { value: 'OPTIONNEL', label: 'Optionnel', color: 'info' },
];

/**
 * Types de vaccins courants
 */
const COMMON_VACCINES = [
  'BCG',
  'DTaP',
  'DTP',
  'ROR (Rougeole-Oreillons-Rubéole)',
  'Hépatite B',
  'Grippe saisonnière',
  'Pneumocoque',
  'Méningocoque C',
  'Coqueluche',
  'Zona',
  'HPV (Papillomavirus)',
  'Fièvre jaune',
  'Typhoïde',
  'Choléra',
  'COVID-19',
  'Varicelle',
  'Rage',
];

/**
 * Routes d'administration
 */
const ADMINISTRATION_ROUTES = [
  { value: 'intramusculaire', label: 'Intramusculaire' },
  { value: 'sous-cutanée', label: 'Sous-cutanée' },
  { value: 'orale', label: 'Orale' },
  { value: 'intradermique', label: 'Intradermique' },
  { value: 'intranasale', label: 'Intranasale' },
  { value: 'autre', label: 'Autre' },
];

/**
 * Niveaux de réaction
 */
const REACTION_LEVELS = [
  { value: 'Aucune', label: 'Aucune', color: 'success' },
  { value: 'Légère', label: 'Légère', color: 'warning' },
  { value: 'Modérée', label: 'Modérée', color: 'warning' },
  { value: 'Sévère', label: 'Sévère', color: 'error' },
];

/**
 * Types de vaccins
 */
const VACCINE_TYPES = [
  'Vivant atténué',
  'Inactivé',
  'Sous-unité',
  'Toxoïde',
  'ARNm',
  'Vectoriel viral',
  'Conjugué',
];

/**
 * Règles de validation
 */
const VALIDATION_RULES = {
  maxVaccineNameLength: 100,
  maxBrandLength: 100,
  maxLotNumberLength: 50,
  maxLocationLength: 100,
  maxNotesLength: 2000,
  maxReactionNotesLength: 1000,
  requiredFields: ['vaccineName', 'date']
};

// ============================================================================
// COMPOSANT SKELETON POUR LE CHARGEMENT
// ============================================================================

const TableSkeleton = ({ rows = 5, canEdit }) => (
  <>
    {Array.from(new Array(rows)).map((_, index) => (
      <TableRow key={`skeleton-${index}`}>
        <TableCell><Skeleton variant="text" width={100} /></TableCell>
        <TableCell><Skeleton variant="text" width={120} /></TableCell>
        <TableCell><Skeleton variant="rounded" width={100} height={24} /></TableCell>
        <TableCell><Skeleton variant="text" width={80} /></TableCell>
        <TableCell><Skeleton variant="text" width={80} /></TableCell>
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

const VaccinationRow = React.memo(({ 
  vaccination, 
  canEditMedicalData, 
  saving, 
  onEdit, 
  onDelete,
  formatDate,
  theme 
}) => {
  
  // Déterminer le statut
  const getStatus = useCallback(() => {
    const today = new Date();
    const vaccDate = new Date(vaccination.date);
    
    // Vérifier si complet (toutes doses reçues)
    if (vaccination.doseNumber && vaccination.totalDoses) {
      if (vaccination.doseNumber < vaccination.totalDoses) {
        return { status: 'incomplet', label: 'Dose incomplète', color: 'warning' };
      }
    }
    
    // Vérifier date de rappel
    if (vaccination.nextDueDate) {
      const nextDue = new Date(vaccination.nextDueDate);
      if (nextDue < today) {
        return { status: 'overdue', label: 'Rappel en retard', color: 'error' };
      } else if (nextDue <= new Date(today.setMonth(today.getMonth() + 1))) {
        return { status: 'due_soon', label: 'Rappel bientôt', color: 'warning' };
      }
    }
    
    // Vérifier validité
    if (vaccination.date && vaccination.validityYears) {
      const expiryDate = new Date(vaccDate);
      expiryDate.setFullYear(expiryDate.getFullYear() + vaccination.validityYears);
      
      if (expiryDate < today) {
        return { status: 'expired', label: 'Expiré', color: 'error' };
      } else if (expiryDate <= new Date(today.setMonth(today.getMonth() + 3))) {
        return { status: 'expiring_soon', label: 'Expire bientôt', color: 'warning' };
      }
    }
    
    return { status: 'valid', label: 'À jour', color: 'success' };
  }, [vaccination]);

  const statusInfo = getStatus();
  
  return (
    <TableRow hover>
      <TableCell>
        <Tooltip title={new Date(vaccination.date).toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}>
          <Typography variant="body2">
            {formatDate(vaccination.date)}
          </Typography>
        </Tooltip>
      </TableCell>
      <TableCell>
        <Typography variant="body2" fontWeight="medium">
          {vaccination.vaccineName}
        </Typography>
        {vaccination.brand && (
          <Typography variant="caption" color="text.secondary" display="block">
            Marque: {vaccination.brand}
          </Typography>
        )}
      </TableCell>
      <TableCell>
        <Chip
          label={VACCINE_CATEGORIES.find(c => c.value === vaccination.category)?.label || vaccination.category}
          color={VACCINE_CATEGORIES.find(c => c.value === vaccination.category)?.color || 'default'}
          size="small"
        />
        {vaccination.isMandatory && (
          <Typography variant="caption" color="error" display="block">
            Obligatoire
          </Typography>
        )}
      </TableCell>
      <TableCell>
        <Box>
          <Typography variant="body2">
            {vaccination.doseNumber || 1}/{vaccination.totalDoses || 1}
          </Typography>
        </Box>
      </TableCell>
      <TableCell>
        <Chip
          label={REACTION_LEVELS.find(r => r.value === vaccination.reaction)?.label || vaccination.reaction}
          color={REACTION_LEVELS.find(r => r.value === vaccination.reaction)?.color || 'default'}
          size="small"
          variant="outlined"
        />
      </TableCell>
      <TableCell>
        <Chip
          label={statusInfo.label}
          color={statusInfo.color}
          size="small"
          icon={statusInfo.status === 'valid' ? <CheckCircleIcon /> : 
                statusInfo.status === 'overdue' || statusInfo.status === 'expired' ? <WarningIcon /> : 
                <ScheduleIcon />}
        />
        {vaccination.nextDueDate && (
          <Typography variant="caption" color="text.secondary" display="block">
            Rappel: {formatDate(vaccination.nextDueDate)}
          </Typography>
        )}
      </TableCell>
      {canEditMedicalData && (
        <TableCell align="right">
          <Tooltip title="Modifier">
            <IconButton
              size="small"
              onClick={() => onEdit(vaccination)}
              disabled={saving}
              color="primary"
            >
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Supprimer">
            <IconButton
              size="small"
              onClick={() => onDelete(vaccination)}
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

VaccinationRow.displayName = 'VaccinationRow';

VaccinationRow.propTypes = {
  vaccination: PropTypes.object.isRequired,
  canEditMedicalData: PropTypes.bool.isRequired,
  saving: PropTypes.bool.isRequired,
  onEdit: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
  formatDate: PropTypes.func.isRequired,
  theme: PropTypes.object.isRequired,
};

// ============================================================================
// COMPOSANT PRINCIPAL VACCINATIONS
// ============================================================================

/**
 * Composant Vaccinations - Version optimisée pour performance
 */
const Vaccinations = ({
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
  const [vaccinations, setVaccinations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingVaccination, setEditingVaccination] = useState(null);
  const [saving, setSaving] = useState(false);
  
  // Recherche et filtres avec debounce
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  
  // Confirmation suppression
  const [deleteDialog, setDeleteDialog] = useState({
    open: false,
    vaccinationId: null,
    vaccineName: ''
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
    vaccineName: '',
    vaccineType: '',
    brand: '',
    date: new Date().toISOString().split('T')[0],
    lotNumber: '',
    nextDueDate: '',
    location: '',
    doseNumber: 1,
    totalDoses: 1,
    category: 'RECOMMANDÉ',
    isMandatory: false,
    administeredByName: '',
    administrationRoute: 'intramusculaire',
    administrationLocation: '',
    validityYears: 10,
    reaction: 'Aucune',
    reactionNotes: '',
    notes: '',
  });

  const theme = useTheme();
  const [isMounted, setIsMounted] = useState(false);
  const [customVaccine, setCustomVaccine] = useState(false);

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
   * Fonction de chargement des vaccinations - OPTIMISÉE
   */
  const loadVaccinations = useCallback(async (forceRefresh = false) => {
    try {
      setLoading(true);
      setError(null);
      
      // Utiliser le cache uniquement au premier chargement
      const hasPatientData = patientData?.patient?.vaccinations && patientData.patient.vaccinations.length > 0;
      const isInitialLoad = vaccinations.length === 0;
      
      if (!forceRefresh && hasPatientData && isInitialLoad) {
        console.log('💉 Utilisation INITIALE des données patientData.patient.vaccinations');
        setVaccinations(patientData.patient.vaccinations);
        setLoading(false);
        return;
      }

      console.log(`📥 CHARGEMENT API vaccinations pour patient ${patientId}`, {
        forceRefresh,
        hasPatientData,
        cacheLength: vaccinations.length
      });
      
      let vaccinationsData = [];
      let apiSource = 'unknown';
      
      try {
        // Essayer d'abord avec la méthode API structurée
        if (api.patients?.getVaccinations) {
          console.log('🔄 Tentative avec api.patients.getVaccinations');
          const response = await api.patients.getVaccinations(patientId);
          
          if (response && response.patient?.vaccinations) {
            vaccinationsData = response.patient.vaccinations;
            apiSource = 'getVaccinations';
            console.log(`✅ ${vaccinationsData.length} vaccinations chargées via getVaccinations`);
          } else {
            console.warn('⚠️ getVaccinations retourné un format inattendu:', response);
          }
        }
        
        // Fallback si la nouvelle API ne retourne rien
        if (vaccinationsData.length === 0) {
          console.log('🔄 Fallback: chargement via GET /patients/:id');
          const response = await api.get(`/patients/${patientId}`);
          
          if (response.status === 200 && response.data) {
            // Essayer différents formats de réponse
            if (response.data?.patient?.vaccinations) {
              vaccinationsData = response.data.patient.vaccinations;
              apiSource = 'patient.vaccinations';
            } else if (response.data?.vaccinations) {
              vaccinationsData = response.data.vaccinations;
              apiSource = 'vaccinations';
            } else if (response.data?.data?.patient?.vaccinations) {
              vaccinationsData = response.data.data.patient.vaccinations;
              apiSource = 'data.patient.vaccinations';
            }
            console.log(`✅ ${vaccinationsData.length} vaccinations chargées via ${apiSource}`);
          }
        }
        
      } catch (apiError) {
        console.error('❌ Erreur API:', apiError);
        // En cas d'erreur API, utiliser les données disponibles
        if (patientData?.patient?.vaccinations) {
          vaccinationsData = patientData.patient.vaccinations;
          apiSource = 'patientData fallback';
          console.log(`⚠️ Fallback aux données patientData: ${vaccinationsData.length} vaccinations`);
        }
      }
      
      // Trier par date (plus récent en premier)
      vaccinationsData.sort((a, b) => new Date(b.date) - new Date(a.date));
      
      setVaccinations(vaccinationsData);
      console.log(`📊 Chargement terminé: ${vaccinationsData.length} vaccinations (source: ${apiSource})`);
      
    } catch (err) {
      console.error('❌ Erreur critique chargement vaccinations:', err);
      setError(err.message || 'Impossible de charger les vaccinations');
      setVaccinations([]);
    } finally {
      setLoading(false);
    }
  }, [patientId, patientData, api, vaccinations.length]);

  // Chargement initial et montage
  useEffect(() => {
    setIsMounted(true);
    
    if (patientId) {
      loadVaccinations();
    }
  }, [patientId, loadVaccinations]);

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
   * Vaccinations filtrées - MÉMOÏSÉ
   */
  const filteredVaccinations = useMemo(() => {
    let filtered = vaccinations;

    // Filtrer par catégorie
    if (filterCategory !== 'all') {
      filtered = filtered.filter(vacc => vacc.category === filterCategory);
    }

    // Filtrer par statut
    if (filterStatus !== 'all') {
      filtered = filtered.filter(vacc => {
        const today = new Date();
        const vaccDate = new Date(vacc.date);
        
        switch (filterStatus) {
          case 'overdue':
            if (vacc.nextDueDate) {
              return new Date(vacc.nextDueDate) < today;
            }
            if (vacc.validityYears) {
              const expiryDate = new Date(vaccDate);
              expiryDate.setFullYear(expiryDate.getFullYear() + vacc.validityYears);
              return expiryDate < today;
            }
            return false;
            
          case 'due_soon':
            if (vacc.nextDueDate) {
              const nextDue = new Date(vacc.nextDueDate);
              const oneMonthFromNow = new Date();
              oneMonthFromNow.setMonth(oneMonthFromNow.getMonth() + 1);
              return nextDue >= today && nextDue <= oneMonthFromNow;
            }
            return false;
            
          case 'incomplete':
            return vacc.doseNumber && vacc.totalDoses && vacc.doseNumber < vacc.totalDoses;
            
          case 'mandatory':
            return vacc.isMandatory === true;
            
          default:
            return true;
        }
      });
    }

    // Recherche textuelle
    if (searchTerm.trim()) {
      const search = searchTerm.toLowerCase();
      filtered = filtered.filter(vacc =>
        vacc.vaccineName.toLowerCase().includes(search) ||
        vacc.brand?.toLowerCase().includes(search) ||
        vacc.lotNumber?.toLowerCase().includes(search) ||
        vacc.location?.toLowerCase().includes(search)
      );
    }

    return filtered;
  }, [vaccinations, filterCategory, filterStatus, searchTerm]);

  /**
   * Statistiques - MÉMOÏSÉES
   */
  const statistics = useMemo(() => {
    if (vaccinations.length === 0) {
      return { 
        total: 0, 
        mandatory: 0, 
        recommended: 0, 
        optional: 0,
        overdue: 0,
        incomplete: 0,
        coverage: 0 
      };
    }
    
    const today = new Date();
    let overdueCount = 0;
    let incompleteCount = 0;
    
    vaccinations.forEach(vacc => {
      // Vérifier retard
      if (vacc.nextDueDate && new Date(vacc.nextDueDate) < today) {
        overdueCount++;
      } else if (vacc.date && vacc.validityYears) {
        const expiryDate = new Date(vacc.date);
        expiryDate.setFullYear(expiryDate.getFullYear() + vacc.validityYears);
        if (expiryDate < today) {
          overdueCount++;
        }
      }
      
      // Vérifier incomplet
      if (vacc.doseNumber && vacc.totalDoses && vacc.doseNumber < vacc.totalDoses) {
        incompleteCount++;
      }
    });
    
    return {
      total: vaccinations.length,
      mandatory: vaccinations.filter(v => v.category === 'OBLIGATOIRE' || v.isMandatory).length,
      recommended: vaccinations.filter(v => v.category === 'RECOMMANDÉ').length,
      optional: vaccinations.filter(v => v.category === 'OPTIONNEL').length,
      overdue: overdueCount,
      incomplete: incompleteCount,
      coverage: vaccinations.length > 0 ? 
        Math.round(((vaccinations.length - overdueCount - incompleteCount) / vaccinations.length) * 100) : 0
    };
  }, [vaccinations]);

  // ============================================================================
  // HANDLERS FORMULAIRE - OPTIMISÉS
  // ============================================================================

  /**
   * Validation du formulaire - MÉMOÏSÉE
   */
  const validateForm = useCallback(() => {
    const errors = {};
    
    // Validation nom vaccin
    if (!formData.vaccineName?.trim()) {
      errors.vaccineName = 'Le nom du vaccin est requis';
    } else if (formData.vaccineName.length > VALIDATION_RULES.maxVaccineNameLength) {
      errors.vaccineName = `Maximum ${VALIDATION_RULES.maxVaccineNameLength} caractères`;
    }
    
    // Validation date
    if (!formData.date) {
      errors.date = 'La date de vaccination est requise';
    } else {
      const inputDate = new Date(formData.date);
      const today = new Date();
      today.setHours(23, 59, 59, 999);
      
      if (isNaN(inputDate.getTime())) {
        errors.date = 'Date invalide';
      } else if (inputDate > today) {
        // Autoriser les dates futures pour vaccinations programmées
        // Pas d'erreur, juste un avertissement
        console.warn('⚠️ Date de vaccination dans le futur (vaccination programmée)');
      }
    }
    
    // Validation doses
    if (formData.doseNumber && formData.totalDoses) {
      if (parseInt(formData.doseNumber) > parseInt(formData.totalDoses)) {
        errors.doseNumber = 'Le numéro de dose ne peut pas dépasser le total';
      }
    }
    
    // Validation date de rappel
    if (formData.nextDueDate && formData.date) {
      const nextDue = new Date(formData.nextDueDate);
      const vaccDate = new Date(formData.date);
      
      if (nextDue <= vaccDate) {
        errors.nextDueDate = 'La date de rappel doit être après la vaccination';
      }
    }
    
    // Validation longueurs
    if (formData.brand && formData.brand.length > VALIDATION_RULES.maxBrandLength) {
      errors.brand = `Maximum ${VALIDATION_RULES.maxBrandLength} caractères`;
    }
    
    if (formData.lotNumber && formData.lotNumber.length > VALIDATION_RULES.maxLotNumberLength) {
      errors.lotNumber = `Maximum ${VALIDATION_RULES.maxLotNumberLength} caractères`;
    }
    
    if (formData.notes && formData.notes.length > VALIDATION_RULES.maxNotesLength) {
      errors.notes = `Maximum ${VALIDATION_RULES.maxNotesLength} caractères`;
    }
    
    return errors;
  }, [formData]);

  const handleInputChange = useCallback((e) => {
    const { name, value, type, checked } = e.target;
    
    let sanitized = value;
    if (type === 'string' || type === 'text' || type === 'textarea') {
      sanitized = sanitizeInput(value);
    }
    
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : sanitized
    }));
    
    // Validation en temps réel
    if (formErrors[name]) {
      setFormErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
    
    // Calcul automatique de la date de rappel si validité est modifiée
    if (name === 'validityYears' && formData.date) {
      const validityYears = parseInt(value) || 10;
      const vaccDate = new Date(formData.date);
      const nextDue = new Date(vaccDate);
      nextDue.setFullYear(nextDue.getFullYear() + validityYears);
      
      setFormData(prev => ({
        ...prev,
        nextDueDate: nextDue.toISOString().split('T')[0]
      }));
    }
  }, [sanitizeInput, formErrors, formData.date]);

  const handleOpenDialog = useCallback(() => {
    setFormData({
      vaccineName: '',
      vaccineType: '',
      brand: '',
      date: new Date().toISOString().split('T')[0],
      lotNumber: '',
      nextDueDate: '',
      location: '',
      doseNumber: 1,
      totalDoses: 1,
      category: 'RECOMMANDÉ',
      isMandatory: false,
      administeredByName: '',
      administrationRoute: 'intramusculaire',
      administrationLocation: '',
      validityYears: 10,
      reaction: 'Aucune',
      reactionNotes: '',
      notes: '',
    });
    setFormErrors({});
    setEditingVaccination(null);
    setCustomVaccine(false);
    setOpenDialog(true);
  }, []);

  const handleEditVaccination = useCallback((vaccination) => {
    setFormData({
      vaccineName: vaccination.vaccineName || '',
      vaccineType: vaccination.vaccineType || '',
      brand: vaccination.brand || '',
      date: vaccination.date ? new Date(vaccination.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      lotNumber: vaccination.lotNumber || '',
      nextDueDate: vaccination.nextDueDate ? new Date(vaccination.nextDueDate).toISOString().split('T')[0] : '',
      location: vaccination.location || '',
      doseNumber: vaccination.doseNumber || 1,
      totalDoses: vaccination.totalDoses || 1,
      category: vaccination.category || 'RECOMMANDÉ',
      isMandatory: vaccination.isMandatory || false,
      administeredByName: vaccination.administeredByName || '',
      administrationRoute: vaccination.administrationRoute || 'intramusculaire',
      administrationLocation: vaccination.administrationLocation || '',
      validityYears: vaccination.validityYears || 10,
      reaction: vaccination.reaction || 'Aucune',
      reactionNotes: vaccination.reactionNotes || '',
      notes: vaccination.notes || '',
    });
    setFormErrors({});
    setEditingVaccination(vaccination);
    setCustomVaccine(!COMMON_VACCINES.includes(vaccination.vaccineName));
    setOpenDialog(true);
  }, []);

  const handleCloseDialog = useCallback(() => {
    if (!saving) {
      setOpenDialog(false);
      setEditingVaccination(null);
      setFormData({
        vaccineName: '',
        vaccineType: '',
        brand: '',
        date: new Date().toISOString().split('T')[0],
        lotNumber: '',
        nextDueDate: '',
        location: '',
        doseNumber: 1,
        totalDoses: 1,
        category: 'RECOMMANDÉ',
        isMandatory: false,
        administeredByName: '',
        administrationRoute: 'intramusculaire',
        administrationLocation: '',
        validityYears: 10,
        reaction: 'Aucune',
        reactionNotes: '',
        notes: '',
      });
      setFormErrors({});
      setCustomVaccine(false);
    }
  }, [saving]);

  // ============================================================================
  // CRUD OPERATIONS
  // ============================================================================

  /**
   * SAUVEGARDER (CREATE ou UPDATE)
   */
  const handleSaveVaccination = async () => {
    try {
      // Validation
      const errors = validateForm();
      if (Object.keys(errors).length > 0) {
        setFormErrors(errors);
        showSnackbarMessage('Veuillez corriger les erreurs du formulaire', 'error');
        return;
      }

      setSaving(true);

      const vaccinationData = {
        vaccineName: formData.vaccineName,
        vaccineType: formData.vaccineType,
        brand: formData.brand,
        date: formData.date,
        lotNumber: formData.lotNumber,
        nextDueDate: formData.nextDueDate || null,
        location: formData.location,
        doseNumber: parseInt(formData.doseNumber) || 1,
        totalDoses: parseInt(formData.totalDoses) || 1,
        category: formData.category,
        isMandatory: formData.isMandatory,
        administeredByName: formData.administeredByName,
        administrationRoute: formData.administrationRoute,
        administrationLocation: formData.administrationLocation,
        validityYears: parseInt(formData.validityYears) || 10,
        reaction: formData.reaction,
        reactionNotes: formData.reactionNotes,
        notes: formData.notes,
      };

      let response;
      let apiMethod = 'unknown';

      if (editingVaccination) {
        // MISE À JOUR
        console.log(`📝 Mise à jour vaccination ${editingVaccination._id}`);
        
        try {
          if (api.patients?.updateVaccination) {
            response = await api.patients.updateVaccination(
              patientId,
              editingVaccination._id,
              vaccinationData
            );
            apiMethod = 'updateVaccination';
          } else {
            // Fallback à l'ancienne méthode
            response = await api.put(
              `/patients/${patientId}/vaccinations/${editingVaccination._id}`,
              vaccinationData
            );
            apiMethod = 'api.put legacy';
          }
        } catch (updateError) {
          console.error('❌ Erreur lors de la mise à jour:', updateError);
          throw updateError;
        }
      } else {
        // CRÉATION
        console.log('➕ Création nouvelle vaccination');
        
        try {
          if (api.patients?.addVaccination) {
            response = await api.patients.addVaccination(patientId, vaccinationData);
            apiMethod = 'addVaccination';
          } else {
            // Fallback à l'ancienne méthode
            response = await api.post(
              `/patients/${patientId}/vaccinations`,
              vaccinationData
            );
            apiMethod = 'api.post legacy';
          }
        } catch (createError) {
          console.error('❌ Erreur lors de la création:', createError);
          
          // Gestion des doublons
          if (createError.response?.data?.code === 'DUPLICATE_VACCINATION') {
            throw new Error('Ce vaccin a déjà été enregistré à cette date');
          }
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
        await loadVaccinations(true);
        
        // Notifier le parent pour synchronisation globale
        if (onDataUpdated) {
          console.log('📢 Notification parent: onDataUpdated()');
          onDataUpdated();
        }
        
        handleCloseDialog();
        showSnackbarMessage(
          editingVaccination ? 'Vaccination mise à jour avec succès' : 'Vaccination ajoutée avec succès',
          'success'
        );
      } else {
        throw new Error(`Erreur serveur: ${response.status} - ${JSON.stringify(response.data)}`);
      }
      
    } catch (err) {
      console.error('❌ Erreur sauvegarde vaccination:', err);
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
      
      console.log(`🗑️ Suppression vaccination ${deleteDialog.vaccinationId}`);
      
      let response;
      let apiMethod = 'unknown';
      
      try {
        if (api.patients?.deleteVaccination) {
          response = await api.patients.deleteVaccination(
            patientId,
            deleteDialog.vaccinationId
          );
          apiMethod = 'deleteVaccination';
        } else {
          // Fallback à l'ancienne méthode
          response = await api.delete(
            `/patients/${patientId}/vaccinations/${deleteDialog.vaccinationId}`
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
        await loadVaccinations(true);
        
        // Notifier le parent pour synchronisation globale
        if (onDataUpdated) {
          console.log('📢 Notification parent: onDataUpdated()');
          onDataUpdated();
        }
        
        setDeleteDialog({ open: false, vaccinationId: null, vaccineName: '' });
        showSnackbarMessage('Vaccination supprimée avec succès', 'success');
      } else {
        throw new Error(`Erreur serveur: ${response.status} - ${JSON.stringify(response.data)}`);
      }
      
    } catch (err) {
      console.error('❌ Erreur suppression vaccination:', err);
      showSnackbarMessage(
        err.response?.data?.message || err.message || 'Erreur lors de la suppression',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClick = useCallback((vaccination) => {
    setDeleteDialog({
      open: true,
      vaccinationId: vaccination._id,
      vaccineName: vaccination.vaccineName
    });
  }, []);

  /**
   * CHARGER CALENDRIER VACCINAL
   */
  const handleLoadVaccinationSchedule = async () => {
    try {
      setLoading(true);
      console.log('📅 Chargement calendrier vaccinal...');
      
      if (api.patients?.getVaccinationSchedule) {
        const response = await api.patients.getVaccinationSchedule(patientId, 'adulte');
        
        if (response.success && response.data) {
          showSnackbarMessage('Calendrier vaccinal chargé', 'info');
          
          // Vous pourriez implémenter une visualisation du calendrier ici
          console.log('📅 Calendrier vaccinal:', response);
        }
      }
    } catch (err) {
      console.error('❌ Erreur chargement calendrier:', err);
      showSnackbarMessage('Erreur lors du chargement du calendrier', 'error');
    } finally {
      setLoading(false);
    }
  };

  // ============================================================================
  // EXPORT CSV COMPLET
  // ============================================================================

  const handleExport = useCallback(() => {
    try {
      const csvHeaders = ['Date', 'Vaccin', 'Catégorie', 'Dose', 'Marque', 'Lot', 'Lieu', 'Réaction', 'Rappel', 'Validité (années)', 'Notes'];
      const csvRows = filteredVaccinations.map(vacc => [
        formatDate(vacc.date),
        vacc.vaccineName,
        VACCINE_CATEGORIES.find(c => c.value === vacc.category)?.label || vacc.category,
        `${vacc.doseNumber || 1}/${vacc.totalDoses || 1}`,
        vacc.brand || '',
        vacc.lotNumber || '',
        vacc.location || '',
        vacc.reaction || 'Aucune',
        vacc.nextDueDate ? formatDate(vacc.nextDueDate) : '',
        vacc.validityYears || '',
        vacc.notes || ''
      ]);

      const csvContent = [
        csvHeaders.join(','),
        ...csvRows.map(row => row.map(cell => `"${cell}"`).join(','))
      ].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `vaccinations_${new Date().toISOString().split('T')[0]}.csv`;
      link.click();

      showSnackbarMessage('Export CSV généré avec succès', 'success');
    } catch (err) {
      console.error('❌ Erreur export:', err);
      showSnackbarMessage('Erreur lors de l\'export', 'error');
    }
  }, [filteredVaccinations, formatDate, showSnackbarMessage]);

  // ============================================================================
  // RENDU PROGRESSIF AVEC SKELETON
  // ============================================================================

  // Rendu skeleton pendant le chargement initial
  if (!isMounted || (loading && vaccinations.length === 0)) {
    return (
      <Box>
        {/* En-tête skeleton */}
        <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Skeleton variant="circular" width={40} height={40} />
            <Skeleton variant="text" width={200} height={40} />
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Skeleton variant="rounded" width={150} height={36} />
            <Skeleton variant="rounded" width={150} height={36} />
          </Box>
        </Box>
        
        {/* Barre de recherche skeleton */}
        <Paper sx={{ p: 2, mb: 3 }}>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={4}>
              <Skeleton variant="rounded" height={40} />
            </Grid>
            <Grid item xs={12} sm={3}>
              <Skeleton variant="rounded" height={40} />
            </Grid>
            <Grid item xs={12} sm={3}>
              <Skeleton variant="rounded" height={40} />
            </Grid>
            <Grid item xs={12} sm={2}>
              <Skeleton variant="rounded" height={40} />
            </Grid>
          </Grid>
        </Paper>
        
        {/* Statistiques skeleton */}
        <Box sx={{ mb: 2, display: 'flex', gap: 1 }}>
          <Skeleton variant="rounded" width={100} height={32} />
          <Skeleton variant="rounded" width={120} height={32} />
          <Skeleton variant="rounded" width={120} height={32} />
          <Skeleton variant="rounded" width={100} height={32} />
        </Box>
        
        {/* Tableau skeleton */}
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Date</TableCell>
                <TableCell>Vaccin</TableCell>
                <TableCell>Catégorie</TableCell>
                <TableCell>Dose</TableCell>
                <TableCell>Réaction</TableCell>
                <TableCell>Statut</TableCell>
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

  if (error && vaccinations.length === 0) {
    return (
      <Box sx={{ mb: 2 }}>
        <Alert 
          severity="error"
          action={
            <Button 
              color="inherit" 
              size="small"
              onClick={() => loadVaccinations(true)}
            >
              Réessayer
            </Button>
          }
        >
          <Typography variant="body2" fontWeight="medium">
            {error}
          </Typography>
          <Typography variant="caption" display="block" sx={{ mt: 0.5 }}>
            Impossible de charger les vaccinations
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
            <VaccinesIcon color="primary" />
            Vaccinations
          </Typography>
          <Tooltip title="Recharger depuis l'API">
            <IconButton 
              onClick={() => loadVaccinations(true)} 
              size="small"
              disabled={loading}
              color="primary"
            >
              <RefreshIcon />
            </IconButton>
          </Tooltip>
          <Typography variant="caption" color="text.secondary">
            {vaccinations.length} vaccination{vaccinations.length !== 1 ? 's' : ''}
          </Typography>
        </Box>
        
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {canEditMedicalData && (
            <>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={handleOpenDialog}
                disabled={loading || saving}
              >
                Nouvelle vaccination
              </Button>
              <Button
                variant="outlined"
                startIcon={<ScheduleIcon />}
                onClick={handleLoadVaccinationSchedule}
                disabled={loading}
              >
                Calendrier
              </Button>
            </>
          )}
        </Box>
      </Box>

      {/* Barre de recherche et filtres */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={4}>
            <TextField
              fullWidth
              placeholder="Rechercher vaccin, marque, lot..."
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
          <Grid item xs={12} sm={3}>
            <TextField
              select
              fullWidth
              label="Catégorie"
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              size="small"
            >
              <MenuItem value="all">Toutes catégories</MenuItem>
              {VACCINE_CATEGORIES.map(category => (
                <MenuItem key={category.value} value={category.value}>
                  {category.label}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid item xs={12} sm={3}>
            <TextField
              select
              fullWidth
              label="Statut"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              size="small"
            >
              <MenuItem value="all">Tous les statuts</MenuItem>
              <MenuItem value="overdue">En retard</MenuItem>
              <MenuItem value="due_soon">Rappel bientôt</MenuItem>
              <MenuItem value="incomplete">Incomplet</MenuItem>
              <MenuItem value="mandatory">Obligatoires</MenuItem>
            </TextField>
          </Grid>
          <Grid item xs={12} sm={2}>
            <Button
              fullWidth
              variant="outlined"
              startIcon={<DownloadIcon />}
              onClick={handleExport}
              disabled={filteredVaccinations.length === 0}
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
          <Chip 
            label={`Total: ${statistics.total}`} 
            color="primary" 
            size="small" 
          />
          {statistics.mandatory > 0 && (
            <Chip 
              label={`Obligatoires: ${statistics.mandatory}`} 
              color="error" 
              variant="outlined" 
              size="small" 
            />
          )}
          {statistics.recommended > 0 && (
            <Chip 
              label={`Recommandés: ${statistics.recommended}`} 
              color="warning" 
              variant="outlined" 
              size="small" 
            />
          )}
          {statistics.overdue > 0 && (
            <Chip 
              label={`En retard: ${statistics.overdue}`} 
              color="error" 
              size="small" 
              icon={<WarningIcon />}
            />
          )}
          {statistics.incomplete > 0 && (
            <Chip 
              label={`Incomplets: ${statistics.incomplete}`} 
              color="warning" 
              size="small" 
            />
          )}
          <Chip 
            label={`Couverture: ${statistics.coverage}%`} 
            color={statistics.coverage >= 80 ? 'success' : statistics.coverage >= 50 ? 'warning' : 'error'}
            size="small"
          />
          <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto', alignSelf: 'center' }}>
            {filteredVaccinations.length} vaccination{filteredVaccinations.length !== 1 ? 's' : ''} filtrée{filteredVaccinations.length !== 1 ? 's' : ''}
          </Typography>
        </Box>
      )}

      {/* Tableau */}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Date</TableCell>
              <TableCell>Vaccin</TableCell>
              <TableCell>Catégorie</TableCell>
              <TableCell>Dose</TableCell>
              <TableCell>Réaction</TableCell>
              <TableCell>Statut</TableCell>
              {canEditMedicalData && <TableCell align="right">Actions</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredVaccinations.length === 0 ? (
              <TableRow>
                <TableCell colSpan={canEditMedicalData ? 7 : 6} align="center">
                  <Box sx={{ py: 3 }}>
                    <VaccinesIcon color="disabled" sx={{ fontSize: 40, mb: 1 }} />
                    <Typography variant="body2" color="text.secondary">
                      {vaccinations.length === 0 
                        ? 'Aucune vaccination enregistrée' 
                        : 'Aucune vaccination ne correspond aux filtres'}
                    </Typography>
                  </Box>
                </TableCell>
              </TableRow>
            ) : (
              filteredVaccinations.map((vaccination) => (
                <VaccinationRow
                  key={vaccination._id}
                  vaccination={vaccination}
                  canEditMedicalData={canEditMedicalData}
                  saving={saving}
                  onEdit={handleEditVaccination}
                  onDelete={handleDeleteClick}
                  formatDate={formatDate}
                  theme={theme}
                />
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Dialogue d'ajout/modification */}
      {openDialog && (
        <Dialog 
          open={openDialog} 
          onClose={handleCloseDialog} 
          maxWidth="md" 
          fullWidth
          TransitionComponent={Fade}
          disableEscapeKeyDown={saving}
        >
          {saving && <LinearProgress sx={{ position: 'absolute', top: 0, left: 0, right: 0 }} />}
          
          <DialogTitle>
            {editingVaccination ? 'Modifier la vaccination' : 'Nouvelle vaccination'}
          </DialogTitle>
          
          <DialogContent sx={{ pt: 3 }}>
            <Grid container spacing={2}>
              {/* 1ère ligne: Vaccin et Type */}
              <Grid item xs={12} sm={6}>
                <Autocomplete
                  freeSolo
                  options={COMMON_VACCINES}
                  value={formData.vaccineName}
                  onChange={(event, newValue) => {
                    setFormData(prev => ({
                      ...prev,
                      vaccineName: newValue || ''
                    }));
                    setCustomVaccine(!COMMON_VACCINES.includes(newValue || ''));
                  }}
                  inputValue={formData.vaccineName}
                  onInputChange={(event, newInputValue) => {
                    setFormData(prev => ({
                      ...prev,
                      vaccineName: newInputValue
                    }));
                    setCustomVaccine(!COMMON_VACCINES.includes(newInputValue));
                  }}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Nom du vaccin *"
                      error={!!formErrors.vaccineName}
                      helperText={formErrors.vaccineName}
                      required
                    />
                  )}
                  disabled={saving}
                />
                {customVaccine && (
                  <Typography variant="caption" color="info.main">
                    💡 Vaccin personnalisé
                  </Typography>
                )}
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <TextField
                  select
                  fullWidth
                  label="Type de vaccin"
                  name="vaccineType"
                  value={formData.vaccineType}
                  onChange={handleInputChange}
                  disabled={saving}
                >
                  <MenuItem value=""><em>Non spécifié</em></MenuItem>
                  {VACCINE_TYPES.map(type => (
                    <MenuItem key={type} value={type}>{type}</MenuItem>
                  ))}
                </TextField>
              </Grid>
              
              {/* 2ème ligne: Dates */}
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  type="date"
                  label="Date de vaccination *"
                  name="date"
                  value={formData.date}
                  onChange={handleInputChange}
                  required
                  error={!!formErrors.date}
                  helperText={formErrors.date}
                  InputLabelProps={{ shrink: true }}
                  disabled={saving}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  type="date"
                  label="Date de prochaine dose"
                  name="nextDueDate"
                  value={formData.nextDueDate}
                  onChange={handleInputChange}
                  error={!!formErrors.nextDueDate}
                  helperText={formErrors.nextDueDate}
                  InputLabelProps={{ shrink: true }}
                  disabled={saving}
                />
              </Grid>
              
              {/* 3ème ligne: Doses */}
              <Grid item xs={6} sm={3}>
                <TextField
                  fullWidth
                  type="number"
                  label="Dose n°"
                  name="doseNumber"
                  value={formData.doseNumber}
                  onChange={handleInputChange}
                  inputProps={{ min: 1, max: 10 }}
                  error={!!formErrors.doseNumber}
                  helperText={formErrors.doseNumber}
                  disabled={saving}
                />
              </Grid>
              
              <Grid item xs={6} sm={3}>
                <TextField
                  fullWidth
                  type="number"
                  label="Total doses"
                  name="totalDoses"
                  value={formData.totalDoses}
                  onChange={handleInputChange}
                  inputProps={{ min: 1, max: 10 }}
                  disabled={saving}
                />
              </Grid>
              
              <Grid item xs={6} sm={3}>
                <TextField
                  fullWidth
                  type="number"
                  label="Validité (années)"
                  name="validityYears"
                  value={formData.validityYears}
                  onChange={handleInputChange}
                  inputProps={{ min: 1, max: 100 }}
                  disabled={saving}
                />
              </Grid>
              
              <Grid item xs={6} sm={3}>
                <TextField
                  select
                  fullWidth
                  label="Catégorie"
                  name="category"
                  value={formData.category}
                  onChange={handleInputChange}
                  disabled={saving}
                >
                  {VACCINE_CATEGORIES.map(category => (
                    <MenuItem key={category.value} value={category.value}>
                      {category.label}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              
              {/* 4ème ligne: Marque et Lot */}
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Marque"
                  name="brand"
                  value={formData.brand}
                  onChange={handleInputChange}
                  error={!!formErrors.brand}
                  helperText={formErrors.brand || `${formData.brand?.length || 0}/${VALIDATION_RULES.maxBrandLength} caractères`}
                  inputProps={{
                    maxLength: VALIDATION_RULES.maxBrandLength
                  }}
                  disabled={saving}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Numéro de lot"
                  name="lotNumber"
                  value={formData.lotNumber}
                  onChange={handleInputChange}
                  error={!!formErrors.lotNumber}
                  helperText={formErrors.lotNumber || `${formData.lotNumber?.length || 0}/${VALIDATION_RULES.maxLotNumberLength} caractères`}
                  inputProps={{
                    maxLength: VALIDATION_RULES.maxLotNumberLength
                  }}
                  disabled={saving}
                />
              </Grid>
              
              {/* 5ème ligne: Lieu et Route */}
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Lieu de vaccination"
                  name="location"
                  value={formData.location}
                  onChange={handleInputChange}
                  placeholder="Ex: Centre de vaccination, Hôpital..."
                  inputProps={{
                    maxLength: VALIDATION_RULES.maxLocationLength
                  }}
                  disabled={saving}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <TextField
                  select
                  fullWidth
                  label="Voie d'administration"
                  name="administrationRoute"
                  value={formData.administrationRoute}
                  onChange={handleInputChange}
                  disabled={saving}
                >
                  {ADMINISTRATION_ROUTES.map(route => (
                    <MenuItem key={route.value} value={route.value}>
                      {route.label}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              
              {/* 6ème ligne: Administrateur et Réaction */}
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Administré par"
                  name="administeredByName"
                  value={formData.administeredByName}
                  onChange={handleInputChange}
                  placeholder="Ex: Dr. Martin, Infirmière Dupont..."
                  disabled={saving}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <TextField
                  select
                  fullWidth
                  label="Réaction"
                  name="reaction"
                  value={formData.reaction}
                  onChange={handleInputChange}
                  disabled={saving}
                >
                  {REACTION_LEVELS.map(level => (
                    <MenuItem key={level.value} value={level.value}>
                      {level.label}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              
              {/* 7ème ligne: Notes de réaction */}
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  multiline
                  rows={2}
                  label="Notes de réaction"
                  name="reactionNotes"
                  value={formData.reactionNotes}
                  onChange={handleInputChange}
                  placeholder="Détails des effets secondaires observés..."
                  inputProps={{
                    maxLength: VALIDATION_RULES.maxReactionNotesLength
                  }}
                  disabled={saving}
                />
              </Grid>
              
              {/* 8ème ligne: Notes générales et Obligatoire */}
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  multiline
                  rows={3}
                  label="Notes générales"
                  name="notes"
                  value={formData.notes}
                  onChange={handleInputChange}
                  error={!!formErrors.notes}
                  helperText={formErrors.notes || `${formData.notes?.length || 0}/${VALIDATION_RULES.maxNotesLength} caractères`}
                  placeholder="Observations complémentaires, précautions particulières..."
                  inputProps={{
                    maxLength: VALIDATION_RULES.maxNotesLength
                  }}
                  disabled={saving}
                />
              </Grid>
              
              {/* Checkbox Obligatoire */}
              <Grid item xs={12}>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={formData.isMandatory}
                      onChange={handleInputChange}
                      name="isMandatory"
                      color="primary"
                      disabled={saving}
                    />
                  }
                  label="Vaccination obligatoire (requise par la loi)"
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
              onClick={handleSaveVaccination} 
              variant="contained"
              disabled={saving}
              startIcon={saving ? <CircularProgress size={20} /> : null}
            >
              {saving ? 'Enregistrement...' : (editingVaccination ? 'Modifier' : 'Ajouter')}
            </Button>
          </DialogActions>
        </Dialog>
      )}

      {/* Dialogue de suppression */}
      {deleteDialog.open && (
        <Dialog
          open={deleteDialog.open}
          onClose={() => !saving && setDeleteDialog({ open: false, vaccinationId: null, vaccineName: '' })}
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
              Êtes-vous sûr de vouloir supprimer la vaccination <strong>"{deleteDialog.vaccineName}"</strong> ?
            </Typography>
            <Alert 
              severity="warning" 
              sx={{ backgroundColor: alpha(theme.palette.warning.main, 0.08) }}
              icon={false}
            >
              <Typography variant="body2">
                ⚠️ Cette action est irréversible. Les données de vaccination seront définitivement perdues.
              </Typography>
            </Alert>
          </DialogContent>
          
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button 
              onClick={() => setDeleteDialog({ open: false, vaccinationId: null, vaccineName: '' })}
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

Vaccinations.propTypes = {
  patientId: PropTypes.string.isRequired,
  patientData: PropTypes.shape({
    patient: PropTypes.shape({
      vaccinations: PropTypes.array,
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
      getVaccinations: PropTypes.func,
      addVaccination: PropTypes.func,
      updateVaccination: PropTypes.func,
      deleteVaccination: PropTypes.func,
      getVaccinationSchedule: PropTypes.func,
    }),
  }).isRequired,
  showSnackbar: PropTypes.func,
};

Vaccinations.defaultProps = {
  onDataUpdated: () => {},
  showSnackbar: null,
};

export default Vaccinations;