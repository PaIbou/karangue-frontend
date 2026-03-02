// src/patients/VitalSigns.js (VERSION FINALE - CORRIGÉ POUR PERFORMANCE ET PERSISTANCE)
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
  CircularProgress,
  Alert,
  Grid,
  Tooltip,
  Card,
  CardContent,
  Slider,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Snackbar,
  useMediaQuery,
  LinearProgress,
  InputAdornment,
  Collapse,
  Fade,
  Zoom,
  AlertTitle,
  Divider,
  alpha,
  useTheme,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  MonitorHeart as MonitorHeartIcon,
  Search as SearchIcon,
  TrendingUp as TrendingUpIcon,
  TrendingDown as TrendingDownIcon,
  TrendingFlat as TrendingFlatIcon,
  CalendarToday as CalendarTodayIcon,
  Download as DownloadIcon,
  Warning as WarningIcon,
  Error as ErrorIcon,
  CheckCircle as CheckCircleIcon,
  DeviceThermostat as DeviceThermostatIcon,
  Favorite as FavoriteIcon,
  Height as HeightIcon,
  Scale as ScaleIcon,
  Timeline as TimelineIcon,
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
  FilterList as FilterListIcon,
  Refresh as RefreshIcon,
  BarChart as BarChartIcon,
  TableChart as TableChartIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  AccessTime as AccessTimeIcon,
  Person as PersonIcon,
  Notes as NotesIcon,
} from '@mui/icons-material';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as ChartTooltip,
  Legend,
  ResponsiveContainer,
  ReferenceArea,
  ReferenceLine,
} from 'recharts';

// ============================================================================
// CONSTANTS ET CONFIGURATIONS
// ============================================================================

/**
 * Configuration complète des paramètres vitaux avec plages de référence
 * @constant
 */
const VITAL_SIGNS_CONFIG = {
  bloodPressure: {
    label: 'Tension artérielle',
    unit: 'mmHg',
    type: 'composite',
    reference: { 
      systolic: { min: 90, max: 120 }, 
      diastolic: { min: 60, max: 80 } 
    },
    critical: { 
      systolic: { min: 85, max: 140 }, 
      diastolic: { min: 55, max: 90 } 
    },
    emergency: { 
      systolic: { min: 180, max: 250 }, 
      diastolic: { min: 120, max: 150 } 
    },
    color: { 
      systolic: '#8884d8', 
      diastolic: '#82ca9d', 
      mean: '#ffc658' 
    },
    icon: MonitorHeartIcon,
    chartColors: ['#8884d8', '#82ca9d', '#ffc658'],
  },
  heartRate: {
    label: 'Fréquence cardiaque',
    unit: 'bpm',
    type: 'single',
    reference: { min: 60, max: 100 },
    critical: { min: 50, max: 120 },
    emergency: { min: 40, max: 140 },
    color: '#4ecdc4',
    icon: FavoriteIcon,
    chartColor: '#4ecdc4',
  },
  temperature: {
    label: 'Température',
    unit: '°C',
    type: 'single',
    reference: { min: 36.1, max: 37.2 },
    critical: { min: 35.5, max: 38.5 },
    emergency: { min: 35.0, max: 39.5 },
    color: '#ffd166',
    icon: DeviceThermostatIcon,
    chartColor: '#ffd166',
  },
  oxygenSaturation: {
    label: 'Saturation O₂',
    unit: '%',
    type: 'single',
    reference: { min: 95, max: 100 },
    critical: { min: 92, max: 100 },
    emergency: { min: 90, max: 100 },
    color: '#1a936f',
    icon: MonitorHeartIcon,
    chartColor: '#1a936f',
  },
  bloodSugar: {
    label: 'Glycémie',
    unit: 'g/L',
    type: 'single',
    reference: { min: 0.7, max: 1.1 },
    critical: { min: 0.4, max: 1.8 },
    emergency: { min: 0.3, max: 2.5 },
    color: '#9c27b0',
    icon: TimelineIcon,
    chartColor: '#9c27b0',
  },
  respiratoryRate: {
    label: 'Fréquence respiratoire',
    unit: '/min',
    type: 'single',
    reference: { min: 12, max: 20 },
    critical: { min: 8, max: 30 },
    emergency: { min: 6, max: 40 },
    color: '#2196f3',
    icon: TimelineIcon,
    chartColor: '#2196f3',
  },
  weight: {
    label: 'Poids',
    unit: 'kg',
    type: 'single',
    reference: null,
    critical: null,
    emergency: null,
    color: '#795548',
    icon: ScaleIcon,
    chartColor: '#795548',
  },
  height: {
    label: 'Taille',
    unit: 'cm',
    type: 'single',
    reference: null,
    critical: null,
    emergency: null,
    color: '#607d8b',
    icon: HeightIcon,
    chartColor: '#607d8b',
  },
  bmi: {
    label: 'Indice de masse corporelle',
    unit: 'kg/m²',
    type: 'single',
    reference: { min: 18.5, max: 25 },
    critical: { min: 16, max: 30 },
    emergency: { min: 15, max: 40 },
    color: '#ff9800',
    icon: HeightIcon,
    chartColor: '#ff9800',
  },
};

/**
 * Options de périodes pour le filtrage temporel
 * @constant
 */
const TIME_RANGES = [
  { value: '7', label: '7 derniers jours', color: '#4caf50', days: 7 },
  { value: '14', label: '14 derniers jours', color: '#2196f3', days: 14 },
  { value: '30', label: '30 derniers jours', color: '#ff9800', days: 30 },
  { value: '90', label: '3 derniers mois', color: '#9c27b0', days: 90 },
  { value: '365', label: '1 an', color: '#f44336', days: 365 },
  { value: 'all', label: 'Tout l\'historique', color: '#607d8b', days: null },
];

/**
 * Options de métriques pour le graphique
 * @constant
 */
const METRIC_OPTIONS = [
  { value: 'bloodPressure', label: 'Tension artérielle', icon: MonitorHeartIcon },
  { value: 'heartRate', label: 'Fréquence cardiaque', icon: FavoriteIcon },
  { value: 'temperature', label: 'Température', icon: DeviceThermostatIcon },
  { value: 'oxygenSaturation', label: 'Saturation O₂', icon: MonitorHeartIcon },
  { value: 'bloodSugar', label: 'Glycémie', icon: TimelineIcon },
  { value: 'respiratoryRate', label: 'Fréquence respiratoire', icon: TimelineIcon },
  { value: 'weight', label: 'Poids', icon: ScaleIcon },
  { value: 'bmi', label: 'IMC', icon: HeightIcon },
];

/**
 * Règles de validation pour chaque champ de formulaire
 * @constant
 */
const VALIDATION_RULES = {
  bloodPressureSystolic: { 
    min: 50, 
    max: 250, 
    message: 'Valeur systolique invalide (50-250 mmHg)',
    required: false,
    validate: (value, formData) => {
      const diastolic = parseFloat(formData.bloodPressureDiastolic);
      if (value && diastolic && parseFloat(value) <= diastolic) {
        return 'La systolique doit être supérieure à la diastolique';
      }
      return null;
    }
  },
  bloodPressureDiastolic: { 
    min: 30, 
    max: 150, 
    message: 'Valeur diastolique invalide (30-150 mmHg)',
    required: false,
    validate: (value, formData) => {
      const systolic = parseFloat(formData.bloodPressureSystolic);
      if (value && systolic && parseFloat(value) >= systolic) {
        return 'La diastolique doit être inférieure à la systolique';
      }
      return null;
    }
  },
  heartRate: { 
    min: 30, 
    max: 250, 
    message: 'Fréquence cardiaque invalide (30-250 bpm)',
    required: false 
  },
  temperature: { 
    min: 30, 
    max: 45, 
    message: 'Température invalide (30-45 °C)',
    required: false,
    validate: (value) => {
      if (value < 34 || value > 42) {
        return 'Température non réaliste pour un être humain';
      }
      return null;
    }
  },
  oxygenSaturation: { 
    min: 70, 
    max: 100, 
    message: 'Saturation O₂ invalide (70-100 %)',
    required: false 
  },
  bloodSugar: { 
    min: 0.3, 
    max: 3.0, 
    message: 'Glycémie invalide (0.3-3.0 g/L)',
    required: false 
  },
  respiratoryRate: { 
    min: 6, 
    max: 60, 
    message: 'Fréquence respiratoire invalide (6-60 /min)',
    required: false 
  },
  weight: { 
    min: 1, 
    max: 300, 
    message: 'Poids invalide (1-300 kg)',
    required: false 
  },
  height: { 
    min: 30, 
    max: 250, 
    message: 'Taille invalide (30-250 cm)',
    required: false 
  },
  painLevel: { 
    min: 0, 
    max: 10, 
    message: 'Niveau de douleur invalide (0-10)',
    required: false 
  },
  date: { 
    required: true, 
    message: 'La date est requise',
    validate: (value) => {
      const selectedDate = new Date(value);
      const now = new Date();
      if (selectedDate > now) {
        return 'La date ne peut pas être dans le futur';
      }
      return null;
    }
  },
};

/**
 * Libellés descriptifs pour les niveaux de douleur (0-10)
 * @constant
 */
const PAIN_LEVEL_LABELS = {
  0: 'Aucune douleur',
  1: 'Très faible',
  2: 'Faible',
  3: 'Modérée',
  4: 'Moyenne',
  5: 'Significative',
  6: 'Importante',
  7: 'Forte',
  8: 'Très forte',
  9: 'Sévère',
  10: 'Douleur maximale',
};

/**
 * Données par défaut pour le formulaire
 * @constant
 */
const DEFAULT_FORM_DATA = {
  date: new Date().toISOString().slice(0, 16),
  bloodPressureSystolic: '',
  bloodPressureDiastolic: '',
  heartRate: '',
  temperature: '',
  weight: '',
  height: '',
  oxygenSaturation: '',
  bloodSugar: '',
  respiratoryRate: '',
  painLevel: 0,
  notes: '',
};

/**
 * Constantes de configuration UI
 * @constant
 */
const UI_CONSTANTS = {
  CHART_HEIGHT_MOBILE: 250,
  CHART_HEIGHT_DESKTOP: 350,
  ANIMATION_DELAY_MS: 100,
  MAX_RECENT_ALERTS: 5,
  SNACKBAR_DURATION: 6000,
  EXPORT_FILENAME_PREFIX: 'signes-vitaux-patient-',
  CSV_SEPARATOR: ',',
};

/**
 * Catégories de sévérité pour les alertes
 * @constant
 */
const SEVERITY_CATEGORIES = {
  ERROR: { label: 'Critique', color: '#f44336', icon: ErrorIcon },
  WARNING: { label: 'Anormal', color: '#ff9800', icon: WarningIcon },
  SUCCESS: { label: 'Normal', color: '#4caf50', icon: CheckCircleIcon },
  INFO: { label: 'Hors norme', color: '#2196f3', icon: WarningIcon },
};

// ============================================================================
// COMPOSANT PRINCIPAL
// ============================================================================

