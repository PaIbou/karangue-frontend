// src/patients/Treatments.js
import React, { useState, useEffect, useMemo, useCallback } from 'react';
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
  Card,
  CardContent,
  LinearProgress,
  TableSortLabel,
  Snackbar,
  useMediaQuery,
  Avatar,
  Divider,
  Collapse,
  useTheme,
  Skeleton,
} from '@mui/material';
import MedicalServicesIcon from '@mui/icons-material/MedicalServices';
import SearchIcon from '@mui/icons-material/Search';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PendingIcon from '@mui/icons-material/Pending';
import EventIcon from '@mui/icons-material/Event';
import WarningIcon from '@mui/icons-material/Warning';
import DownloadIcon from '@mui/icons-material/Download';
import FilterListIcon from '@mui/icons-material/FilterList';
import LocalHospitalIcon from '@mui/icons-material/LocalHospital';
import HealingIcon from '@mui/icons-material/Healing';
import BloodtypeIcon from '@mui/icons-material/Bloodtype';
import AirIcon from '@mui/icons-material/Air';
import SpaIcon from '@mui/icons-material/Spa';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import InfoIcon from '@mui/icons-material/Info';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import PharmacyIcon from '@mui/icons-material/LocalPharmacy';
import BatchIcon from '@mui/icons-material/Inventory';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import NoteAddIcon from '@mui/icons-material/NoteAdd';
import StopCircleIcon from '@mui/icons-material/StopCircle';
import DateRangeIcon from '@mui/icons-material/DateRange';
import DeleteIcon from '@mui/icons-material/Delete';
import HistoryIcon from '@mui/icons-material/History';
import axios from 'axios';

// ==================== CONSTANTES ====================
const ADMINISTRATION_ROUTES = [
  { value: 'orale', label: 'Orale', icon: <LocalHospitalIcon />, color: '#4caf50', emoji: '💊' },
  { value: 'intraveineuse', label: 'Intraveineuse', icon: <BloodtypeIcon />, color: '#2196f3', emoji: '💉' },
  { value: 'intramusculaire', label: 'Intramusculaire', icon: <HealingIcon />, color: '#673ab7', emoji: '💉' },
  { value: 'sous-cutanée', label: 'Sous-cutanée', icon: <BloodtypeIcon />, color: '#ff9800', emoji: '🩹' },
  { value: 'topique', label: 'Topique', icon: <SpaIcon />, color: '#ff5722', emoji: '🧴' },
  { value: 'inhalée', label: 'Inhalée', icon: <AirIcon />, color: '#00bcd4', emoji: '💨' },
  { value: 'rectale', label: 'Rectale', icon: <LocalHospitalIcon />, color: '#795548', emoji: '🔵' },
  { value: 'autre', label: 'Autre', icon: <MedicalServicesIcon />, color: '#9e9e9e', emoji: '❓' },
];

const FREQUENCIES = [
  { value: '1 fois/jour', label: '1 fois par jour', emoji: '①' },
  { value: '2 fois/jour', label: '2 fois par jour', emoji: '②' },
  { value: '3 fois/jour', label: '3 fois par jour', emoji: '③' },
  { value: '4 fois/jour', label: '4 fois par jour', emoji: '④' },
  { value: 'Toutes les 6h', label: 'Toutes les 6 heures', emoji: '⏰' },
  { value: 'Toutes les 8h', label: 'Toutes les 8 heures', emoji: '⏰' },
  { value: 'Toutes les 12h', label: 'Toutes les 12 heures', emoji: '⏰' },
  { value: 'Au besoin (PRN)', label: 'Au besoin (PRN)', emoji: 'ℹ️' },
  { value: 'Hebdomadaire', label: 'Hebdomadaire', emoji: '📅' },
  { value: 'Dose unique', label: 'Dose unique', emoji: '⚡' },
];

const STATUS_FILTERS = [
  { value: 'all', label: 'Tous statuts', color: 'default', icon: <FilterListIcon /> },
  { value: 'active', label: 'Actifs', color: 'success', icon: <CheckCircleIcon /> },
  { value: 'expiring_soon', label: 'Expirent bientôt', color: 'warning', icon: <WarningIcon /> },
  { value: 'expired', label: 'Expirés', color: 'error', icon: <EventIcon /> },
  { value: 'inactive', label: 'Inactifs', color: 'default', icon: <PendingIcon /> },
  { value: 'scheduled', label: 'Planifiés', color: 'info', icon: <CalendarTodayIcon /> },
];

// ==================== UTILITAIRES ====================
const formatDate = (dateString) => {
  if (!dateString) return '—';
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return 'Date invalide';
    return date.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  } catch {
    return '—';
  }
};

const formatDateTime = (dateString) => {
  if (!dateString) return '—';
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return 'Date invalide';
    return date.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '—';
  }
};

const calculateTreatmentStatus = (treatment) => {
  const now = new Date();
  const startDate = new Date(treatment.startDate);
  const endDate = treatment.endDate ? new Date(treatment.endDate) : null;
  
  if (treatment.active === false) return 'inactive';
  if (startDate > now) return 'scheduled';
  if (!endDate || endDate > now) {
    if (endDate) {
      const daysUntilExpiry = Math.ceil((endDate - now) / (1000 * 60 * 60 * 24));
      if (daysUntilExpiry <= 7 && daysUntilExpiry > 0) return 'expiring_soon';
    }
    return 'active';
  }
  return 'expired';
};

