// src/patients/Allergies.js - VERSION BLINDÉE CORRIGÉE
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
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
  Badge,
  Card,
  CardContent,
  Collapse,
  Fab,
  Zoom,
  Stack,
  AlertTitle,
  Switch,
  FormControlLabel,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Search as SearchIcon,
  Download as DownloadIcon,
  Error as ErrorIcon,
  Refresh as RefreshIcon,
  FilterList as FilterListIcon,
  Clear as ClearIcon,
  WarningAmber as WarningAmberIcon,
  MedicalInformation as MedicalInformationIcon,
  LocalDining as LocalDiningIcon,
  BugReport as BugReportIcon,
  CheckCircle as CheckCircleIcon,
  Warning as WarningIcon,
  Emergency as EmergencyIcon,
  PriorityHigh as PriorityHighIcon,
  WifiOff as WifiOffIcon,
  CloudOff as CloudOffIcon,
  Save as SaveIcon,
  Sync as SyncIcon,
  SyncDisabled as SyncDisabledIcon,
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
  Star as StarIcon,
  StarBorder as StarBorderIcon,
  BatteryAlert as BatteryAlertIcon,
  History as HistoryIcon,
  AutoAwesome as AutoAwesomeIcon,
  CloudQueue as CloudQueueIcon,
} from '@mui/icons-material';

// ============================================================================
// CONSTANTS ET CONFIGURATIONS
// ============================================================================

/**
 * Types d'allergies
 */
const ALLERGY_TYPES = [
  { value: 'médicament', label: 'Médicament', color: 'error', icon: <MedicalInformationIcon fontSize="small" /> },
  { value: 'aliment', label: 'Aliment', color: 'warning', icon: <LocalDiningIcon fontSize="small" /> },
  { value: 'environnement', label: 'Environnement', color: 'info', icon: <BugReportIcon fontSize="small" /> },
  { value: 'insecte', label: 'Insecte', color: 'secondary', icon: <BugReportIcon fontSize="small" /> },
  { value: 'latex', label: 'Latex', color: 'primary', icon: <MedicalInformationIcon fontSize="small" /> },
  { value: 'autre', label: 'Autre', color: 'default', icon: <WarningAmberIcon fontSize="small" /> },
];

/**
 * Niveaux de sévérité (triés par priorité médicale)
 */
const SEVERITY_LEVELS = [
  { value: 'anaphylaxie', label: 'Anaphylaxie', color: 'error', icon: <EmergencyIcon fontSize="small" />, priority: 0, badge: '⚡' },
  { value: 'sévère', label: 'Sévère', color: 'error', icon: <ErrorIcon fontSize="small" />, priority: 1, badge: '⚠️' },
  { value: 'modérée', label: 'Modérée', color: 'warning', icon: <WarningIcon fontSize="small" />, priority: 2, badge: '⚠️' },
  { value: 'légère', label: 'Légère', color: 'success', icon: <CheckCircleIcon fontSize="small" />, priority: 3, badge: '✓' },
];

/**
 * Temps de réaction
 */
const REACTION_TIMES = [
  { value: 'immédiate', label: 'Immédiate' },
  { value: 'retardée', label: 'Retardée' },
  { value: 'les deux', label: 'Les deux' },
];

/**
 * Règles de validation
 */
const VALIDATION_RULES = {
  maxNameLength: 100,
  maxSymptomsLength: 500,
  maxNotesLength: 1000,
  requiredFields: ['name', 'type', 'severity', 'diagnosedDate']
};

/**
 * Niveaux d'alerte réseau
 */
const NETWORK_STATUS = {
  ONLINE: 'online',
  SLOW: 'slow',
  OFFLINE: 'offline',
  SAVING: 'saving',
  SYNCING: 'syncing'
};

/**
 * Clés pour le stockage local
 */
const STORAGE_KEYS = {
  PENDING_ALLERGIES: `pending_allergies_`,
  OFFLINE_ALLERGIES: `offline_allergies_`,
  DRAFT_ALLERGY: `draft_allergy_`,
  QUICK_STATS: `quick_stats_`,
  LAST_SYNC: `last_sync_`,
};

// ============================================================================
// COMPOSANTS UTILITAIRES
// ============================================================================

/**
 * Composant NetworkStatus - Indicateur d'état réseau amélioré
 */
const NetworkStatusIndicator = ({ status, pendingCount, lastSync }) => {
  const theme = useTheme();
  
  const getStatusConfig = () => {
    switch (status) {
      case NETWORK_STATUS.ONLINE:
        return {
          icon: <SyncIcon fontSize="small" />,
          color: theme.palette.success.main,
          tooltip: lastSync ? `Connecté (sync: ${new Date(lastSync).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })})` : 'Connecté',
        };
      case NETWORK_STATUS.SLOW:
        return {
          icon: <BatteryAlertIcon fontSize="small" />,
          color: theme.palette.warning.main,
          tooltip: 'Réseau lent',
        };
      case NETWORK_STATUS.OFFLINE:
        return {
          icon: <WifiOffIcon fontSize="small" />,
          color: theme.palette.error.main,
          tooltip: 'Hors ligne',
        };
      case NETWORK_STATUS.SAVING:
        return {
          icon: <SaveIcon fontSize="small" />,
          color: theme.palette.info.main,
          tooltip: 'Sauvegarde en cours',
        };
      case NETWORK_STATUS.SYNCING:
        return {
          icon: <SyncIcon fontSize="small" />,
          color: theme.palette.info.main,
          tooltip: 'Synchronisation',
        };
      default:
        return {
          icon: <SyncDisabledIcon fontSize="small" />,
          color: theme.palette.text.secondary,
          tooltip: 'État inconnu',
        };
    }
  };

  const config = getStatusConfig();

  return (
    <Tooltip title={`${config.tooltip}${pendingCount > 0 ? ` (${pendingCount} en attente)` : ''}`}>
      <Badge
        badgeContent={pendingCount > 0 ? pendingCount : 0}
        color="error"
        overlap="circular"
        sx={{
          '& .MuiBadge-badge': {
            fontSize: '0.6rem',
            height: '16px',
            minWidth: '16px',
            animation: pendingCount > 0 ? 'pulse 2s infinite' : 'none',
            '@keyframes pulse': {
              '0%': { opacity: 1 },
              '50%': { opacity: 0.5 },
              '100%': { opacity: 1 },
            },
          },
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 32,
            height: 32,
            borderRadius: '50%',
            backgroundColor: alpha(config.color, 0.1),
            border: `1px solid ${alpha(config.color, 0.3)}`,
            color: config.color,
            animation: status === NETWORK_STATUS.SYNCING ? 'spin 2s linear infinite' : 'none',
            '@keyframes spin': {
              '0%': { transform: 'rotate(0deg)' },
              '100%': { transform: 'rotate(360deg)' },
            },
          }}
        >
          {config.icon}
        </Box>
      </Badge>
    </Tooltip>
  );
};

NetworkStatusIndicator.propTypes = {
  status: PropTypes.string.isRequired,
  pendingCount: PropTypes.number,
  lastSync: PropTypes.string,
};

NetworkStatusIndicator.defaultProps = {
  pendingCount: 0,
};

/**
 * Composant CriticalAllergiesAlert - Alerte prioritaire améliorée
 */
const CriticalAllergiesAlert = ({ severeAllergies, onViewCritical, onAddCritical }) => {
  const theme = useTheme();
  
  if (severeAllergies.length === 0) return null;

  return (
    <Zoom in={true}>
      <Alert
        severity="error"
        icon={<PriorityHighIcon />}
        sx={{
          mb: 3,
          backgroundColor: alpha(theme.palette.error.main, 0.1),
          border: `2px solid ${alpha(theme.palette.error.main, 0.3)}`,
          '& .MuiAlert-icon': {
            color: theme.palette.error.main,
            fontSize: '1.5rem',
          },
        }}
        action={
          <Stack direction="row" spacing={1}>
            <Button
              color="error"
              size="small"
              variant="outlined"
              onClick={onViewCritical}
              startIcon={<VisibilityIcon />}
            >
              Voir
            </Button>
            <Button
              color="error"
              size="small"
              variant="contained"
              onClick={onAddCritical}
              startIcon={<AddIcon />}
            >
              Ajouter critique
            </Button>
          </Stack>
        }
      >
        <AlertTitle sx={{ fontWeight: 'bold', mb: 1 }}>
          ⚠️ URGENCE : {severeAllergies.length} allergie{severeAllergies.length > 1 ? 's' : ''} critique{severeAllergies.length > 1 ? 's' : ''}
        </AlertTitle>
        <Typography variant="body2">
          {severeAllergies.slice(0, 3).map(a => (
            <Box key={a._id} component="span" sx={{ mr: 1, fontWeight: 'bold' }}>
              {a.name} ({SEVERITY_LEVELS.find(s => s.value === a.severity)?.badge})
            </Box>
          ))}
          {severeAllergies.length > 3 && `... +${severeAllergies.length - 3} autre${severeAllergies.length - 3 > 1 ? 's' : ''}`}
        </Typography>
      </Alert>
    </Zoom>
  );
};