/**
 * 🎯 Composant VitalSigns - Gestion complète des paramètres vitaux
 * 
 * Responsabilités :
 * - Affichage et gestion des signes vitaux historiques
 * - Saisie avec validation médicale avancée (3 niveaux)
 * - Graphiques d'évolution avec zones de référence
 * - Détection d'anomalies et alertes critiques
 * - Export de données médicales au format CSV
 * - Optimistic updates pour une UX fluide
 * 
 * @component
 * @param {Object} props - Propriétés du composant
 * @param {string} props.patientId - Identifiant unique du patient
 * @param {Object} props.patientData - Données complètes du patient
 * @param {Function} props.onDataUpdated - Callback après modification des données
 * @param {boolean} props.canEditMedicalData - Permission d'édition des données médicales
 * @param {Object} props.api - Instance API pour les appels serveur
 * @param {Function} props.showSnackbar - Fonction externe d'affichage des notifications
 * @returns {JSX.Element} Composant de gestion des signes vitaux
 */
const VitalSigns = ({
  patientId,
  patientData,
  onDataUpdated,
  canEditMedicalData,
  api,
  showSnackbar: externalShowSnackbar,
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const isTablet = useMediaQuery(theme.breakpoints.down('md'));

  // ==========================================================================
  // STATES
  // ==========================================================================

  /** @type {Array} État des signes vitaux */
  const [vitalSigns, setVitalSigns] = useState([]);
  
  /** @type {boolean} État de chargement initial */
  const [loading, setLoading] = useState(true);
  
  /** @type {boolean} État de sauvegarde en cours */
  const [saving, setSaving] = useState(false);
  
  /** @type {Object|null} Erreur à afficher */
  const [error, setError] = useState(null);
  
  /** @type {boolean} Dialogue d'édition ouvert/fermé */
  const [openDialog, setOpenDialog] = useState(false);
  
  /** @type {Object|null} Données du relevé en cours d'édition */
  const [editingVitalSign, setEditingVitalSign] = useState(null);
  
  /** @type {Object} Dialogue de suppression */
  const [deleteDialog, setDeleteDialog] = useState({
    open: false,
    vitalSignId: null,
    vitalSignDate: '',
  });
  
  /** @type {string} Période de filtrage */
  const [timeRange, setTimeRange] = useState('30');
  
  /** @type {string} Métrique sélectionnée pour le graphique */
  const [selectedMetric, setSelectedMetric] = useState('bloodPressure');
  
  /** @type {string} Terme de recherche */
  const [searchTerm, setSearchTerm] = useState('');
  
  /** @type {boolean} Affichage du graphique */
  const [showChart, setShowChart] = useState(true);
  
  /** @type {boolean} Affichage du tableau */
  const [showTable, setShowTable] = useState(true);
  
  /** @type {boolean} Filtrage des valeurs critiques */
  const [showCriticalOnly, setShowCriticalOnly] = useState(false);
  
  /** @type {Object} Lignes de tableau dépliées */
  const [expandedRows, setExpandedRows] = useState({});
  
  /** @type {boolean} Alertes dépliées (mobile) */
  const [expandedAlerts, setExpandedAlerts] = useState(false);
  
  /** @type {Object} Données du formulaire */
  const [formData, setFormData] = useState(DEFAULT_FORM_DATA);
  
  /** @type {Object} Erreurs de validation du formulaire */
  const [formErrors, setFormErrors] = useState({});
  
  /** @type {Object} Snackbar interne */
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: '',
    severity: 'success',
  });

  // ==========================================================================
  // FONCTIONS UTILITAIRES
  // ==========================================================================

  /**
   * Affiche une notification à l'utilisateur
   * @param {string} message - Message à afficher
   * @param {'success'|'error'|'warning'|'info'} [severity='success'] - Niveau de sévérité
   */
  const showSnackbar = useCallback((message, severity = 'success') => {
    if (externalShowSnackbar) {
      externalShowSnackbar(message, severity);
    } else {
      setSnackbar({ open: true, message, severity });
    }
  }, [externalShowSnackbar]);

  /**
   * Formate une date pour l'affichage
   * @param {string} dateString - Date à formater
   * @returns {string} Date formatée
   */
  const formatDate = useCallback((dateString) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch (e) {
      console.warn('Erreur de formatage de date:', e);
      return dateString;
    }
  }, []);

  /**
   * Évalue une valeur vitale par rapport aux plages de référence
   * @param {string} metric - Métrique à évaluer
   * @param {number} value - Valeur à évaluer
   * @returns {Object|null} Résultat de l'évaluation
   */
  const evaluateVitalSignValue = useCallback((metric, value) => {
    if (value === undefined || value === null || value === '') return null;
    
    const config = VITAL_SIGNS_CONFIG[metric];
    if (!config || !config.reference) return null;
    
    let min, max, criticalMin, criticalMax, emergencyMin, emergencyMax;
    
    if (config.type === 'composite') {
      min = config.reference.systolic.min;
      max = config.reference.systolic.max;
      criticalMin = config.critical.systolic.min;
      criticalMax = config.critical.systolic.max;
      emergencyMin = config.emergency.systolic.min;
      emergencyMax = config.emergency.systolic.max;
    } else {
      min = config.reference.min;
      max = config.reference.max;
      criticalMin = config.critical.min;
      criticalMax = config.critical.max;
      emergencyMin = config.emergency.min;
      emergencyMax = config.emergency.max;
    }
    
    if (value < emergencyMin || value > emergencyMax) {
      return { 
        status: 'emergency', 
        message: 'Critique', 
        severity: 'error',
        icon: <ErrorIcon />
      };
    }
    
    if (value < criticalMin || value > criticalMax) {
      return { 
        status: 'critical', 
        message: 'Anormal', 
        severity: 'warning',
        icon: <WarningIcon />
      };
    }
    
    if (value < min || value > max) {
      return { 
        status: 'abnormal', 
        message: 'Hors norme', 
        severity: 'info',
        icon: <WarningIcon />
      };
    }
    
    return { 
      status: 'normal', 
      message: 'Normal', 
      severity: 'success',
      icon: <CheckCircleIcon />
    };
  }, []);

  /**
   * Retourne l'icône de tendance appropriée
   * @param {number} currentValue - Valeur actuelle
   * @param {number} previousValue - Valeur précédente
   * @returns {JSX.Element} Icône de tendance
   */
  const getTrendIcon = useCallback((currentValue, previousValue) => {
    if (!previousValue || currentValue === previousValue) {
      return <TrendingFlatIcon color="disabled" />;
    }
    return currentValue > previousValue ? 
      <TrendingUpIcon color="error" /> : 
      <TrendingDownIcon color="success" />;
  }, []);

  /**
   * Calcule l'IMC à partir du poids et de la taille
   * @param {number} weight - Poids en kg
   * @param {number} height - Taille en cm
   * @returns {number|null} IMC calculé
   */
  const calculateBMI = useCallback((weight, height) => {
    if (!weight || !height || weight <= 0 || height <= 0) return null;
    const heightInMeters = height / 100;
    const bmi = weight / (heightInMeters * heightInMeters);
    return parseFloat(bmi.toFixed(1));
  }, []);

  // ==========================================================================
  // CALCULS MÉMOISÉS
  // ==========================================================================

  /**
   * Filtre les signes vitaux par période
   * @type {Array}
   */
  const filteredByTime = useMemo(() => {
    if (timeRange === 'all' || !vitalSigns.length) return vitalSigns;
    
    const days = parseInt(timeRange);
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    
    return vitalSigns.filter(vs => {
      const vsDate = new Date(vs.date);
      return vsDate >= cutoffDate;
    });
  }, [vitalSigns, timeRange]);

  /**
   * Filtre les signes vitaux par terme de recherche
   * @type {Array}
   */
  const filteredBySearch = useMemo(() => {
    if (!searchTerm.trim()) return filteredByTime;
    
    const term = searchTerm.toLowerCase().trim();
    return filteredByTime.filter(vs => {
      const searchableFields = [
        vs.notes,
        vs.recordedByName,
        ...Object.values(vs).filter(val => typeof val === 'string')
      ];
      
      return searchableFields.some(field => 
        field && field.toLowerCase().includes(term)
      );
    });
  }, [filteredByTime, searchTerm]);

  /**
   * Signes vitaux filtrés (période + recherche + critiques)
   * @type {Array}
   */
  const filteredVitalSigns = useMemo(() => {
    if (!showCriticalOnly) return filteredBySearch;
    
    return filteredBySearch.filter(vs => {
      const checks = [];
      
      // Tension artérielle
      if (vs.bloodPressure?.systolic) {
        const config = VITAL_SIGNS_CONFIG.bloodPressure;
        if (vs.bloodPressure.systolic < config.critical.systolic.min || 
            vs.bloodPressure.systolic > config.critical.systolic.max ||
            vs.bloodPressure.diastolic < config.critical.diastolic.min || 
            vs.bloodPressure.diastolic > config.critical.diastolic.max) {
          checks.push(true);
        }
      }
      
      // Fréquence cardiaque
      if (vs.heartRate) {
        const config = VITAL_SIGNS_CONFIG.heartRate;
        if (vs.heartRate < config.critical.min || vs.heartRate > config.critical.max) {
          checks.push(true);
        }
      }
      
      // Température
      if (vs.temperature) {
        const config = VITAL_SIGNS_CONFIG.temperature;
        if (vs.temperature < config.critical.min || vs.temperature > config.critical.max) {
          checks.push(true);
        }
      }
      
      // Saturation O₂
      if (vs.oxygenSaturation && vs.oxygenSaturation < VITAL_SIGNS_CONFIG.oxygenSaturation.critical.min) {
        checks.push(true);
      }
      
      return checks.length > 0;
    });
  }, [filteredBySearch, showCriticalOnly]);

  /**
   * Données préparées pour le graphique
   * @type {Array}
   */
  const chartData = useMemo(() => {
    const config = VITAL_SIGNS_CONFIG[selectedMetric];
    if (!config || filteredVitalSigns.length === 0) return [];
    
    const data = filteredVitalSigns
      .filter(vs => {
        if (selectedMetric === 'bloodPressure') return vs.bloodPressure;
        if (selectedMetric === 'bmi') return vs.bmi !== undefined;
        return vs[selectedMetric] !== undefined;
      })
      .map(vs => {
        const dataPoint = {
          id: vs._id,
          date: new Date(vs.date),
          formattedDate: new Date(vs.date).toLocaleDateString('fr-FR', { 
            day: '2-digit', 
            month: 'short' 
          }),
          fullDate: formatDate(vs.date),
          isCritical: false,
        };
        
        if (selectedMetric === 'bloodPressure') {
          if (vs.bloodPressure) {
            dataPoint.systolic = vs.bloodPressure.systolic;
            dataPoint.diastolic = vs.bloodPressure.diastolic;
            dataPoint.mean = vs.bloodPressure.systolic && vs.bloodPressure.diastolic 
              ? Math.round((vs.bloodPressure.systolic + 2 * vs.bloodPressure.diastolic) / 3)
              : null;
            
            if (vs.bloodPressure.systolic > VITAL_SIGNS_CONFIG.bloodPressure.critical.systolic.max ||
                vs.bloodPressure.diastolic > VITAL_SIGNS_CONFIG.bloodPressure.critical.diastolic.max) {
              dataPoint.isCritical = true;
            }
          }
        } else if (selectedMetric === 'bmi') {
          dataPoint.value = vs.bmi;
          if (vs.bmi > VITAL_SIGNS_CONFIG.bmi.critical.max || vs.bmi < VITAL_SIGNS_CONFIG.bmi.critical.min) {
            dataPoint.isCritical = true;
          }
        } else {
          dataPoint.value = vs[selectedMetric];
          const criticalConfig = VITAL_SIGNS_CONFIG[selectedMetric]?.critical;
          if (criticalConfig && (dataPoint.value > criticalConfig.max || dataPoint.value < criticalConfig.min)) {
            dataPoint.isCritical = true;
          }
        }
        
        return dataPoint;
      })
      .sort((a, b) => a.date - b.date);
    
    return data;
  }, [filteredVitalSigns, selectedMetric, formatDate]);

  /**
   * Statistiques des derniers relevés
   * @type {Object|null}
   */
  const latestStats = useMemo(() => {
    if (vitalSigns.length === 0) return null;
    
    const latest = vitalSigns[0];
    const previous = vitalSigns.length > 1 ? vitalSigns[1] : null;
    
    const bmi = calculateBMI(latest.weight, latest.height);
    
    return {
      latest,
      previous,
      bmi,
      bloodPressureStatus: evaluateVitalSignValue('bloodPressure', latest.bloodPressure?.systolic),
      heartRateStatus: evaluateVitalSignValue('heartRate', latest.heartRate),
      temperatureStatus: evaluateVitalSignValue('temperature', latest.temperature),
      oxygenSaturationStatus: evaluateVitalSignValue('oxygenSaturation', latest.oxygenSaturation),
      bloodSugarStatus: evaluateVitalSignValue('bloodSugar', latest.bloodSugar),
      respiratoryRateStatus: evaluateVitalSignValue('respiratoryRate', latest.respiratoryRate),
    };
  }, [vitalSigns, calculateBMI, evaluateVitalSignValue]);

  /**
   * Alertes critiques détectées
   * @type {Array}
   */
  const criticalAlerts = useMemo(() => {
    if (!vitalSigns.length) return [];
    
    const alerts = [];
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    
    const recentSigns = vitalSigns.slice(0, UI_CONSTANTS.MAX_RECENT_ALERTS)
      .filter(vs => new Date(vs.date) > oneDayAgo);
    
    recentSigns.forEach(vs => {
      // Tension artérielle d'urgence
      if (vs.bloodPressure?.systolic && vs.bloodPressure?.diastolic) {
        const config = VITAL_SIGNS_CONFIG.bloodPressure;
        if (vs.bloodPressure.systolic >= config.emergency.systolic.min ||
            vs.bloodPressure.diastolic >= config.emergency.diastolic.min) {
          alerts.push({
            type: 'hypertensive_crisis',
            message: `Crise hypertensive: ${vs.bloodPressure.systolic}/${vs.bloodPressure.diastolic} mmHg`,
            severity: 'error',
            date: vs.date,
            vitalSignId: vs._id,
            metric: 'bloodPressure',
          });
        }
      }
      
      // Fréquence cardiaque d'urgence
      if (vs.heartRate) {
        const config = VITAL_SIGNS_CONFIG.heartRate;
        if (vs.heartRate >= config.emergency.max || vs.heartRate <= config.emergency.min) {
          alerts.push({
            type: 'heart_rate_emergency',
            message: `FC d'urgence: ${vs.heartRate} bpm`,
            severity: 'error',
            date: vs.date,
            vitalSignId: vs._id,
            metric: 'heartRate',
          });
        }
      }
      
      // Température d'urgence
      if (vs.temperature) {
        const config = VITAL_SIGNS_CONFIG.temperature;
        if (vs.temperature >= config.emergency.max || vs.temperature <= config.emergency.min) {
          alerts.push({
            type: 'temperature_emergency',
            message: `Température d'urgence: ${vs.temperature} °C`,
            severity: 'error',
            date: vs.date,
            vitalSignId: vs._id,
            metric: 'temperature',
          });
        }
      }
      
      // Saturation O₂ d'urgence
      if (vs.oxygenSaturation && vs.oxygenSaturation < VITAL_SIGNS_CONFIG.oxygenSaturation.emergency.min) {
        alerts.push({
          type: 'hypoxia',
          message: `Hypoxie: ${vs.oxygenSaturation}%`,
          severity: 'error',
          date: vs.date,
          vitalSignId: vs._id,
          metric: 'oxygenSaturation',
        });
      }
    });
    
    return alerts.sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [vitalSigns]);

  /**
   * IMC calculé à partir des données du formulaire
   * @type {number|null}
   */
  const currentBMI = useMemo(() => {
    return calculateBMI(
      parseFloat(formData.weight) || 0,
      parseFloat(formData.height) || 0
    );
  }, [formData.weight, formData.height, calculateBMI]);

  // ==========================================================================
  // FONCTIONS DE GESTION DES DONNÉES (CORRIGÉES POUR PERSISTANCE ET PERFORMANCE)
  // ==========================================================================

  /**
   * 🔥 CORRECTION CRITIQUE : Charge les signes vitaux depuis l'API
   * Version corrigée pour la persistance F5
   */
  const loadVitalSigns = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      console.log('🔍 Chargement signes vitaux pour patient:', patientId);
      
      // ✅ OPTION 1: Utiliser les données fournies en props
      // CORRECTION: Gérer les deux structures possibles
      let vitalSignsFromProps = [];

      // Debug: Vérifier la structure des données
      console.log('🔍 Structure patientData:', {
        hasVitalSigns: !!patientData?.vitalSigns,
        hasPatientVitalSigns: !!patientData?.patient?.vitalSigns,
        vitalSignsCount: patientData?.vitalSigns?.length || patientData?.patient?.vitalSigns?.length || 0,
        keys: Object.keys(patientData || {})
      });

      if (patientData?.vitalSigns) {
        // Structure 1: patientData.vitalSigns (venant de DoctorDashboard)
        vitalSignsFromProps = patientData.vitalSigns;
      } else if (patientData?.patient?.vitalSigns) {
        // Structure 2: patientData.patient.vitalSigns (venant d'autres sources)
        vitalSignsFromProps = patientData.patient.vitalSigns;
      }

      if (vitalSignsFromProps && vitalSignsFromProps.length > 0) {
        console.log('📦 Utilisation des données props:', vitalSignsFromProps.length, 'relevés');
        const signs = Array.isArray(vitalSignsFromProps) ? vitalSignsFromProps : [];
        
        // Trier par date décroissante (le plus récent en premier)
        const sortedSigns = [...signs]
          .map(vs => ({
            ...vs,
            date: new Date(vs.date).toISOString(),
            createdAt: vs.createdAt || vs.date,
          }))
          .sort((a, b) => new Date(b.date) - new Date(a.date));
        
        setVitalSigns(sortedSigns);
        setLoading(false);
        return;
      }
      
      // ✅ OPTION 2: Chargement direct pour F5 (Route optimisée)
      if (patientId) {
        console.log('🔄 Fallback F5: Chargement via API');
        
        try {
          // Essayer d'abord la route dédiée pour le refresh
          const response = await api.get(`/patients/${patientId}/full-vitals`);
          console.log('✅ Réponse API full-vitals:', response);
          
          // Extraire selon le format backend
          let vitalSignsData = [];
          if (response.data?.patient?.vitalSigns) {
            vitalSignsData = response.data.patient.vitalSigns;
          } else if (Array.isArray(response.data)) {
            vitalSignsData = response.data;
          } else if (response.data?.data?.patient?.vitalSigns) {
            vitalSignsData = response.data.data.patient.vitalSigns;
          }
          
          console.log('📊 Données extraites:', vitalSignsData.length, 'relevés');
          
          // S'assurer que les dates sont bien formatées
          const sortedSigns = [...vitalSignsData]
            .map(vs => ({
              ...vs,
              date: new Date(vs.date).toISOString(),
              createdAt: vs.createdAt || vs.date,
              updatedAt: vs.updatedAt || vs.date,
            }))
            .sort((a, b) => new Date(b.date) - new Date(a.date));
          
          setVitalSigns(sortedSigns);
          console.log('🎉 Données chargées avec succès:', sortedSigns.length, 'relevés');
          
        } catch (apiError) {
          console.warn('Route /full-vitals non disponible, tentative alternative');
          
          // Fallback: Essayer la route standard
          try {
            const fallbackResponse = await api.get(`/patients/${patientId}/vital-signs`);
            console.log('🔄 Fallback réussi:', fallbackResponse);
            
            let fallbackData = [];
            if (fallbackResponse.data?.patient?.vitalSigns) {
              fallbackData = fallbackResponse.data.patient.vitalSigns;
            } else if (Array.isArray(fallbackResponse.data)) {
              fallbackData = fallbackResponse.data;
            }
            
            const sortedSigns = [...fallbackData]
              .map(vs => ({
                ...vs,
                date: new Date(vs.date).toISOString(),
                createdAt: vs.createdAt || vs.date,
              }))
              .sort((a, b) => new Date(b.date) - new Date(a.date));
            
            setVitalSigns(sortedSigns);
            console.log('✅ Données fallback chargées:', sortedSigns.length, 'relevés');
            
          } catch (fallbackError) {
            console.error('❌ Toutes les tentatives de chargement ont échoué');
            throw fallbackError;
          }
        }
      }
      
    } catch (err) {
      console.error('❌ Erreur chargement signes vitaux:', err);
      setError({
        message: 'Impossible de charger les signes vitaux',
        details: err.message || err.toString(),
        code: err.code || 'LOAD_ERROR'
      });
      showSnackbar('Erreur lors du chargement des données', 'error');
      
      // Initialiser avec tableau vide pour éviter les erreurs d'affichage
      setVitalSigns([]);
    } finally {
      setLoading(false);
    }
  }, [patientData, patientId, showSnackbar, api]);

  /**
   * Valide les données du formulaire
   * @returns {Object} Erreurs de validation
   */
  const validateForm = useCallback(() => {
    const errors = {};
    
    Object.entries(VALIDATION_RULES).forEach(([field, rule]) => {
      const value = formData[field];
      
      if (rule.required && (!value || value.toString().trim() === '')) {
        errors[field] = rule.message;
        return;
      }
      
      if (value && value.toString().trim() !== '') {
        const numValue = parseFloat(value);
        if (!isNaN(numValue)) {
          if (numValue < rule.min || numValue > rule.max) {
            errors[field] = rule.message;
          }
          
          if (rule.validate) {
            const customError = rule.validate(value, formData);
            if (customError) {
              errors[field] = customError;
            }
          }
        }
      }
    });
    
    return errors;
  }, [formData]);

  // ==========================================================================
  // GESTION DU FORMULAIRE
  // ==========================================================================

  /**
   * Ouvre le dialogue d'ajout/modification
   * @param {Object|null} vitalSign - Données du relevé à modifier (null pour création)
   */
  const handleOpenDialog = useCallback((vitalSign = null) => {
    if (!canEditMedicalData) {
      showSnackbar('Vous n\'avez pas la permission de modifier les signes vitaux', 'error');
      return;
    }
    
    if (vitalSign) {
      setEditingVitalSign(vitalSign);
      setFormData({
        date: new Date(vitalSign.date).toISOString().slice(0, 16),
        bloodPressureSystolic: vitalSign.bloodPressure?.systolic || '',
        bloodPressureDiastolic: vitalSign.bloodPressure?.diastolic || '',
        heartRate: vitalSign.heartRate || '',
        temperature: vitalSign.temperature || '',
        weight: vitalSign.weight || '',
        height: vitalSign.height || '',
        oxygenSaturation: vitalSign.oxygenSaturation || '',
        bloodSugar: vitalSign.bloodSugar || '',
        respiratoryRate: vitalSign.respiratoryRate || '',
        painLevel: vitalSign.painLevel || 0,
        notes: vitalSign.notes || '',
      });
    } else {
      setEditingVitalSign(null);
      setFormData(DEFAULT_FORM_DATA);
    }
    
    setFormErrors({});
    setOpenDialog(true);
  }, [canEditMedicalData, showSnackbar]);

  /**
   * Ferme le dialogue d'édition
   */
  const handleCloseDialog = useCallback(() => {
    if (saving) return;
    setOpenDialog(false);
    setEditingVitalSign(null);
    setFormErrors({});
  }, [saving]);

  /**
   * Gère les changements dans les champs du formulaire
   * @param {Object} e - Événement de changement
   */
  const handleInputChange = useCallback((e) => {
    const { name, value } = e.target;
    
    const numericFields = [
      'bloodPressureSystolic', 'bloodPressureDiastolic', 
      'heartRate', 'temperature', 'weight', 'height',
      'oxygenSaturation', 'bloodSugar', 'respiratoryRate'
    ];
    
    if (numericFields.includes(name)) {
      if (value === '' || /^[0-9]*\.?[0-9]*$/.test(value)) {
        setFormData(prev => ({
          ...prev,
          [name]: value
        }));
      }
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }));
    }
    
    if (formErrors[name]) {
      setFormErrors(prev => ({ ...prev, [name]: undefined }));
    }
  }, [formErrors]);

  /**
   * Gère le changement du niveau de douleur
   * @param {Object} event - Événement de changement
   * @param {number} newValue - Nouvelle valeur du slider
   */
  const handlePainLevelChange = useCallback((event, newValue) => {
    setFormData(prev => ({
      ...prev,
      painLevel: newValue
    }));
  }, []);

  // ==========================================================================
  // SAUVEGARDE ET SUPPRESSION (CORRIGÉ POUR PERFORMANCE ET PERSISTANCE)
  // ==========================================================================

  /**
   * 🔥 CORRECTION CRITIQUE : Sauvegarde un relevé de signes vitaux
   * Version corrigée pour extraire correctement response.data
   */
  const handleSaveVitalSign = useCallback(async () => {
    const errors = validateForm();
    
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      showSnackbar('Veuillez corriger les erreurs dans le formulaire', 'error');
      return;
    }
    
    setSaving(true);
    
    try {
      const vitalSignData = {
        date: formData.date,
        bloodPressure: (formData.bloodPressureSystolic || formData.bloodPressureDiastolic)
          ? {
              systolic: formData.bloodPressureSystolic ? parseFloat(formData.bloodPressureSystolic) : null,
              diastolic: formData.bloodPressureDiastolic ? parseFloat(formData.bloodPressureDiastolic) : null,
            }
          : null,
        heartRate: formData.heartRate ? parseFloat(formData.heartRate) : undefined,
        temperature: formData.temperature ? parseFloat(formData.temperature) : undefined,
        weight: formData.weight ? parseFloat(formData.weight) : undefined,
        height: formData.height ? parseFloat(formData.height) : undefined,
        oxygenSaturation: formData.oxygenSaturation ? parseFloat(formData.oxygenSaturation) : undefined,
        bloodSugar: formData.bloodSugar ? parseFloat(formData.bloodSugar) : undefined,
        respiratoryRate: formData.respiratoryRate ? parseFloat(formData.respiratoryRate) : undefined,
        painLevel: formData.painLevel || 0,
        notes: formData.notes?.trim() || '',
        recordedBy: patientData?.user?.id || 'current-user',
        recordedByName: patientData?.user?.name || 'Utilisateur',
      };
      
      // Calculer BMI côté client pour l'UI immédiate
      const bmi = calculateBMI(vitalSignData.weight, vitalSignData.height);
      if (bmi) {
        vitalSignData.bmi = bmi;
      }
      
      let response;
      let updatedVitalSigns;
      
      if (editingVitalSign) {
        console.log('✏️ Modification relevé:', editingVitalSign._id);
        
        // Sauvegarde de l'état précédent pour rollback
        const previousVitalSigns = [...vitalSigns];
        
        // Optimistic update
        const optimisticUpdated = {
          ...editingVitalSign,
          ...vitalSignData,
          updatedAt: new Date().toISOString(),
        };
        
        updatedVitalSigns = vitalSigns.map(vs => 
          vs._id === editingVitalSign._id ? optimisticUpdated : vs
        );
        setVitalSigns(updatedVitalSigns);
        
        // Appel API
        response = await api.put(`/patients/${patientId}/vital-signs/${editingVitalSign._id}`, vitalSignData);
        
        // ⚠️ Vérifier le succès côté serveur
        if (!response.data || !response.data.success) {
          // ❌ Échec : ROLLBACK
          setVitalSigns(previousVitalSigns);
          console.error('❌ Réponse serveur invalide:', response.data);
          throw new Error(response.data?.message || 'La modification a échoué côté serveur');
        }
        
        // ✅ Succès confirmé
        showSnackbar('Relevé modifié avec succès', 'success');
      } else {
        console.log('➕ Création nouveau relevé');
        
        // Sauvegarde de l'état précédent pour rollback
        const previousVitalSigns = [...vitalSigns];
        
        // Optimistic update
        const tempId = `temp_${Date.now()}`;
        const newVitalSign = {
          _id: tempId,
          ...vitalSignData,
          patientId,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        
        updatedVitalSigns = [newVitalSign, ...vitalSigns];
        setVitalSigns(updatedVitalSigns);
        
        // Appel API
        response = await api.post(`/patients/${patientId}/vital-signs`, vitalSignData);
        
        // ⚠️ Vérifier le succès côté serveur
        if (!response.data || !response.data.success || !response.data.data) {
          // ❌ Échec : ROLLBACK
          setVitalSigns(previousVitalSigns);
          console.error('❌ Réponse serveur invalide:', response.data);
          throw new Error(response.data?.message || 'La création a échoué côté serveur');
        }
        
        // ✅ Succès : Remplacer l'ID temporaire par le vrai ID du serveur
        const createdData = response.data.data;
        updatedVitalSigns = updatedVitalSigns.map(vs => 
          vs._id === tempId ? createdData : vs
        );
        setVitalSigns(updatedVitalSigns);
        
        showSnackbar('Relevé ajouté avec succès', 'success');
      }
      
      handleCloseDialog();
      
      if (onDataUpdated) {
        onDataUpdated(updatedVitalSigns);
      }
      
    } catch (err) {
      console.error('❌ Erreur sauvegarde:', err);
      
      // Recharger depuis le serveur pour être sûr
      loadVitalSigns();
      
      const errorMessage = err.response?.data?.message || 
                          err.data?.message ||
                          err.message || 
                          'Erreur lors de la sauvegarde';
      
      setError({ message: errorMessage, details: err.toString() });
      showSnackbar(errorMessage, 'error');
    } finally {
      setSaving(false);
    }
  }, [
    formData, 
    editingVitalSign, 
    validateForm, 
    calculateBMI, 
    patientData, 
    patientId, 
    onDataUpdated, 
    handleCloseDialog, 
    loadVitalSigns, 
    showSnackbar,
    vitalSigns,
    api
  ]);

  /**
   * Ouvre le dialogue de confirmation de suppression
   * @param {string} vitalSignId - ID du relevé à supprimer
   * @param {string} vitalSignDate - Date du relevé
   */
  const handleDeleteClick = useCallback((vitalSignId, vitalSignDate) => {
    if (!canEditMedicalData) {
      showSnackbar('Vous n\'avez pas la permission de supprimer les signes vitaux', 'error');
      return;
    }
    
    setDeleteDialog({
      open: true,
      vitalSignId,
      vitalSignDate: formatDate(vitalSignDate),
    });
  }, [canEditMedicalData, showSnackbar, formatDate]);

  /**
   * 🔥 CORRECTION CRITIQUE : Confirme et exécute la suppression d'un relevé
   * Version corrigée pour la performance avec Optimistic UI + Rollback
   */
  const handleConfirmDelete = useCallback(async () => {
    setSaving(true);
    
    try {
      const vitalSignId = deleteDialog.vitalSignId;
      
      // 1. OPTIMISTIC UPDATE avec sauvegarde de l'état précédent
      const previousVitalSigns = [...vitalSigns];
      const updatedVitalSigns = vitalSigns.filter(vs => vs._id !== vitalSignId);
      setVitalSigns(updatedVitalSigns);
      
      // 2. Fermer le dialogue optimistiquement
      setDeleteDialog({ open: false, vitalSignId: null, vitalSignDate: '' });
      
      // 3. APPEL API avec vérification
      const response = await api.delete(`/patients/${patientId}/vital-signs/${vitalSignId}`);
      
      // ⚠️ CORRECTION CRITIQUE : Vérifier le succès
      if (!response.data?.success) { // response.data contient la réponse du serveur
        // ❌ Échec côté serveur : ROLLBACK
        setVitalSigns(previousVitalSigns); // Restaurer l'état précédent
        throw new Error('La suppression a échoué côté serveur');
      }
      
      // ✅ Succès confirmé
      showSnackbar('Relevé supprimé avec succès', 'success');
      
      if (onDataUpdated) {
        onDataUpdated(updatedVitalSigns);
      }
      
    } catch (err) {
      console.error('❌ Erreur suppression:', err);
      
      // Recharger depuis le serveur pour être sûr
      loadVitalSigns();
      
      // Message utilisateur adapté
      const errorMessage = err.response?.data?.message || 
                          err.message || 
                          'Erreur lors de la suppression';
      
      showSnackbar(errorMessage, 'error');
    } finally {
      setSaving(false);
    }
  }, [deleteDialog, vitalSigns, patientId, onDataUpdated, loadVitalSigns, showSnackbar, api]);

  /**
   * Exporte les données au format CSV
   */
  const handleExportCSV = useCallback(() => {
    if (filteredVitalSigns.length === 0) {
      showSnackbar('Aucune donnée à exporter', 'warning');
      return;
    }
    
    try {
      const headers = [
        'Date',
        'Heure',
        'Tension systolique (mmHg)',
        'Tension diastolique (mmHg)',
        'Fréquence cardiaque (bpm)',
        'Température (°C)',
        'Poids (kg)',
        'Taille (cm)',
        'IMC (kg/m²)',
        'Saturation O₂ (%)',
        'Glycémie (g/L)',
        'Fréquence respiratoire (/min)',
        'Niveau de douleur (0-10)',
        'Notes',
        'Enregistré par',
        'Date d\'enregistrement',
      ];
      
      const csvData = filteredVitalSigns.map(vs => {
        const date = new Date(vs.date);
        return [
          date.toLocaleDateString('fr-FR'),
          date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
          vs.bloodPressure?.systolic || '',
          vs.bloodPressure?.diastolic || '',
          vs.heartRate || '',
          vs.temperature || '',
          vs.weight || '',
          vs.height || '',
          vs.bmi || '',
          vs.oxygenSaturation || '',
          vs.bloodSugar || '',
          vs.respiratoryRate || '',
          vs.painLevel || '',
          `"${(vs.notes || '').replace(/"/g, '""')}"`,
          vs.recordedByName || '',
          new Date(vs.createdAt || vs.date).toLocaleDateString('fr-FR'),
        ];
      });
      
      const csvContent = [
        headers.join(UI_CONSTANTS.CSV_SEPARATOR),
        ...csvData.map(row => row.join(UI_CONSTANTS.CSV_SEPARATOR))
      ].join('\n');
      
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      
      link.setAttribute('href', url);
      link.setAttribute('download', `${UI_CONSTANTS.EXPORT_FILENAME_PREFIX}${patientId}-${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      showSnackbar(`Export CSV réussi (${filteredVitalSigns.length} relevés)`, 'success');
    } catch (err) {
      console.error('Erreur lors de l\'export CSV:', err);
      showSnackbar('Erreur lors de l\'export', 'error');
    }
  }, [filteredVitalSigns, patientId, showSnackbar]);

  /**
   * Bascule l'expansion d'une ligne du tableau
   * @param {string} id - ID de la ligne
   */
  const toggleRowExpand = useCallback((id) => {
    setExpandedRows(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  }, []);

  // ==========================================================================
  // EFFETS
  // ==========================================================================

  useEffect(() => {
    loadVitalSigns();
  }, [loadVitalSigns]);

  // ==========================================================================
  // RENDER
  // ==========================================================================

  if (loading && vitalSigns.length === 0) {
    return (
      <Fade in={loading}>
        <Box sx={{ 
          display: 'flex', 
          flexDirection: 'column',
          justifyContent: 'center', 
          alignItems: 'center', 
          height: 400,
          gap: 2
        }}>
          <CircularProgress size={60} thickness={4} />
          <Typography variant="body1" color="text.secondary">
            Chargement des signes vitaux...
          </Typography>
        </Box>
      </Fade>
    );
  }

  return (
    <Box sx={{ position: 'relative' }}>
      {/* Snackbar interne */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={UI_CONSTANTS.SNACKBAR_DURATION}
        onClose={() => setSnackbar(prev => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        TransitionComponent={Fade}
      >
        <Alert 
          severity={snackbar.severity} 
          onClose={() => setSnackbar(prev => ({ ...prev, open: false }))}
          elevation={6}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>

      {/* Loading overlay pour actions */}
      {saving && (
        <LinearProgress 
          sx={{ 
            position: 'fixed', 
            top: 0, 
            left: 0, 
            right: 0,
            zIndex: theme.zIndex.modal + 1,
            height: 3
          }} 
        />
      )}

      {/* En-tête avec actions */}
      <Box sx={{ 
        display: 'flex', 
        flexDirection: isMobile ? 'column' : 'row',
        justifyContent: 'space-between', 
        alignItems: isMobile ? 'stretch' : 'center', 
        mb: 3,
        gap: 2 
      }}>
        <Box>
          <Typography variant="h5" component="h2" gutterBottom={isMobile}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <MonitorHeartIcon color="primary" />
              Signes Vitaux
            </Box>
          </Typography>
          
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            {vitalSigns.length} relevé{vitalSigns.length !== 1 ? 's' : ''} • 
            Dernière mise à jour: {latestStats ? formatDate(latestStats.latest.date) : '—'}
          </Typography>
          
          {criticalAlerts.length > 0 && (
            <Collapse in={!isMobile || expandedAlerts}>
              <Alert 
                severity="error" 
                icon={<ErrorIcon />}
                sx={{ 
                  mt: 1, 
                  maxWidth: 600,
                  backgroundColor: alpha('#f44336', 0.1)
                }}
                action={
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Button 
                      color="inherit" 
                      size="small" 
                      onClick={() => setShowCriticalOnly(!showCriticalOnly)}
                      sx={{ fontWeight: 'bold' }}
                    >
                      {showCriticalOnly ? 'Tout voir' : 'Filtrer'}
                    </Button>
                    {isMobile && (
                      <IconButton
                        size="small"
                        onClick={() => setExpandedAlerts(!expandedAlerts)}
                      >
                        {expandedAlerts ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                      </IconButton>
                    )}
                  </Box>
                }
              >
                <AlertTitle>
                  {criticalAlerts.length} alerte(s) critique(s) détectée(s)
                </AlertTitle>
                {expandedAlerts && (
                  <Box sx={{ mt: 1 }}>
                    {criticalAlerts.slice(0, 3).map((alert, index) => (
                      <Box 
                        key={index} 
                        sx={{ 
                          display: 'flex', 
                          alignItems: 'center', 
                          gap: 1,
                          mb: 0.5,
                          p: 1,
                          backgroundColor: alpha('#000', 0.03),
                          borderRadius: 1
                        }}
                      >
                        <ErrorIcon fontSize="small" />
                        <Typography variant="caption">
                          {alert.message} ({formatDate(alert.date)})
                        </Typography>
                      </Box>
                    ))}
                    {criticalAlerts.length > 3 && (
                      <Typography variant="caption" color="text.secondary">
                        + {criticalAlerts.length - 3} autre(s) alerte(s)
                      </Typography>
                    )}
                  </Box>
                )}
              </Alert>
            </Collapse>
          )}
        </Box>
        
        <Box sx={{ 
          display: 'flex', 
          flexWrap: 'wrap',
          gap: 2, 
          alignItems: 'center',
          justifyContent: isMobile ? 'center' : 'flex-end'
        }}>
          {/* Filtres */}
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <FormControl size="small" sx={{ minWidth: 140 }}>
              <InputLabel>Période</InputLabel>
              <Select
                value={timeRange}
                label="Période"
                onChange={(e) => setTimeRange(e.target.value)}
                sx={{ 
                  '& .MuiSelect-select': {
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1
                  }
                }}
              >
                {TIME_RANGES.map((range) => (
                  <MenuItem key={range.value} value={range.value}>
                    <Box sx={{ 
                      width: 8, 
                      height: 8, 
                      borderRadius: '50%',
                      backgroundColor: range.color,
                      mr: 1 
                    }} />
                    {range.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            
            <FormControl size="small" sx={{ minWidth: 160 }}>
              <InputLabel>Graphique</InputLabel>
              <Select
                value={selectedMetric}
                label="Graphique"
                onChange={(e) => setSelectedMetric(e.target.value)}
              >
                {METRIC_OPTIONS.map((metric) => {
                  const Icon = metric.icon;
                  return (
                    <MenuItem key={metric.value} value={metric.value}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Icon fontSize="small" />
                        {metric.label}
                      </Box>
                    </MenuItem>
                  );
                })}
              </Select>
            </FormControl>
            
            {criticalAlerts.length > 0 && (
              <Button
                variant={showCriticalOnly ? "contained" : "outlined"}
                color="error"
                size="small"
                startIcon={<WarningIcon />}
                onClick={() => setShowCriticalOnly(!showCriticalOnly)}
              >
                {showCriticalOnly ? 'Tout voir' : 'Critiques'}
              </Button>
            )}
          </Box>
          
          {/* Actions */}
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Tooltip title="Exporter CSV">
              <IconButton 
                onClick={handleExportCSV} 
                disabled={filteredVitalSigns.length === 0}
                color="primary"
              >
                <DownloadIcon />
              </IconButton>
            </Tooltip>
            
            <Tooltip title="Actualiser">
              <IconButton onClick={loadVitalSigns} color="primary">
                <RefreshIcon />
              </IconButton>
            </Tooltip>
            
            {canEditMedicalData && (
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => handleOpenDialog()}
                size={isMobile ? "small" : "medium"}
                sx={{ 
                  minWidth: isMobile ? 'auto' : 140,
                  boxShadow: 2
                }}
              >
                {isMobile ? 'Ajouter' : 'Nouveau relevé'}
              </Button>
            )}
          </Box>
        </Box>
      </Box>

      {/* Message d'erreur */}
      {error && (
        <Fade in={!!error}>
          <Alert 
            severity="error" 
            sx={{ mb: 2 }} 
            onClose={() => setError(null)}
            action={
              <Button 
                color="inherit" 
                size="small" 
                onClick={loadVitalSigns}
                startIcon={<RefreshIcon />}
              >
                Réessayer
              </Button>
            }
          >
            <AlertTitle>Erreur</AlertTitle>
            {error.message || error}
            {error.details && (
              <Typography variant="caption" display="block" sx={{ mt: 1 }}>
                Détails: {error.details}
              </Typography>
            )}
          </Alert>
        </Fade>
      )}

      {/* Cartes des derniers relevés */}
      {latestStats && (
        <Fade in={!loading}>
          <Grid container spacing={2} sx={{ mb: 3 }}>
            {[
              { 
                label: 'Tension artérielle', 
                value: latestStats.latest.bloodPressure 
                  ? `${latestStats.latest.bloodPressure.systolic}/${latestStats.latest.bloodPressure.diastolic}`
                  : '—',
                unit: 'mmHg',
                trend: getTrendIcon(
                  latestStats.latest.bloodPressure?.systolic, 
                  latestStats.previous?.bloodPressure?.systolic
                ),
                status: latestStats.bloodPressureStatus,
                color: VITAL_SIGNS_CONFIG.bloodPressure.color.systolic,
                icon: MonitorHeartIcon,
              },
              { 
                label: 'Fréquence cardiaque', 
                value: latestStats.latest.heartRate || '—',
                unit: 'bpm',
                trend: getTrendIcon(latestStats.latest.heartRate, latestStats.previous?.heartRate),
                status: latestStats.heartRateStatus,
                color: VITAL_SIGNS_CONFIG.heartRate.color,
                icon: FavoriteIcon,
              },
              { 
                label: 'Température', 
                value: latestStats.latest.temperature || '—',
                unit: '°C',
                trend: getTrendIcon(latestStats.latest.temperature, latestStats.previous?.temperature),
                status: latestStats.temperatureStatus,
                color: VITAL_SIGNS_CONFIG.temperature.color,
                icon: DeviceThermostatIcon,
              },
              { 
                label: 'IMC', 
                value: latestStats.bmi || '—',
                unit: 'kg/m²',
                trend: latestStats.latest.weight && latestStats.previous?.weight ? 
                  getTrendIcon(latestStats.latest.weight, latestStats.previous.weight) : null,
                status: latestStats.bmi ? evaluateVitalSignValue('bmi', latestStats.bmi) : null,
                color: VITAL_SIGNS_CONFIG.bmi.color,
                icon: HeightIcon,
                subtitle: latestStats.latest.weight && latestStats.latest.height 
                  ? `${latestStats.latest.weight}kg / ${latestStats.latest.height}cm`
                  : null,
              },
            ].map((card, index) => {
              const Icon = card.icon;
              return (
                <Grid item xs={12} sm={6} md={3} key={index}>
                  <Zoom in={!loading} style={{ transitionDelay: `${index * UI_CONSTANTS.ANIMATION_DELAY_MS}ms` }}>
                    <Card 
                      variant="outlined"
                      sx={{ 
                        height: '100%',
                        borderLeft: 4,
                        borderLeftColor: card.status?.severity === 'error' ? 'error.main' :
                                        card.status?.severity === 'warning' ? 'warning.main' :
                                        card.status?.severity === 'info' ? 'info.main' :
                                        'success.main',
                        transition: 'transform 0.2s, box-shadow 0.2s',
                        '&:hover': {
                          transform: 'translateY(-2px)',
                          boxShadow: 3
                        }
                      }}
                    >
                      <CardContent>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Icon fontSize="small" sx={{ color: 'text.secondary' }} />
                            <Typography color="text.secondary" variant="body2">
                              {card.label}
                            </Typography>
                          </Box>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            {card.trend}
                            {card.status && (
                              <Tooltip title={card.status.message}>
                                <Box sx={{ 
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  width: 20,
                                  height: 20,
                                }}>
                                  {React.cloneElement(card.status.icon, { 
                                    fontSize: 'small',
                                    color: card.status.severity
                                  })}
                                </Box>
                              </Tooltip>
                            )}
                          </Box>
                        </Box>
                        
                        <Typography variant="h5" sx={{ fontWeight: 600, mb: 0.5 }}>
                          {card.value} 
                          {card.value !== '—' && (
                            <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 0.5 }}>
                              {card.unit}
                            </Typography>
                          )}
                        </Typography>
                        
                        {card.subtitle && (
                          <Typography variant="caption" color="text.secondary" display="block">
                            {card.subtitle}
                          </Typography>
                        )}
                        
                        {card.status && (
                          <Chip 
                            label={card.status.message}
                            size="small"
                            color={card.status.severity}
                            icon={card.status.icon}
                            sx={{ 
                              mt: 1,
                              height: 24,
                              '& .MuiChip-icon': { fontSize: 16 }
                            }}
                          />
                        )}
                      </CardContent>
                    </Card>
                  </Zoom>
                </Grid>
              );
            })}
          </Grid>
        </Fade>
      )}

      {/* Graphique d'évolution */}
      {showChart && chartData.length > 0 && (
        <Fade in={showChart}>
          <Paper 
            elevation={1} 
            sx={{ 
              p: { xs: 1, sm: 2 }, 
              mb: 3, 
              height: isMobile ? UI_CONSTANTS.CHART_HEIGHT_MOBILE : UI_CONSTANTS.CHART_HEIGHT_DESKTOP,
              position: 'relative',
              overflow: 'hidden'
            }}
          >
            {saving && (
              <LinearProgress 
                sx={{ 
                  position: 'absolute', 
                  top: 0, 
                  left: 0, 
                  right: 0,
                  zIndex: 1
                }} 
              />
            )}
            
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <BarChartIcon color="primary" />
                Évolution: {VITAL_SIGNS_CONFIG[selectedMetric]?.label || selectedMetric}
              </Typography>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Tooltip title="Masquer le graphique">
                  <IconButton 
                    size="small" 
                    onClick={() => setShowChart(false)}
                    color="primary"
                  >
                    <VisibilityOffIcon />
                  </IconButton>
                </Tooltip>
              </Box>
            </Box>
            
            <ResponsiveContainer width="100%" height="80%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis 
                  dataKey="formattedDate" 
                  tick={{ fontSize: isMobile ? 10 : 12 }}
                  interval={isMobile ? Math.ceil(chartData.length / 5) : 0}
                />
                <YAxis 
                  tick={{ fontSize: isMobile ? 10 : 12 }}
                  label={{ 
                    value: VITAL_SIGNS_CONFIG[selectedMetric]?.unit || '', 
                    angle: -90, 
                    position: 'insideLeft',
                    style: { fontSize: isMobile ? 10 : 12 }
                  }}
                />
                <ChartTooltip 
                  formatter={(value, name) => {
                    if (selectedMetric === 'bloodPressure') {
                      const label = name === 'systolic' ? 'Systolique' : 
                                   name === 'diastolic' ? 'Diastolique' : 'Moyenne';
                      return [`${value} mmHg`, label];
                    }
                    return [`${value} ${VITAL_SIGNS_CONFIG[selectedMetric]?.unit || ''}`, name];
                  }}
                  labelFormatter={(label, items) => {
                    if (items?.[0]?.payload?.fullDate) {
                      return items[0].payload.fullDate;
                    }
                    return label;
                  }}
                  contentStyle={{ 
                    backgroundColor: 'rgba(255, 255, 255, 0.95)',
                    border: '1px solid #ccc',
                    borderRadius: 8,
                    fontSize: isMobile ? 11 : 12,
                    padding: '12px',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                  }}
                />
                <Legend 
                  wrapperStyle={{ 
                    paddingTop: 10,
                    fontSize: isMobile ? 11 : 12
                  }}
                />
                
                {/* Zone normale */}
                {VITAL_SIGNS_CONFIG[selectedMetric]?.reference && (
                  <ReferenceArea 
                    y1={VITAL_SIGNS_CONFIG[selectedMetric].reference.min || 
                        VITAL_SIGNS_CONFIG[selectedMetric].reference.systolic?.min} 
                    y2={VITAL_SIGNS_CONFIG[selectedMetric].reference.max || 
                        VITAL_SIGNS_CONFIG[selectedMetric].reference.systolic?.max} 
                    fill="rgba(76, 175, 80, 0.1)"
                    stroke="rgba(76, 175, 80, 0.3)"
                    strokeWidth={1}
                    label="Normal"
                  />
                )}
                
                {/* Zone critique */}
                {VITAL_SIGNS_CONFIG[selectedMetric]?.critical && (
                  <ReferenceArea 
                    y1={VITAL_SIGNS_CONFIG[selectedMetric].critical.min || 
                        VITAL_SIGNS_CONFIG[selectedMetric].critical.systolic?.min} 
                    y2={VITAL_SIGNS_CONFIG[selectedMetric].critical.max || 
                        VITAL_SIGNS_CONFIG[selectedMetric].critical.systolic?.max} 
                    fill="rgba(255, 152, 0, 0.05)"
                    stroke="rgba(255, 152, 0, 0.2)"
                    strokeWidth={1}
                    strokeDasharray="3 3"
                  />
                )}
                
                {/* Données */}
                {selectedMetric === 'bloodPressure' ? (
                  <>
                    <Line 
                      type="monotone" 
                      dataKey="systolic" 
                      stroke={VITAL_SIGNS_CONFIG.bloodPressure.color.systolic} 
                      name="Systolique" 
                      strokeWidth={2}
                      dot={{ r: 4 }}
                      activeDot={{ 
                        r: 6, 
                        strokeWidth: 2,
                        stroke: '#fff',
                        fill: VITAL_SIGNS_CONFIG.bloodPressure.color.systolic 
                      }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="diastolic" 
                      stroke={VITAL_SIGNS_CONFIG.bloodPressure.color.diastolic} 
                      name="Diastolique"
                      strokeWidth={2}
                      dot={{ r: 4 }}
                      activeDot={{ 
                        r: 6, 
                        strokeWidth: 2,
                        stroke: '#fff',
                        fill: VITAL_SIGNS_CONFIG.bloodPressure.color.diastolic 
                      }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="mean" 
                      stroke={VITAL_SIGNS_CONFIG.bloodPressure.color.mean} 
                      name="Moyenne"
                      strokeWidth={1}
                      strokeDasharray="5 5"
                      dot={false}
                    />
                  </>
                ) : (
                  <Line 
                    type="monotone" 
                    dataKey="value" 
                    stroke={VITAL_SIGNS_CONFIG[selectedMetric]?.chartColor || '#8884d8'}
                    name={VITAL_SIGNS_CONFIG[selectedMetric]?.label || selectedMetric}
                    strokeWidth={2}
                    dot={{ 
                      r: 4,
                      strokeWidth: 2,
                      stroke: '#fff',
                      fill: VITAL_SIGNS_CONFIG[selectedMetric]?.chartColor || '#8884d8'
                    }}
                    activeDot={{ 
                      r: 6, 
                      strokeWidth: 2,
                      stroke: '#fff'
                    }}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </Paper>
        </Fade>
      )}
      
      {!showChart && chartData.length > 0 && (
        <Box sx={{ mb: 2, textAlign: 'center' }}>
          <Button 
            startIcon={<VisibilityIcon />}
            onClick={() => setShowChart(true)}
            variant="outlined"
            size="small"
            sx={{ borderRadius: 2 }}
          >
            Afficher le graphique
          </Button>
        </Box>
      )}

      {/* Barre de recherche et contrôles */}
      <Box sx={{ mb: 2, display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField
          placeholder="Rechercher dans les notes..."
          variant="outlined"
          size="small"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon color="action" />
              </InputAdornment>
            ),
            sx: { borderRadius: 2 }
          }}
          sx={{ 
            flexGrow: 1, 
            minWidth: 200,
            '& .MuiOutlinedInput-root': {
              borderRadius: 2
            }
          }}
        />
        
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            variant={showTable ? "contained" : "outlined"}
            size="small"
            startIcon={<TableChartIcon />}
            onClick={() => setShowTable(!showTable)}
            sx={{ borderRadius: 2 }}
          >
            Tableau
          </Button>
          
          <Button
            variant={showChart ? "contained" : "outlined"}
            size="small"
            startIcon={<BarChartIcon />}
            onClick={() => setShowChart(!showChart)}
            disabled={chartData.length === 0}
            sx={{ borderRadius: 2 }}
          >
            Graphique
          </Button>
        </Box>
      </Box>

      {/* Tableau des relevés */}
      {showTable && (
        <Fade in={showTable}>
          <TableContainer 
            component={Paper} 
            variant="outlined" 
            sx={{ 
              mb: 3,
              borderRadius: 2,
              overflow: 'hidden'
            }}
          >
            <Table size={isMobile ? "small" : "medium"}>
              <TableHead>
                <TableRow sx={{ backgroundColor: 'background.default' }}>
                  <TableCell width={isMobile ? 120 : 160}>
                    <Typography variant="subtitle2" fontWeight={600}>
                      <AccessTimeIcon fontSize="small" sx={{ mr: 1, verticalAlign: 'middle' }} />
                      Date & Heure
                    </Typography>
                  </TableCell>
                  <TableCell width={isMobile ? 90 : 120}>
                    <Typography variant="subtitle2" fontWeight={600}>
                      Tension
                    </Typography>
                  </TableCell>
                  <TableCell width={isMobile ? 60 : 100}>
                    <Typography variant="subtitle2" fontWeight={600}>
                      FC
                    </Typography>
                  </TableCell>
                  <TableCell width={isMobile ? 80 : 100}>
                    <Typography variant="subtitle2" fontWeight={600}>
                      Temp.
                    </Typography>
                  </TableCell>
                  {!isMobile && (
                    <>
                      <TableCell width={120}>
                        <Typography variant="subtitle2" fontWeight={600}>
                          Poids/Taille
                        </Typography>
                      </TableCell>
                      <TableCell width={80}>
                        <Typography variant="subtitle2" fontWeight={600}>
                          IMC
                        </Typography>
                      </TableCell>
                      <TableCell width={100}>
                        <Typography variant="subtitle2" fontWeight={600}>
                          Sat. O₂
                        </Typography>
                      </TableCell>
                    </>
                  )}
                  <TableCell>
                    <Typography variant="subtitle2" fontWeight={600}>
                      <NotesIcon fontSize="small" sx={{ mr: 1, verticalAlign: 'middle' }} />
                      Notes
                    </Typography>
                  </TableCell>
                  {canEditMedicalData && (
                    <TableCell width={isMobile ? 80 : 100} align="right">
                      <Typography variant="subtitle2" fontWeight={600}>
                        Actions
                      </Typography>
                    </TableCell>
                  )}
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredVitalSigns.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={canEditMedicalData ? (isMobile ? 5 : 9) : (isMobile ? 4 : 8)} 
                              align="center" 
                              sx={{ py: 6 }}>
                      <MonitorHeartIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 2, opacity: 0.5 }} />
                      <Typography variant="h6" color="text.secondary" gutterBottom>
                        {searchTerm || showCriticalOnly ? 
                          'Aucun relevé correspondant aux critères' : 
                          'Aucun relevé de signes vitaux'
                        }
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 3, maxWidth: 400, mx: 'auto' }}>
                        {searchTerm ? 'Essayez avec d\'autres termes de recherche' : 
                         showCriticalOnly ? 'Aucun relevé critique trouvé' : 
                         'Commencez par ajouter un premier relevé'}
                      </Typography>
                      {canEditMedicalData && (
                        <Button
                          variant="contained"
                          startIcon={<AddIcon />}
                          onClick={() => handleOpenDialog()}
                          sx={{ borderRadius: 2 }}
                        >
                          Ajouter le premier relevé
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredVitalSigns.map((vitalSign) => {
                    const bpStatus = evaluateVitalSignValue('bloodPressure', vitalSign.bloodPressure?.systolic);
                    const hrStatus = evaluateVitalSignValue('heartRate', vitalSign.heartRate);
                    const isCritical = bpStatus?.severity === 'error' || hrStatus?.severity === 'error';
                    
                    return (
                      <React.Fragment key={vitalSign._id}>
                        <TableRow 
                          hover
                          sx={{ 
                            backgroundColor: isCritical ? alpha('#f44336', 0.05) : 'inherit',
                            '&:hover': { 
                              backgroundColor: isCritical ? alpha('#f44336', 0.08) : 'action.hover' 
                            }
                          }}
                        >
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap' }}>
                              <CalendarTodayIcon sx={{ mr: 1, fontSize: 16, color: 'action.active', flexShrink: 0 }} />
                              <Box>
                                <Typography variant="body2" sx={{ lineHeight: 1.2 }}>
                                  {new Date(vitalSign.date).toLocaleDateString('fr-FR', {
                                    day: '2-digit',
                                    month: 'short',
                                  })}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.2 }}>
                                  {new Date(vitalSign.date).toLocaleTimeString('fr-FR', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </Typography>
                              </Box>
                            </Box>
                            {vitalSign.recordedByName && !isMobile && (
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', mt: 0.5 }}>
                                <PersonIcon fontSize="inherit" sx={{ mr: 0.5 }} />
                                {vitalSign.recordedByName}
                              </Typography>
                            )}
                          </TableCell>
                          
                          <TableCell>
                            {vitalSign.bloodPressure ? (
                              <Box>
                                <Typography variant="body2" fontWeight={500}>
                                  {vitalSign.bloodPressure.systolic}/{vitalSign.bloodPressure.diastolic}
                                </Typography>
                                {bpStatus && (
                                  <Chip 
                                    label={bpStatus.message}
                                    size="small"
                                    color={bpStatus.severity}
                                    sx={{ 
                                      mt: 0.5, 
                                      height: 20,
                                      fontSize: '0.7rem',
                                      '& .MuiChip-label': { px: 1 }
                                    }}
                                  />
                                )}
                              </Box>
                            ) : (
                              <Typography variant="body2" color="text.secondary">—</Typography>
                            )}
                          </TableCell>
                          
                          <TableCell>
                            {vitalSign.heartRate ? (
                              <Box>
                                <Typography variant="body2" fontWeight={500}>
                                  {vitalSign.heartRate}
                                </Typography>
                                {hrStatus && !isMobile && (
                                  <Chip 
                                    label={hrStatus.message}
                                    size="small"
                                    color={hrStatus.severity}
                                    sx={{ 
                                      mt: 0.5, 
                                      height: 20,
                                      fontSize: '0.7rem',
                                      '& .MuiChip-label': { px: 1 }
                                    }}
                                  />
                                )}
                              </Box>
                            ) : (
                              <Typography variant="body2" color="text.secondary">—</Typography>
                            )}
                          </TableCell>
                          
                          <TableCell>
                            <Typography variant="body2" fontWeight={500}>
                              {vitalSign.temperature || '—'}
                            </Typography>
                          </TableCell>
                          
                          {!isMobile && (
                            <>
                              <TableCell>
                                <Typography variant="body2">
                                  {vitalSign.weight ? `${vitalSign.weight}kg` : '—'} / {vitalSign.height ? `${vitalSign.height}cm` : '—'}
                                </Typography>
                              </TableCell>
                              
                              <TableCell>
                                <Typography 
                                  variant="body2" 
                                  fontWeight={vitalSign.bmi ? 500 : 'normal'}
                                  color={vitalSign.bmi > 30 ? 'error' : 
                                         vitalSign.bmi > 25 ? 'warning' : 
                                         'inherit'}
                                >
                                  {vitalSign.bmi || '—'}
                                </Typography>
                              </TableCell>
                              
                              <TableCell>
                                <Typography 
                                  variant="body2" 
                                  color={vitalSign.oxygenSaturation < 95 ? 'warning' : 
                                         vitalSign.oxygenSaturation < 92 ? 'error' : 
                                         'inherit'}
                                >
                                  {vitalSign.oxygenSaturation ? `${vitalSign.oxygenSaturation}%` : '—'}
                                </Typography>
                              </TableCell>
                            </>
                          )}
                          
                          <TableCell>
                            <Box>
                              <Typography 
                                variant="body2" 
                                color="text.secondary" 
                                sx={{ 
                                  display: '-webkit-box',
                                  WebkitLineClamp: expandedRows[vitalSign._id] ? 'unset' : 2,
                                  WebkitBoxOrient: 'vertical',
                                  overflow: 'hidden',
                                  maxWidth: isMobile ? 100 : 200,
                                  lineHeight: 1.4
                                }}
                              >
                                {vitalSign.notes || '—'}
                              </Typography>
                              {vitalSign.notes && vitalSign.notes.length > (isMobile ? 30 : 50) && (
                                <Button 
                                  size="small" 
                                  onClick={() => toggleRowExpand(vitalSign._id)}
                                  sx={{ mt: 0.5, p: 0, minWidth: 'auto', fontSize: '0.75rem' }}
                                >
                                  {expandedRows[vitalSign._id] ? 'Réduire' : 'Voir plus'}
                                </Button>
                              )}
                            </Box>
                          </TableCell>
                          
                          {canEditMedicalData && (
                            <TableCell align="right">
                              <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5 }}>
                                <Tooltip title="Modifier">
                                  <IconButton 
                                    size="small" 
                                    onClick={() => handleOpenDialog(vitalSign)}
                                    color="primary"
                                  >
                                    <EditIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                                <Tooltip title="Supprimer">
                                  <IconButton 
                                    size="small" 
                                    color="error"
                                    onClick={() => handleDeleteClick(vitalSign._id, vitalSign.date)}
                                  >
                                    <DeleteIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              </Box>
                            </TableCell>
                          )}
                        </TableRow>
                        
                        {/* Ligne détaillée pour les notes longues */}
                        <Collapse in={expandedRows[vitalSign._id]} timeout="auto" unmountOnExit>
                          <TableRow>
                            <TableCell colSpan={canEditMedicalData ? (isMobile ? 5 : 9) : (isMobile ? 4 : 8)}>
                              <Box sx={{ p: 2, backgroundColor: 'grey.50', borderRadius: 1 }}>
                                <Typography variant="subtitle2" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                  <NotesIcon fontSize="small" />
                                  Notes détaillées:
                                </Typography>
                                <Typography variant="body2" sx={{ mb: 2 }}>
                                  {vitalSign.notes}
                                </Typography>
                                
                                <Divider sx={{ my: 1 }} />
                                
                                <Grid container spacing={2}>
                                  {vitalSign.painLevel > 0 && (
                                    <Grid item xs={12} sm={6}>
                                      <Typography variant="body2" color="text.secondary" gutterBottom>
                                        Niveau de douleur:
                                      </Typography>
                                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                        <Slider
                                          value={vitalSign.painLevel}
                                          size="small"
                                          min={0}
                                          max={10}
                                          disabled
                                          sx={{ width: 120 }}
                                        />
                                        <Typography variant="body2" fontWeight={500}>
                                          {vitalSign.painLevel}/10 - {PAIN_LEVEL_LABELS[vitalSign.painLevel]}
                                        </Typography>
                                      </Box>
                                    </Grid>
                                  )}
                                  
                                  {vitalSign.recordedByName && (
                                    <Grid item xs={12} sm={6}>
                                      <Typography variant="body2" color="text.secondary">
                                        Enregistré par: {vitalSign.recordedByName}
                                      </Typography>
                                      <Typography variant="caption" color="text.secondary">
                                        Le {formatDate(vitalSign.createdAt || vitalSign.date)}
                                      </Typography>
                                    </Grid>
                                  )}
                                </Grid>
                              </Box>
                            </TableCell>
                          </TableRow>
                        </Collapse>
                      </React.Fragment>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Fade>
      )}

      {/* Dialogue d'ajout/modification */}
      <Dialog 
        open={openDialog} 
        onClose={handleCloseDialog}
        maxWidth="sm" 
        fullWidth
        fullScreen={isMobile}
        TransitionComponent={Fade}
        PaperProps={{
          sx: { borderRadius: isMobile ? 0 : 2 }
        }}
      >
        {saving && (
          <LinearProgress 
            sx={{ 
              position: 'absolute', 
              top: 0, 
              left: 0, 
              right: 0,
              zIndex: 1
            }} 
          />
        )}
        
        <DialogTitle sx={{ pb: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {editingVitalSign ? (
              <>
                <EditIcon color="primary" />
                <Typography variant="h6">
                  Modifier le relevé
                </Typography>
              </>
            ) : (
              <>
                <AddIcon color="primary" />
                <Typography variant="h6">
                  Nouveau relevé de signes vitaux
                </Typography>
              </>
            )}
          </Box>
        </DialogTitle>
        
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            {/* Date et heure */}
            <Grid item xs={12}>
              <TextField
                fullWidth
                type="datetime-local"
                label="Date et heure du relevé"
                name="date"
                value={formData.date}
                onChange={handleInputChange}
                required
                error={!!formErrors.date}
                helperText={formErrors.date}
                disabled={saving}
                InputLabelProps={{ shrink: true }}
                InputProps={{
                  sx: { borderRadius: 1 }
                }}
              />
            </Grid>
            
            {/* Tension artérielle */}
            <Grid item xs={12}>
              <Typography variant="subtitle2" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <MonitorHeartIcon fontSize="small" />
                Tension artérielle (mmHg)
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <TextField
                    fullWidth
                    label="Systolique"
                    name="bloodPressureSystolic"
                    value={formData.bloodPressureSystolic}
                    onChange={handleInputChange}
                    placeholder="120"
                    error={!!formErrors.bloodPressureSystolic}
                    helperText={formErrors.bloodPressureSystolic}
                    disabled={saving}
                    InputProps={{ 
                      endAdornment: <InputAdornment position="end">mmHg</InputAdornment>,
                      sx: { borderRadius: 1 }
                    }}
                  />
                </Grid>
                <Grid item xs={6}>
                  <TextField
                    fullWidth
                    label="Diastolique"
                    name="bloodPressureDiastolic"
                    value={formData.bloodPressureDiastolic}
                    onChange={handleInputChange}
                    placeholder="80"
                    error={!!formErrors.bloodPressureDiastolic}
                    helperText={formErrors.bloodPressureDiastolic}
                    disabled={saving}
                    InputProps={{ 
                      endAdornment: <InputAdornment position="end">mmHg</InputAdornment>,
                      sx: { borderRadius: 1 }
                    }}
                  />
                </Grid>
              </Grid>
            </Grid>
            
            {/* Fréquence cardiaque et respiratoire */}
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Fréquence cardiaque"
                name="heartRate"
                value={formData.heartRate}
                onChange={handleInputChange}
                placeholder="72"
                error={!!formErrors.heartRate}
                helperText={formErrors.heartRate}
                disabled={saving}
                InputProps={{ 
                  endAdornment: <InputAdornment position="end">bpm</InputAdornment>,
                  sx: { borderRadius: 1 }
                }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Fréquence respiratoire"
                name="respiratoryRate"
                value={formData.respiratoryRate}
                onChange={handleInputChange}
                placeholder="16"
                error={!!formErrors.respiratoryRate}
                helperText={formErrors.respiratoryRate}
                disabled={saving}
                InputProps={{ 
                  endAdornment: <InputAdornment position="end">/min</InputAdornment>,
                  sx: { borderRadius: 1 }
                }}
              />
            </Grid>
            
            {/* Température */}
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Température"
                name="temperature"
                value={formData.temperature}
                onChange={handleInputChange}
                placeholder="36.6"
                error={!!formErrors.temperature}
                helperText={formErrors.temperature}
                disabled={saving}
                InputProps={{ 
                  endAdornment: <InputAdornment position="end">°C</InputAdornment>,
                  sx: { borderRadius: 1 }
                }}
              />
            </Grid>
            
            {/* Saturation O₂ */}
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Saturation O₂"
                name="oxygenSaturation"
                value={formData.oxygenSaturation}
                onChange={handleInputChange}
                placeholder="98"
                error={!!formErrors.oxygenSaturation}
                helperText={formErrors.oxygenSaturation}
                disabled={saving}
                InputProps={{ 
                  endAdornment: <InputAdornment position="end">%</InputAdornment>,
                  sx: { borderRadius: 1 }
                }}
              />
            </Grid>
            
            {/* Poids et taille */}
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Poids"
                name="weight"
                value={formData.weight}
                onChange={handleInputChange}
                placeholder="70"
                error={!!formErrors.weight}
                helperText={formErrors.weight}
                disabled={saving}
                InputProps={{ 
                  endAdornment: <InputAdornment position="end">kg</InputAdornment>,
                  sx: { borderRadius: 1 }
                }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Taille"
                name="height"
                value={formData.height}
                onChange={handleInputChange}
                placeholder="175"
                error={!!formErrors.height}
                helperText={formErrors.height}
                disabled={saving}
                InputProps={{ 
                  endAdornment: <InputAdornment position="end">cm</InputAdornment>,
                  sx: { borderRadius: 1 }
                }}
              />
            </Grid>
            
            {/* Glycémie */}
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Glycémie"
                name="bloodSugar"
                value={formData.bloodSugar}
                onChange={handleInputChange}
                placeholder="0.9"
                error={!!formErrors.bloodSugar}
                helperText={formErrors.bloodSugar}
                disabled={saving}
                InputProps={{ 
                  endAdornment: <InputAdornment position="end">g/L</InputAdornment>,
                  sx: { borderRadius: 1 }
                }}
              />
            </Grid>
            
            {/* Niveau de douleur */}
            <Grid item xs={12}>
              <Typography variant="subtitle2" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                Niveau de douleur: {formData.painLevel}/10 - {PAIN_LEVEL_LABELS[formData.painLevel]}
              </Typography>
              <Slider
                value={formData.painLevel}
                onChange={handlePainLevelChange}
                min={0}
                max={10}
                step={1}
                marks
                valueLabelDisplay="auto"
                valueLabelFormat={(value) => `${value}/10`}
                disabled={saving}
                sx={{ mx: 2 }}
              />
            </Grid>
            
            {/* Notes */}
            <Grid item xs={12}>
              <TextField
                fullWidth
                multiline
                rows={3}
                label="Notes et observations"
                name="notes"
                value={formData.notes}
                onChange={handleInputChange}
                placeholder="Observations particulières, contexte du relevé, symptômes associés..."
                disabled={saving}
                InputProps={{
                  sx: { borderRadius: 1 }
                }}
              />
            </Grid>
            
            {/* Calcul du BMI */}
            {currentBMI && (
              <Grid item xs={12}>
                <Alert 
                  severity="info" 
                  icon={false}
                  sx={{ 
                    backgroundColor: alpha('#2196f3', 0.08),
                    borderRadius: 1,
                    '& .MuiAlert-message': { width: '100%' }
                  }}
                >
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                    <Box>
                      <Typography variant="subtitle2" fontWeight={500}>
                        IMC calculé: {currentBMI} kg/m²
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Classification: {
                          (() => {
                            if (currentBMI < 18.5) return 'Insuffisance pondérale';
                            if (currentBMI < 25) return 'Normal';
                            if (currentBMI < 30) return 'Surpoids';
                            return 'Obésité';
                          })()
                        }
                      </Typography>
                    </Box>
                    <Chip 
                      label={
                        currentBMI < 18.5 ? 'Faible' :
                        currentBMI < 25 ? 'Normal' :
                        currentBMI < 30 ? 'Élevé' : 'Très élevé'
                      }
                      size="small"
                      color={
                        currentBMI < 18.5 ? 'warning' :
                        currentBMI < 25 ? 'success' :
                        currentBMI < 30 ? 'warning' : 'error'
                      }
                      variant="outlined"
                      sx={{ mt: { xs: 1, sm: 0 } }}
                    />
                  </Box>
                </Alert>
              </Grid>
            )}
          </Grid>
        </DialogContent>
        
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button 
            onClick={handleCloseDialog} 
            disabled={saving}
            color="inherit"
            sx={{ borderRadius: 1 }}
          >
            Annuler
          </Button>
          <Button 
            onClick={handleSaveVitalSign} 
            variant="contained"
            disabled={saving}
            startIcon={saving ? <CircularProgress size={20} /> : null}
            sx={{ borderRadius: 1 }}
          >
            {saving ? 'Enregistrement...' : (editingVitalSign ? 'Modifier' : 'Ajouter')}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Dialogue de suppression */}
      <Dialog 
        open={deleteDialog.open} 
        onClose={() => !saving && setDeleteDialog({ open: false, vitalSignId: null, vitalSignDate: '' })}
        TransitionComponent={Fade}
        PaperProps={{
          sx: { borderRadius: 2 }
        }}
      >
        {saving && (
          <LinearProgress 
            sx={{ 
              position: 'absolute', 
              top: 0, 
              left: 0, 
              right: 0 
            }} 
          />
        )}
        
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
            Êtes-vous sûr de vouloir supprimer le relevé du <strong>{deleteDialog.vitalSignDate}</strong> ?
          </Typography>
          <Alert 
            severity="warning" 
            sx={{ 
              mb: 1,
              backgroundColor: alpha('#ff9800', 0.08)
            }}
          >
            <Typography variant="body2">
              Cette action est irréversible. Toutes les données associées seront définitivement perdues.
            </Typography>
          </Alert>
        </DialogContent>
        
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button 
            onClick={() => setDeleteDialog({ open: false, vitalSignId: null, vitalSignDate: '' })}
            disabled={saving}
            sx={{ borderRadius: 1 }}
          >
            Annuler
          </Button>
          <Button 
            onClick={handleConfirmDelete} 
            color="error" 
            variant="contained"
            disabled={saving}
            startIcon={saving ? <CircularProgress size={20} /> : <DeleteIcon />}
            sx={{ borderRadius: 1 }}
          >
            {saving ? 'Suppression...' : 'Supprimer'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Pied de page informatif */}
      <Fade in={!loading}>
        <Box sx={{ 
          mt: 3, 
          pt: 2, 
          borderTop: 1, 
          borderColor: 'divider',
          backgroundColor: 'background.default',
          p: 2,
          borderRadius: 2
        }}>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
            <strong>⚠️ Informations médicales importantes:</strong>
          </Typography>
          <Typography variant="caption" color="text.secondary">
            • Les plages de référence peuvent varier selon l'âge, le sexe et les conditions médicales spécifiques du patient.<br/>
            • Consultez les protocoles cliniques pour l'interprétation des valeurs critiques.<br/>
            • En cas de valeurs d'urgence, contactez immédiatement un médecin.
          </Typography>
        </Box>
      </Fade>
    </Box>
  );
};

// ============================================================================
// PROPTYPES
// ============================================================================

/**
 * Validation des propriétés du composant
 * @type {Object}
 */
VitalSigns.propTypes = {
  /** Identifiant unique du patient */
  patientId: PropTypes.string.isRequired,
  
  /** Données complètes du patient */
  patientData: PropTypes.shape({
    patient: PropTypes.shape({
      vitalSigns: PropTypes.array,
    }),
    user: PropTypes.shape({
      id: PropTypes.string,
      name: PropTypes.string,
    }),
  }).isRequired,
  
  /** Callback appelé après modification des données */
  onDataUpdated: PropTypes.func,
  
  /** Permission d'édition des données médicales */
  canEditMedicalData: PropTypes.bool.isRequired,
  
  /** Instance API pour les appels serveur */
  api: PropTypes.shape({
    get: PropTypes.func,
    post: PropTypes.func,
    put: PropTypes.func,
    delete: PropTypes.func,
  }).isRequired,
  
  /** Fonction externe d'affichage des notifications */
  showSnackbar: PropTypes.func,
};

/**
 * Valeurs par défaut des propriétés
 * @type {Object}
 */
VitalSigns.defaultProps = {
  onDataUpdated: () => {},
  showSnackbar: null,
};

export default VitalSigns;