const getDaysUntilExpiry = (treatment) => {
  if (!treatment.endDate) return null;
  try {
    const endDate = new Date(treatment.endDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffTime = endDate - today;
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  } catch {
    return null;
  }
};

// ==================== COMPOSANTS ENFANTS ====================

/**
 * Statistiques rapides des traitements
 */
const TreatmentStats = React.memo(({ treatments }) => {
  const theme = useTheme();
  
  const stats = useMemo(() => {
    const active = treatments.filter(t => {
      const status = calculateTreatmentStatus(t);
      return status === 'active';
    }).length;
    
    const expiringSoon = treatments.filter(t => {
      const status = calculateTreatmentStatus(t);
      return status === 'expiring_soon';
    }).length;
    
    const expired = treatments.filter(t => {
      const status = calculateTreatmentStatus(t);
      return status === 'expired';
    }).length;
    
    const scheduled = treatments.filter(t => {
      const status = calculateTreatmentStatus(t);
      return status === 'scheduled';
    }).length;
    
    const fromPrescriptions = treatments.filter(t => t.prescriptionId).length;
    const total = treatments.length;
    
    return { active, expiringSoon, expired, scheduled, fromPrescriptions, total };
  }, [treatments]);

  const statCards = [
    { label: 'Total', value: stats.total, color: theme.palette.primary.main, icon: <MedicalServicesIcon /> },
    { label: 'Actifs', value: stats.active, color: theme.palette.success.main, icon: <CheckCircleIcon /> },
    { label: 'Expirent bientôt', value: stats.expiringSoon, color: theme.palette.warning.main, icon: <WarningIcon /> },
    { label: 'Expirés', value: stats.expired, color: theme.palette.error.main, icon: <EventIcon /> },
    { label: 'Planifiés', value: stats.scheduled, color: theme.palette.info.main, icon: <CalendarTodayIcon /> },
    { label: 'Prescriptions', value: stats.fromPrescriptions, color: theme.palette.secondary.main, icon: <ReceiptLongIcon /> },
  ];

  return (
    <Grid container spacing={2} sx={{ mb: 3 }}>
      {statCards.map((stat, index) => (
        <Grid item xs={6} sm={4} md={2} key={index}>
          <Card 
            variant="outlined" 
            sx={{ 
              height: '100%',
              borderLeft: `4px solid ${stat.color}`,
              transition: 'transform 0.2s, box-shadow 0.2s',
              '&:hover': {
                transform: 'translateY(-2px)',
                boxShadow: 2,
              }
            }}
          >
            <CardContent sx={{ p: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Avatar sx={{ bgcolor: `${stat.color}20`, color: stat.color, width: 32, height: 32, mr: 1 }}>
                  {stat.icon}
                </Avatar>
                <Box sx={{ flexGrow: 1 }}>
                  <Typography variant="caption" color="text.secondary" noWrap>
                    {stat.label}
                  </Typography>
                  <Typography variant="h5" fontWeight="bold" color={stat.color}>
                    {stat.value}
                  </Typography>
                </Box>
              </Box>
              <LinearProgress 
                variant="determinate" 
                value={stat.label === 'Total' ? 100 : Math.min((stat.value / Math.max(treatments.length, 1)) * 100, 100)}
                sx={{ 
                  height: 4, 
                  borderRadius: 2,
                  backgroundColor: `${stat.color}20`,
                  '& .MuiLinearProgress-bar': {
                    backgroundColor: stat.color,
                    borderRadius: 2,
                  }
                }}
              />
            </CardContent>
          </Card>
        </Grid>
      ))}
    </Grid>
  );
});

/**
 * Filtres de la liste des traitements
 */
const TreatmentFilters = React.memo(({ 
  searchTerm, 
  onSearchChange, 
  statusFilter, 
  onStatusChange,
  routeFilter,
  onRouteChange 
}) => {
  return (
    <Box sx={{ 
      display: 'flex', 
      flexWrap: 'wrap', 
      gap: 2, 
      mb: 3,
      alignItems: 'center',
      justifyContent: 'space-between'
    }}>
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        <TextField
          select
          size="small"
          value={statusFilter}
          onChange={(e) => onStatusChange(e.target.value)}
          sx={{ minWidth: 180 }}
        >
          {STATUS_FILTERS.map(option => (
            <MenuItem key={option.value} value={option.value}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {React.cloneElement(option.icon, { fontSize: 'small' })}
                {option.label}
              </Box>
            </MenuItem>
          ))}
        </TextField>
        
        <TextField
          select
          size="small"
          value={routeFilter}
          onChange={(e) => onRouteChange(e.target.value)}
          sx={{ minWidth: 180 }}
        >
          <MenuItem value="all">
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <FilterListIcon fontSize="small" />
              Toutes voies
            </Box>
          </MenuItem>
          {ADMINISTRATION_ROUTES.map(route => (
            <MenuItem key={route.value} value={route.value}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Avatar sx={{ width: 24, height: 24, bgcolor: route.color, fontSize: '0.75rem', mr: 1 }}>
                  {route.emoji}
                </Avatar>
                {route.label}
              </Box>
            </MenuItem>
          ))}
        </TextField>
      </Box>
      
      <TextField
        size="small"
        placeholder="Rechercher un traitement..."
        value={searchTerm}
        onChange={(e) => onSearchChange(e.target.value)}
        sx={{ minWidth: 250 }}
        InputProps={{
          startAdornment: <SearchIcon sx={{ mr: 1, color: 'action.active' }} />,
          endAdornment: searchTerm && (
            <IconButton size="small" onClick={() => onSearchChange('')}>
              <DeleteIcon fontSize="small" />
            </IconButton>
          ),
        }}
      />
    </Box>
  );
});

/**
 * Badge source du traitement (ordonnance ou saisie manuelle)
 */
const SourceBadge = React.memo(({ treatment, onViewPrescription }) => {
  if (treatment.prescriptionId) {
    return (
      <Tooltip 
        title={
          <Box>
            <Typography variant="body2" fontWeight="bold">
              Issu d'une ordonnance officielle
            </Typography>
            <Typography variant="caption">
              N° prescription: RX-{treatment.prescriptionNumber || 
                treatment.prescriptionId?.substring(treatment.prescriptionId.length - 6)}
            </Typography>
            {treatment.prescriptionDate && (
              <Typography variant="caption" display="block">
                Prescrit le: {formatDate(treatment.prescriptionDate)}
              </Typography>
            )}
          </Box>
        }
      >
        <Button
          variant="contained"
          size="small"
          startIcon={<ReceiptLongIcon sx={{ fontSize: '0.9rem !important' }} />}
          onClick={() => onViewPrescription(treatment)}
          sx={{
            backgroundColor: '#e0f2fe',
            color: '#0369a1',
            fontWeight: 'bold',
            textTransform: 'none',
            fontSize: '0.75rem',
            height: 24,
            minWidth: 'auto',
            px: 1,
            '&:hover': { 
              backgroundColor: '#bae6fd',
              transform: 'scale(1.05)'
            },
            transition: 'all 0.2s',
            border: '1px solid rgba(3, 105, 161, 0.2)',
          }}
        >
          Ordonnance
        </Button>
      </Tooltip>
    );
  }
  
  return (
    <Chip
      label="Saisie manuelle"
      size="small"
      variant="outlined"
      sx={{ 
        color: '#94a3b8', 
        borderStyle: 'dashed',
        fontSize: '0.75rem',
        height: 24,
        borderColor: '#cbd5e1',
        backgroundColor: 'rgba(248, 250, 252, 0.8)'
      }}
    />
  );
});

/**
 * Dialogue d'ajout de note médicale
 */
const AddNoteDialog = ({ open, onClose, treatment, patientId, onSuccess, showSnackbar }) => {
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!note.trim()) return;
    
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      // await axios.patch(
      //   `http://localhost:5000/api/treatments/${patientId}/${treatment._id}/notes`,
      //   { note: note.trim() },
      //   { headers: { Authorization: `Bearer ${token}` } }
      // );

      await axios.patch(
        `http://localhost:5000/api/patients/${patientId}/treatments/${treatment._id}/notes`,
        { note: note.trim() },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      showSnackbar('Note ajoutée avec succès', 'success');
      setNote('');
      onSuccess();
      onClose();
    } catch (error) {
      console.error('❌ Erreur ajout note:', error);
      showSnackbar('Erreur lors de l\'ajout de la note', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ bgcolor: 'primary.main', color: 'white', py: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <NoteAddIcon />
          <Typography variant="h6">Ajouter une note de suivi</Typography>
        </Box>
      </DialogTitle>
      <DialogContent sx={{ pt: 3 }}>
        <Typography variant="subtitle2" gutterBottom>
          Traitement: {treatment?.medicationName} - {treatment?.dosage}
        </Typography>
        <TextField
          multiline
          rows={4}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          label="Note médicale"
          fullWidth
          margin="normal"
          placeholder="Observations, effets secondaires, évolution..."
          disabled={loading}
        />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={loading}>
          Annuler
        </Button>
        <Button 
          onClick={handleSubmit} 
          variant="contained"
          disabled={!note.trim() || loading}
          startIcon={loading ? <CircularProgress size={20} /> : <NoteAddIcon />}
        >
          {loading ? 'Enregistrement...' : 'Enregistrer'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

/**
 * Dialogue d'arrêt de traitement
 */
const StopTreatmentDialog = ({ open, onClose, treatment, patientId, onSuccess, showSnackbar }) => {
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  const handleStop = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      // await axios.patch(
      //   `http://localhost:5000/api/treatments/${patientId}/${treatment._id}/status`,
      //   { 
      //     status: 'stopped',
      //     reason: reason.trim() || 'Arrêt prématuré par le médecin'
      //   },
      //   { headers: { Authorization: `Bearer ${token}` } }
      // );

      await axios.patch(
        `http://localhost:5000/api/patients/${patientId}/treatments/${treatment._id}/status`,
        { status: 'stopped', reason: reason.trim() || 'Arrêt prématuré par le médecin' },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      showSnackbar('Traitement arrêté avec succès', 'success');
      onSuccess();
      onClose();
    } catch (error) {
      console.error('❌ Erreur arrêt traitement:', error);
      showSnackbar('Erreur lors de l\'arrêt du traitement', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ bgcolor: 'error.main', color: 'white', py: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <StopCircleIcon />
          <Typography variant="h6">Arrêter le traitement</Typography>
        </Box>
      </DialogTitle>
      <DialogContent sx={{ pt: 3 }}>
        <Alert severity="warning" sx={{ mb: 2 }}>
          Vous êtes sur le point d'arrêter ce traitement prématurément.
        </Alert>
        
        <Typography variant="subtitle2" gutterBottom>
          Traitement: {treatment?.medicationName} - {treatment?.dosage}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Début: {formatDate(treatment?.startDate)} | Fin prévue: {formatDate(treatment?.endDate)}
        </Typography>
        
        <TextField
          multiline
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          label="Raison de l'arrêt (optionnelle)"
          placeholder="Effets secondaires, inefficacité, alternative thérapeutique..."
          fullWidth
          margin="normal"
          disabled={loading}
        />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={loading}>
          Annuler
        </Button>
        <Button 
          onClick={handleStop} 
          color="error" 
          variant="contained"
          disabled={loading}
          startIcon={loading ? <CircularProgress size={20} /> : <StopCircleIcon />}
        >
          {loading ? 'Arrêt...' : 'Confirmer l\'arrêt'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

/**
 * Dialogue de prolongation de traitement
 */
const ExtendTreatmentDialog = ({ open, onClose, treatment, patientId, onSuccess, showSnackbar }) => {
  const [newEndDate, setNewEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (treatment?.endDate) {
      const date = new Date(treatment.endDate);
      date.setMonth(date.getMonth() + 1);
      setNewEndDate(date.toISOString().split('T')[0]);
    }
  }, [treatment]);

  const handleExtend = async () => {
    if (!newEndDate) return;
    
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      // await axios.patch(
      //   `http://localhost:5000/api/treatments/${patientId}/${treatment._id}/extend`,
      //   { 
      //     newEndDate,
      //     reason: reason.trim() || 'Prolongation du traitement'
      //   },
      //   { headers: { Authorization: `Bearer ${token}` } }
      // );

      await axios.patch(
        `http://localhost:5000/api/patients/${patientId}/treatments/${treatment._id}/extend`,
        { newEndDate, reason: reason.trim() || 'Prolongation du traitement' },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      showSnackbar('Traitement prolongé avec succès', 'success');
      onSuccess();
      onClose();
    } catch (error) {
      console.error('❌ Erreur prolongation:', error);
      showSnackbar('Erreur lors de la prolongation', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ bgcolor: 'info.main', color: 'white', py: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <DateRangeIcon />
          <Typography variant="h6">Prolonger le traitement</Typography>
        </Box>
      </DialogTitle>
      <DialogContent sx={{ pt: 3 }}>
        <Typography variant="subtitle2" gutterBottom>
          Traitement: {treatment?.medicationName} - {treatment?.dosage}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Date de fin actuelle: {formatDate(treatment?.endDate)}
        </Typography>
        
        <TextField
          type="date"
          value={newEndDate}
          onChange={(e) => setNewEndDate(e.target.value)}
          label="Nouvelle date de fin"
          InputLabelProps={{ shrink: true }}
          inputProps={{ 
            min: treatment?.endDate ? new Date(treatment.endDate).toISOString().split('T')[0] : undefined
          }}
          fullWidth
          margin="normal"
          disabled={loading}
          required
        />
        
        <TextField
          multiline
          rows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          label="Raison de la prolongation (optionnelle)"
          placeholder="Poursuite du traitement, réévaluation..."
          fullWidth
          margin="normal"
          disabled={loading}
        />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={loading}>
          Annuler
        </Button>
        <Button 
          onClick={handleExtend} 
          variant="contained"
          color="info"
          disabled={!newEndDate || loading}
          startIcon={loading ? <CircularProgress size={20} /> : <DateRangeIcon />}
        >
          {loading ? 'Prolongation...' : 'Prolonger'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

/**
 * Détail d'un traitement (modal read-only) - VERSION CORRIGÉE AVEC HISTORIQUE COMPLET
 */
const TreatmentDetailDialog = React.memo(({ 
  open, 
  onClose, 
  treatment, 
  patientId,
  onAddNote,
  onStopTreatment,
  onExtendTreatment,
  onViewPrescription,
  canEditMedicalData,
  showSnackbar
}) => {
  const theme = useTheme();
  const [notesExpanded, setNotesExpanded] = useState(false);
  const [extensionsExpanded, setExtensionsExpanded] = useState(false);
  
  if (!treatment) return null;
  
  const status = calculateTreatmentStatus(treatment);
  const routeInfo = ADMINISTRATION_ROUTES.find(r => r.value === treatment.route);
  const daysUntilExpiry = getDaysUntilExpiry(treatment);
  const frequencyInfo = FREQUENCIES.find(f => f.value === treatment.frequency);
  
  const getStatusConfig = (status) => {
    const configs = {
      active: { label: 'Actif', color: 'success', icon: <CheckCircleIcon /> },
      expiring_soon: { label: 'Expire bientôt', color: 'warning', icon: <WarningIcon /> },
      expired: { label: 'Expiré', color: 'error', icon: <EventIcon /> },
      inactive: { label: 'Inactif', color: 'default', icon: <PendingIcon /> },
      scheduled: { label: 'Planifié', color: 'info', icon: <CalendarTodayIcon /> },
    };
    return configs[status] || configs.inactive;
  };
  
  const statusConfig = getStatusConfig(status);
  
  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth scroll="paper">
      <DialogTitle sx={{ 
        bgcolor: routeInfo?.color || theme.palette.primary.main,
        color: 'white',
        py: 2
      }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Avatar sx={{ bgcolor: 'rgba(255,255,255,0.2)', width: 40, height: 40 }}>
            {routeInfo?.emoji}
          </Avatar>
          <Box sx={{ flex: 1 }}>
            <Typography variant="h6" fontWeight="bold">
              {treatment.medicationName}
            </Typography>
            {treatment.genericName && (
              <Typography variant="caption" sx={{ opacity: 0.9 }}>
                {treatment.genericName}
              </Typography>
            )}
          </Box>
          <Chip 
            icon={statusConfig.icon}
            label={statusConfig.label}
            size="small"
            sx={{ 
              bgcolor: 'white',
              color: statusConfig.color === 'success' ? theme.palette.success.main :
                     statusConfig.color === 'warning' ? theme.palette.warning.main :
                     statusConfig.color === 'error' ? theme.palette.error.main :
                     statusConfig.color === 'info' ? theme.palette.info.main :
                     theme.palette.text.primary,
              fontWeight: 'bold'
            }}
          />
        </Box>
      </DialogTitle>
      
      <DialogContent dividers sx={{ p: 3 }}>
        <Grid container spacing={3}>
          {/* Colonne gauche - Infos prescription */}
          <Grid item xs={12} md={6}>
            <Typography variant="subtitle2" color="primary" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
              <ReceiptLongIcon sx={{ mr: 1, fontSize: '1.1rem' }} />
              INFORMATIONS PRESCRIPTION
            </Typography>
            
            <Box sx={{ mt: 2 }}>
              <Box sx={{ display: 'flex', mb: 1.5 }}>
                <Typography variant="body2" color="text.secondary" sx={{ minWidth: 120 }}>
                  Dosage
                </Typography>
                <Typography variant="body2" fontWeight="medium">
                  {treatment.dosage}
                </Typography>
              </Box>
              
              <Box sx={{ display: 'flex', mb: 1.5 }}>
                <Typography variant="body2" color="text.secondary" sx={{ minWidth: 120 }}>
                  Fréquence
                </Typography>
                <Typography variant="body2" fontWeight="medium">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    {frequencyInfo?.emoji && <span>{frequencyInfo.emoji}</span>}
                    {treatment.frequency}
                  </Box>
                </Typography>
              </Box>
              
              <Box sx={{ display: 'flex', mb: 1.5 }}>
                <Typography variant="body2" color="text.secondary" sx={{ minWidth: 120 }}>
                  Voie d'administration
                </Typography>
                <Typography variant="body2" fontWeight="medium">
                  <Chip 
                    icon={routeInfo?.icon}
                    label={routeInfo?.label || treatment.route}
                    size="small"
                    sx={{
                      borderColor: routeInfo?.color,
                      color: routeInfo?.color,
                      fontWeight: 500
                    }}
                    variant="outlined"
                  />
                </Typography>
              </Box>
              
              <Box sx={{ display: 'flex', mb: 1.5 }}>
                <Typography variant="body2" color="text.secondary" sx={{ minWidth: 120 }}>
                  Date de début
                </Typography>
                <Typography variant="body2">
                  {formatDate(treatment.startDate)}
                </Typography>
              </Box>
              
              <Box sx={{ display: 'flex', mb: 1.5 }}>
                <Typography variant="body2" color="text.secondary" sx={{ minWidth: 120 }}>
                  Date de fin
                </Typography>
                <Typography variant="body2" fontWeight={daysUntilExpiry <= 7 ? 'bold' : 'normal'}>
                  {treatment.endDate ? formatDate(treatment.endDate) : 'Traitement continu'}
                  {daysUntilExpiry !== null && daysUntilExpiry > 0 && (
                    <Chip 
                      label={`${daysUntilExpiry} jour${daysUntilExpiry > 1 ? 's' : ''}`}
                      size="small"
                      color={daysUntilExpiry <= 3 ? 'error' : daysUntilExpiry <= 7 ? 'warning' : 'default'}
                      sx={{ ml: 1, height: 20, fontSize: '0.7rem' }}
                    />
                  )}
                </Typography>
              </Box>
              
              {treatment.prescribedBy && (
                <Box sx={{ display: 'flex', mb: 1.5 }}>
                  <Typography variant="body2" color="text.secondary" sx={{ minWidth: 120 }}>
                    Prescrit par
                  </Typography>
                  <Typography variant="body2">
                    {treatment.prescribedBy}
                  </Typography>
                </Box>
              )}
              
              {treatment.prescriptionId && (
                <Box sx={{ display: 'flex', mb: 1.5 }}>
                  <Typography variant="body2" color="text.secondary" sx={{ minWidth: 120 }}>
                    Ordonnance
                  </Typography>
                  <Button
                    size="small"
                    startIcon={<ReceiptLongIcon />}
                    onClick={() => onViewPrescription(treatment)}
                    sx={{ textTransform: 'none' }}
                  >
                    RX-{treatment.prescriptionNumber || treatment.prescriptionId.substring(treatment.prescriptionId.length - 6)}
                  </Button>
                </Box>
              )}
            </Box>
            
            {treatment.reason && (
              <Box sx={{ mt: 3 }}>
                <Typography variant="subtitle2" color="primary" gutterBottom>
                  MOTIF DU TRAITEMENT
                </Typography>
                <Typography variant="body2" sx={{ bgcolor: 'grey.50', p: 2, borderRadius: 1 }}>
                  {treatment.reason}
                </Typography>
              </Box>
            )}

            {/* ✨ NOUVEAU : Raison de l'arrêt - Affichage direct */}
            {treatment.statusReason && treatment.active === false && (
              <Box sx={{ mt: 3 }}>
                <Typography variant="subtitle2" color="error" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
                  <StopCircleIcon sx={{ mr: 1, fontSize: '1.1rem' }} />
                  RAISON DE L'ARRÊT
                </Typography>
                <Alert severity="error" variant="outlined" sx={{ borderRadius: 1 }}>
                  {treatment.statusReason}
                </Alert>
              </Box>
            )}
          </Grid>
          
          {/* Colonne droite - Informations complémentaires */}
          <Grid item xs={12} md={6}>
            <Typography variant="subtitle2" color="primary" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
              <InfoIcon sx={{ mr: 1, fontSize: '1.1rem' }} />
              INFORMATIONS COMPLÉMENTAIRES
            </Typography>
            
            {treatment.instructions && (
              <Box sx={{ mt: 2 }}>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Instructions particulières
                </Typography>
                <Typography variant="body2" sx={{ bgcolor: 'grey.50', p: 2, borderRadius: 1 }}>
                  {treatment.instructions}
                </Typography>
              </Box>
            )}
            
            {treatment.sideEffects && (
              <Box sx={{ mt: 3 }}>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Effets secondaires observés
                </Typography>
                <Typography variant="body2" sx={{ bgcolor: 'grey.50', p: 2, borderRadius: 1 }}>
                  {treatment.sideEffects}
                </Typography>
              </Box>
            )}
            
            {(treatment.batchNumber || treatment.expirationDate) && (
              <Box sx={{ mt: 3 }}>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Informations pharmacie
                </Typography>
                <Box sx={{ bgcolor: 'grey.50', p: 2, borderRadius: 1 }}>
                  {treatment.batchNumber && (
                    <Typography variant="body2" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
                      <BatchIcon fontSize="small" />
                      N° lot: {treatment.batchNumber}
                    </Typography>
                  )}
                  {treatment.expirationDate && (
                    <Typography variant="body2" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <CalendarTodayIcon fontSize="small" />
                      Date d'expiration: {formatDate(treatment.expirationDate)}
                    </Typography>
                  )}
                </Box>
              </Box>
            )}
            
            {/* Notes de suivi médical */}
            {treatment.medicalNotes && treatment.medicalNotes.length > 0 && (
              <Box sx={{ mt: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
                    <NoteAddIcon sx={{ mr: 0.5, fontSize: '1rem' }} />
                    Notes de suivi ({treatment.medicalNotes.length})
                  </Typography>
                  <Button 
                    size="small" 
                    onClick={() => setNotesExpanded(!notesExpanded)}
                    endIcon={notesExpanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                  >
                    {notesExpanded ? 'Masquer' : 'Afficher'}
                  </Button>
                </Box>
                
                <Collapse in={notesExpanded}>
                  <Box sx={{ mt: 1, maxHeight: 200, overflowY: 'auto' }}>
                    {treatment.medicalNotes
                      .sort((a, b) => new Date(b.date) - new Date(a.date))
                      .map((note, index) => (
                        <Box 
                          key={index} 
                          sx={{ 
                            p: 1.5, 
                            mb: 1, 
                            bgcolor: 'grey.50', 
                            borderRadius: 1,
                            borderLeft: '3px solid',
                            borderLeftColor: 'primary.main'
                          }}
                        >
                          <Typography variant="caption" color="text.secondary" display="block">
                            {formatDateTime(note.date)}
                          </Typography>
                          <Typography variant="body2" sx={{ mt: 0.5 }}>
                            {note.note}
                          </Typography>
                        </Box>
                    ))}
                  </Box>
                </Collapse>
              </Box>
            )}

            {/* ✨ NOUVEAU : Historique des prolongations - COMPOSENT AJOUTÉ */}
            {treatment.extensions && treatment.extensions.length > 0 && (
              <Box sx={{ mt: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
                    <HistoryIcon sx={{ mr: 0.5, fontSize: '1rem' }} />
                    Historique des prolongations ({treatment.extensions.length})
                  </Typography>
                  <Button 
                    size="small" 
                    onClick={() => setExtensionsExpanded(!extensionsExpanded)}
                    endIcon={extensionsExpanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                  >
                    {extensionsExpanded ? 'Masquer' : 'Afficher'}
                  </Button>
                </Box>
                
                <Collapse in={extensionsExpanded}>
                  <Box sx={{ mt: 1, maxHeight: 200, overflowY: 'auto' }}>
                    {treatment.extensions
                      .sort((a, b) => new Date(b.date) - new Date(a.date))
                      .map((ext, index) => (
                        <Box 
                          key={index} 
                          sx={{ 
                            p: 1.5, 
                            mb: 1, 
                            bgcolor: 'info.50', 
                            borderRadius: 1,
                            borderLeft: '3px solid',
                            borderLeftColor: 'info.main'
                          }}
                        >
                          <Typography variant="caption" color="text.secondary" display="block">
                            {formatDateTime(ext.date)}
                          </Typography>
                          <Typography variant="body2" fontWeight="medium" sx={{ mt: 0.5, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <CalendarTodayIcon fontSize="small" sx={{ fontSize: '0.9rem', color: 'info.main' }} />
                            {formatDate(ext.previousEndDate)} → {formatDate(ext.newEndDate)}
                          </Typography>
                          {ext.reason && (
                            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, ml: 2.5 }}>
                              💬 {ext.reason}
                            </Typography>
                          )}
                        </Box>
                    ))}
                  </Box>
                </Collapse>
              </Box>
            )}
          </Grid>
        </Grid>
      </DialogContent>
      
      <DialogActions sx={{ px: 3, py: 2, bgcolor: 'grey.50', display: 'flex', justifyContent: 'space-between' }}>
        <Box>
          <Button onClick={onClose}>
            Fermer
          </Button>
        </Box>
        
        {canEditMedicalData && status !== 'expired' && status !== 'inactive' && (
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              variant="outlined"
              startIcon={<NoteAddIcon />}
              onClick={() => onAddNote(treatment)}
              size="small"
            >
              Ajouter une note
            </Button>
            
            <Button
              variant="outlined"
              startIcon={<DateRangeIcon />}
              onClick={() => onExtendTreatment(treatment)}
              size="small"
              color="info"
            >
              Prolonger
            </Button>
            
            {status === 'active' && (
              <Button
                variant="contained"
                startIcon={<StopCircleIcon />}
                onClick={() => onStopTreatment(treatment)}
                size="small"
                color="error"
              >
                Arrêter
              </Button>
            )}
          </Box>
        )}
      </DialogActions>
    </Dialog>
  );
});

/**
 * Squelette de chargement
 */
const LoadingSkeleton = React.memo(({ isMobile }) => {
  if (isMobile) {
    return (
      <Grid container spacing={2}>
        {[1, 2, 3].map((item) => (
          <Grid item xs={12} key={item}>
            <Card variant="outlined" sx={{ p: 2 }}>
              <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
                <Skeleton variant="circular" width={40} height={40} />
                <Box sx={{ flex: 1 }}>
                  <Skeleton variant="text" width="60%" height={24} />
                  <Skeleton variant="text" width="40%" height={16} />
                </Box>
                <Skeleton variant="rectangular" width={80} height={32} />
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>
    );
  }
  
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table>
        <TableHead>
          <TableRow>
            {['Médicament', 'Dosage & Fréquence', 'Voie', 'Période', 'Statut', 'Source', 'Actions'].map((header) => (
              <TableCell key={header}>
                <Skeleton variant="text" height={24} />
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {[1, 2, 3, 4, 5].map((row) => (
            <TableRow key={row}>
              <TableCell>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Skeleton variant="circular" width={40} height={40} />
                  <Box>
                    <Skeleton variant="text" width={120} height={20} />
                    <Skeleton variant="text" width={80} height={16} />
                  </Box>
                </Box>
              </TableCell>
              <TableCell>
                <Skeleton variant="text" width={80} height={20} />
              </TableCell>
              <TableCell>
                <Skeleton variant="rectangular" width={80} height={32} />
              </TableCell>
              <TableCell>
                <Skeleton variant="text" width={100} height={20} />
              </TableCell>
              <TableCell>
                <Skeleton variant="rectangular" width={80} height={32} />
              </TableCell>
              <TableCell>
                <Skeleton variant="rectangular" width={80} height={32} />
              </TableCell>
              <TableCell>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Skeleton variant="circular" width={32} height={32} />
                </Box>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
});

// ==================== COMPOSANT PRINCIPAL ====================

const Treatments = ({
  patientId,
  patientData,
  onDataUpdated,
  canEditMedicalData = true,
  api,
  showSnackbar: externalShowSnackbar,
}) => {
  const theme = useTheme();
  
  // ==================== ÉTATS ====================
  const [treatments, setTreatments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Filtres
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [routeFilter, setRouteFilter] = useState('all');
  
  // Tri
  const [orderBy, setOrderBy] = useState('startDate');
  const [order, setOrder] = useState('desc');
  
  // États UI
  const [selectedTreatment, setSelectedTreatment] = useState(null);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [addNoteDialogOpen, setAddNoteDialogOpen] = useState(false);
  const [stopDialogOpen, setStopDialogOpen] = useState(false);
  const [extendDialogOpen, setExtendDialogOpen] = useState(false);
  const [prescriptionViewOpen, setPrescriptionViewOpen] = useState(false);
  const [selectedPrescription, setSelectedPrescription] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [expandedCards, setExpandedCards] = useState({});

  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  // ==================== HOOKS ====================
  const showSnackbarInternal = useCallback((message, severity = 'success') => {
    if (externalShowSnackbar) {
      externalShowSnackbar(message, severity);
    } else {
      setSnackbar({ open: true, message, severity });
    }
  }, [externalShowSnackbar]);

  // ==================== CHARGEMENT DES DONNÉES ====================
  const loadTreatments = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      let treatmentsData = [];
      
      if (patientData?.patient?.currentTreatments) {
        treatmentsData = Array.isArray(patientData.patient.currentTreatments) 
          ? patientData.patient.currentTreatments 
          : [];
      } else if (api?.patients?.getTreatments) {
        const response = await api.patients.getTreatments(patientId);
        if (response.success) {
          treatmentsData = response.data || [];
        }
      } else if (api?.get) {
        const response = await api.get(`/patients/${patientId}/treatments`);
        if (response.data?.success) {
          treatmentsData = response.data.patient?.currentTreatments || 
                          response.data.data?.treatments || 
                          [];
        }
      }
      
      // Enrichir avec le statut calculé
      const enrichedTreatments = treatmentsData.map(t => ({
        ...t,
        calculatedStatus: calculateTreatmentStatus(t)
      }));
      
      setTreatments(enrichedTreatments.sort((a, b) => 
        new Date(b.startDate || 0) - new Date(a.startDate || 0)
      ));
      
    } catch (err) {
      console.error('❌ Erreur chargement traitements:', err);
      setError('Impossible de charger les traitements');
      showSnackbarInternal('Erreur de chargement des traitements', 'error');
    } finally {
      setLoading(false);
    }
  }, [api, patientId, patientData, showSnackbarInternal]);

  useEffect(() => {
    loadTreatments();
  }, [loadTreatments]);

  // ==================== FILTRAGE ET TRI ====================
  const filteredTreatments = useMemo(() => {
    let filtered = treatments.filter(treatment => {
      // Filtre recherche
      if (searchTerm) {
        const searchLower = searchTerm.toLowerCase();
        const matchesSearch = 
          treatment.medicationName?.toLowerCase().includes(searchLower) ||
          treatment.genericName?.toLowerCase().includes(searchLower) ||
          treatment.reason?.toLowerCase().includes(searchLower) ||
          treatment.dosage?.toLowerCase().includes(searchLower);
        if (!matchesSearch) return false;
      }
      
      // Filtre statut
      if (statusFilter !== 'all') {
        if (treatment.calculatedStatus !== statusFilter) return false;
      }
      
      // Filtre voie
      if (routeFilter !== 'all' && treatment.route !== routeFilter) return false;
      
      return true;
    });
    
    // Tri
    return [...filtered].sort((a, b) => {
      let aValue = a[orderBy];
      let bValue = b[orderBy];
      
      if (orderBy.includes('Date')) {
        aValue = aValue ? new Date(aValue).getTime() : 0;
        bValue = bValue ? new Date(bValue).getTime() : 0;
      }
      
      if (orderBy === 'medicationName') {
        aValue = a.medicationName || '';
        bValue = b.medicationName || '';
      }
      
      if (orderBy === 'route') {
        aValue = a.route || '';
        bValue = b.route || '';
      }
      
      if (orderBy === 'status') {
        const statusOrder = { active: 0, expiring_soon: 1, scheduled: 2, expired: 3, inactive: 4 };
        aValue = statusOrder[a.calculatedStatus] || 99;
        bValue = statusOrder[b.calculatedStatus] || 99;
      }
      
      if (typeof aValue === 'string' && typeof bValue === 'string') {
        return order === 'asc' 
          ? aValue.localeCompare(bValue)
          : bValue.localeCompare(aValue);
      }
      
      return order === 'asc' ? aValue - bValue : bValue - aValue;
    });
  }, [treatments, searchTerm, statusFilter, routeFilter, orderBy, order]);

  // ==================== GESTION DES ÉVÉNEMENTS ====================
  const handleSort = useCallback((property) => {
    const isAsc = orderBy === property && order === 'asc';
    setOrder(isAsc ? 'desc' : 'asc');
    setOrderBy(property);
  }, [orderBy, order]);

  const handleViewDetails = useCallback((treatment) => {
    setSelectedTreatment(treatment);
    setDetailDialogOpen(true);
  }, []);

  const handleViewPrescription = useCallback(async (treatment) => {
    if (!treatment.prescriptionId) {
      showSnackbarInternal('Ce traitement n\'est pas lié à une ordonnance', 'warning');
      return;
    }
    
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(
        `http://localhost:5000/api/prescriptions/${treatment.prescriptionId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      setSelectedPrescription(res.data);
      setPrescriptionViewOpen(true);
      
    } catch (error) {
      console.error('❌ Erreur chargement ordonnance:', error);
      showSnackbarInternal('Impossible de charger l\'ordonnance', 'error');
    }
  }, [showSnackbarInternal]);

  const handleAddNote = useCallback((treatment) => {
    setSelectedTreatment(treatment);
    setAddNoteDialogOpen(true);
  }, []);

  const handleStopTreatment = useCallback((treatment) => {
    setSelectedTreatment(treatment);
    setStopDialogOpen(true);
  }, []);

  const handleExtendTreatment = useCallback((treatment) => {
    setSelectedTreatment(treatment);
    setExtendDialogOpen(true);
  }, []);

  const handleActionSuccess = useCallback(() => {
    loadTreatments();
    if (onDataUpdated) onDataUpdated();
  }, [loadTreatments, onDataUpdated]);

  const toggleCardExpand = useCallback((treatmentId) => {
    setExpandedCards(prev => ({
      ...prev,
      [treatmentId]: !prev[treatmentId]
    }));
  }, []);

  const handleExportCSV = useCallback(async () => {
    if (filteredTreatments.length === 0) {
      showSnackbarInternal('Aucune donnée à exporter', 'warning');
      return;
    }
    
    try {
      setExporting(true);
      
      const headers = [
        'Médicament', 'Nom générique', 'Dosage', 'Fréquence', 'Voie',
        'Date début', 'Date fin', 'Statut', 'Actif', 'Source',
        'ID Prescription', 'Motif', 'Instructions', 'Prescrit par',
        'Date prescription', 'Notes', 'N° lot', 'Date expiration lot',
        'Raison arrêt', 'Nombre notes', 'Nombre prolongations'
      ];
      
      const csvData = filteredTreatments.map(treatment => {
        const status = calculateTreatmentStatus(treatment);
        const routeInfo = ADMINISTRATION_ROUTES.find(r => r.value === treatment.route);
        const source = treatment.prescriptionId ? 'Ordonnance' : 'Saisie manuelle';
        
        return [
          treatment.medicationName || '',
          treatment.genericName || '',
          treatment.dosage || '',
          treatment.frequency || '',
          routeInfo?.label || treatment.route || '',
          formatDate(treatment.startDate),
          treatment.endDate ? formatDate(treatment.endDate) : '',
          status,
          treatment.active ? 'Oui' : 'Non',
          source,
          treatment.prescriptionId || '',
          treatment.reason || '',
          treatment.instructions || '',
          treatment.prescribedBy || '',
          treatment.prescriptionDate ? formatDate(treatment.prescriptionDate) : '',
          treatment.notes || '',
          treatment.batchNumber || '',
          treatment.expirationDate ? formatDate(treatment.expirationDate) : '',
          treatment.statusReason || '',
          treatment.medicalNotes?.length || 0,
          treatment.extensions?.length || 0
        ];
      });
      
      const csvContent = [
        headers.join(';'),
        ...csvData.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(';'))
      ].join('\n');
      
      const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      
      link.setAttribute('href', url);
      link.setAttribute('download', `traitements-patient-${patientId}-${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      showSnackbarInternal('Export CSV terminé', 'success');
      
    } catch (err) {
      console.error('❌ Erreur export CSV:', err);
      showSnackbarInternal('Erreur lors de l\'export', 'error');
    } finally {
      setExporting(false);
    }
  }, [filteredTreatments, patientId, showSnackbarInternal]);

  // ==================== RENDER ====================
  if (loading) {
    return (
      <Box>
        <Box sx={{ mb: 3 }}>
          <Skeleton variant="text" width={300} height={40} />
          <Skeleton variant="text" width={400} height={20} />
        </Box>
        <LoadingSkeleton isMobile={isMobile} />
      </Box>
    );
  }

  return (
    <Box>
      {/* En-tête */}
      <Box sx={{ 
        display: 'flex', 
        flexDirection: { xs: 'column', sm: 'row' },
        justifyContent: 'space-between', 
        alignItems: { xs: 'stretch', sm: 'center' }, 
        mb: 3,
        gap: 2
      }}>
        <Box>
          <Typography variant="h4" fontWeight="bold" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
            <MedicalServicesIcon sx={{ mr: 1, color: 'primary.main' }} />
            Traitements médicaux
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {treatments.length} traitement(s) au total • {treatments.filter(t => t.prescriptionId).length} depuis ordonnances
          </Typography>
        </Box>
        
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Tooltip title="Exporter les données en CSV">
            <Button
              variant="outlined"
              startIcon={exporting ? <CircularProgress size={20} /> : <DownloadIcon />}
              onClick={handleExportCSV}
              disabled={exporting || filteredTreatments.length === 0}
            >
              {exporting ? 'Export...' : 'CSV'}
            </Button>
          </Tooltip>
        </Box>
      </Box>

      {/* Erreur */}
      {error && (
        <Alert 
          severity="error" 
          sx={{ mb: 2 }} 
          onClose={() => setError(null)}
          action={
            <Button color="inherit" size="small" onClick={loadTreatments}>
              Réessayer
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {/* Statistiques */}
      <TreatmentStats treatments={treatments} />

      {/* Filtres */}
      <TreatmentFilters
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        routeFilter={routeFilter}
        onRouteChange={setRouteFilter}
      />

      {/* Liste des traitements - Mobile */}
      {isMobile ? (
        <Grid container spacing={2}>
          {filteredTreatments.length === 0 ? (
            <Grid item xs={12}>
              <Card variant="outlined" sx={{ textAlign: 'center', py: 6 }}>
                <MedicalServicesIcon sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
                <Typography variant="h6" color="text.secondary" gutterBottom>
                  Aucun traitement trouvé
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 3, maxWidth: 300, mx: 'auto' }}>
                  {searchTerm 
                    ? `Aucun résultat pour "${searchTerm}"`
                    : 'Aucun traitement enregistré pour ce patient'
                  }
                </Typography>
              </Card>
            </Grid>
          ) : (
            filteredTreatments.map((treatment) => {
              const status = calculateTreatmentStatus(treatment);
              const routeInfo = ADMINISTRATION_ROUTES.find(r => r.value === treatment.route);
              const isExpanded = expandedCards[treatment._id];
              const daysUntilExpiry = getDaysUntilExpiry(treatment);
              
              const statusConfig = {
                active: { label: 'Actif', color: 'success', icon: <CheckCircleIcon /> },
                expiring_soon: { label: 'Expire bientôt', color: 'warning', icon: <WarningIcon /> },
                expired: { label: 'Expiré', color: 'error', icon: <EventIcon /> },
                inactive: { label: 'Inactif', color: 'default', icon: <PendingIcon /> },
                scheduled: { label: 'Planifié', color: 'info', icon: <CalendarTodayIcon /> },
              }[status] || { label: 'Inconnu', color: 'default', icon: <InfoIcon /> };
              
              return (
                <Grid item xs={12} key={treatment._id}>
                  <Card 
                    variant="outlined"
                    sx={{
                      borderLeft: `4px solid ${
                        status === 'active' ? theme.palette.success.main :
                        status === 'expiring_soon' ? theme.palette.warning.main :
                        status === 'expired' ? theme.palette.error.main :
                        status === 'scheduled' ? theme.palette.info.main :
                        theme.palette.grey[400]
                      }`,
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                      '&:hover': {
                        boxShadow: 2,
                        transform: 'translateY(-2px)',
                      }
                    }}
                    onClick={() => handleViewDetails(treatment)}
                  >
                    <CardContent sx={{ p: 2 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                          <Avatar sx={{ bgcolor: routeInfo?.color, width: 40, height: 40 }}>
                            {routeInfo?.emoji}
                          </Avatar>
                          <Box>
                            <Typography variant="subtitle1" fontWeight="bold">
                              {treatment.medicationName}
                            </Typography>
                            {treatment.dosage && (
                              <Typography variant="caption" color="text.secondary">
                                {treatment.dosage} • {treatment.frequency}
                              </Typography>
                            )}
                          </Box>
                        </Box>
                        <Chip 
                          icon={statusConfig.icon}
                          label={statusConfig.label}
                          size="small"
                          color={statusConfig.color}
                          variant="filled"
                          sx={{ fontWeight: 'medium' }}
                        />
                      </Box>
                      
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Typography variant="caption" color="text.secondary">
                          {formatDate(treatment.startDate)}
                          {treatment.endDate && ` → ${formatDate(treatment.endDate)}`}
                        </Typography>
                        
                        {daysUntilExpiry !== null && daysUntilExpiry > 0 && daysUntilExpiry <= 7 && (
                          <Chip 
                            label={`${daysUntilExpiry}j`}
                            size="small"
                            color={daysUntilExpiry <= 3 ? 'error' : 'warning'}
                            sx={{ height: 20, fontSize: '0.7rem' }}
                          />
                        )}
                      </Box>
                      
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1 }}>
                        <SourceBadge treatment={treatment} onViewPrescription={handleViewPrescription} />
                        
                        <Box sx={{ display: 'flex', gap: 0.5 }}>
                          {treatment.extensions?.length > 0 && (
                            <Tooltip title={`Prolongé ${treatment.extensions.length} fois`}>
                              <Chip
                                icon={<HistoryIcon fontSize="small" />}
                                label={treatment.extensions.length}
                                size="small"
                                color="info"
                                variant="outlined"
                                sx={{ height: 20, fontSize: '0.7rem' }}
                              />
                            </Tooltip>
                          )}
                          {treatment.medicalNotes?.length > 0 && (
                            <Tooltip title={`${treatment.medicalNotes.length} note(s) de suivi`}>
                              <Chip
                                icon={<NoteAddIcon fontSize="small" />}
                                label={treatment.medicalNotes.length}
                                size="small"
                                color="primary"
                                variant="outlined"
                                sx={{ height: 20, fontSize: '0.7rem' }}
                              />
                            </Tooltip>
                          )}
                          {treatment.statusReason && treatment.active === false && (
                            <Tooltip title={`Arrêté: ${treatment.statusReason}`}>
                              <Chip
                                icon={<StopCircleIcon fontSize="small" />}
                                size="small"
                                color="error"
                                variant="outlined"
                                sx={{ height: 20, fontSize: '0.7rem' }}
                              />
                            </Tooltip>
                          )}
                          <Button 
                            size="small"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleCardExpand(treatment._id);
                            }}
                            endIcon={isExpanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                          >
                            {isExpanded ? 'Moins' : 'Plus'}
                          </Button>
                        </Box>
                      </Box>
                      
                      <Collapse in={isExpanded}>
                        <Box sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
                          <Typography variant="body2">
                            <strong>Motif:</strong> {treatment.reason}
                          </Typography>
                          {treatment.instructions && (
                            <Typography variant="body2" sx={{ mt: 1 }}>
                              <strong>Instructions:</strong> {treatment.instructions}
                            </Typography>
                          )}
                          {treatment.statusReason && treatment.active === false && (
                            <Alert severity="error" variant="outlined" sx={{ mt: 1, py: 0 }}>
                              <Typography variant="caption">
                                <strong>Arrêté:</strong> {treatment.statusReason}
                              </Typography>
                            </Alert>
                          )}
                        </Box>
                      </Collapse>
                    </CardContent>
                  </Card>
                </Grid>
              );
            })
          )}
        </Grid>
      ) : (
        /* Tableau Desktop */
        <TableContainer 
          component={Paper} 
          variant="outlined"
          sx={{ 
            maxHeight: 'calc(100vh - 400px)',
            overflow: 'auto',
            borderRadius: 2
          }}
        >
          <Table stickyHeader>
            <TableHead>
              <TableRow sx={{ backgroundColor: 'grey.50' }}>
                <TableCell>
                  <TableSortLabel
                    active={orderBy === 'medicationName'}
                    direction={orderBy === 'medicationName' ? order : 'asc'}
                    onClick={() => handleSort('medicationName')}
                  >
                    <Typography variant="subtitle2" fontWeight="medium">
                      Médicament
                    </Typography>
                  </TableSortLabel>
                </TableCell>
                <TableCell>
                  <Typography variant="subtitle2" fontWeight="medium">
                    Dosage & Fréquence
                  </Typography>
                </TableCell>
                <TableCell>
                  <TableSortLabel
                    active={orderBy === 'route'}
                    direction={orderBy === 'route' ? order : 'asc'}
                    onClick={() => handleSort('route')}
                  >
                    <Typography variant="subtitle2" fontWeight="medium">
                      Voie
                    </Typography>
                  </TableSortLabel>
                </TableCell>
                <TableCell>
                  <TableSortLabel
                    active={orderBy === 'startDate'}
                    direction={orderBy === 'startDate' ? order : 'asc'}
                    onClick={() => handleSort('startDate')}
                  >
                    <Typography variant="subtitle2" fontWeight="medium">
                      Période
                    </Typography>
                  </TableSortLabel>
                </TableCell>
                <TableCell>
                  <TableSortLabel
                    active={orderBy === 'status'}
                    direction={orderBy === 'status' ? order : 'asc'}
                    onClick={() => handleSort('status')}
                  >
                    <Typography variant="subtitle2" fontWeight="medium">
                      Statut
                    </Typography>
                  </TableSortLabel>
                </TableCell>
                <TableCell>
                  <Typography variant="subtitle2" fontWeight="medium">
                    Source
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="subtitle2" fontWeight="medium">
                    Suivi
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="subtitle2" fontWeight="medium">
                    Actions
                  </Typography>
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredTreatments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 8 }}>
                    <MedicalServicesIcon sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
                    <Typography variant="h6" color="text.secondary" gutterBottom>
                      Aucun traitement trouvé
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {searchTerm 
                        ? `Aucun résultat pour "${searchTerm}"`
                        : 'Aucun traitement enregistré pour ce patient'
                      }
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                filteredTreatments.map((treatment) => {
                  const status = calculateTreatmentStatus(treatment);
                  const routeInfo = ADMINISTRATION_ROUTES.find(r => r.value === treatment.route);
                  const daysUntilExpiry = getDaysUntilExpiry(treatment);
                  const frequencyInfo = FREQUENCIES.find(f => f.value === treatment.frequency);
                  
                  const statusConfig = {
                    active: { label: 'Actif', color: 'success', icon: <CheckCircleIcon /> },
                    expiring_soon: { label: 'Expire bientôt', color: 'warning', icon: <WarningIcon /> },
                    expired: { label: 'Expiré', color: 'error', icon: <EventIcon /> },
                    inactive: { label: 'Inactif', color: 'default', icon: <PendingIcon /> },
                    scheduled: { label: 'Planifié', color: 'info', icon: <CalendarTodayIcon /> },
                  }[status] || { label: 'Inconnu', color: 'default', icon: <InfoIcon /> };
                  
                  return (
                    <TableRow 
                      key={treatment._id} 
                      hover
                      onClick={() => handleViewDetails(treatment)}
                      sx={{ 
                        cursor: 'pointer',
                        '&:hover': { backgroundColor: 'action.hover' },
                        ...(status === 'expired' && {
                          backgroundColor: 'rgba(244, 67, 54, 0.04)',
                        }),
                        ...(status === 'expiring_soon' && {
                          backgroundColor: 'rgba(255, 152, 0, 0.04)',
                        })
                      }}
                    >
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                          <Avatar sx={{ bgcolor: routeInfo?.color, width: 40, height: 40 }}>
                            {routeInfo?.emoji}
                          </Avatar>
                          <Box>
                            <Typography variant="body2" fontWeight="medium">
                              {treatment.medicationName}
                            </Typography>
                            {treatment.genericName && (
                              <Typography variant="caption" color="text.secondary">
                                {treatment.genericName}
                              </Typography>
                            )}
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight="medium">
                          {treatment.dosage}
                        </Typography>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          {frequencyInfo?.emoji && (
                            <Typography variant="caption">{frequencyInfo.emoji}</Typography>
                          )}
                          <Typography variant="caption" color="text.secondary">
                            {treatment.frequency}
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Chip 
                          icon={routeInfo?.icon}
                          label={routeInfo?.label || treatment.route}
                          size="small"
                          variant="outlined"
                          sx={{
                            borderColor: routeInfo?.color,
                            color: routeInfo?.color,
                            fontWeight: 500
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {formatDate(treatment.startDate)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {treatment.endDate ? formatDate(treatment.endDate) : 'sans date fin'}
                          {daysUntilExpiry !== null && daysUntilExpiry > 0 && daysUntilExpiry <= 7 && (
                            <Chip 
                              label={`${daysUntilExpiry}j`}
                              size="small"
                              color={daysUntilExpiry <= 3 ? 'error' : 'warning'}
                              sx={{ ml: 1, height: 20, fontSize: '0.7rem' }}
                            />
                          )}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Tooltip title={
                          status === 'expiring_soon' ? `Expire dans ${daysUntilExpiry} jours` :
                          status === 'expired' ? 'Date de fin dépassée' :
                          status === 'scheduled' ? 'Traitement planifié' :
                          status === 'inactive' && treatment.statusReason ? `Arrêté: ${treatment.statusReason}` :
                          status === 'inactive' ? 'Traitement arrêté' : ''
                        }>
                          <Chip 
                            icon={statusConfig.icon}
                            label={statusConfig.label}
                            size="small"
                            color={statusConfig.color}
                            variant="filled"
                            sx={{ fontWeight: 600 }}
                          />
                        </Tooltip>
                      </TableCell>
                      <TableCell>
                        <SourceBadge treatment={treatment} onViewPrescription={handleViewPrescription} />
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Box sx={{ display: 'flex', gap: 1 }}>
                          {treatment.medicalNotes?.length > 0 && (
                            <Tooltip title={`${treatment.medicalNotes.length} note(s) de suivi`}>
                              <Chip
                                icon={<NoteAddIcon fontSize="small" />}
                                label={treatment.medicalNotes.length}
                                size="small"
                                color="primary"
                                variant="outlined"
                                sx={{ fontSize: '0.7rem', height: 24 }}
                              />
                            </Tooltip>
                          )}
                          {treatment.extensions?.length > 0 && (
                            <Tooltip title={`Prolongé ${treatment.extensions.length} fois`}>
                              <Chip
                                icon={<HistoryIcon fontSize="small" />}
                                label={treatment.extensions.length}
                                size="small"
                                color="info"
                                variant="outlined"
                                sx={{ fontSize: '0.7rem', height: 24 }}
                              />
                            </Tooltip>
                          )}
                          {treatment.statusReason && treatment.active === false && (
                            <Tooltip title={`Arrêté: ${treatment.statusReason}`}>
                              <Chip
                                icon={<StopCircleIcon fontSize="small" />}
                                size="small"
                                color="error"
                                variant="outlined"
                                sx={{ fontSize: '0.7rem', height: 24 }}
                              />
                            </Tooltip>
                          )}
                        </Box>
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Box sx={{ display: 'flex', gap: 1 }}>
                          <Tooltip title="Voir détails">
                            <IconButton 
                              size="small" 
                              onClick={() => handleViewDetails(treatment)}
                              color="primary"
                            >
                              <InfoIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          
                          {canEditMedicalData && status !== 'expired' && status !== 'inactive' && (
                            <>
                              <Tooltip title="Ajouter une note">
                                <IconButton 
                                  size="small" 
                                  onClick={() => handleAddNote(treatment)}
                                  color="info"
                                >
                                  <NoteAddIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              
                              <Tooltip title="Prolonger">
                                <IconButton 
                                  size="small" 
                                  onClick={() => handleExtendTreatment(treatment)}
                                  color="primary"
                                >
                                  <DateRangeIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              
                              {status === 'active' && (
                                <Tooltip title="Arrêter">
                                  <IconButton 
                                    size="small" 
                                    onClick={() => handleStopTreatment(treatment)}
                                    color="error"
                                  >
                                    <StopCircleIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              )}
                            </>
                          )}
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Pagination info */}
      {filteredTreatments.length > 0 && (
        <Box sx={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          mt: 2, 
          p: 1.5,
          bgcolor: 'grey.50',
          borderRadius: 1
        }}>
          <Typography variant="body2" color="text.secondary">
            Affichage de <strong>{filteredTreatments.length}</strong> traitement(s) sur {treatments.length}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Tri: <strong>
              {orderBy === 'startDate' ? 'Date de début' : 
               orderBy === 'medicationName' ? 'Nom' : 
               orderBy === 'route' ? 'Voie' : 'Statut'}
            </strong> ({order === 'asc' ? 'croissant' : 'décroissant'})
          </Typography>
        </Box>
      )}

      {/* Modals */}
      <TreatmentDetailDialog
        open={detailDialogOpen}
        onClose={() => setDetailDialogOpen(false)}
        treatment={selectedTreatment}
        patientId={patientId}
        onAddNote={handleAddNote}
        onStopTreatment={handleStopTreatment}
        onExtendTreatment={handleExtendTreatment}
        onViewPrescription={handleViewPrescription}
        canEditMedicalData={canEditMedicalData}
        showSnackbar={showSnackbarInternal}
      />

      <AddNoteDialog
        open={addNoteDialogOpen}
        onClose={() => setAddNoteDialogOpen(false)}
        treatment={selectedTreatment}
        patientId={patientId}
        onSuccess={handleActionSuccess}
        showSnackbar={showSnackbarInternal}
      />

      <StopTreatmentDialog
        open={stopDialogOpen}
        onClose={() => setStopDialogOpen(false)}
        treatment={selectedTreatment}
        patientId={patientId}
        onSuccess={handleActionSuccess}
        showSnackbar={showSnackbarInternal}
      />

      <ExtendTreatmentDialog
        open={extendDialogOpen}
        onClose={() => setExtendDialogOpen(false)}
        treatment={selectedTreatment}
        patientId={patientId}
        onSuccess={handleActionSuccess}
        showSnackbar={showSnackbarInternal}
      />

      {/* Snackbar */}
      {!externalShowSnackbar && (
        <Snackbar
          open={snackbar.open}
          autoHideDuration={6000}
          onClose={() => setSnackbar(prev => ({ ...prev, open: false }))}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        >
          <Alert 
            severity={snackbar.severity}
            onClose={() => setSnackbar(prev => ({ ...prev, open: false }))}
            variant="filled"
            sx={{ width: '100%', borderRadius: 2 }}
          >
            {snackbar.message}
          </Alert>
        </Snackbar>
      )}
    </Box>
  );
};

export default Treatments;