CriticalAllergiesAlert.propTypes = {
  severeAllergies: PropTypes.array.isRequired,
  onViewCritical: PropTypes.func.isRequired,
  onAddCritical: PropTypes.func.isRequired,
};

/**
 * Composant QuickAddFab - Bouton d'ajout rapide avec menu contextuel
 */
const QuickAddFab = ({ onClick, disabled, onAddCritical }) => {
  const [expanded, setExpanded] = useState(false);
  
  return (
    <Box sx={{ position: 'fixed', bottom: 32, right: 32, zIndex: 1000 }}>
      <Collapse in={expanded} orientation="horizontal">
        <Paper sx={{ mb: 2, p: 1, display: 'flex', gap: 1 }}>
          <Button
            variant="contained"
            color="error"
            size="small"
            startIcon={<EmergencyIcon />}
            onClick={onAddCritical}
          >
            Critique
          </Button>
          <Button
            variant="outlined"
            size="small"
            onClick={() => {
              onClick();
              setExpanded(false);
            }}
          >
            Standard
          </Button>
        </Paper>
      </Collapse>
      
      <Fab
        color="primary"
        aria-label="Ajouter une allergie"
        onClick={() => setExpanded(!expanded)}
        onMouseEnter={() => setExpanded(true)}
        onMouseLeave={() => setExpanded(false)}
        disabled={disabled}
        sx={{
          boxShadow: 3,
          position: 'relative',
        }}
      >
        {expanded ? <ClearIcon /> : <AddIcon />}
      </Fab>
    </Box>
  );
};

QuickAddFab.propTypes = {
  onClick: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
  onAddCritical: PropTypes.func.isRequired,
};

/**
 * Composant AutoSaveIndicator - Indicateur d'auto-sauvegarde amélioré
 */
