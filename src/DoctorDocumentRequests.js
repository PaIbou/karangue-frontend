// DoctorDocumentRequests.js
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
  Alert,
  Chip,
  Grid,
  Tabs,
  Tab,
  Badge,
  Divider,
  Stack,
  CircularProgress
} from '@mui/material';
import {
  AccessTime,
  CheckCircle,
  Cancel,
  Description,
  Warning,
  ThumbUp,
  ThumbDown,
  Upload
} from '@mui/icons-material';
import axios from 'axios';

const DoctorDocumentRequests = ({ onUploadForRequest }) => {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentTab, setCurrentTab] = useState('pending');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [pendingCount, setPendingCount] = useState(0);

  const [selectedRequest, setSelectedRequest] = useState(null);
  const [responseDialog, setResponseDialog] = useState({ open: false, type: '' });
  const [responseMessage, setResponseMessage] = useState('');

  const statusConfig = {
    pending: { label: 'En attente', color: 'warning', icon: <AccessTime /> },
    approved: { label: 'Approuvée', color: 'success', icon: <CheckCircle /> },
    rejected: { label: 'Rejetée', color: 'error', icon: <Cancel /> },
    completed: { label: 'Complétée', color: 'primary', icon: <CheckCircle /> }
  };

  const urgencyConfig = {
    low: { label: 'Basse', color: 'default' },
    normal: { label: 'Normale', color: 'primary' },
    high: { label: 'Haute', color: 'warning' },
    urgent: { label: 'Urgente', color: 'error' }
  };

  const documentTypes = {
    prescription: 'Ordonnance',
    medical_report: 'Rapport médical',
    lab_results: 'Résultats d\'analyses',
    imaging: 'Imagerie',
    consultation: 'Compte-rendu consultation',
    certificate: 'Certificat médical',
    other: 'Autre'
  };

  useEffect(() => {
    fetchRequests();
    fetchPendingCount();
  }, []);

  const fetchRequests = async (status = null) => {
    try {
      const token = localStorage.getItem('token');
      const url = status 
        ? `http://localhost:5000/api/document-requests/doctor?status=${status}`
        : 'http://localhost:5000/api/document-requests/doctor';
      
      const response = await axios.get(url, {
        headers: { 'x-auth-token': token }
      });
      setRequests(response.data);
    } catch (err) {
      console.error('Erreur chargement demandes:', err);
      setError('Impossible de charger les demandes');
    } finally {
      setLoading(false);
    }
  };

  const fetchPendingCount = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        'http://localhost:5000/api/document-requests/doctor/pending-count',
        {
          headers: { 'x-auth-token': token }
        }
      );
      setPendingCount(response.data.count);
    } catch (err) {
      console.error('Erreur comptage:', err);
    }
  };

  const handleTabChange = (event, newValue) => {
    setCurrentTab(newValue);
    setLoading(true);
    fetchRequests(newValue === 'all' ? null : newValue);
  };

  const openResponseDialog = (request, type) => {
    setSelectedRequest(request);
    setResponseDialog({ open: true, type });
    setResponseMessage('');
  };

  const closeResponseDialog = () => {
    setResponseDialog({ open: false, type: '' });
    setSelectedRequest(null);
    setResponseMessage('');
  };

  const handleApprove = async () => {
    if (!selectedRequest) return;

    try {
      const token = localStorage.getItem('token');
      await axios.put(
        `http://localhost:5000/api/document-requests/${selectedRequest._id}/approve`,
        { message: responseMessage },
        {
          headers: { 'x-auth-token': token }
        }
      );

      setSuccess('Demande approuvée avec succès !');
      closeResponseDialog();
      fetchRequests(currentTab === 'all' ? null : currentTab);
      fetchPendingCount();

      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      console.error('Erreur approbation:', err);
      setError(err.response?.data?.msg || 'Erreur lors de l\'approbation');
    }
  };

  const handleReject = async () => {
    if (!selectedRequest || !responseMessage) {
      setError('Un message de justification est requis pour rejeter une demande');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      await axios.put(
        `http://localhost:5000/api/document-requests/${selectedRequest._id}/reject`,
        { message: responseMessage },
        {
          headers: { 'x-auth-token': token }
        }
      );

      setSuccess('Demande rejetée');
      closeResponseDialog();
      fetchRequests(currentTab === 'all' ? null : currentTab);
      fetchPendingCount();

      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      console.error('Erreur rejet:', err);
      setError(err.response?.data?.msg || 'Erreur lors du rejet');
    }
  };

  const handleUploadDocument = (request) => {
    // Cette fonction sera appelée pour uploader un document lié à cette demande
    if (onUploadForRequest) {
      onUploadForRequest(request);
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
      <Typography variant="h6" gutterBottom>
        📬 Demandes de documents reçues
      </Typography>

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={currentTab} onChange={handleTabChange}>
          <Tab 
            label={
              <Badge badgeContent={pendingCount} color="error">
                En attente
              </Badge>
            } 
            value="pending" 
          />
          <Tab label="Approuvées" value="approved" />
          <Tab label="Rejetées" value="rejected" />
          <Tab label="Complétées" value="completed" />
          <Tab label="Toutes" value="all" />
        </Tabs>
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
              Aucune demande dans cette catégorie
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
                          label={urgencyConfig[request.urgency].label}
                          color={urgencyConfig[request.urgency].color}
                          size="small"
                          variant="outlined"
                        />
                      </Box>

                      <Stack spacing={0.5} mb={2}>
                        <Typography variant="body2" color="text.secondary">
                          <strong>Patient:</strong> {request.patient?.firstname} {request.patient?.lastname}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          <strong>Email:</strong> {request.patient?.email}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          <strong>Type:</strong> {documentTypes[request.documentType]}
                        </Typography>
                        {request.description && (
                          <Typography variant="body2" color="text.secondary">
                            <strong>Description:</strong> {request.description}
                          </Typography>
                        )}
                        <Typography variant="caption" color="text.secondary">
                          Demandé le {new Date(request.createdAt).toLocaleDateString('fr-FR')} à{' '}
                          {new Date(request.createdAt).toLocaleTimeString('fr-FR')}
                        </Typography>
                      </Stack>

                      {request.responseMessage && (
                        <>
                          <Divider sx={{ my: 2 }} />
                          <Alert 
                            severity={request.status === 'approved' || request.status === 'completed' ? 'success' : 'error'} 
                            icon={false}
                          >
                            <Typography variant="body2">
                              <strong>Votre réponse:</strong> {request.responseMessage}
                            </Typography>
                            {request.respondedAt && (
                              <Typography variant="caption" display="block" sx={{ mt: 1 }}>
                                {new Date(request.respondedAt).toLocaleDateString('fr-FR')}
                              </Typography>
                            )}
                          </Alert>
                        </>
                      )}

                      {request.status === 'pending' && (
                        <Box display="flex" gap={1} mt={2}>
                          <Button
                            variant="contained"
                            color="success"
                            size="small"
                            startIcon={<ThumbUp />}
                            onClick={() => openResponseDialog(request, 'approve')}
                          >
                            Approuver
                          </Button>
                          <Button
                            variant="outlined"
                            color="error"
                            size="small"
                            startIcon={<ThumbDown />}
                            onClick={() => openResponseDialog(request, 'reject')}
                          >
                            Rejeter
                          </Button>
                        </Box>
                      )}

                      {request.status === 'approved' && !request.completedDocument && (
                        <Box mt={2}>
                          <Button
                            variant="contained"
                            color="primary"
                            size="small"
                            startIcon={<Upload />}
                            onClick={() => handleUploadDocument(request)}
                          >
                            Uploader le document
                          </Button>
                        </Box>
                      )}

                      {request.completedDocument && (
                        <>
                          <Divider sx={{ my: 2 }} />
                          <Box display="flex" alignItems="center" gap={1}>
                            <CheckCircle color="success" />
                            <Typography variant="body2" color="success.main">
                              Document uploadé avec succès
                            </Typography>
                            {request.completedAt && (
                              <Typography variant="caption" color="text.secondary">
                                le {new Date(request.completedAt).toLocaleDateString('fr-FR')}
                              </Typography>
                            )}
                          </Box>
                        </>
                      )}
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Dialog pour réponse */}
      <Dialog 
        open={responseDialog.open} 
        onClose={closeResponseDialog} 
        maxWidth="sm" 
        fullWidth
      >
        <DialogTitle>
          {responseDialog.type === 'approve' ? 'Approuver la demande' : 'Rejeter la demande'}
        </DialogTitle>
        <DialogContent>
          <TextField
            label={responseDialog.type === 'approve' ? 'Message (optionnel)' : 'Justification (requis)'}
            value={responseMessage}
            onChange={(e) => setResponseMessage(e.target.value)}
            fullWidth
            multiline
            rows={4}
            sx={{ mt: 2 }}
            required={responseDialog.type === 'reject'}
            placeholder={
              responseDialog.type === 'approve'
                ? 'Ex: Je vais préparer ce document dans les plus brefs délais'
                : 'Ex: Cette demande ne peut pas être traitée car...'
            }
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={closeResponseDialog}>
            Annuler
          </Button>
          <Button
            onClick={responseDialog.type === 'approve' ? handleApprove : handleReject}
            variant="contained"
            color={responseDialog.type === 'approve' ? 'success' : 'error'}
            disabled={responseDialog.type === 'reject' && !responseMessage}
          >
            {responseDialog.type === 'approve' ? 'Approuver' : 'Rejeter'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default DoctorDocumentRequests;