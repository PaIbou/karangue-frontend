// DoctorDocuments.js - VERSION CORRIGÉE ET SIMPLIFIÉE
// ✅ Upload fonctionnel (aligné sur PatientDocuments)
// ✅ Suppression du message obligatoire pour refus
// ✅ Système de brouillon simplifié
// ✅ Design cohérent avec PatientDocuments
// ✅ Mode sombre/clair

import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';

const DoctorDocuments = () => {
  // ===== CONFIGURATIONS =====
  const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
  const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
  const ALLOWED_TYPES = [
    'application/pdf',
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/gif'
  ];

  // ===== TYPES DE DOCUMENTS =====
  const DOCUMENT_TYPES = [
    { value: 'prescription', label: 'Ordonnance externe', icon: '💊', color: '#8B5CF6' },
    { value: 'medical_report', label: 'Compte rendu', icon: '🏥', color: '#3B82F6' },
    { value: 'lab_results', label: 'Résultats labo', icon: '🧪', color: '#10B981' },
    { value: 'imaging', label: 'Imagerie', icon: '📸', color: '#F59E0B' },
    { value: 'consultation', label: 'Consultation', icon: '👨‍⚕️', color: '#EC4899' },
    { value: 'certificate', label: 'Certificat médical', icon: '📋', color: '#6B7280' },
    { value: 'sick_leave', label: 'Arrêt de travail', icon: '📅', color: '#EF4444' },
    { value: 'external_report', label: 'Compte rendu externe', icon: '🏛️', color: '#7C3AED' },
    { value: 'other', label: 'Autre', icon: '📄', color: '#6B7280' }
  ];

  // ===== NIVEAUX DE CONFIDENTIALITÉ =====
  const CONFIDENTIALITY_LEVELS = [
    { value: 'public', label: 'Public', icon: '🌍', color: '#10B981', bg: '#D1FAE5' },
    { value: 'normal', label: 'Normal', icon: '🔒', color: '#3B82F6', bg: '#DBEAFE' },
    { value: 'confidential', label: 'Confidentiel', icon: '🔐', color: '#F59E0B', bg: '#FEF3C7' },
    { value: 'secret', label: 'Secret médical', icon: '🔏', color: '#EF4444', bg: '#FEE2E2' }
  ];

  // ===== ÉTATS PRINCIPAUX =====
  const [documents, setDocuments] = useState([]);
  const [filteredDocuments, setFilteredDocuments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [darkMode, setDarkMode] = useState(false);

  // ===== ÉTATS POUR LES DEMANDES =====
  const [documentRequests, setDocumentRequests] = useState([]);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [showRequestsPanel, setShowRequestsPanel] = useState(false);

  // ===== ÉTATS FILTRES =====
  const [selectedType, setSelectedType] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('recent');
  const [confidentialityFilter, setConfidentialityFilter] = useState('all');

  // ===== ÉTATS POUR L'UPLOAD =====
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [newDocument, setNewDocument] = useState({
    patientId: '',
    title: '',
    type: 'other',
    confidentiality: 'normal',
    description: '',
    file: null,
    tags: []
  });

  // ===== ÉTATS POUR LA VISUALISATION =====
  const [showPreview, setShowPreview] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);

  // ===== REFS =====
  const fileInputRef = useRef(null);
  const isMountedRef = useRef(true);
  const initialLoadDone = useRef(false);

  // ===== DÉTECTION MODE SOMBRE =====
  useEffect(() => {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    setDarkMode(prefersDark);
  }, []);

  // ===== CLEANUP =====
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // ===== AUTO-HIDE MESSAGES =====
  useEffect(() => {
    if (message.text) {
      const timer = setTimeout(() => {
        if (isMountedRef.current) setMessage({ text: '', type: '' });
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  // ===== INITIAL LOAD =====
  useEffect(() => {
    const loadData = async () => {
      if (initialLoadDone.current) return;
      
      setIsLoading(true);
      try {
        await Promise.all([
          fetchPatients(),
          fetchDocuments(),
          fetchDocumentRequests()
        ]);
        initialLoadDone.current = true;
      } catch (error) {
        console.error('Erreur chargement initial:', error);
      } finally {
        if (isMountedRef.current) {
          setIsLoading(false);
        }
      }
    };
    loadData();
    
    const pollingInterval = setInterval(() => {
      if (isMountedRef.current) {
        fetchDocuments(true);
        fetchDocumentRequests(true);
      }
    }, 30000);
    
    return () => clearInterval(pollingInterval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ===== FILTRES =====
  useEffect(() => {
    let filtered = [...documents];
    
    if (selectedPatient) {
      filtered = filtered.filter(doc => doc.patient?._id === selectedPatient._id);
    }
    
    if (selectedType !== 'all') {
      filtered = filtered.filter(doc => doc.type === selectedType);
    }
    
    if (confidentialityFilter !== 'all') {
      filtered = filtered.filter(doc => doc.confidentiality === confidentialityFilter);
    }
    
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(doc =>
        doc.title?.toLowerCase().includes(term) ||
        doc.description?.toLowerCase().includes(term) ||
        doc.patient?.firstname?.toLowerCase().includes(term) ||
        doc.patient?.lastname?.toLowerCase().includes(term) ||
        doc.tags?.some(tag => tag.toLowerCase().includes(term))
      );
    }
    
    switch (sortBy) {
      case 'recent':
        filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        break;
      case 'oldest':
        filtered.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        break;
      case 'type':
        filtered.sort((a, b) => a.type.localeCompare(b.type));
        break;
      case 'patient':
        filtered.sort((a, b) => 
          `${a.patient?.lastname} ${a.patient?.firstname}`.localeCompare(
            `${b.patient?.lastname} ${b.patient?.firstname}`
          )
        );
        break;
      default:
        break;
    }
    
    setFilteredDocuments(filtered);
  }, [documents, selectedPatient, selectedType, confidentialityFilter, searchTerm, sortBy]);

  // ===== FETCH FUNCTIONS =====
  const fetchPatients = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${API_BASE_URL}/appointments/patients`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      const patientsList = res.data.map(item => item.patient || item);
      if (isMountedRef.current) {
        setPatients(patientsList.filter(p => p && p._id));
      }
    } catch (error) {
      console.error('❌ Erreur récupération patients:', error);
    }
  }, [API_BASE_URL]);

  const fetchDocuments = useCallback(async (silent = false) => {
    try {
      if (!silent) setIsLoading(true);
      const token = localStorage.getItem('token');
      
      const res = await axios.get(`${API_BASE_URL}/documents/doctor`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (isMountedRef.current) {
        setDocuments(res.data);
        calculateStats(res.data);
      }
    } catch (error) {
      console.error('❌ Erreur récupération documents:', error);
    } finally {
      if (isMountedRef.current && !silent) {
        setIsLoading(false);
      }
    }
  }, [API_BASE_URL]);

  const fetchDocumentRequests = useCallback(async (silent = false) => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${API_BASE_URL}/document-requests/doctor`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (isMountedRef.current) {
        setDocumentRequests(res.data);
        const pending = res.data.filter(r => r.status === 'pending').length;
        setPendingRequestsCount(pending);
      }
    } catch (error) {
      console.error('❌ Erreur récupération demandes:', error);
    }
  }, [API_BASE_URL]);

  // ===== STATS CALCULATION =====
  const calculateStats = useCallback((docs) => {
    const today = new Date().toDateString();
    const stats = {
      total: docs.length,
      today: docs.filter(d => new Date(d.createdAt).toDateString() === today).length,
      pdf: docs.filter(d => d.fileType === 'application/pdf').length,
      image: docs.filter(d => d.fileType?.startsWith('image/')).length,
      prescriptions: docs.filter(d => d.type === 'prescription').length,
      reports: docs.filter(d => ['medical_report', 'external_report'].includes(d.type)).length,
      external: docs.filter(d => d.type === 'external_report' || d.uploadedByPatient).length
    };
    setStats(stats);
  }, []);

  // ===== DOCUMENT HANDLERS =====
  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!validateFile(file)) return;

    const baseName = file.name.replace(/\.[^/.]+$/, "");
    
    setNewDocument(prev => ({
      ...prev,
      title: baseName,
      file: file
    }));

    setShowUploadModal(true);
    e.target.value = '';
  };

  const validateFile = (file) => {
    if (file.size > MAX_FILE_SIZE) {
      showMessage(`Fichier trop volumineux (max ${MAX_FILE_SIZE / 1024 / 1024} MB)`, 'error');
      return false;
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      showMessage('Type de fichier non autorisé (PDF, JPEG, PNG, GIF)', 'error');
      return false;
    }

    return true;
  };

  const uploadDocument = async () => {
    if (!newDocument.patientId) {
      showMessage('❌ Veuillez sélectionner un patient', 'error');
      return;
    }

    if (!newDocument.file) {
      showMessage('❌ Veuillez sélectionner un fichier', 'error');
      return;
    }

    if (!newDocument.title.trim()) {
      showMessage('❌ Veuillez saisir un titre', 'error');
      return;
    }

    try {
      setIsUploading(true);
      setUploadProgress(10);

      const formData = new FormData();
      formData.append('patientId', newDocument.patientId);
      formData.append('title', newDocument.title);
      formData.append('type', newDocument.type);
      formData.append('confidentiality', newDocument.confidentiality);
      formData.append('description', newDocument.description || '');
      if (newDocument.tags?.length) {
        formData.append('tags', JSON.stringify(newDocument.tags));
      }
      formData.append('file', newDocument.file);

      const token = localStorage.getItem('token');

      // CORRECTION: Utilisation du bon endpoint comme dans PatientDocuments
      await axios.post(
        `${API_BASE_URL}/documents/upload`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'multipart/form-data'
          },
          onUploadProgress: (progressEvent) => {
            const percentCompleted = Math.round(
              (progressEvent.loaded * 100) / progressEvent.total
            );
            setUploadProgress(percentCompleted);
          }
        }
      );

      setUploadProgress(100);
      showMessage('✅ Document ajouté avec succès', 'success');
      
      setTimeout(() => {
        setShowUploadModal(false);
        setUploadProgress(0);
        setIsUploading(false);
        setNewDocument({
          patientId: '',
          title: '',
          type: 'other',
          confidentiality: 'normal',
          description: '',
          file: null,
          tags: []
        });
      }, 1000);

      await fetchDocuments();

    } catch (error) {
      console.error('❌ Erreur upload:', error);
      showMessage(error.response?.data?.msg || 'Erreur lors de l\'upload', 'error');
      setUploadProgress(0);
      setIsUploading(false);
    }
  };

  const deleteDocument = async (documentId) => {
    if (!window.confirm('Supprimer ce document ? Cette action est irréversible.')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${API_BASE_URL}/documents/${documentId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      showMessage('✅ Document supprimé', 'success');
      await fetchDocuments();
      
    } catch (error) {
      console.error('❌ Erreur suppression:', error);
      showMessage('❌ Erreur lors de la suppression', 'error');
    }
  };

  const downloadDocument = async (documentId, fileName) => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(
        `${API_BASE_URL}/documents/download/${documentId}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          responseType: 'blob'
        }
      );

      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      showMessage('✅ Téléchargement réussi', 'success');

    } catch (error) {
      console.error('❌ Erreur téléchargement:', error);
      showMessage('❌ Erreur lors du téléchargement', 'error');
    }
  };

  const previewDocument = async (document) => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${API_BASE_URL}/documents/download/${document._id}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          responseType: 'blob'
        }
      );
      
      const url = window.URL.createObjectURL(response.data);
      setPreviewFile({
        name: document.fileName,
        type: document.fileType,
        url: url,
        document: document
      });
      setShowPreview(true);
    } catch (error) {
      console.error('❌ Erreur prévisualisation:', error);
      showMessage('❌ Erreur lors de l\'ouverture du document', 'error');
    }
  };

  // ===== REQUEST HANDLERS (CORRIGÉS) =====
  const handleApproveRequest = async (requestId) => {
    try {
      const token = localStorage.getItem('token');
      await axios.put(
        `${API_BASE_URL}/document-requests/${requestId}/approve`,
        { message: '' }, // Message optionnel
        { headers: { Authorization: `Bearer ${token}` } }
      );

      showMessage('✅ Demande approuvée', 'success');
      await fetchDocumentRequests();
    } catch (error) {
      console.error('❌ Erreur approbation:', error);
      showMessage(error.response?.data?.msg || 'Erreur lors de l\'approbation', 'error');
    }
  };

  const handleRejectRequest = async (requestId) => {
    // SIMPLIFICATION: Plus de message obligatoire
    if (!window.confirm('Êtes-vous sûr de vouloir refuser cette demande ?')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      await axios.put(
        `${API_BASE_URL}/document-requests/${requestId}/reject`,
        { message: 'Demande refusée' }, // Message par défaut
        { headers: { Authorization: `Bearer ${token}` } }
      );

      showMessage('✅ Demande refusée', 'success');
      await fetchDocumentRequests();
    } catch (error) {
      console.error('❌ Erreur rejet:', error);
      showMessage(error.response?.data?.msg || 'Erreur lors du refus', 'error');
    }
  };

  const handleCompleteRequest = async (requestId, documentId) => {
    if (!documentId) return;

    try {
      const token = localStorage.getItem('token');
      await axios.put(
        `${API_BASE_URL}/document-requests/${requestId}/complete`,
        { documentId },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      showMessage('✅ Demande complétée', 'success');
      await fetchDocumentRequests();
    } catch (error) {
      console.error('❌ Erreur complétion:', error);
      showMessage(error.response?.data?.msg || 'Erreur lors de la complétion', 'error');
    }
  };

  // ===== UTILITY FUNCTIONS =====
  const showMessage = (text, type = 'info') => {
    setMessage({ text, type });
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Date non disponible';
    return new Date(dateString).toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatFileSize = (bytes) => {
    if (!bytes || bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  const getFileIcon = (fileType) => {
    if (fileType === 'application/pdf') return '📕';
    if (fileType?.startsWith('image/')) return '🖼️';
    return '📄';
  };

  const getTypeConfig = (type) => {
    return DOCUMENT_TYPES.find(t => t.value === type) || DOCUMENT_TYPES[DOCUMENT_TYPES.length - 1];
  };

  const getConfidentialityConfig = (level) => {
    return CONFIDENTIALITY_LEVELS.find(l => l.value === level) || CONFIDENTIALITY_LEVELS[1];
  };

  const isNew = (createdAt) => {
    return (new Date() - new Date(createdAt)) < (7 * 24 * 60 * 60 * 1000);
  };

  // ===== STATS STATE =====
  const [stats, setStats] = useState({
    total: 0,
    today: 0,
    pdf: 0,
    image: 0,
    prescriptions: 0,
    reports: 0,
    external: 0
  });

  // ===== RENDER =====
  return (
    <>
      <style>{`
        @keyframes slideInRight {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.55; }
        }

        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        .dd-container {
          background: ${darkMode ? '#111827' : '#F9FAFB'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
          min-height: 100vh;
          padding: 2rem;
          transition: all 0.3s ease;
        }

        .dd-header {
          background: linear-gradient(135deg, #10B981 0%, #059669 100%);
          color: white;
          padding: 2rem;
          border-radius: 16px;
          margin-bottom: 2rem;
          box-shadow: 0 10px 25px rgba(16, 185, 129, 0.3);
        }

        .dd-header-inner {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 1rem;
        }

        .dd-header h1 {
          margin: 0 0 0.4rem 0;
          font-size: 2rem;
          font-weight: 700;
        }

        .dd-header p {
          margin: 0;
          opacity: 0.88;
          font-size: 1rem;
        }

        .dd-header-actions {
          display: flex;
          gap: 0.8rem;
          flex-wrap: wrap;
        }

        .dd-refresh-btn {
          padding: 0.65rem 1.4rem;
          border-radius: 8px;
          border: 2px solid rgba(255,255,255,0.6);
          background: transparent;
          color: white;
          font-weight: 600;
          font-size: 0.9rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          transition: all 0.25s ease;
        }

        .dd-refresh-btn:hover {
          background: rgba(255,255,255,0.15);
          border-color: white;
        }

        .dd-btn {
          padding: 0.75rem 1.5rem;
          border-radius: 8px;
          border: none;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s ease;
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 0.9rem;
        }

        .dd-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        }

        .dd-btn:active {
          transform: translateY(0);
        }

        .dd-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
          transform: none;
        }

        .dd-btn-primary {
          background: #3B82F6;
          color: white;
        }

        .dd-btn-primary:hover {
          background: #2563EB;
        }

        .dd-btn-success {
          background: #10B981;
          color: white;
        }

        .dd-btn-success:hover {
          background: #059669;
        }

        .dd-btn-danger {
          background: #EF4444;
          color: white;
        }

        .dd-btn-danger:hover {
          background: #DC2626;
        }

        .dd-btn-outline {
          background: transparent;
          color: #10B981;
          border: 2px solid #10B981;
        }

        .dd-btn-outline:hover {
          background: #10B981;
          color: white;
        }

        .dd-stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
          gap: 1rem;
          margin-bottom: 2rem;
        }

        .dd-stat-card {
          background: ${darkMode ? '#1F2937' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
          padding: 1.2rem;
          border-radius: 12px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.08);
          transition: transform 0.3s ease, box-shadow 0.3s ease;
          animation: fadeIn 0.4s ease-out;
        }

        .dd-stat-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 20px rgba(0,0,0,0.13);
        }

        .dd-stat-icon {
          font-size: 2rem;
          margin-bottom: 0.3rem;
        }

        .dd-stat-label {
          color: ${darkMode ? '#9CA3AF' : '#6B7280'};
          font-size: 0.8rem;
          margin-bottom: 0.15rem;
          font-weight: 500;
        }

        .dd-stat-value {
          font-size: 1.6rem;
          font-weight: 700;
          color: ${darkMode ? '#F9FAFB' : '#1F2937'};
        }

        .dd-badge-new {
          display: inline-block;
          background: #EF4444;
          color: white;
          padding: 0.2rem 0.6rem;
          border-radius: 12px;
          font-size: 0.65rem;
          font-weight: 600;
          margin-left: 0.5rem;
          animation: pulse 2s infinite;
        }

        .dd-filters-bar {
          background: ${darkMode ? '#1F2937' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
          padding: 1.2rem;
          border-radius: 12px;
          margin-bottom: 2rem;
          box-shadow: 0 2px 8px rgba(0,0,0,0.08);
        }

        .dd-filters-grid {
          display: grid;
          grid-template-columns: 2fr 1fr 1fr 1fr;
          gap: 1rem;
        }

        .dd-filter-group label {
          display: block;
          font-weight: 600;
          margin-bottom: 0.3rem;
          color: ${darkMode ? '#D1D5DB' : '#374151'};
          font-size: 0.8rem;
        }

        .dd-filter-group select,
        .dd-filter-group input {
          width: 100%;
          padding: 0.6rem;
          border: 2px solid ${darkMode ? '#374151' : '#E5E7EB'};
          border-radius: 8px;
          font-size: 0.85rem;
          transition: border-color 0.25s ease;
          background: ${darkMode ? '#374151' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
        }

        .dd-filter-group select:focus,
        .dd-filter-group input:focus {
          outline: none;
          border-color: #10B981;
        }

        .dd-list {
          display: grid;
          gap: 1.2rem;
        }

        .dd-card {
          background: ${darkMode ? '#1F2937' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
          border-radius: 12px;
          padding: 1.2rem;
          box-shadow: 0 2px 8px rgba(0,0,0,0.08);
          border-left: 4px solid #10B981;
          transition: all 0.3s ease;
          animation: fadeIn 0.4s ease-out;
        }

        .dd-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 10px 24px rgba(0,0,0,0.13);
        }

        .dd-card-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 0.8rem;
          padding-bottom: 0.8rem;
          border-bottom: 1px solid ${darkMode ? '#374151' : '#F1F5F9'};
          gap: 1rem;
        }

        .dd-card-title {
          font-size: 1.1rem;
          font-weight: 700;
          color: ${darkMode ? '#F9FAFB' : '#1F2937'};
          margin: 0 0 0.3rem 0;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          flex-wrap: wrap;
        }

        .dd-card-dates {
          display: flex;
          flex-direction: column;
          gap: 0.15rem;
        }

        .dd-date-line {
          font-size: 0.75rem;
          color: ${darkMode ? '#9CA3AF' : '#64748B'};
          display: flex;
          align-items: center;
          gap: 0.3rem;
        }

        .dd-badges {
          display: flex;
          gap: 0.4rem;
          flex-wrap: wrap;
          align-items: flex-start;
          flex-shrink: 0;
        }

        .dd-badge {
          padding: 0.25rem 0.6rem;
          border-radius: 20px;
          font-size: 0.7rem;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          gap: 0.25rem;
          white-space: nowrap;
        }

        .dd-patient-block {
          display: flex;
          align-items: center;
          gap: 0.8rem;
          margin-bottom: 0.8rem;
          padding: 0.6rem;
          background: ${darkMode ? '#374151' : '#F8FAFC'};
          border-radius: 8px;
        }

        .dd-patient-avatar {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: linear-gradient(135deg, #10B981 0%, #059669 100%);
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-size: 1rem;
          font-weight: 700;
          flex-shrink: 0;
        }

        .dd-patient-name {
          margin: 0 0 0.1rem 0;
          font-size: 0.9rem;
          font-weight: 600;
          color: ${darkMode ? '#F9FAFB' : '#1E293B'};
        }

        .dd-document-meta {
          display: flex;
          gap: 1rem;
          flex-wrap: wrap;
          margin-bottom: 0.8rem;
        }

        .dd-meta-item {
          display: flex;
          align-items: center;
          gap: 0.4rem;
          color: ${darkMode ? '#9CA3AF' : '#6B7280'};
          font-size: 0.8rem;
        }

        .dd-description {
          background: ${darkMode ? '#374151' : '#F9FAFB'};
          padding: 0.8rem;
          border-radius: 8px;
          border-left: 4px solid #10B981;
          color: ${darkMode ? '#F9FAFB' : '#4B5563'};
          font-size: 0.8rem;
          margin-bottom: 0.8rem;
        }

        .dd-card-actions {
          display: flex;
          gap: 0.6rem;
          padding-top: 0.8rem;
          border-top: 1px solid ${darkMode ? '#374151' : '#F1F5F9'};
          flex-wrap: wrap;
        }

        .dd-notification-badge {
          position: fixed;
          top: 100px;
          right: 20px;
          padding: 0.8rem 1.2rem;
          background: #EF4444;
          color: white;
          border: none;
          border-radius: 50px;
          cursor: pointer;
          box-shadow: 0 4px 12px rgba(239, 68, 68, 0.4);
          font-weight: bold;
          z-index: 999;
          animation: pulse 2s infinite;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 0.9rem;
        }

        .dd-requests-panel {
          position: fixed;
          top: 0;
          right: 0;
          bottom: 0;
          width: 500px;
          background: ${darkMode ? '#1F2937' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
          box-shadow: -4px 0 20px rgba(0, 0, 0, 0.2);
          z-index: 1000;
          overflow-y: auto;
          animation: slideInRight 0.3s ease-out;
        }

        .dd-panel-header {
          padding: 1.2rem 1.5rem;
          border-bottom: 2px solid ${darkMode ? '#374151' : '#E5E7EB'};
          background: ${darkMode ? '#111827' : '#F9FAFB'};
          display: flex;
          justify-content: space-between;
          align-items: center;
          position: sticky;
          top: 0;
          z-index: 10;
        }

        .dd-panel-header h2 {
          margin: 0;
          font-size: 1.2rem;
        }

        .dd-panel-section {
          padding: 1.5rem;
        }

        .dd-request-card {
          background: #FFFBEB;
          border: 2px solid #F59E0B;
          border-radius: 12px;
          padding: 1.2rem;
          margin-bottom: 1rem;
          transition: transform 0.3s ease;
        }

        .dd-request-card:hover {
          transform: translateY(-2px);
        }

        .dd-request-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 0.8rem;
        }

        .dd-request-patient {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-weight: 600;
          margin-bottom: 0.3rem;
        }

        .dd-request-title {
          font-size: 1rem;
          font-weight: 700;
          margin: 0.3rem 0;
        }

        .dd-request-details {
          font-size: 0.8rem;
          color: ${darkMode ? '#9CA3AF' : '#6B7280'};
          margin-bottom: 0.8rem;
        }

        .dd-status-badge {
          padding: 0.3rem 0.8rem;
          border-radius: 20px;
          font-weight: 600;
          font-size: 0.7rem;
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
        }

        .dd-panel-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.5);
          z-index: 999;
        }

        .dd-modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.82);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1100;
          padding: 1.5rem;
          overflow: auto;
          animation: fadeIn 0.25s ease-out;
        }

        .dd-modal-content {
          background: ${darkMode ? '#1F2937' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
          border-radius: 14px;
          width: 100%;
          max-width: 700px;
          max-height: 90vh;
          overflow: auto;
          position: relative;
          animation: slideInRight 0.35s ease-out;
        }

        .dd-modal-header {
          padding: 1.2rem 1.5rem;
          border-bottom: 2px solid ${darkMode ? '#374151' : '#E5E7EB'};
          background: ${darkMode ? '#111827' : '#F9FAFB'};
          display: flex;
          justify-content: space-between;
          align-items: center;
          position: sticky;
          top: 0;
          z-index: 10;
        }

        .dd-modal-header h3 {
          margin: 0;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 1.2rem;
        }

        .dd-modal-body {
          padding: 1.5rem;
        }

        .dd-modal-footer {
          padding: 1.2rem 1.5rem;
          border-top: 2px solid ${darkMode ? '#374151' : '#E5E7EB'};
          background: ${darkMode ? '#111827' : '#F9FAFB'};
          display: flex;
          justify-content: flex-end;
          gap: 0.8rem;
          position: sticky;
          bottom: 0;
          z-index: 10;
        }

        .dd-close-btn {
          background: none;
          border: none;
          font-size: 1.2rem;
          cursor: pointer;
          color: ${darkMode ? '#9CA3AF' : '#6B7280'};
          padding: 0.4rem;
          border-radius: 8px;
          transition: all 0.3s ease;
        }

        .dd-close-btn:hover {
          background: ${darkMode ? '#374151' : '#F3F4F6'};
          color: ${darkMode ? '#F9FAFB' : '#1F2937'};
        }

        .dd-form-group {
          margin-bottom: 1.2rem;
        }

        .dd-form-group label {
          display: block;
          font-weight: 600;
          margin-bottom: 0.3rem;
          color: ${darkMode ? '#D1D5DB' : '#374151'};
          font-size: 0.85rem;
        }

        .dd-form-group input,
        .dd-form-group select,
        .dd-form-group textarea {
          width: 100%;
          padding: 0.6rem;
          border: 2px solid ${darkMode ? '#374151' : '#E5E7EB'};
          border-radius: 8px;
          font-size: 0.85rem;
          transition: border-color 0.3s ease;
          background: ${darkMode ? '#374151' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
        }

        .dd-form-group input:focus,
        .dd-form-group select:focus,
        .dd-form-group textarea:focus {
          outline: none;
          border-color: #10B981;
        }

        .dd-form-group textarea {
          resize: vertical;
          min-height: 70px;
        }

        .dd-file-preview {
          display: flex;
          align-items: center;
          gap: 1rem;
          padding: 0.8rem;
          background: ${darkMode ? '#374151' : '#F9FAFB'};
          border-radius: 8px;
          border: 2px dashed ${darkMode ? '#4B5563' : '#D1D5DB'};
          margin-bottom: 1rem;
        }

        .dd-file-icon {
          font-size: 2rem;
        }

        .dd-file-info {
          flex: 1;
        }

        .dd-file-name {
          font-weight: 500;
          margin-bottom: 0.2rem;
        }

        .dd-file-size {
          font-size: 0.7rem;
          color: ${darkMode ? '#9CA3AF' : '#6B7280'};
        }

        .dd-progress-bar {
          width: 100%;
          height: 8px;
          background: ${darkMode ? '#374151' : '#E5E7EB'};
          border-radius: 4px;
          overflow: hidden;
          margin-top: 1rem;
        }

        .dd-progress-fill {
          height: 100%;
          background: linear-gradient(90deg, #10B981 0%, #059669 100%);
          transition: width 0.3s ease;
          border-radius: 4px;
        }

        .dd-progress-text {
          display: block;
          text-align: center;
          margin-top: 0.5rem;
          color: ${darkMode ? '#9CA3AF' : '#6B7280'};
          font-size: 0.8rem;
          font-weight: 600;
        }

        .dd-loading {
          display: flex;
          justify-content: center;
          align-items: center;
          flex-direction: column;
          gap: 1rem;
          min-height: 350px;
        }

        .dd-spinner {
          border: 4px solid ${darkMode ? '#374151' : '#E5E7EB'};
          border-top: 4px solid #10B981;
          border-radius: 50%;
          width: 40px;
          height: 40px;
          animation: spin 0.9s linear infinite;
        }

        .dd-empty {
          text-align: center;
          padding: 3rem 2rem;
          background: ${darkMode ? '#1F2937' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
          border-radius: 12px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.08);
          animation: fadeIn 0.4s ease-out;
        }

        .dd-empty i {
          font-size: 3.5rem;
          color: #CBD5E1;
          margin-bottom: 0.8rem;
        }

        .dd-empty h3 {
          margin-bottom: 0.3rem;
          font-size: 1.3rem;
        }

        .dd-empty p {
          color: ${darkMode ? '#9CA3AF' : '#64748B'};
          font-size: 0.9rem;
          margin-bottom: 1.5rem;
        }

        .dd-preview-modal {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.95);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1200;
          padding: 2rem;
        }

        .dd-preview-content {
          background: ${darkMode ? '#1F2937' : 'white'};
          border-radius: 16px;
          width: 100%;
          max-width: 1200px;
          max-height: 90vh;
          display: flex;
          flex-direction: column;
        }

        .dd-preview-header {
          padding: 1rem 1.5rem;
          border-bottom: 1px solid ${darkMode ? '#374151' : '#E5E7EB'};
          display: flex;
          justify-content: space-between;
          align-items: center;
          background: ${darkMode ? '#111827' : '#1F2937'};
          color: white;
        }

        .dd-preview-header h5 {
          margin: 0;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .dd-preview-body {
          flex: 1;
          overflow: auto;
          padding: 1.5rem;
        }

        .dd-preview-footer {
          padding: 1rem 1.5rem;
          border-top: 1px solid ${darkMode ? '#374151' : '#E5E7EB'};
          display: flex;
          justify-content: center;
          gap: 1rem;
        }

        .dd-notification {
          position: fixed;
          top: 20px;
          right: 20px;
          padding: 0.8rem 1.2rem;
          border-radius: 12px;
          box-shadow: 0 10px 25px rgba(0,0,0,0.18);
          z-index: 1300;
          display: flex;
          align-items: center;
          gap: 0.8rem;
          max-width: 380px;
          animation: slideInRight 0.4s ease-out;
          font-weight: 500;
          font-size: 0.9rem;
        }

        .dd-notification.success {
          background: #D1FAE5;
          color: #065F46;
          border-left: 4px solid #10B981;
        }

        .dd-notification.error {
          background: #FEE2E2;
          color: #991B1B;
          border-left: 4px solid #EF4444;
        }

        .dd-notification.info {
          background: #DBEAFE;
          color: #1E40AF;
          border-left: 4px solid #3B82F6;
        }

        @media (max-width: 768px) {
          .dd-container { padding: 1rem; }
          .dd-header { padding: 1.2rem; }
          .dd-header-inner { flex-direction: column; align-items: flex-start; }
          .dd-stats-grid { grid-template-columns: 1fr 1fr; }
          .dd-filters-grid { grid-template-columns: 1fr; }
          .dd-card-header { flex-direction: column; }
          .dd-badges { justify-content: flex-start; }
          .dd-card-actions { flex-direction: column; }
          .dd-card-actions .dd-btn { width: 100%; justify-content: center; }
          .dd-requests-panel { width: 100%; }
          .dd-modal-content { max-width: 100%; border-radius: 0; max-height: 100vh; }
          .dd-preview-content { max-width: 100%; border-radius: 0; max-height: 100vh; }
        }
      `}</style>

      <div className="dd-container">
        {/* ===== EN-TÊTE ===== */}
        <div className="dd-header">
          <div className="dd-header-inner">
            <div>
              <h1>
                <i className="fas fa-folder-medical"></i> Gestion des Documents Médicaux
              </h1>
              <p>Gérez les documents de vos patients et les demandes en attente</p>
            </div>
            <div className="dd-header-actions">
              <button
                className="dd-refresh-btn"
                onClick={() => {
                  fetchDocuments();
                  fetchDocumentRequests();
                  showMessage('📋 Données actualisées', 'info');
                }}
                disabled={isLoading}
              >
                <i className={`fas fa-sync-alt ${isLoading ? 'fa-spin' : ''}`}></i>
                Actualiser
              </button>
              <button
                className="dd-btn dd-btn-success"
                onClick={() => setShowUploadModal(true)}
              >
                <i className="fas fa-cloud-upload-alt"></i>
                Ajouter un document
              </button>
              <button
                className="dd-btn dd-btn-primary"
                onClick={() => setShowRequestsPanel(true)}
                style={{ position: 'relative' }}
              >
                <i className="fas fa-inbox"></i>
                Demandes
                {pendingRequestsCount > 0 && (
                  <span style={{
                    position: 'absolute',
                    top: '-5px',
                    right: '-5px',
                    background: '#EF4444',
                    color: 'white',
                    borderRadius: '50%',
                    width: '20px',
                    height: '20px',
                    fontSize: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}>
                    {pendingRequestsCount}
                  </span>
                )}
              </button>
              <button
                className="dd-refresh-btn"
                onClick={() => setDarkMode(!darkMode)}
                title={darkMode ? 'Mode clair' : 'Mode sombre'}
              >
                <i className={`fas fa-${darkMode ? 'sun' : 'moon'}`}></i>
              </button>
            </div>
          </div>
        </div>

        {/* ===== STATISTIQUES ===== */}
        {!isLoading && documents.length > 0 && (
          <div className="dd-stats-grid">
            <div className="dd-stat-card">
              <div className="dd-stat-icon">📊</div>
              <div className="dd-stat-label">Total documents</div>
              <div className="dd-stat-value">{stats.total}</div>
            </div>
            
            <div className="dd-stat-card">
              <div className="dd-stat-icon">📅</div>
              <div className="dd-stat-label">Ajoutés aujourd'hui</div>
              <div className="dd-stat-value">{stats.today}</div>
            </div>
            
            <div className="dd-stat-card">
              <div className="dd-stat-icon">📕</div>
              <div className="dd-stat-label">PDF</div>
              <div className="dd-stat-value">{stats.pdf}</div>
            </div>
            
            <div className="dd-stat-card">
              <div className="dd-stat-icon">🖼️</div>
              <div className="dd-stat-label">Images</div>
              <div className="dd-stat-value">{stats.image}</div>
            </div>

            <div className="dd-stat-card">
              <div className="dd-stat-icon">💊</div>
              <div className="dd-stat-label">Ordonnances</div>
              <div className="dd-stat-value">{stats.prescriptions}</div>
            </div>

            <div className="dd-stat-card">
              <div className="dd-stat-icon">🏥</div>
              <div className="dd-stat-label">Comptes rendus</div>
              <div className="dd-stat-value">{stats.reports}</div>
            </div>

            <div className="dd-stat-card">
              <div className="dd-stat-icon">📤</div>
              <div className="dd-stat-label">Documents externes</div>
              <div className="dd-stat-value">{stats.external}</div>
            </div>

            <div className="dd-stat-card">
              <div className="dd-stat-icon">⏳</div>
              <div className="dd-stat-label">Demandes en attente</div>
              <div className="dd-stat-value">{pendingRequestsCount}</div>
            </div>
          </div>
        )}

        {/* ===== FILTRES ===== */}
        {!isLoading && documents.length > 0 && (
          <div className="dd-filters-bar">
            <div className="dd-filters-grid">
              <div className="dd-filter-group">
                <label htmlFor="dd-search">
                  <i className="fas fa-search"></i> Rechercher
                </label>
                <input
                  id="dd-search"
                  type="text"
                  placeholder="Titre, description, patient, tags..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              <div className="dd-filter-group">
                <label htmlFor="dd-type">
                  <i className="fas fa-tag"></i> Type
                </label>
                <select
                  id="dd-type"
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value)}
                >
                  <option value="all">Tous les types</option>
                  {DOCUMENT_TYPES.map(type => (
                    <option key={type.value} value={type.value}>
                      {type.icon} {type.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="dd-filter-group">
                <label htmlFor="dd-confidentiality">
                  <i className="fas fa-lock"></i> Confidentialité
                </label>
                <select
                  id="dd-confidentiality"
                  value={confidentialityFilter}
                  onChange={(e) => setConfidentialityFilter(e.target.value)}
                >
                  <option value="all">Tous les niveaux</option>
                  {CONFIDENTIALITY_LEVELS.map(level => (
                    <option key={level.value} value={level.value}>
                      {level.icon} {level.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="dd-filter-group">
                <label htmlFor="dd-sort">
                  <i className="fas fa-sort"></i> Trier par
                </label>
                <select
                  id="dd-sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="recent">Plus récent</option>
                  <option value="oldest">Plus ancien</option>
                  <option value="type">Type</option>
                  <option value="patient">Patient</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* ===== SÉLECTEUR PATIENT ===== */}
        {patients.length > 0 && (
          <div style={{ marginBottom: '1.5rem' }}>
            <select
              value={selectedPatient?._id || ''}
              onChange={(e) => {
                const patient = patients.find(p => p._id === e.target.value);
                setSelectedPatient(patient || null);
              }}
              style={{
                width: '100%',
                maxWidth: '400px',
                padding: '0.6rem',
                borderRadius: '8px',
                border: `2px solid ${darkMode ? '#374151' : '#E5E7EB'}`,
                fontSize: '0.9rem',
                background: darkMode ? '#374151' : 'white',
                color: darkMode ? '#F9FAFB' : '#111827'
              }}
            >
              <option value="">Tous les patients</option>
              {patients.map(patient => (
                <option key={patient._id} value={patient._id}>
                  {patient.firstname} {patient.lastname}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* ===== NOTIFICATION BADGE ===== */}
        {pendingRequestsCount > 0 && !showRequestsPanel && (
          <button
            onClick={() => setShowRequestsPanel(true)}
            className="dd-notification-badge"
          >
            <i className="fas fa-bell"></i>
            {pendingRequestsCount} demande{pendingRequestsCount > 1 ? 's' : ''} en attente
          </button>
        )}

        {/* ===== PANEL DES DEMANDES ===== */}
        {showRequestsPanel && (
          <>
            <div className="dd-panel-overlay" onClick={() => setShowRequestsPanel(false)} />
            <div className="dd-requests-panel">
              <div className="dd-panel-header">
                <h2>
                  <i className="fas fa-inbox" style={{ marginRight: '0.5rem' }}></i>
                  Demandes de documents
                </h2>
                <button
                  className="dd-close-btn"
                  onClick={() => setShowRequestsPanel(false)}
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>

              <div className="dd-panel-section">
                {/* Demandes en attente */}
                <div style={{ marginBottom: '1.5rem' }}>
                  <h3 style={{ 
                    color: '#F59E0B', 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '0.5rem',
                    marginBottom: '0.8rem',
                    fontSize: '0.95rem'
                  }}>
                    <i className="fas fa-clock"></i>
                    En attente ({documentRequests.filter(r => r.status === 'pending').length})
                  </h3>

                  {documentRequests.filter(r => r.status === 'pending').length === 0 ? (
                    <p style={{ color: '#6B7280', textAlign: 'center', padding: '1.5rem', fontSize: '0.85rem' }}>
                      Aucune demande en attente
                    </p>
                  ) : (
                    documentRequests
                      .filter(r => r.status === 'pending')
                      .map(request => (
                        <div key={request._id} className="dd-request-card">
                          <div className="dd-request-header">
                            <div>
                              <div className="dd-request-patient">
                                <i className="fas fa-user" style={{ color: '#3B82F6' }}></i>
                                {request.patient?.firstname} {request.patient?.lastname}
                              </div>
                              <div className="dd-request-title">{request.title}</div>
                            </div>
                            <span className="dd-status-badge" style={{ 
                              background: '#FEF3C7',
                              color: '#92400E'
                            }}>
                              <i className="fas fa-clock"></i> En attente
                            </span>
                          </div>

                          <div className="dd-request-details">
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', marginBottom: '0.2rem' }}>
                              <i className="fas fa-tag"></i>
                              Type: {request.documentType}
                            </div>
                            {request.description && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', marginBottom: '0.2rem' }}>
                                <i className="fas fa-align-left"></i>
                                {request.description}
                              </div>
                            )}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', marginBottom: '0.2rem' }}>
                              <i className="fas fa-exclamation-triangle"></i>
                              Urgence: 
                              <span style={{
                                color: request.urgency === 'urgent' ? '#EF4444' :
                                       request.urgency === 'high' ? '#F59E0B' : '#6B7280',
                                fontWeight: 'bold'
                              }}>
                                {request.urgency}
                              </span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                              <i className="fas fa-calendar"></i>
                              {formatDate(request.createdAt)}
                            </div>
                          </div>

                          <div style={{ display: 'flex', gap: '0.5rem', flexDirection: 'column' }}>
                            <button
                              onClick={() => handleApproveRequest(request._id)}
                              className="dd-btn dd-btn-success"
                              style={{ width: '100%', justifyContent: 'center', padding: '0.5rem' }}
                            >
                              <i className="fas fa-check"></i>
                              Approuver
                            </button>
                            <button
                              onClick={() => handleRejectRequest(request._id)}
                              className="dd-btn dd-btn-danger"
                              style={{ width: '100%', justifyContent: 'center', padding: '0.5rem' }}
                            >
                              <i className="fas fa-times"></i>
                              Refuser
                            </button>
                          </div>
                        </div>
                      ))
                  )}
                </div>

                {/* Demandes approuvées */}
                {documentRequests.filter(r => r.status === 'approved').length > 0 && (
                  <div style={{ marginBottom: '1.5rem' }}>
                    <h3 style={{ 
                      color: '#10B981', 
                      display: 'flex', 
                      alignItems: 'center', 
                      gap: '0.5rem',
                      marginBottom: '0.8rem',
                      fontSize: '0.95rem'
                    }}>
                      <i className="fas fa-check-circle"></i>
                      Approuvées ({documentRequests.filter(r => r.status === 'approved').length})
                    </h3>
                    {documentRequests
                      .filter(r => r.status === 'approved')
                      .map(request => (
                        <div key={request._id} style={{
                          background: '#F0FDF4',
                          border: '2px solid #10B981',
                          borderRadius: '12px',
                          padding: '1rem',
                          marginBottom: '0.8rem'
                        }}>
                          <div className="dd-request-header">
                            <div>
                              <div className="dd-request-patient">
                                <i className="fas fa-user" style={{ color: '#3B82F6' }}></i>
                                {request.patient?.firstname} {request.patient?.lastname}
                              </div>
                              <div className="dd-request-title" style={{ fontSize: '0.9rem' }}>{request.title}</div>
                            </div>
                          </div>
                          
                          <select
                            onChange={(e) => handleCompleteRequest(request._id, e.target.value)}
                            style={{
                              width: '100%',
                              padding: '0.5rem',
                              borderRadius: '8px',
                              border: `2px solid ${darkMode ? '#374151' : '#E5E7EB'}`,
                              marginBottom: '0.8rem',
                              fontSize: '0.8rem',
                              background: darkMode ? '#374151' : 'white',
                              color: darkMode ? '#F9FAFB' : '#111827'
                            }}
                            defaultValue=""
                          >
                            <option value="" disabled>Sélectionner un document à lier</option>
                            {documents
                              .filter(doc => doc.patient?._id === request.patient?._id)
                              .map(doc => (
                                <option key={doc._id} value={doc._id}>
                                  {doc.title} ({formatDate(doc.createdAt)})
                                </option>
                              ))}
                          </select>
                          
                          <p style={{ fontSize: '0.75rem', color: '#6B7280', textAlign: 'center' }}>
                            <i className="fas fa-upload"></i>{' '}
                            <a 
                              href="#" 
                              onClick={(e) => { 
                                e.preventDefault(); 
                                setSelectedPatient(request.patient);
                                setShowUploadModal(true);
                                setShowRequestsPanel(false);
                              }}
                              style={{ color: '#10B981', textDecoration: 'none' }}
                            >
                              Uploader un nouveau document
                            </a>
                          </p>
                        </div>
                      ))}
                  </div>
                )}

                {/* Historique */}
                <div>
                  <h3 style={{ 
                    color: '#6B7280', 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '0.5rem',
                    marginBottom: '0.8rem',
                    fontSize: '0.95rem'
                  }}>
                    <i className="fas fa-history"></i>
                    Historique
                  </h3>
                  {documentRequests
                    .filter(r => r.status !== 'pending' && r.status !== 'approved')
                    .slice(0, 5)
                    .map(request => (
                      <div
                        key={request._id}
                        style={{
                          background: request.status === 'completed' ? '#F5F3FF' : '#FEF2F2',
                          border: `2px solid ${request.status === 'completed' ? '#8B5CF6' : '#EF4444'}`,
                          borderRadius: '8px',
                          padding: '0.8rem',
                          marginBottom: '0.5rem'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <div>
                            <div style={{ fontWeight: '600', fontSize: '0.8rem', marginBottom: '0.2rem' }}>
                              {request.patient?.firstname} {request.patient?.lastname}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: '#4B5563' }}>
                              {request.title}
                            </div>
                          </div>
                          <span style={{
                            padding: '0.2rem 0.5rem',
                            borderRadius: '12px',
                            fontSize: '0.65rem',
                            fontWeight: '600',
                            background: request.status === 'completed' ? '#EDE9FE' : '#FEE2E2',
                            color: request.status === 'completed' ? '#8B5CF6' : '#EF4444'
                          }}>
                            {request.status === 'completed' ? '✅ Complétée' : '❌ Refusée'}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.65rem', color: '#9CA3AF', marginTop: '0.3rem' }}>
                          {formatDate(request.createdAt)}
                          {request.responseMessage && (
                            <p style={{ marginTop: '0.3rem', fontStyle: 'italic', color: '#4B5563', fontSize: '0.7rem' }}>
                              Message: {request.responseMessage}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </>
        )}

        {/* ===== CHARGEMENT ===== */}
        {isLoading && (
          <div className="dd-loading">
            <div className="dd-spinner"></div>
            <p>Chargement des documents...</p>
          </div>
        )}

        {/* ===== ÉTAT VIDE ===== */}
        {!isLoading && filteredDocuments.length === 0 && (
          <div className="dd-empty">
            <i className="fas fa-folder-open"></i>
            <h3>
              {searchTerm || selectedType !== 'all' || confidentialityFilter !== 'all' || selectedPatient
                ? 'Aucun document trouvé'
                : 'Aucun document médical'}
            </h3>
            <p>
              {searchTerm || selectedType !== 'all' || confidentialityFilter !== 'all' || selectedPatient
                ? 'Essayez de modifier vos critères de recherche'
                : 'Commencez par ajouter un document médical'}
            </p>
            <button
              className="dd-btn dd-btn-primary"
              onClick={() => setShowUploadModal(true)}
            >
              <i className="fas fa-cloud-upload-alt"></i>
              Ajouter un document
            </button>
          </div>
        )}

        {/* ===== LISTE DES DOCUMENTS ===== */}
        {!isLoading && filteredDocuments.length > 0 && (
          <div className="dd-list">
            {filteredDocuments.map(doc => {
              const typeConfig = getTypeConfig(doc.type);
              const confidentialityConfig = getConfidentialityConfig(doc.confidentiality);
              const newDocument = isNew(doc.createdAt);
              
              return (
                <div key={doc._id} className="dd-card">
                  <div className="dd-card-header">
                    <div>
                      <div className="dd-card-title">
                        <span style={{ fontSize: '1.2rem', marginRight: '0.5rem' }}>
                          {getFileIcon(doc.fileType)}
                        </span>
                        {doc.title}
                        {newDocument && (
                          <span className="dd-badge-new">NOUVEAU</span>
                        )}
                      </div>
                      <div className="dd-card-dates">
                        <span className="dd-date-line">
                          <i className="fas fa-calendar-alt"></i>
                          {formatDate(doc.createdAt)}
                        </span>
                      </div>
                    </div>

                    <div className="dd-badges">
                      <span 
                        className="dd-badge"
                        style={{
                          background: typeConfig.color + '20',
                          color: typeConfig.color,
                          border: `1px solid ${typeConfig.color}40`
                        }}
                      >
                        {typeConfig.icon} {typeConfig.label}
                      </span>
                      
                      <span 
                        className="dd-badge"
                        style={{
                          background: confidentialityConfig.bg,
                          color: confidentialityConfig.color,
                          border: `1px solid ${confidentialityConfig.color}40`
                        }}
                      >
                        {confidentialityConfig.icon} {confidentialityConfig.label}
                      </span>
                      
                      {doc.uploadedByType && (
                        <span 
                          className="dd-badge"
                          style={{
                            background: doc.uploadedByType === 'medecin' ? '#10B98120' : '#F59E0B20',
                            color: doc.uploadedByType === 'medecin' ? '#10B981' : '#F59E0B',
                            border: `1px solid ${doc.uploadedByType === 'medecin' ? '#10B981' : '#F59E0B'}`
                          }}
                        >
                          {doc.uploadedByType === 'medecin' ? '👨‍⚕️ Médecin' : '📤 Patient'}
                        </span>
                      )}
                    </div>
                  </div>

                  {doc.patient && (
                    <div className="dd-patient-block">
                      <div className="dd-patient-avatar">
                        {doc.patient.firstname?.[0]}{doc.patient.lastname?.[0]}
                      </div>
                      <div>
                        <p className="dd-patient-name">
                          {doc.patient.firstname} {doc.patient.lastname}
                        </p>
                        <p className="dd-date-line" style={{ fontSize: '0.7rem' }}>
                          <i className="fas fa-id-card"></i>
                          {doc.patient._id.slice(-6)}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="dd-document-meta">
                    <span className="dd-meta-item">
                      <i className="fas fa-weight"></i>
                      {formatFileSize(doc.fileSize)}
                    </span>
                    {doc.tags && doc.tags.length > 0 && (
                      <span className="dd-meta-item">
                        <i className="fas fa-tags"></i>
                        {doc.tags.join(', ')}
                      </span>
                    )}
                  </div>

                  {doc.description && (
                    <div className="dd-description">
                      <i className="fas fa-align-left" style={{ marginRight: '0.5rem', opacity: 0.7 }}></i>
                      {doc.description}
                    </div>
                  )}

                  <div className="dd-card-actions">
                    <button
                      className="dd-btn dd-btn-primary"
                      onClick={() => previewDocument(doc)}
                      style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
                    >
                      <i className="fas fa-eye"></i>
                      Voir
                    </button>
                    <button
                      className="dd-btn dd-btn-success"
                      onClick={() => downloadDocument(doc._id, doc.fileName)}
                      style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
                    >
                      <i className="fas fa-download"></i>
                      Télécharger
                    </button>
                    {!doc.uploadedByPatient && (
                      <button
                        className="dd-btn dd-btn-danger"
                        onClick={() => deleteDocument(doc._id)}
                        style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
                      >
                        <i className="fas fa-trash"></i>
                        Supprimer
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ===== MODALE D'UPLOAD ===== */}
      {showUploadModal && (
        <div className="dd-modal-overlay" onClick={() => setShowUploadModal(false)}>
          <div className="dd-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="dd-modal-header">
              <h3>
                <i className="fas fa-cloud-upload-alt" style={{ color: '#10B981' }}></i>
                Ajouter un document
              </h3>
              <button
                className="dd-close-btn"
                onClick={() => setShowUploadModal(false)}
              >
                <i className="fas fa-times"></i>
              </button>
            </div>

            <div className="dd-modal-body">
              <form onSubmit={(e) => {
                e.preventDefault();
                uploadDocument();
              }}>
                <div className="dd-form-group">
                  <label>
                    <i className="fas fa-user" style={{ marginRight: '0.4rem' }}></i>
                    Patient *
                  </label>
                  <select
                    value={newDocument.patientId}
                    onChange={(e) => setNewDocument(prev => ({ ...prev, patientId: e.target.value }))}
                    required
                  >
                    <option value="">Choisir un patient</option>
                    {patients.map(patient => (
                      <option key={patient._id} value={patient._id}>
                        {patient.firstname} {patient.lastname}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Zone de fichier */}
                <div className="dd-form-group">
                  <label>
                    <i className="fas fa-file" style={{ marginRight: '0.4rem' }}></i>
                    Fichier *
                  </label>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileSelect}
                    accept=".pdf,.jpg,.jpeg,.png,.gif"
                    style={{ display: 'none' }}
                  />
                  
                  {!newDocument.file ? (
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      style={{
                        border: `2px dashed ${darkMode ? '#4B5563' : '#D1D5DB'}`,
                        borderRadius: '8px',
                        padding: '1.5rem',
                        textAlign: 'center',
                        cursor: 'pointer',
                        transition: 'all 0.3s ease'
                      }}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const file = e.dataTransfer.files[0];
                        if (file && validateFile(file)) {
                          const baseName = file.name.replace(/\.[^/.]+$/, "");
                          setNewDocument(prev => ({
                            ...prev,
                            title: baseName,
                            file: file
                          }));
                        }
                      }}
                    >
                      <i className="fas fa-cloud-upload-alt" style={{ fontSize: '2rem', color: '#9CA3AF', marginBottom: '0.5rem' }}></i>
                      <p style={{ fontSize: '0.9rem', marginBottom: '0.3rem' }}>
                        Cliquez ou glissez-déposez
                      </p>
                      <p style={{ fontSize: '0.7rem', color: '#9CA3AF' }}>
                        PDF, JPEG, PNG, GIF (max 10MB)
                      </p>
                    </div>
                  ) : (
                    <div className="dd-file-preview">
                      <div className="dd-file-icon">
                        {getFileIcon(newDocument.file.type)}
                      </div>
                      <div className="dd-file-info">
                        <div className="dd-file-name">{newDocument.file.name}</div>
                        <div className="dd-file-size">{formatFileSize(newDocument.file.size)}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setNewDocument(prev => ({ ...prev, file: null }))}
                        className="dd-close-btn"
                      >
                        <i className="fas fa-times"></i>
                      </button>
                    </div>
                  )}
                </div>

                <div className="dd-form-group">
                  <label>
                    <i className="fas fa-heading" style={{ marginRight: '0.4rem' }}></i>
                    Titre *
                  </label>
                  <input
                    type="text"
                    value={newDocument.title}
                    onChange={(e) => setNewDocument(prev => ({ ...prev, title: e.target.value }))}
                    placeholder="Titre du document"
                    required
                  />
                </div>

                <div className="dd-form-group">
                  <label>
                    <i className="fas fa-tag" style={{ marginRight: '0.4rem' }}></i>
                    Type de document *
                  </label>
                  <select
                    value={newDocument.type}
                    onChange={(e) => setNewDocument(prev => ({ ...prev, type: e.target.value }))}
                    required
                  >
                    {DOCUMENT_TYPES.map(type => (
                      <option key={type.value} value={type.value}>
                        {type.icon} {type.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="dd-form-group">
                  <label>
                    <i className="fas fa-lock" style={{ marginRight: '0.4rem' }}></i>
                    Niveau de confidentialité *
                  </label>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {CONFIDENTIALITY_LEVELS.map(level => (
                      <button
                        key={level.value}
                        type="button"
                        onClick={() => setNewDocument(prev => ({ ...prev, confidentiality: level.value }))}
                        style={{
                          padding: '0.4rem 0.8rem',
                          borderRadius: '20px',
                          border: `2px solid ${newDocument.confidentiality === level.value ? level.color : (darkMode ? '#4B5563' : '#E5E7EB')}`,
                          background: newDocument.confidentiality === level.value ? level.color : 'transparent',
                          color: newDocument.confidentiality === level.value ? 'white' : (darkMode ? '#F9FAFB' : '#6B7280'),
                          cursor: 'pointer',
                          fontSize: '0.8rem',
                          transition: 'all 0.3s ease'
                        }}
                      >
                        {level.icon} {level.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="dd-form-group">
                  <label>
                    <i className="fas fa-align-left" style={{ marginRight: '0.4rem' }}></i>
                    Description
                  </label>
                  <textarea
                    value={newDocument.description}
                    onChange={(e) => setNewDocument(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Notes ou observations sur ce document..."
                    rows={3}
                  />
                </div>

                <div className="dd-form-group">
                  <label>
                    <i className="fas fa-tags" style={{ marginRight: '0.4rem' }}></i>
                    Tags
                  </label>
                  <input
                    type="text"
                    value={newDocument.tags?.join(', ')}
                    onChange={(e) => setNewDocument(prev => ({
                      ...prev,
                      tags: e.target.value.split(',').map(t => t.trim()).filter(t => t)
                    }))}
                    placeholder="important, urgent, à revoir..."
                  />
                  <small style={{ fontSize: '0.7rem', color: '#6B7280' }}>
                    Séparez les tags par des virgules
                  </small>
                </div>

                {uploadProgress > 0 && (
                  <div style={{ marginBottom: '1rem' }}>
                    <div className="dd-progress-bar">
                      <div 
                        className="dd-progress-fill"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                    <span className="dd-progress-text">
                      {uploadProgress < 100 ? 'Envoi en cours...' : 'Terminé !'}
                    </span>
                  </div>
                )}

                <div className="dd-modal-footer">
                  <button
                    type="button"
                    onClick={() => setShowUploadModal(false)}
                    className="dd-btn dd-btn-outline"
                  >
                    <i className="fas fa-times"></i>
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="dd-btn dd-btn-primary"
                    disabled={isUploading || !newDocument.file || !newDocument.patientId}
                  >
                    {isUploading ? (
                      <>
                        <div className="dd-spinner" style={{ width: '14px', height: '14px', borderWidth: '2px' }}></div>
                        Upload...
                      </>
                    ) : (
                      <>
                        <i className="fas fa-cloud-upload-alt"></i>
                        Uploader
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ===== MODALE DE PRÉVISUALISATION ===== */}
      {showPreview && previewFile && (
        <div className="dd-preview-modal" onClick={() => setShowPreview(false)}>
          <div className="dd-preview-content" onClick={(e) => e.stopPropagation()}>
            <div className="dd-preview-header">
              <h5>
                <i className="fas fa-file"></i>
                {previewFile.name}
              </h5>
              <button className="dd-close-btn" onClick={() => setShowPreview(false)}>
                <i className="fas fa-times"></i>
              </button>
            </div>
            
            <div className="dd-preview-body">
              {previewFile.type === 'application/pdf' ? (
                <iframe
                  src={previewFile.url}
                  style={{
                    width: '100%',
                    height: '600px',
                    border: 'none',
                    borderRadius: '8px'
                  }}
                  title="PDF Preview"
                />
              ) : previewFile.type?.startsWith('image/') ? (
                <img
                  src={previewFile.url}
                  alt="Preview"
                  style={{
                    maxWidth: '100%',
                    maxHeight: '70vh',
                    display: 'block',
                    margin: '0 auto',
                    borderRadius: '8px',
                    boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)'
                  }}
                />
              ) : (
                <div className="dd-empty">
                  <i className="fas fa-file"></i>
                  <h3>Aperçu non disponible</h3>
                  <p>Ce type de fichier ne peut pas être prévisualisé</p>
                  <button
                    className="dd-btn dd-btn-primary"
                    onClick={() => window.open(previewFile.url, '_blank')}
                  >
                    <i className="fas fa-external-link-alt"></i>
                    Ouvrir dans un nouvel onglet
                  </button>
                </div>
              )}
            </div>
            
            <div className="dd-preview-footer">
              <button
                className="dd-btn dd-btn-success"
                onClick={() => {
                  const link = document.createElement('a');
                  link.href = previewFile.url;
                  link.setAttribute('download', previewFile.name);
                  document.body.appendChild(link);
                  link.click();
                  link.remove();
                }}
              >
                <i className="fas fa-download"></i>
                Télécharger
              </button>
              <button
                className="dd-btn dd-btn-outline"
                onClick={() => setShowPreview(false)}
              >
                <i className="fas fa-times"></i>
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== NOTIFICATION ===== */}
      {message.text && (
        <div className={`dd-notification ${message.type || 'info'}`}>
          <i className={`fas ${
            message.type === 'success' ? 'fa-check-circle' :
            message.type === 'error' ? 'fa-exclamation-circle' :
            'fa-info-circle'
          }`}></i>
          <span>{message.text}</span>
          <button
            className="dd-close-btn"
            onClick={() => setMessage({ text: '', type: '' })}
          >
            <i className="fas fa-times"></i>
          </button>
        </div>
      )}
    </>
  );
};

export default DoctorDocuments;