const AutoSaveIndicator = ({ lastSaved, isDirty, draftExists }) => {
  if (!lastSaved && !draftExists) return null;
  
  const now = new Date();
  const savedTime = lastSaved ? new Date(lastSaved) : null;
  const minutesAgo = savedTime ? Math.floor((now - savedTime) / (1000 * 60)) : null;
  
  const getMessage = () => {
    if (draftExists && !lastSaved) return "Brouillon restauré";
    if (isDirty && draftExists) return "Modifications non sauvegardées";
    if (isDirty) return "Modifications en cours";
    if (minutesAgo === 0) return "Sauvegardé à l'instant";
    if (minutesAgo && minutesAgo < 60) return `Sauvegardé il y a ${minutesAgo} min`;
    if (minutesAgo) return `Sauvegardé aujourd'hui`;
    return "Brouillon disponible";
  };
  
  return (
    <Tooltip title={lastSaved ? `Dernière sauvegarde: ${savedTime?.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : 'Brouillon local'}>
      <Chip
        icon={<SaveIcon />}
        label={getMessage()}
        size="small"
        color={isDirty ? "warning" : "default"}
        variant="outlined"
        sx={{ 
          fontSize: '0.7rem',
          animation: isDirty ? 'pulse 2s infinite' : 'none',
          '@keyframes pulse': {
            '0%': { opacity: 1 },
            '50%': { opacity: 0.6 },
            '100%': { opacity: 1 },
          }
        }}
      />
    </Tooltip>
  );
};

AutoSaveIndicator.propTypes = {
  lastSaved: PropTypes.string,
  isDirty: PropTypes.bool,
  draftExists: PropTypes.bool,
};

// ============================================================================
// COMPOSANT SKELETON ULTRA-RAPIDE (2 lignes seulement)
// ============================================================================

const TableSkeleton = ({ rows = 2, canEdit }) => (
  <>
    {Array.from(new Array(Math.min(rows, 2))).map((_, index) => (
      <TableRow key={`skeleton-${index}`}>
        <TableCell><Skeleton variant="text" width={90} /></TableCell>
        <TableCell><Skeleton variant="rounded" width={70} height={22} /></TableCell>
        <TableCell>
          <Skeleton variant="text" width={140} />
          <Skeleton variant="text" width={80} />
        </TableCell>
        <TableCell><Skeleton variant="rounded" width={60} height={22} /></TableCell>
        <TableCell><Skeleton variant="text" width={70} /></TableCell>
        {canEdit && (
          <TableCell align="right">
            <Skeleton 
              variant="circular" 
              width={28} 
              height={28} 
              sx={{ display: 'inline-block', mx: 0.5 }} 
            />
          </TableCell>
        )}
      </TableRow>
    ))}
  </>
);

// ============================================================================
// COMPOSANT LIGNE MÉMOÏSÉ ULTRA-OPTIMISÉ
// ============================================================================

const AllergyRow = React.memo(({ 
  allergy, 
  canEditMedicalData, 
  saving, 
  onEdit, 
  onDelete,
  formatDate,
  isCritical = false,
  isPending = false
}) => {
  const theme = useTheme();
  
  const severityConfig = SEVERITY_LEVELS.find(s => s.value === allergy.severity);
  const typeConfig = ALLERGY_TYPES.find(t => t.value === allergy.type);
  
  return (
    <TableRow 
      key={allergy._id || allergy.localId} 
      hover
      sx={{
        backgroundColor: isCritical ? alpha(theme.palette.error.main, 0.05) : 'inherit',
        borderLeft: isCritical ? `4px solid ${theme.palette.error.main}` : 'none',
        opacity: isPending ? 0.7 : 1,
        '&:hover': {
          backgroundColor: isCritical ? alpha(theme.palette.error.main, 0.08) : theme.palette.action.hover,
        },
      }}
    >
      <TableCell>
        <Box sx={{ display: 'flex', alignItems: 'center', minWidth: 100 }}>
          {isPending && (
            <Tooltip title="En attente de synchronisation">
              <CloudQueueIcon fontSize="small" color="action" sx={{ mr: 1 }} />
            </Tooltip>
          )}
          <Tooltip title={allergy.diagnosedDate ? new Date(allergy.diagnosedDate).toLocaleString('fr-FR') : 'Date non définie'}>
            <Typography variant="body2" sx={{ fontWeight: isCritical ? 600 : 400 }}>
              {allergy.diagnosedDate ? formatDate(allergy.diagnosedDate) : '-'}
            </Typography>
          </Tooltip>
        </Box>
      </TableCell>
      <TableCell>
        <Chip
          label={typeConfig?.label || allergy.type}
          color={typeConfig?.color || 'default'}
          size="small"
          icon={isPending ? <SyncIcon fontSize="small" /> : typeConfig?.icon}
          variant={isCritical ? "filled" : "outlined"}
        />
      </TableCell>
      <TableCell>
        <Box sx={{ maxWidth: 200 }}>
          <Typography variant="body2" fontWeight={isCritical ? "bold" : "medium"} sx={{ display: 'flex', alignItems: 'center' }}>
            {allergy.name}
            {isCritical && severityConfig?.badge && (
              <Box component="span" sx={{ ml: 0.5, fontSize: '0.9rem' }}>
                {severityConfig.badge}
              </Box>
            )}
          </Typography>
          {allergy.symptoms && (
            <Tooltip title={allergy.symptoms}>
              <Typography variant="caption" color="text.secondary" display="block" noWrap>
                {allergy.symptoms}
              </Typography>
            </Tooltip>
          )}
        </Box>
      </TableCell>
      <TableCell>
        <Chip
          label={severityConfig?.label || allergy.severity}
          color={severityConfig?.color || 'default'}
          size="small"
          variant={isCritical ? "filled" : "outlined"}
          icon={severityConfig?.icon}
        />
      </TableCell>
      <TableCell>
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.75rem' }}>
          {allergy.reactionTime || '-'}
        </Typography>
      </TableCell>
      {canEditMedicalData && (
        <TableCell align="right" sx={{ minWidth: 100 }}>
          <Tooltip title="Modifier">
            <span>
              <IconButton
                size="small"
                onClick={() => onEdit(allergy)}
                disabled={saving || isPending}
                color="primary"
                sx={{ 
                  '&:hover': { 
                    backgroundColor: alpha(theme.palette.primary.main, 0.1) 
                  } 
                }}
              >
                <EditIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title={isPending ? "Annuler l'opération" : "Supprimer"}>
            <span>
              <IconButton
                size="small"
                onClick={() => onDelete(allergy)}
                disabled={saving}
                color={isPending ? "warning" : "error"}
                sx={{ 
                  '&:hover': { 
                    backgroundColor: isPending 
                      ? alpha(theme.palette.warning.main, 0.1) 
                      : alpha(theme.palette.error.main, 0.1) 
                  } 
                }}
              >
                {isPending ? <ClearIcon fontSize="small" /> : <DeleteIcon fontSize="small" />}
              </IconButton>
            </span>
          </Tooltip>
        </TableCell>
      )}
    </TableRow>
  );
});

AllergyRow.displayName = 'AllergyRow';

AllergyRow.propTypes = {
  allergy: PropTypes.object.isRequired,
  canEditMedicalData: PropTypes.bool.isRequired,
  saving: PropTypes.bool.isRequired,
  onEdit: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
  formatDate: PropTypes.func.isRequired,
  isCritical: PropTypes.bool,
  isPending: PropTypes.bool,
};

// ============================================================================
// SERVICE DE GESTION HORS LIGNE AVEC AUTO-SAUVEGARDE
// ============================================================================

class OfflineService {
  constructor(patientId) {
    this.patientId = patientId;
    this.pendingKey = `${STORAGE_KEYS.PENDING_ALLERGIES}${patientId}`;
    this.offlineKey = `${STORAGE_KEYS.OFFLINE_ALLERGIES}${patientId}`;
    this.draftKey = `${STORAGE_KEYS.DRAFT_ALLERGY}${patientId}`;
    this.statsKey = `${STORAGE_KEYS.QUICK_STATS}${patientId}`;
    this.lastSyncKey = `${STORAGE_KEYS.LAST_SYNC}${patientId}`;
  }

  /**
   * Sauvegarder une allergie en attente
   */
  savePending(operationType, data, allergyId = null) {
    try {
      const pending = this.getPending();
      const operation = {
        type: operationType,
        data,
        allergyId,
        localId: `local_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        status: 'pending',
        timestamp: new Date().toISOString(),
        retryCount: 0,
        maxRetries: 3,
      };
      
      pending.push(operation);
      localStorage.setItem(this.pendingKey, JSON.stringify(pending));
      
      return operation.localId;
    } catch (error) {
      console.error('❌ Erreur sauvegarde locale:', error);
      return null;
    }
  }

  /**
   * Récupérer les opérations en attente
   */
  getPending() {
    try {
      const data = localStorage.getItem(this.pendingKey);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  /**
   * Supprimer une opération en attente
   */
  removePending(localId) {
    try {
      const pending = this.getPending();
      const filtered = pending.filter(item => item.localId !== localId);
      localStorage.setItem(this.pendingKey, JSON.stringify(filtered));
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Sauvegarder un brouillon d'allergie
   */
  saveDraft(formData, isNewAllergy = true) {
    try {
      const draft = {
        ...formData,
        lastSave: new Date().toISOString(),
        patientId: this.patientId,
        draftVersion: '1.0',
        isNewAllergy: isNewAllergy, // TRUE = création, FALSE = édition
      };
      localStorage.setItem(this.draftKey, JSON.stringify(draft));
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Récupérer le brouillon (UNIQUEMENT pour nouvelles allergies)
   */
  getDraft() {
    try {
      const data = localStorage.getItem(this.draftKey);
      if (!data) return null;
      
      const draft = JSON.parse(data);
      
      // Vérifier que le brouillon appartient bien à ce patient
      if (draft.patientId !== this.patientId) {
        this.clearDraft();
        return null;
      }
      
      // UNIQUEMENT pour les nouvelles allergies (pas les éditions)
      if (draft.isNewAllergy !== true) {
        this.clearDraft();
        return null;
      }
      
      return draft;
    } catch {
      return null;
    }
  }

  /**
   * Vérifier si un brouillon existe (UNIQUEMENT pour nouvelles allergies)
   */
  hasDraft() {
    const draft = this.getDraft();
    return draft !== null && draft.isNewAllergy === true;
  }

  /**
   * Effacer le brouillon
   */
  clearDraft() {
    try {
      localStorage.removeItem(this.draftKey);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Sauvegarder des données pour consultation hors ligne
   */
  saveForOffline(allergies) {
    try {
      const offlineData = {
        allergies,
        lastSync: new Date().toISOString(),
        patientId: this.patientId,
        version: '1.0',
      };
      localStorage.setItem(this.offlineKey, JSON.stringify(offlineData));
      this.updateLastSync();
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Sauvegarder les statistiques rapides
   */
  saveQuickStats(stats) {
    try {
      const statsData = {
        ...stats,
        timestamp: new Date().toISOString(),
      };
      localStorage.setItem(this.statsKey, JSON.stringify(statsData));
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Charger les statistiques rapides
   */
  loadQuickStats() {
    try {
      const data = localStorage.getItem(this.statsKey);
      if (!data) return null;
      
      const parsed = JSON.parse(data);
      const hoursDiff = (new Date() - new Date(parsed.timestamp)) / (1000 * 60 * 60);
      
      // Statistiques valides pendant 1 heure
      return hoursDiff < 1 ? parsed : null;
    } catch {
      return null;
    }
  }

  /**
   * Charger les données hors ligne
   */
  loadOffline() {
    try {
      const data = localStorage.getItem(this.offlineKey);
      if (!data) return null;
      
      const parsed = JSON.parse(data);
      const hoursDiff = (new Date() - new Date(parsed.lastSync)) / (1000 * 60 * 60);
      
      // Données valides pendant 24h
      return hoursDiff < 24 ? parsed.allergies || [] : null;
    } catch {
      return null;
    }
  }

  /**
   * Mettre à jour la dernière synchronisation
   */
  updateLastSync() {
    try {
      localStorage.setItem(this.lastSyncKey, new Date().toISOString());
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Récupérer la dernière synchronisation
   */
  getLastSync() {
    try {
      return localStorage.getItem(this.lastSyncKey);
    } catch {
      return null;
    }
  }

  /**
   * Effacer toutes les données hors ligne
   */
  clearAll() {
    try {
      localStorage.removeItem(this.pendingKey);
      localStorage.removeItem(this.offlineKey);
      localStorage.removeItem(this.draftKey);
      localStorage.removeItem(this.statsKey);
      localStorage.removeItem(this.lastSyncKey);
      return true;
    } catch {
      return false;
    }
  }
}

// ============================================================================
// COMPOSANT PRINCIPAL CORRIGÉ - BROUILLON UNIQUEMENT POUR NOUVELLES ALLERGIES
// ============================================================================

/**
 * Composant Allergies - Version corrigée
 */
const Allergies = ({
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
  const [allergies, setAllergies] = useState([]);
  const [pendingOperations, setPendingOperations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [initialLoad, setInitialLoad] = useState(true);
  const [error, setError] = useState(null);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingAllergy, setEditingAllergy] = useState(null);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  
  // Recherche et filtres
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [showCriticalOnly, setShowCriticalOnly] = useState(false);
  
  // État réseau
  const [networkStatus, setNetworkStatus] = useState(NETWORK_STATUS.ONLINE);
  const [lastSync, setLastSync] = useState(null);
  
  // Auto-sauvegarde CORRIGÉE
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(true);
  const [formDirty, setFormDirty] = useState(false);
  const [lastAutoSave, setLastAutoSave] = useState(null);
  const [hasExistingDraft, setHasExistingDraft] = useState(false);
  
  // Confirmation suppression
  const [deleteDialog, setDeleteDialog] = useState({
    open: false,
    allergyId: null,
    allergyName: '',
    isPending: false,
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
    name: '',
    type: 'médicament',
    severity: 'modérée',
    symptoms: '',
    reactionTime: 'immédiate',
    notes: '',
    diagnosedDate: new Date().toISOString().split('T')[0],
  });

  const theme = useTheme();
  
  // Service hors ligne
  const offlineService = useMemo(() => new OfflineService(patientId), [patientId]);
  
  // Références
  const autoSaveTimer = useRef(null);
  const isOnlineRef = useRef(navigator.onLine);
  const isEditingRef = useRef(false); // Réf pour savoir si on est en mode édition

  // ============================================================================
  // SURVEILLANCE RÉSEAU AVANCÉE
  // ============================================================================
  
  useEffect(() => {
    const handleOnline = () => {
      console.log('🌐 Connexion rétablie');
      isOnlineRef.current = true;
      setNetworkStatus(NETWORK_STATUS.ONLINE);
      
      // Synchronisation automatique intelligente
      if (pendingOperations.length > 0) {
        setTimeout(() => {
          syncPendingOperations();
        }, 2000); // Délai pour stabilisation réseau
      }
    };

    const handleOffline = () => {
      console.log('📴 Hors ligne');
      isOnlineRef.current = false;
      setNetworkStatus(NETWORK_STATUS.OFFLINE);
      showSnackbarMessage('Mode hors-ligne activé. Vos modifications seront sauvegardées localement.', 'warning');
    };

    // Détection réseau lent
    const checkNetworkSpeed = () => {
      const startTime = Date.now();
      fetch('/api/health', { method: 'HEAD', cache: 'no-store' })
        .then(() => {
          const responseTime = Date.now() - startTime;
          if (responseTime > 2000) { // Plus de 2 secondes = réseau lent
            setNetworkStatus(NETWORK_STATUS.SLOW);
          }
        })
        .catch(() => {
          // Ignorer les erreurs de test
        });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    // Tester le réseau toutes les minutes
    const speedCheckInterval = setInterval(checkNetworkSpeed, 60000);

    // Vérifier l'état initial
    if (!navigator.onLine) {
      setNetworkStatus(NETWORK_STATUS.OFFLINE);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(speedCheckInterval);
      if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    };
  }, [pendingOperations.length]);

  // ============================================================================
  // DEBOUNCE RECHERCHE ULTRA-RAPIDE (150ms)
  // ============================================================================
  
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(searchInput);
    }, 150);

    return () => clearTimeout(timer);
  }, [searchInput]);

  // ============================================================================
  // AUTO-SAUVEGARDE DU FORMULAIRE - CORRIGÉE
  // ============================================================================
  
  const autoSaveForm = useCallback((currentFormData) => {
    if (!autoSaveEnabled) return;
    if (isEditingRef.current) return; // PAS d'auto-sauvegarde en mode édition
    
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    
    autoSaveTimer.current = setTimeout(() => {
      // SAUVEGARDE UNIQUEMENT pour nouvelles allergies
      if (currentFormData.name.trim() || 
          currentFormData.symptoms.trim() || 
          currentFormData.notes.trim()) {
        
        // TRUE = c'est une nouvelle allergie
        offlineService.saveDraft(currentFormData, true);
        setLastAutoSave(new Date().toISOString());
        setFormDirty(false);
        setHasExistingDraft(true);
        
        console.log('💾 Auto-sauvegarde brouillon (nouvelle allergie)');
      }
    }, 1000); // Auto-sauvegarde après 1 seconde d'inactivité
  }, [autoSaveEnabled, offlineService]);

  // ============================================================================
  // CHARGEMENT INITIAL ULTRA-RAPIDE AVEC RESTAURATION BROUILLON
  // ============================================================================
  
  /**
   * Charger les statistiques prioritaires (< 200ms)
   */
  const loadQuickStats = useCallback(() => {
    try {
      // 1. Vérifier le cache local (ultra-rapide)
      const cachedStats = offlineService.loadQuickStats();
      if (cachedStats) {
        console.log('⚡ Statistiques depuis cache local');
        return cachedStats;
      }

      // 2. Calculer depuis patientData (rapide)
      if (patientData?.patient?.allergies) {
        const stats = calculateStats(patientData.patient.allergies);
        offlineService.saveQuickStats(stats);
        return stats;
      }

      // 3. Valeurs par défaut (instantané)
      return { total: 0, critical: 0, medications: 0, foods: 0, pending: 0, loaded: true };
    } catch (err) {
      console.error('❌ Erreur stats rapides:', err);
      return { total: 0, critical: 0, medications: 0, foods: 0, pending: 0, loaded: true };
    }
  }, [patientData, offlineService]);

  /**
   * Chargement complet optimisé avec restauration brouillon
   */
  const loadAllergies = useCallback(async (forceRefresh = false) => {
    try {
      if (!forceRefresh) setLoading(true);
      
      // 1. RESTAURATION BROUILLON (UNIQUEMENT pour nouvelles allergies)
      const draft = offlineService.getDraft();
      if (draft) {
        setFormData(draft);
        setLastAutoSave(draft.lastSave);
        setHasExistingDraft(true);
        
        // Notification de restauration
        if (!snackbar.open && !forceRefresh) {
          setSnackbar({
            open: true,
            message: "📝 Brouillon restauré automatiquement",
            severity: "info",
            autoHideDuration: 4000
          });
        }
        console.log('📋 Brouillon restauré depuis localStorage (nouvelle allergie)');
      }
      
      // 2. Données locales pour affichage immédiat
      const offlineData = offlineService.loadOffline();
      const pendingOps = offlineService.getPending();
      setPendingOperations(pendingOps);
      setLastSync(offlineService.getLastSync());
      
      let immediateAllergies = [];
      
      if (offlineData && offlineData.length > 0) {
        immediateAllergies = offlineData;
        console.log('📱 Affichage immédiat depuis cache local');
      } else if (patientData?.patient?.allergies) {
        immediateAllergies = patientData.patient.allergies;
        console.log('📋 Affichage immédiat depuis patientData');
      }
      
      // Ajouter les opérations en attente
      const pendingAllergies = pendingOps
        .filter(op => op.type === 'create' && op.status === 'pending')
        .map(op => ({
          ...op.data,
          localId: op.localId,
          _id: `pending_${op.localId}`,
          isPending: true,
        }));
      
      const allImmediateAllergies = [...immediateAllergies, ...pendingAllergies];
      setAllergies(allImmediateAllergies);
      
      // 3. Chargement API en arrière-plan (si en ligne)
      if (isOnlineRef.current && (forceRefresh || immediateAllergies.length === 0)) {
        console.log('🔄 Chargement API en arrière-plan...');
        
        try {
          let apiAllergies = [];
          
          // Tentative avec la nouvelle API
          if (api.patients?.getAllergies) {
            const result = await api.patients.getAllergies(patientId);
            if (result.success && Array.isArray(result.data)) {
              apiAllergies = result.data;
            }
          } else {
            // Fallback ancienne API
            const response = await api.get(`/patients/${patientId}`);
            if (response.data?.patient?.allergies) {
              apiAllergies = response.data.patient.allergies;
            }
          }
          
          if (apiAllergies.length > 0) {
            console.log(`✅ ${apiAllergies.length} allergies chargées depuis API`);
            
            // Fusion avec les opérations en attente
            const allAllergies = [...apiAllergies, ...pendingAllergies];
            setAllergies(allAllergies);
            
            // Mettre à jour le cache
            offlineService.saveForOffline(apiAllergies);
            
            // Statistiques
            const stats = calculateStats(allAllergies);
            offlineService.saveQuickStats(stats);
          }
        } catch (apiError) {
          console.warn('⚠️ Erreur API arrière-plan (tolérée):', apiError);
          // Continuer avec données locales
        }
      }
      
    } catch (err) {
      console.error('❌ Erreur chargement:', err);
      setError('Impossible de charger les allergies. Utilisation des données locales.');
    } finally {
      if (!forceRefresh) setLoading(false);
      setInitialLoad(false);
    }
  }, [patientId, patientData, api, offlineService]);

  // Chargement initial échelonné avec priorité brouillon
  useEffect(() => {
    if (patientId) {
      // Étape 1: Stats instantanées
      const stats = loadQuickStats();
      
      // Étape 2: Chargement principal avec délai minimal
      setTimeout(() => {
        loadAllergies();
      }, 100);
    }
  }, [patientId, loadQuickStats, loadAllergies]);

  // ============================================================================
  // SYNCHRONISATION INTELLIGENTE
  // ============================================================================
  
  const syncPendingOperations = useCallback(async () => {
    if (!isOnlineRef.current) return;
    
    const pendingOps = offlineService.getPending();
    if (pendingOps.length === 0) return;
    
    setSyncing(true);
    setNetworkStatus(NETWORK_STATUS.SYNCING);
    
    console.log(`🔄 Synchronisation de ${pendingOps.length} opération(s)`);
    
    try {
      const successfulOps = [];
      const failedOps = [];
      
      for (const operation of pendingOps) {
        if (operation.retryCount >= operation.maxRetries) {
          failedOps.push({ ...operation, reason: 'Max retries exceeded' });
          continue;
        }
        
        try {
          let response;
          
          switch (operation.type) {
            case 'create':
              if (api.patients?.addAllergy) {
                response = await api.patients.addAllergy(patientId, operation.data);
              } else {
                response = await api.post(`/patients/${patientId}/allergies`, operation.data);
              }
              break;
              
            case 'update':
              if (api.patients?.updateAllergy) {
                response = await api.patients.updateAllergy(patientId, operation.allergyId, operation.data);
              } else {
                response = await api.put(`/patients/${patientId}/allergies/${operation.allergyId}`, operation.data);
              }
              break;
              
            case 'delete':
              if (api.patients?.deleteAllergy) {
                response = await api.patients.deleteAllergy(patientId, operation.allergyId);
              } else {
                response = await api.delete(`/patients/${patientId}/allergies/${operation.allergyId}`);
              }
              break;
          }
          
          if (response.status === 200 || response.status === 201) {
            successfulOps.push(operation.localId);
            offlineService.removePending(operation.localId);
          } else {
            operation.retryCount++;
            failedOps.push(operation);
          }
        } catch (error) {
          console.error(`❌ Erreur synchronisation ${operation.localId}:`, error);
          operation.retryCount++;
          failedOps.push(operation);
        }
      }
      
      // Mettre à jour l'état local
      const updatedPending = offlineService.getPending();
      setPendingOperations(updatedPending);
      
      // Recharger si des opérations ont réussi
      if (successfulOps.length > 0) {
        await loadAllergies(true);
        if (onDataUpdated) onDataUpdated();
        
        showSnackbarMessage(
          `${successfulOps.length} opération${successfulOps.length > 1 ? 's' : ''} synchronisée${successfulOps.length > 1 ? 's' : ''}`,
          'success'
        );
      }
      
      if (failedOps.length > 0) {
        showSnackbarMessage(
          `${failedOps.length} opération${failedOps.length > 1 ? 's' : ''} en échec`,
          'warning'
        );
      }
      
    } catch (error) {
      console.error('❌ Erreur synchronisation globale:', error);
      showSnackbarMessage('Erreur lors de la synchronisation', 'error');
    } finally {
      setSyncing(false);
      setNetworkStatus(NETWORK_STATUS.ONLINE);
    }
  }, [patientId, api, offlineService, loadAllergies, onDataUpdated]);

  // ============================================================================
  // UTILITAIRES MÉMOÏSÉS
  // ============================================================================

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

  const calculateStats = useCallback((allergiesList) => {
    if (!allergiesList || allergiesList.length === 0) {
      return { total: 0, critical: 0, medications: 0, foods: 0, pending: 0, loaded: true };
    }
    
    const criticalAllergies = allergiesList.filter(allergy => {
      const severity = SEVERITY_LEVELS.find(s => s.value === allergy.severity);
      return severity && severity.priority <= 1; // Anaphylaxie ou Sévère
    });
    
    return {
      total: allergiesList.filter(a => !a.isPending).length,
      critical: criticalAllergies.filter(a => !a.isPending).length,
      medications: allergiesList.filter(a => a.type === 'médicament' && !a.isPending).length,
      foods: allergiesList.filter(a => a.type === 'aliment' && !a.isPending).length,
      pending: allergiesList.filter(a => a.isPending).length,
      loaded: true,
    };
  }, []);

  const statistics = useMemo(() => {
    return calculateStats(allergies);
  }, [allergies, calculateStats]);

  const criticalAllergies = useMemo(() => {
    return allergies.filter(allergy => {
      const severity = SEVERITY_LEVELS.find(s => s.value === allergy.severity);
      return severity && severity.priority <= 1;
    });
  }, [allergies]);

  const allAllergies = useMemo(() => {
    // Trier par priorité médicale puis par date
    return [...allergies].sort((a, b) => {
      const severityA = SEVERITY_LEVELS.find(s => s.value === a.severity)?.priority || 99;
      const severityB = SEVERITY_LEVELS.find(s => s.value === b.severity)?.priority || 99;
      
      if (severityA !== severityB) {
        return severityA - severityB; // Priorité médicale d'abord
      }
      
      // Même sévérité, trier par date (plus récent d'abord)
      return new Date(b.diagnosedDate) - new Date(a.diagnosedDate);
    });
  }, [allergies]);

  const filteredAllergies = useMemo(() => {
    let filtered = allAllergies;

    // Filtrer par type
    if (filterType !== 'all') {
      filtered = filtered.filter(allergy => allergy.type === filterType);
    }

    // Filtrer les critiques uniquement
    if (showCriticalOnly) {
      filtered = filtered.filter(allergy => {
        const severity = SEVERITY_LEVELS.find(s => s.value === allergy.severity);
        return severity && severity.priority <= 1;
      });
    }

    // Recherche textuelle
    if (searchTerm.trim()) {
      const search = searchTerm.toLowerCase();
      filtered = filtered.filter(allergy =>
        allergy.name?.toLowerCase().includes(search) ||
        allergy.symptoms?.toLowerCase().includes(search) ||
        allergy.notes?.toLowerCase().includes(search)
      );
    }

    return filtered;
  }, [allAllergies, filterType, showCriticalOnly, searchTerm]);

  // ============================================================================
  // GESTION FORMULAIRE CORRIGÉE
  // ============================================================================

  const validateForm = useCallback(() => {
    const errors = {};
    
    if (!formData.name?.trim()) {
      errors.name = 'Le nom de l\'allergie est requis';
    } else if (formData.name.length > VALIDATION_RULES.maxNameLength) {
      errors.name = `Maximum ${VALIDATION_RULES.maxNameLength} caractères`;
    }
    
    if (!formData.diagnosedDate) {
      errors.diagnosedDate = 'La date de diagnostic est requise';
    } else {
      const inputDate = new Date(formData.diagnosedDate);
      const today = new Date();
      today.setHours(23, 59, 59, 999);
      
      if (isNaN(inputDate.getTime())) {
        errors.diagnosedDate = 'Date invalide';
      } else if (inputDate > today) {
        errors.diagnosedDate = 'La date ne peut pas être dans le futur';
      }
    }
    
    if (formData.symptoms && formData.symptoms.length > VALIDATION_RULES.maxSymptomsLength) {
      errors.symptoms = `Maximum ${VALIDATION_RULES.maxSymptomsLength} caractères`;
    }
    
    if (formData.notes && formData.notes.length > VALIDATION_RULES.maxNotesLength) {
      errors.notes = `Maximum ${VALIDATION_RULES.maxNotesLength} caractères`;
    }
    
    return errors;
  }, [formData]);

  const handleInputChange = useCallback((e) => {
    const { name, value } = e.target;
    
    setFormData(prev => {
      const newFormData = { ...prev, [name]: value };
      
      // AUTO-SAUVEGARDE UNIQUEMENT pour nouvelles allergies (pas en édition)
      if (autoSaveEnabled && !isEditingRef.current) {
        autoSaveForm(newFormData);
      }
      
      return newFormData;
    });
    
    setFormDirty(true);
    
    // Validation en temps réel
    if (formErrors[name]) {
      setFormErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  }, [formErrors, autoSaveEnabled, autoSaveForm]);

  const handleOpenDialog = useCallback((isCritical = false) => {
    // Mettre à jour la référence pour indiquer que ce n'est PAS une édition
    isEditingRef.current = false;
    
    // Vérifier le brouillon existant UNIQUEMENT pour nouvelles allergies
    const draft = offlineService.getDraft();
    
    if (draft) {
      // Si un brouillon existe (et c'est pour une nouvelle allergie), on l'utilise
      setFormData({
        ...draft,
        severity: isCritical ? 'sévère' : draft.severity,
      });
      setHasExistingDraft(true);
      
      if (!snackbar.open) {
        showSnackbarMessage('Brouillon restauré automatiquement', 'info');
      }
    } else {
      // Sinon, formulaire vierge
      setFormData({
        name: '',
        type: 'médicament',
        severity: isCritical ? 'sévère' : 'modérée',
        symptoms: '',
        reactionTime: 'immédiate',
        notes: '',
        diagnosedDate: new Date().toISOString().split('T')[0],
      });
      setHasExistingDraft(false);
    }
    
    setFormErrors({});
    setEditingAllergy(null);
    setOpenDialog(true);
  }, [offlineService, showSnackbarMessage]);

  const handleEditAllergy = useCallback((allergy) => {
    // Ne pas éditer les allergies en attente
    if (allergy.isPending) {
      showSnackbarMessage('Cette allergie est en attente de synchronisation', 'warning');
      return;
    }

    // Mettre à jour la référence pour indiquer que c'est une ÉDITION
    isEditingRef.current = true;
    
    setFormData({
      name: allergy.name,
      type: allergy.type,
      severity: allergy.severity || 'modérée',
      symptoms: allergy.symptoms || '',
      reactionTime: allergy.reactionTime || 'immédiate',
      notes: allergy.notes || '',
      diagnosedDate: allergy.diagnosedDate ? 
        new Date(allergy.diagnosedDate).toISOString().split('T')[0] : 
        new Date().toISOString().split('T')[0],
    });
    
    setFormErrors({});
    setEditingAllergy(allergy);
    setOpenDialog(true);
    setHasExistingDraft(false);
    
    // NETTOYAGE BROUILLON EXISTANT lors d'une édition
    offlineService.clearDraft();
  }, [showSnackbarMessage, offlineService]);

  const handleCloseDialog = useCallback(() => {
    if (!saving) {
      // SAUVEGARDE SYSTEMATIQUE FINALE UNIQUEMENT pour nouvelles allergies
      if (!isEditingRef.current && 
          (formData.name.trim() || formData.symptoms.trim() || formData.notes.trim()) && 
          autoSaveEnabled) {
        
        // TRUE = c'est une nouvelle allergie
        offlineService.saveDraft(formData, true);
        setHasExistingDraft(true);
        console.log('💾 Brouillon sauvegardé avant fermeture (nouvelle allergie)');
      } else {
        // En mode édition ou si vide, on nettoie
        setHasExistingDraft(false);
      }
      
      setOpenDialog(false);
      setEditingAllergy(null);
      setFormDirty(false);
      
      // Réinitialiser la référence d'édition
      isEditingRef.current = false;
    }
  }, [saving, formData, autoSaveEnabled, offlineService]);

  // ============================================================================
  // CRUD OPERATIONS CORRIGÉES
  // ============================================================================

  const handleSaveAllergy = async () => {
    try {
      // Validation
      const errors = validateForm();
      if (Object.keys(errors).length > 0) {
        setFormErrors(errors);
        showSnackbarMessage('Veuillez corriger les erreurs du formulaire', 'error');
        return;
      }

      setSaving(true);
      setNetworkStatus(NETWORK_STATUS.SAVING);

      const allergyData = {
        name: formData.name.trim(),
        type: formData.type,
        severity: formData.severity,
        symptoms: formData.symptoms.trim(),
        reactionTime: formData.reactionTime,
        notes: formData.notes.trim(),
        diagnosedDate: formData.diagnosedDate,
      };

      // Mode hors ligne
      if (networkStatus === NETWORK_STATUS.OFFLINE) {
        console.log('📴 Sauvegarde hors-ligne');
        
        const operationId = offlineService.savePending(
          editingAllergy ? 'update' : 'create',
          allergyData,
          editingAllergy?._id
        );
        
        if (operationId) {
          // Mise à jour immédiate de l'interface
          if (editingAllergy) {
            setAllergies(prev => prev.map(a => 
              a._id === editingAllergy._id 
                ? { ...allergyData, _id: editingAllergy._id, localId: operationId, isPending: true }
                : a
            ));
          } else {
            const newAllergy = {
              ...allergyData,
              localId: operationId,
              _id: `pending_${operationId}`,
              isPending: true,
            };
            setAllergies(prev => [...prev, newAllergy]);
          }
          
          // Mettre à jour les opérations en attente
          setPendingOperations(offlineService.getPending());
          
          // NETTOYAGE BROUILLON après succès
          offlineService.clearDraft();
          setHasExistingDraft(false);
          
          handleCloseDialog();
          showSnackbarMessage(
            'Allergie sauvegardée localement. Synchronisation automatique à la reconnexion.',
            'info'
          );
        }
        
        setSaving(false);
        setNetworkStatus(NETWORK_STATUS.OFFLINE);
        return;
      }

      // Mode en ligne avec fallback hors ligne
      try {
        let response;
        
        if (editingAllergy) {
          // Mise à jour
          if (api.patients?.updateAllergy) {
            response = await api.patients.updateAllergy(
              patientId,
              editingAllergy._id,
              allergyData
            );
          } else {
            response = await api.put(
              `/patients/${patientId}/allergies/${editingAllergy._id}`,
              allergyData
            );
          }
        } else {
          // Création
          if (api.patients?.addAllergy) {
            response = await api.patients.addAllergy(patientId, allergyData);
          } else {
            response = await api.post(
              `/patients/${patientId}/allergies`,
              allergyData
            );
          }
        }

        if (response.status === 200 || response.status === 201) {
          // NETTOYAGE BROUILLON après succès API
          offlineService.clearDraft();
          setHasExistingDraft(false);
          
          await loadAllergies(true);
          if (onDataUpdated) onDataUpdated();
          
          handleCloseDialog();
          showSnackbarMessage(
            editingAllergy ? 'Allergie mise à jour avec succès' : 'Allergie créée avec succès',
            'success'
          );
        }
      } catch (apiError) {
        console.error('❌ Erreur API, fallback hors ligne:', apiError);
        
        // Fallback: sauvegarde locale
        const operationId = offlineService.savePending(
          editingAllergy ? 'update' : 'create',
          allergyData,
          editingAllergy?._id
        );
        
        if (operationId) {
          // Mise à jour immédiate
          if (editingAllergy) {
            setAllergies(prev => prev.map(a => 
              a._id === editingAllergy._id 
                ? { ...allergyData, _id: editingAllergy._id, localId: operationId, isPending: true }
                : a
            ));
          } else {
            const newAllergy = {
              ...allergyData,
              localId: operationId,
              _id: `pending_${operationId}`,
              isPending: true,
            };
            setAllergies(prev => [...prev, newAllergy]);
          }
          
          setPendingOperations(offlineService.getPending());
          
          handleCloseDialog();
          showSnackbarMessage(
            'Erreur réseau. Allergie sauvegardée localement.',
            'warning'
          );
        }
      }
      
    } catch (err) {
      console.error('❌ Erreur sauvegarde:', err);
      showSnackbarMessage(
        err.response?.data?.message || err.message || 'Erreur lors de la sauvegarde',
        'error'
      );
    } finally {
      setSaving(false);
      setNetworkStatus(isOnlineRef.current ? NETWORK_STATUS.ONLINE : NETWORK_STATUS.OFFLINE);
    }
  };

  const handleDeleteConfirm = async () => {
    try {
      setSaving(true);
      
      const { allergyId, isPending } = deleteDialog;
      
      // Suppression d'une opération en attente
      if (isPending) {
        offlineService.removePending(allergyId);
        setAllergies(prev => prev.filter(a => a.localId !== allergyId));
        setPendingOperations(offlineService.getPending());
        showSnackbarMessage('Opération annulée', 'info');
        
        setDeleteDialog({ open: false, allergyId: null, allergyName: '', isPending: false });
        setSaving(false);
        return;
      }
      
      // Suppression normale
      if (networkStatus === NETWORK_STATUS.OFFLINE) {
        // Sauvegarde locale
        const operationId = offlineService.savePending('delete', {}, allergyId);
        
        if (operationId) {
          setAllergies(prev => prev.filter(a => a._id !== allergyId));
          setPendingOperations(offlineService.getPending());
          showSnackbarMessage('Suppression enregistrée localement', 'info');
        }
      } else {
        // Suppression API avec fallback
        try {
          let response;
          
          if (api.patients?.deleteAllergy) {
            response = await api.patients.deleteAllergy(patientId, allergyId);
          } else {
            response = await api.delete(`/patients/${patientId}/allergies/${allergyId}`);
          }

          if (response.status === 200) {
            await loadAllergies(true);
            if (onDataUpdated) onDataUpdated();
            showSnackbarMessage('Allergie supprimée avec succès', 'success');
          }
        } catch (apiError) {
          console.error('❌ Erreur suppression API, fallback local:', apiError);
          
          const operationId = offlineService.savePending('delete', {}, allergyId);
          if (operationId) {
            setAllergies(prev => prev.filter(a => a._id !== allergyId));
            setPendingOperations(offlineService.getPending());
            showSnackbarMessage('Erreur réseau. Suppression enregistrée localement.', 'warning');
          }
        }
      }
      
      setDeleteDialog({ open: false, allergyId: null, allergyName: '', isPending: false });
      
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

  const handleDeleteClick = useCallback((allergy) => {
    setDeleteDialog({
      open: true,
      allergyId: allergy._id || allergy.localId,
      allergyName: allergy.name,
      isPending: allergy.isPending
    });
  }, []);

  // ============================================================================
  // GESTION HORS-LIGNE AVANCÉE
  // ============================================================================

  const handleForceSync = useCallback(async () => {
    if (networkStatus === NETWORK_STATUS.OFFLINE) {
      showSnackbarMessage('Impossible de synchroniser : vous êtes hors ligne', 'warning');
      return;
    }
    
    setSaving(true);
    try {
      await syncPendingOperations();
    } catch (error) {
      console.error('❌ Erreur synchronisation forcée:', error);
      showSnackbarMessage('Erreur lors de la synchronisation', 'error');
    } finally {
      setSaving(false);
    }
  }, [networkStatus, syncPendingOperations, showSnackbarMessage]);

  const handleClearOfflineData = useCallback(() => {
    offlineService.clearAll();
    setPendingOperations([]);
    setAllergies([]);
    setHasExistingDraft(false);
    loadAllergies();
    showSnackbarMessage('Données hors-ligne nettoyées', 'info');
  }, [offlineService, loadAllergies, showSnackbarMessage]);

  // ============================================================================
  // EXPORT AVANCÉ
  // ============================================================================

  const handleExport = useCallback(() => {
    try {
      const exportAllergies = filteredAllergies.filter(a => !a.isPending);
      
      if (exportAllergies.length === 0) {
        showSnackbarMessage('Aucune donnée à exporter', 'warning');
        return;
      }

      const csvHeaders = ['Date diagnostic', 'Type', 'Nom', 'Sévérité', 'Priorité', 'Symptômes', 'Réaction', 'Notes'];
      const csvRows = exportAllergies.map(allergy => {
        const severity = SEVERITY_LEVELS.find(s => s.value === allergy.severity);
        return [
          formatDate(allergy.diagnosedDate),
          ALLERGY_TYPES.find(t => t.value === allergy.type)?.label || allergy.type,
          allergy.name,
          severity?.label || allergy.severity,
          severity?.priority !== undefined ? severity.priority : '',
          allergy.symptoms || '',
          allergy.reactionTime || '',
          allergy.notes || ''
        ];
      });

      const csvContent = [
        csvHeaders.join(','),
        ...csvRows.map(row => row.map(cell => `"${cell}"`).join(','))
      ].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `allergies_patient_${patientId}_${new Date().toISOString().split('T')[0]}.csv`;
      link.click();

      showSnackbarMessage('Export CSV généré avec succès', 'success');
    } catch (err) {
      console.error('❌ Erreur export:', err);
      showSnackbarMessage('Erreur lors de l\'export', 'error');
    }
  }, [filteredAllergies, formatDate, patientId, showSnackbarMessage]);

  // ============================================================================
  // RENDU ULTRA-RAPIDE
  // ============================================================================

  if (initialLoad && loading) {
    return (
      <Box>
        {/* En-tête skeleton ultra-rapide */}
        <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Skeleton variant="circular" width={36} height={36} />
            <Box>
              <Skeleton variant="text" width={180} height={32} />
              <Skeleton variant="text" width={120} height={20} />
            </Box>
          </Box>
          <Skeleton variant="rounded" width={140} height={36} />
        </Box>
        
        {/* Barre de recherche skeleton minimal */}
        <Paper sx={{ p: 2, mb: 3 }}>
          <Grid container spacing={1}>
            <Grid item xs={12} sm={7}>
              <Skeleton variant="rounded" height={38} />
            </Grid>
            <Grid item xs={6} sm={3}>
              <Skeleton variant="rounded" height={38} />
            </Grid>
            <Grid item xs={6} sm={2}>
              <Skeleton variant="rounded" height={38} />
            </Grid>
          </Grid>
        </Paper>
        
        {/* Tableau skeleton (2 lignes seulement) */}
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell sx={{ width: '15%' }}>Date</TableCell>
                <TableCell sx={{ width: '15%' }}>Type</TableCell>
                <TableCell sx={{ width: '25%' }}>Nom</TableCell>
                <TableCell sx={{ width: '15%' }}>Sévérité</TableCell>
                <TableCell sx={{ width: '15%' }}>Réaction</TableCell>
                {canEditMedicalData && <TableCell sx={{ width: '15%' }} align="right">Actions</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              <TableSkeleton rows={2} canEdit={canEditMedicalData} />
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    );
  }

  // ============================================================================
  // RENDU PRINCIPAL CORRIGÉ
  // ============================================================================

  return (
    <Box sx={{ position: 'relative', minHeight: 400 }}>
      {/* Barre de progression */}
      {(saving || syncing) && (
        <LinearProgress sx={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1201 }} />
      )}

      {/* Indicateur réseau */}
      <Box sx={{ position: 'absolute', top: 8, right: 8, zIndex: 100 }}>
        <NetworkStatusIndicator 
          status={networkStatus} 
          pendingCount={pendingOperations.length}
          lastSync={lastSync}
        />
      </Box>

      {/* Alerte allergies critiques */}
      <CriticalAllergiesAlert
        severeAllergies={criticalAllergies}
        onViewCritical={() => setShowCriticalOnly(!showCriticalOnly)}
        onAddCritical={() => handleOpenDialog(true)}
      />

      {/* Panel gestion hors-ligne avec auto-sauvegarde */}
      {networkStatus === NETWORK_STATUS.OFFLINE && (
        <Alert 
          severity="warning" 
          icon={<WifiOffIcon />}
          sx={{ mb: 2 }}
          action={
            <Stack direction="row" spacing={1}>
              <FormControlLabel
                control={
                  <Switch
                    checked={autoSaveEnabled}
                    onChange={(e) => setAutoSaveEnabled(e.target.checked)}
                    color="warning"
                    size="small"
                  />
                }
                label="Auto-save"
                sx={{ mr: 0 }}
              />
              {pendingOperations.length > 0 && (
                <Button 
                  size="small" 
                  onClick={handleForceSync}
                  disabled={syncing}
                  startIcon={<SyncIcon />}
                >
                  {syncing ? 'Synchro...' : 'Sync'}
                </Button>
              )}
            </Stack>
          }
        >
          <Box>
            <Typography variant="body2" fontWeight="medium">
              Mode hors-ligne activé
            </Typography>
            {pendingOperations.length > 0 && (
              <Typography variant="caption" display="block">
                {pendingOperations.length} opération(s) en attente
              </Typography>
            )}
            <AutoSaveIndicator 
              lastSaved={lastAutoSave} 
              isDirty={formDirty} 
              draftExists={hasExistingDraft} 
            />
          </Box>
        </Alert>
      )}

      {/* Notification brouillon disponible UNIQUEMENT pour nouvelles allergies */}
      {hasExistingDraft && !openDialog && canEditMedicalData && (
        <Zoom in={true}>
          <Alert 
            severity="info" 
            icon={<SaveIcon />}
            sx={{ mb: 2 }}
            onClose={() => {
              offlineService.clearDraft();
              setHasExistingDraft(false);
            }}
            action={
              <Button 
                size="small" 
                onClick={() => handleOpenDialog(false)}
                startIcon={<AddIcon />}
              >
                Reprendre
              </Button>
            }
          >
            <Typography variant="body2">
              📝 Brouillon disponible pour une nouvelle allergie
            </Typography>
          </Alert>
        </Zoom>
      )}

      {/* En-tête avec stats */}
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Badge 
            badgeContent={statistics.critical} 
            color="error" 
            invisible={statistics.critical === 0}
            sx={{
              '& .MuiBadge-badge': {
                animation: statistics.critical > 0 ? 'pulse 1.5s infinite' : 'none',
              },
            }}
          >
            <WarningAmberIcon color={statistics.critical > 0 ? "error" : "action"} sx={{ fontSize: 40 }} />
          </Badge>
          <Box>
            <Typography variant="h5" fontWeight="bold">
              Allergies
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {statistics.total} allergie{statistics.total !== 1 ? 's' : ''} 
              {statistics.critical > 0 && ` • ${statistics.critical} critique${statistics.critical !== 1 ? 's' : ''}`}
              {statistics.pending > 0 && ` • ${statistics.pending} en attente`}
              {networkStatus === NETWORK_STATUS.OFFLINE && ' • Hors ligne'}
              {hasExistingDraft && ' • 📝 Brouillon'}
            </Typography>
          </Box>
        </Box>
        
        <Stack direction="row" spacing={1} alignItems="center">
          {pendingOperations.length > 0 && (
            <Tooltip title={`${pendingOperations.length} opération(s) en attente`}>
              <Chip
                icon={<CloudQueueIcon />}
                label={pendingOperations.length}
                color="warning"
                variant="outlined"
                size="small"
                onClick={handleForceSync}
                clickable={networkStatus !== NETWORK_STATUS.OFFLINE}
              />
            </Tooltip>
          )}
          
          {canEditMedicalData && (
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => handleOpenDialog(false)}
              disabled={saving || syncing}
              size="medium"
            >
              Nouvelle allergie
            </Button>
          )}
        </Stack>
      </Box>

      {/* Erreur globale */}
      {error && (
        <Alert 
          severity="warning" 
          sx={{ mb: 3 }} 
          onClose={() => setError(null)}
          action={
            <Button color="inherit" size="small" onClick={() => loadAllergies(true)}>
              Réessayer
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {/* Filtres et recherche ultra-rapides */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={1} alignItems="center">
          <Grid item xs={12} sm={7}>
            <TextField
              fullWidth
              size="small"
              placeholder="Rechercher une allergie..."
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
                    <IconButton size="small" onClick={() => setSearchInput('')}>
                      <ClearIcon fontSize="small" />
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
          </Grid>
          
          <Grid item xs={6} sm={2}>
            <TextField
              select
              fullWidth
              size="small"
              label="Type"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
            >
              <MenuItem value="all">Tous</MenuItem>
              {ALLERGY_TYPES.map(type => (
                <MenuItem key={type.value} value={type.value}>
                  {type.label}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          
          <Grid item xs={6} sm={1}>
            <Tooltip title={showCriticalOnly ? "Toutes les allergies" : "Critiques uniquement"}>
              <Button
                fullWidth
                variant={showCriticalOnly ? "contained" : "outlined"}
                color="error"
                onClick={() => setShowCriticalOnly(!showCriticalOnly)}
                disabled={criticalAllergies.length === 0}
                size="small"
                sx={{ minWidth: 'auto' }}
              >
                {showCriticalOnly ? 'Tous' : 'Critique'}
                {criticalAllergies.length > 0 && (
                  <Badge
                    badgeContent={criticalAllergies.length}
                    color="error"
                    sx={{ '& .MuiBadge-badge': { fontSize: '0.5rem', height: 14, minWidth: 14 } }}
                  />
                )}
              </Button>
            </Tooltip>
          </Grid>
          
          <Grid item xs={12} sm={2}>
            <Tooltip title="Exporter en CSV">
              <Button
                fullWidth
                variant="outlined"
                startIcon={<DownloadIcon />}
                onClick={handleExport}
                disabled={filteredAllergies.filter(a => !a.isPending).length === 0}
                size="small"
              >
                Export
              </Button>
            </Tooltip>
          </Grid>
        </Grid>
      </Paper>

      {/* Tableau des allergies */}
      {filteredAllergies.length === 0 ? (
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          {networkStatus === NETWORK_STATUS.OFFLINE ? (
            <>
              <WifiOffIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 2 }} />
              <Typography variant="h6" color="text.secondary" gutterBottom>
                Mode hors ligne
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {canEditMedicalData 
                  ? 'Vous pouvez ajouter des allergies. Elles seront synchronisées à la reconnexion.'
                  : 'Les données peuvent être limitées en mode hors ligne.'}
              </Typography>
              {hasExistingDraft && (
                <Button 
                  variant="outlined" 
                  startIcon={<SaveIcon />}
                  onClick={() => handleOpenDialog(false)}
                  sx={{ mt: 2 }}
                >
                  Reprendre le brouillon
                </Button>
              )}
            </>
          ) : (
            <>
              <WarningAmberIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 2 }} />
              <Typography variant="h6" color="text.secondary" gutterBottom>
                Aucune allergie trouvée
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {searchTerm || filterType !== 'all' || showCriticalOnly
                  ? 'Aucune allergie ne correspond aux critères'
                  : canEditMedicalData 
                    ? 'Ajoutez la première allergie pour ce patient'
                    : 'Ce patient n\'a aucune allergie enregistrée'}
              </Typography>
            </>
          )}
        </Paper>
      ) : (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell sx={{ width: '15%' }}>Date diagnostic</TableCell>
                <TableCell sx={{ width: '15%' }}>Type</TableCell>
                <TableCell sx={{ width: '25%' }}>Nom / Symptômes</TableCell>
                <TableCell sx={{ width: '15%' }}>Sévérité</TableCell>
                <TableCell sx={{ width: '15%' }}>Réaction</TableCell>
                {canEditMedicalData && <TableCell sx={{ width: '15%' }} align="right">Actions</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredAllergies.map(allergy => (
                <AllergyRow
                  key={allergy._id || allergy.localId}
                  allergy={allergy}
                  canEditMedicalData={canEditMedicalData}
                  saving={saving || syncing}
                  onEdit={handleEditAllergy}
                  onDelete={handleDeleteClick}
                  formatDate={formatDate}
                  isCritical={criticalAllergies.some(ca => ca._id === allergy._id)}
                  isPending={allergy.isPending}
                />
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Bouton d'ajout rapide */}
      {canEditMedicalData && (
        <QuickAddFab 
          onClick={() => handleOpenDialog(false)} 
          disabled={saving || syncing}
          onAddCritical={() => handleOpenDialog(true)}
        />
      )}

      {/* Dialogue d'ajout/modification CORRIGÉ */}
      {openDialog && (
        <Dialog
          open={openDialog}
          onClose={() => !saving && handleCloseDialog()}
          maxWidth="sm"
          fullWidth
          TransitionComponent={Fade}
          disableEscapeKeyDown={saving}
        >
          {saving && <LinearProgress sx={{ position: 'absolute', top: 0, left: 0, right: 0 }} />}
          
          <DialogTitle sx={{ pb: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              {editingAllergy ? <EditIcon color="primary" /> : <AddIcon color="primary" />}
              <Typography variant="h6">
                {editingAllergy ? 'Modifier l\'allergie' : 'Nouvelle allergie'}
              </Typography>
              {networkStatus === NETWORK_STATUS.OFFLINE && (
                <Chip
                  label="Hors ligne"
                  size="small"
                  color="warning"
                  icon={<WifiOffIcon />}
                  sx={{ ml: 1 }}
                />
              )}
              {hasExistingDraft && !editingAllergy && (
                <Chip
                  label="Brouillon restauré"
                  size="small"
                  color="info"
                  icon={<SaveIcon />}
                  sx={{ ml: 1 }}
                />
              )}
              <AutoSaveIndicator 
                lastSaved={lastAutoSave} 
                isDirty={formDirty} 
                draftExists={hasExistingDraft && !editingAllergy} 
              />
            </Box>
          </DialogTitle>
          
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Nom de l'allergie *"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  required
                  error={!!formErrors.name}
                  helperText={formErrors.name || `${formData.name.length}/${VALIDATION_RULES.maxNameLength}`}
                  placeholder="Ex: Pénicilline, Arachides"
                  inputProps={{ maxLength: VALIDATION_RULES.maxNameLength }}
                  disabled={saving}
                  autoFocus
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <TextField
                  select
                  fullWidth
                  label="Type *"
                  name="type"
                  value={formData.type}
                  onChange={handleInputChange}
                  required
                  error={!!formErrors.type}
                  helperText={formErrors.type}
                  disabled={saving}
                >
                  {ALLERGY_TYPES.map(type => (
                    <MenuItem key={type.value} value={type.value}>
                      {type.icon} {type.label}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <TextField
                  select
                  fullWidth
                  label="Sévérité *"
                  name="severity"
                  value={formData.severity}
                  onChange={handleInputChange}
                  required
                  error={!!formErrors.severity}
                  helperText={formErrors.severity}
                  disabled={saving}
                >
                  {SEVERITY_LEVELS.map(level => (
                    <MenuItem key={level.value} value={level.value}>
                      {level.icon} {level.label}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <TextField
                  select
                  fullWidth
                  label="Temps de réaction"
                  name="reactionTime"
                  value={formData.reactionTime}
                  onChange={handleInputChange}
                  disabled={saving}
                >
                  {REACTION_TIMES.map(time => (
                    <MenuItem key={time.value} value={time.value}>
                      {time.label}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  type="date"
                  label="Date de diagnostic *"
                  name="diagnosedDate"
                  value={formData.diagnosedDate}
                  onChange={handleInputChange}
                  required
                  error={!!formErrors.diagnosedDate}
                  helperText={formErrors.diagnosedDate}
                  InputLabelProps={{ shrink: true }}
                  inputProps={{ max: new Date().toISOString().split('T')[0] }}
                  disabled={saving}
                />
              </Grid>
              
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  multiline
                  rows={3}
                  label="Symptômes"
                  name="symptoms"
                  value={formData.symptoms}
                  onChange={handleInputChange}
                  error={!!formErrors.symptoms}
                  helperText={formErrors.symptoms || `${formData.symptoms.length}/${VALIDATION_RULES.maxSymptomsLength}`}
                  placeholder="Décrivez les symptômes observés..."
                  inputProps={{ maxLength: VALIDATION_RULES.maxSymptomsLength }}
                  disabled={saving}
                />
              </Grid>
              
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  multiline
                  rows={2}
                  label="Notes complémentaires"
                  name="notes"
                  value={formData.notes}
                  onChange={handleInputChange}
                  error={!!formErrors.notes}
                  helperText={formErrors.notes || `${formData.notes.length}/${VALIDATION_RULES.maxNotesLength}`}
                  placeholder="Informations complémentaires..."
                  inputProps={{ maxLength: VALIDATION_RULES.maxNotesLength }}
                  disabled={saving}
                />
              </Grid>
              
              {/* Indicateur auto-sauvegarde UNIQUEMENT pour nouvelles allergies */}
              {autoSaveEnabled && !editingAllergy && (
                <Grid item xs={12}>
                  <Typography 
                    variant="caption" 
                    color="text.secondary"
                    sx={{ 
                      display: 'block', 
                      fontStyle: 'italic',
                      fontSize: '0.75rem',
                      textAlign: 'center'
                    }}
                  >
                    💾 Auto-sauvegarde locale activée
                  </Typography>
                </Grid>
              )}
              
              {networkStatus === NETWORK_STATUS.OFFLINE && (
                <Grid item xs={12}>
                  <Alert severity="info" icon={<CloudOffIcon />}>
                    <Typography variant="body2">
                      ⚡ Mode hors-ligne activé. Cette allergie sera sauvegardée localement et synchronisée automatiquement à la reconnexion.
                    </Typography>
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
            >
              {hasExistingDraft && !editingAllergy ? 'Fermer et conserver' : 'Annuler'}
            </Button>
            <Button 
              onClick={handleSaveAllergy} 
              variant="contained"
              disabled={saving}
              startIcon={saving ? <CircularProgress size={20} /> : networkStatus === NETWORK_STATUS.OFFLINE ? <CloudOffIcon /> : <SaveIcon />}
            >
              {saving ? 'Enregistrement...' : (
                networkStatus === NETWORK_STATUS.OFFLINE 
                  ? 'Sauvegarder localement' 
                  : (editingAllergy ? 'Modifier' : 'Ajouter')
              )}
            </Button>
          </DialogActions>
        </Dialog>
      )}

      {/* Dialogue de suppression */}
      {deleteDialog.open && (
        <Dialog
          open={deleteDialog.open}
          onClose={() => !saving && setDeleteDialog({ open: false, allergyId: null, allergyName: '', isPending: false })}
          TransitionComponent={Fade}
          disableEscapeKeyDown={saving}
        >
          {saving && <LinearProgress sx={{ position: 'absolute', top: 0, left: 0, right: 0 }} />}
          
          <DialogTitle sx={{ pb: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <ErrorIcon color="error" />
              <Typography variant="h6">
                {deleteDialog.isPending ? "Annuler l'opération" : "Confirmer la suppression"}
              </Typography>
            </Box>
          </DialogTitle>
          
          <DialogContent>
            <Typography sx={{ mb: 2 }}>
              {deleteDialog.isPending 
                ? `Voulez-vous annuler l'opération pour "${deleteDialog.allergyName}" ?`
                : `Êtes-vous sûr de vouloir supprimer l'allergie "${deleteDialog.allergyName}" ?`
              }
            </Typography>
            
            {deleteDialog.isPending ? (
              <Alert severity="info">
                <Typography variant="body2">
                  Cette opération en attente de synchronisation sera supprimée définitivement.
                </Typography>
              </Alert>
            ) : networkStatus === NETWORK_STATUS.OFFLINE ? (
              <Alert severity="info">
                <Typography variant="body2">
                  Mode hors-ligne activé. La suppression sera enregistrée localement et synchronisée à la reconnexion.
                </Typography>
              </Alert>
            ) : (
              <Alert severity="warning">
                <Typography variant="body2">
                  ⚠️ Cette action est irréversible. Toutes les données associées seront définitivement perdues.
                </Typography>
              </Alert>
            )}
          </DialogContent>
          
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button 
              onClick={() => setDeleteDialog({ open: false, allergyId: null, allergyName: '', isPending: false })}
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
              {saving ? 'Traitement...' : (deleteDialog.isPending ? "Annuler l'opération" : 'Supprimer')}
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

Allergies.propTypes = {
  patientId: PropTypes.string.isRequired,
  patientData: PropTypes.shape({
    patient: PropTypes.shape({
      allergies: PropTypes.array,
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
      getAllergies: PropTypes.func,
      addAllergy: PropTypes.func,
      updateAllergy: PropTypes.func,
      deleteAllergy: PropTypes.func,
    }),
  }).isRequired,
  showSnackbar: PropTypes.func,
};

Allergies.defaultProps = {
  onDataUpdated: () => {},
  showSnackbar: null,
};

export default Allergies;