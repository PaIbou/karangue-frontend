// PatientUpload.js
import React, { useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  TextField,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert,
  CircularProgress,
  Chip,
  Stack
} from '@mui/material';
import { CloudUpload, Description } from '@mui/icons-material';
import axios from 'axios';
import { API_BASE_URL } from './config';

const PatientUpload = ({ onUploadSuccess }) => {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    type: 'other',
    file: null
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [fileName, setFileName] = useState('');

  const documentTypes = [
    { value: 'lab_results', label: 'Résultats d\'analyses' },
    { value: 'imaging', label: 'Imagerie médicale' },
    { value: 'medical_report', label: 'Rapport médical' },
    { value: 'prescription', label: 'Ordonnance' },
    { value: 'consultation', label: 'Compte-rendu de consultation' },
    { value: 'other', label: 'Autre' }
  ];

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      // Vérifier la taille (10MB max)
      if (file.size > 10 * 1024 * 1024) {
        setError('Le fichier est trop volumineux (10MB maximum)');
        return;
      }

      // Vérifier le type
      const allowedTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/gif'];
      if (!allowedTypes.includes(file.type)) {
        setError('Type de fichier non autorisé (PDF, JPG, PNG, GIF uniquement)');
        return;
      }

      setFormData(prev => ({ ...prev, file }));
      setFileName(file.name);
      setError('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    // Validation
    if (!formData.title || !formData.file) {
      setError('Veuillez remplir tous les champs obligatoires');
      return;
    }

    setLoading(true);

    try {
      const token = localStorage.getItem('token');
      const uploadData = new FormData();
      
      uploadData.append('file', formData.file);
      uploadData.append('title', formData.title);
      uploadData.append('description', formData.description);
      uploadData.append('type', formData.type);
      uploadData.append('uploadedByPatient', 'true'); // Marquer comme uploadé par le patient

      const response = await axios.post(
        `${API_BASE_URL}/documents/upload-patient`,
        uploadData,
        {
          headers: {
            'x-auth-token': token,
            'Content-Type': 'multipart/form-data'
          }
        }
      );

      setSuccess('Document uploadé avec succès !');
      
      // Réinitialiser le formulaire
      setFormData({
        title: '',
        description: '',
        type: 'other',
        file: null
      });
      setFileName('');

      // Callback pour rafraîchir la liste
      if (onUploadSuccess) {
        onUploadSuccess(response.data.document);
      }

      // Effacer le message de succès après 3 secondes
      setTimeout(() => setSuccess(''), 3000);

    } catch (err) {
      console.error('Erreur upload:', err);
      setError(
        err.response?.data?.msg || 
        'Erreur lors de l\'upload du document'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          📤 Uploader un document
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Vous pouvez téléverser vos propres documents médicaux (analyses, examens, etc.)
        </Typography>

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

        <form onSubmit={handleSubmit}>
          <Stack spacing={3}>
            <TextField
              label="Titre du document *"
              name="title"
              value={formData.title}
              onChange={handleChange}
              fullWidth
              required
              placeholder="Ex: Analyse de sang du 15/02/2026"
            />

            <FormControl fullWidth>
              <InputLabel>Type de document</InputLabel>
              <Select
                name="type"
                value={formData.type}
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
              label="Description (optionnelle)"
              name="description"
              value={formData.description}
              onChange={handleChange}
              fullWidth
              multiline
              rows={3}
              placeholder="Ajoutez des détails sur ce document..."
            />

            <Box>
              <input
                accept=".pdf,.jpg,.jpeg,.png,.gif"
                style={{ display: 'none' }}
                id="file-upload"
                type="file"
                onChange={handleFileChange}
              />
              <label htmlFor="file-upload">
                <Button
                  variant="outlined"
                  component="span"
                  startIcon={<CloudUpload />}
                  fullWidth
                  sx={{ mb: 1 }}
                >
                  Choisir un fichier
                </Button>
              </label>

              {fileName && (
                <Chip
                  icon={<Description />}
                  label={fileName}
                  color="primary"
                  variant="outlined"
                  onDelete={() => {
                    setFormData(prev => ({ ...prev, file: null }));
                    setFileName('');
                  }}
                />
              )}

              <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
                Formats acceptés: PDF, JPG, PNG, GIF (10MB max)
              </Typography>
            </Box>

            <Button
              type="submit"
              variant="contained"
              color="primary"
              disabled={loading || !formData.file || !formData.title}
              startIcon={loading ? <CircularProgress size={20} /> : <CloudUpload />}
              fullWidth
              size="large"
            >
              {loading ? 'Upload en cours...' : 'Uploader le document'}
            </Button>
          </Stack>
        </form>
      </CardContent>
    </Card>
  );
};

export default PatientUpload;