// PatientDocumentRequests.js
import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Typography,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert,
  Chip,
  Grid,
  IconButton,
  Divider,
  Stack,
  CircularProgress
} from '@mui/material';
import {
  Add,
  Description,
  AccessTime,
  CheckCircle,
  Cancel,
  Delete,
  Download,
  Warning
} from '@mui/icons-material';
import axios from 'axios';
import { API_BASE_URL } from './config';

const PatientDocumentRequests = ({ doctors }) => {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openDialog, setOpenDialog] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [formData, setFormData] = useState({
    doctorId: '',
    documentType: 'other',
    title: '',
    description: '',
    urgency: 'normal'
  });

  const documentTypes = [
    { value: 'prescription', label: 'Ordonnance' },
    { value: 'medical_report', label: 'Rapport médical' },
    { value: 'lab_results', label: 'Résultats d\'analyses' },
    { value: 'imaging', label: 'Imagerie' },
    { value: 'consultation', label: 'Compte-rendu consultation' },
    { value: 'certificate', label: 'Certificat médical' },
    { value: 'other', label: 'Autre' }
  ];

  const urgencyLevels = [
    { value: 'low', label: 'Basse', color: 'default' },
    { value: 'normal', label: 'Normale', color: 'primary' },
    { value: 'high', label: 'Haute', color: 'warning' },
    { value: 'urgent', label: 'Urgente', color: 'error' }
  ];

  const statusConfig = {
    pending: { label: 'En attente', color: 'warning', icon: <AccessTime /> },
    approved: { label: 'Approuvée', color: 'success', icon: <CheckCircle /> },
    rejected: { label: 'Rejetée', color: 'error', icon: <Cancel /> },
    completed: { label: 'Complétée', color: 'primary', icon: <CheckCircle /> }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const fetchRequests = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${API_BASE_URL}/document-requests/patient/me`,
        {
          headers: { 'x-auth-token': token }
        }
      );
      setRequests(response.data);
    } catch (err) {
      console.error('Erreur chargement demandes:', err);
      setError('Impossible de charger les demandes');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async () => {
    setError('');
    setSuccess('');

    if (!formData.doctorId || !formData.title) {
      setError('Veuillez remplir tous les champs obligatoires');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${API_BASE_URL}/document-requests`,
        formData,
        {
          headers: { 'x-auth-token': token }
        }
      );

      setSuccess('Demande envoyée avec succès !');
      setOpenDialog(false);
      setFormData({
        doctorId: '',
        documentType: 'other',
        title: '',
        description: '',
        urgency: 'normal'
      });
      fetchRequests();

      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      console.error('Erreur création demande:', err);
      setError(err.response?.data?.msg || 'Erreur lors de la création de la demande');
    }
  };

  const handleDelete = async (requestId) => {
    if (!window.confirm('Êtes-vous sûr de vouloir supprimer cette demande ?')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      await axios.delete(
        `${API_BASE_URL}/document-requests/${requestId}`,
        {
          headers: { 'x-auth-token': token }
        }
      );
      setSuccess('Demande supprimée');
      fetchRequests();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      console.error('Erreur suppression:', err);
      setError(err.response?.data?.msg || 'Erreur lors de la suppression');
    }
  };

  const handleDownloadDocument = async (documentId) => {
    try {
      const token = localStorage.getItem('token');
      window.open(
        `${API_BASE_URL}/documents/download/${documentId}?token=${token}`,
        '_blank'
      );
    } catch (err) {
      console.error('Erreur téléchargement:', err);
      setError('Erreur lors du téléchargement');
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" p={4}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h6">
          📋 Mes demandes de documents
        </Typography>
        <Button
          variant="contained"
          color="primary"
          startIcon={<Add />}
          onClick={() => setOpenDialog(true)}
        >
          Nouvelle demande
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {success && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>
          {success}
        </Alert>
      )}

      {requests.length === 0 ? (
        <Card>
          <CardContent>
            <Typography color="text.secondary" align="center">
              Aucune demande de document pour le moment
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Grid container spacing={2}>
          {requests.map(request => (
            <Grid item xs={12} key={request._id}>
              <Card>
                <CardContent>
                  <Box display="flex" justifyContent="space-between" alignItems="flex-start">
                    <Box flex={1}>
                      <Box display="flex" alignItems="center" gap={1} mb={1}>
                        <Typography variant="h6">
                          {request.title}
                        </Typography>
                        <Chip
                          label={statusConfig[request.status].label}
                          color={statusConfig[request.status].color}
                          size="small"
                          icon={statusConfig[request.status].icon}
                        />
                        <Chip
                          label={urgencyLevels.find(u => u.value === request.urgency)?.label}
                          color={urgencyLevels.find(u => u.value === request.urgency)?.color}
                          size="small"
                          variant="outlined"
                        />
                      </Box>

                      <Typography variant="body2" color="text.secondary" gutterBottom>
                        <strong>Médecin:</strong> Dr. {request.doctor?.firstname} {request.doctor?.lastname}
                        {request.doctor?.speciality && ` (${request.doctor.speciality})`}
                      </Typography>

                      <Typography variant="body2" color="text.secondary" gutterBottom>
                        <strong>Type:</strong> {documentTypes.find(t => t.value === request.documentType)?.label}
                      </Typography>

                      {request.description && (
                        <Typography variant="body2" color="text.secondary" gutterBottom>
                          <strong>Description:</strong> {request.description}
                        </Typography>
                      )}

                      <Typography variant="caption" color="text.secondary">
                        Demandé le {new Date(request.createdAt).toLocaleDateString('fr-FR')}
                      </Typography>

                      {request.responseMessage && (
                        <>
                          <Divider sx={{ my: 2 }} />
                          <Alert severity={request.status === 'approved' ? 'success' : 'error'} icon={false}>
                            <Typography variant="body2">
                              <strong>Réponse du médecin:</strong> {request.responseMessage}
                            </Typography>
                            {request.respondedAt && (
                              <Typography variant="caption" display="block" sx={{ mt: 1 }}>
                                {new Date(request.respondedAt).toLocaleDateString('fr-FR')}
                              </Typography>
                            )}
                          </Alert>
                        </>
                      )}

                      {request.completedDocument && (
                        <>
                          <Divider sx={{ my: 2 }} />
                          <Box display="flex" alignItems="center" gap={1}>
                            <Description color="primary" />
                            <Typography variant="body2" color="primary">
                              Document disponible
                            </Typography>
                            <Button
                              size="small"
                              variant="outlined"
                              startIcon={<Download />}
                              onClick={() => handleDownloadDocument(request.completedDocument._id)}
                            >
                              Télécharger
                            </Button>
                          </Box>
                        </>
                      )}
                    </Box>

                    {request.status === 'pending' && (
                      <IconButton
                        color="error"
                        onClick={() => handleDelete(request._id)}
                        size="small"
                      >
                        <Delete />
                      </IconButton>
                    )}
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Dialog pour nouvelle demande */}
      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Nouvelle demande de document</DialogTitle>
        <DialogContent>
          <Stack spacing={3} sx={{ mt: 2 }}>
            <FormControl fullWidth required>
              <InputLabel>Médecin</InputLabel>
              <Select
                name="doctorId"
                value={formData.doctorId}
                onChange={handleChange}
                label="Médecin"
              >
                {doctors?.map(doctor => (
                  <MenuItem key={doctor._id} value={doctor._id}>
                    Dr. {doctor.firstname} {doctor.lastname}
                    {doctor.speciality && ` - ${doctor.speciality}`}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl fullWidth>
              <InputLabel>Type de document</InputLabel>
              <Select
                name="documentType"
                value={formData.documentType}
                onChange={handleChange}
                label="Type de document"
              >
                {documentTypes.map(type => (
                  <MenuItem key={type.value} value={type.value}>
                    {type.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <TextField
              label="Titre de la demande *"
              name="title"
              value={formData.title}
              onChange={handleChange}
              fullWidth
              required
              placeholder="Ex: Ordonnance pour renouvellement"
            />

            <TextField
              label="Description (optionnelle)"
              name="description"
              value={formData.description}
              onChange={handleChange}
              fullWidth
              multiline
              rows={3}
              placeholder="Ajoutez des détails sur votre demande..."
            />

            <FormControl fullWidth>
              <InputLabel>Urgence</InputLabel>
              <Select
                name="urgency"
                value={formData.urgency}
                onChange={handleChange}
                label="Urgence"
              >
                {urgencyLevels.map(level => (
                  <MenuItem key={level.value} value={level.value}>
                    {level.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>
            Annuler
          </Button>
          <Button
            onClick={handleSubmit}
            variant="contained"
            color="primary"
            disabled={!formData.doctorId || !formData.title}
          >
            Envoyer la demande
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default PatientDocumentRequests;