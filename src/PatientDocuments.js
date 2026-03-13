// PatientDocuments.js - VERSION ENHANCED avec correction Android FINALE
// ✅ Design aligné sur les versions doctor (maintenant au même niveau)
// ✅ Mode sombre/clair
// ✅ Sauvegarde silencieuse des brouillons
// ✅ Templates de documents par catégorie
// ✅ Suggestions intelligentes
// ✅ Détection de documents similaires
// ✅ Interface ultra-moderne et fluide
// ✅ Gestion des demandes améliorée
// ✅ Statistiques enrichies
// ✅ Badge "uploadedByType" pour identifier la source
// ✅ CORRECTION: Un seul bouton "Voir" qui ouvre la prévisualisation
// ✅ CORRECTION: Chargement initial des données corrigé
// ✅ CORRECTION ANDROID: Affichage amélioré des PDF avec fallback intelligent

import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { API_BASE_URL } from './config';

const PatientDocuments = () => {
  // ===== CONFIGURATIONS =====
  const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
  const ALLOWED_TYPES = [
    'application/pdf',
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/gif'
  ];

  // ===== DÉTECTION ANDROID AMÉLIORÉE =====
  const isAndroid = useRef(() => {
    if (typeof navigator === 'undefined') return false;
    
    const ua = navigator.userAgent.toLowerCase();
    // Détection plus précise
    const isAndroidOS = ua.includes('android');
    const isAndroidApp = ua.includes('wv') || ua.includes('; wv');
    const isMobileAndroid = isAndroidOS && !/ipad|iphone|ipod/.test(ua);
    
    console.log('🔍 Détection appareil:', { 
      ua, 
      isAndroid: isMobileAndroid,
      isAndroidApp,
      platform: navigator.platform 
    });
    
    return isMobileAndroid;
  }).current;

  // ===== DÉTECTION DES CAPACITÉS PDF =====
  const [pdfSupported, setPdfSupported] = useState(true);

  useEffect(() => {
    const checkPDFSupport = () => {
      if (typeof navigator === 'undefined') return true;
      
      const ua = navigator.userAgent.toLowerCase();
      const isChrome = ua.includes('chrome');
      const isFirefox = ua.includes('firefox');
      const isSamsung = ua.includes('samsungbrowser');
      const isEdge = ua.includes('edg');
      
      // La plupart des navigateurs modernes supportent l'affichage PDF
      return isChrome || isFirefox || isSamsung || isEdge;
    };
    
    setPdfSupported(checkPDFSupport());
  }, []);

  // ===== TYPES DE DOCUMENTS =====
  const DOCUMENT_TYPES = [
    { value: 'prescription', label: 'Ordonnance externe', icon: '💊', color: '#8B5CF6' },
    { value: 'medical_report', label: 'Compte rendu', icon: '🏥', color: '#3B82F6' },
    { value: 'lab_results', label: 'Résultats labo', icon: '🧪', color: '#10B981' },
    { value: 'imaging', label: 'Imagerie', icon: '📸', color: '#F59E0B' },
    { value: 'consultation', label: 'Consultation', icon: '👨‍⚕️', color: '#EC4899' },
    { value: 'certificate', label: 'Certificat médical', icon: '📋', color: '#6B7280' },
    { value: 'other', label: 'Autre', icon: '📄', color: '#6B7280' }
  ];

  // ===== TYPES DE DEMANDES =====
  const REQUEST_TYPES = [
    { value: 'certificate', label: '📋 Certificat médical' },
    { value: 'prescription', label: '💊 Ordonnance externe' },
    { value: 'medical_report', label: '🏥 Compte rendu' },
    { value: 'lab_results', label: '🧪 Résultats d\'analyses' },
    { value: 'imaging', label: '📸 Imagerie' },
    { value: 'other', label: '📄 Autre document' }
  ];

  // ===== NIVEAUX DE CONFIDENTIALITÉ =====
  const CONFIDENTIALITY_LEVELS = [
    { value: 'public', label: 'Public', icon: '🌍', color: '#10B981', bg: '#D1FAE5' },
    { value: 'normal', label: 'Normal', icon: '🔒', color: '#3B82F6', bg: '#DBEAFE' },
    { value: 'confidential', label: 'Confidentiel', icon: '🔐', color: '#F59E0B', bg: '#FEF3C7' },
    { value: 'secret', label: 'Secret médical', icon: '🔏', color: '#EF4444', bg: '#FEE2E2' }
  ];

  // ===== TEMPLATES DE DOCUMENTS PAR CATÉGORIE =====
  const DOCUMENT_TEMPLATES = [
    {
      category: 'Administratifs',
      icon: '📋',
      templates: [
        { 
          id: 'certificat_medical', 
          name: 'Certificat médical', 
          type: 'certificate',
          confidentiality: 'normal',
          description: 'Pour activité sportive, scolaire, travail...'
        },
        { 
          id: 'attestation', 
          name: 'Attestation de soins', 
          type: 'certificate',
          confidentiality: 'normal',
          description: 'Justificatif de consultation'
        }
      ]
    },
    {
      category: 'Médicaux',
      icon: '🏥',
      templates: [
        { 
          id: 'ordonnance', 
          name: 'Ordonnance externe', 
          type: 'prescription',
          confidentiality: 'confidential',
          description: 'Prescription médicale'
        },
        { 
          id: 'crm', 
          name: 'Compte rendu', 
          type: 'medical_report',
          confidentiality: 'confidential',
          description: 'Compte rendu de consultation'
        }
      ]
    },
    {
      category: 'Examens',
      icon: '🧪',
      templates: [
        { 
          id: 'analyse_sang', 
          name: 'Analyse sanguine', 
          type: 'lab_results',
          confidentiality: 'normal',
          description: 'Résultats de prise de sang'
        },
        { 
          id: 'radiographie', 
          name: 'Radio / IRM', 
          type: 'imaging',
          confidentiality: 'confidential',
          description: 'Compte rendu d\'imagerie'
        }
      ]
    }
  ];

  // ===== ÉTATS PRINCIPAUX =====
  const [documents, setDocuments] = useState([]);
  const [filteredDocuments, setFilteredDocuments] = useState([]);
  const [documentRequests, setDocumentRequests] = useState([]);
  const [filteredRequests, setFilteredRequests] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [darkMode, setDarkMode] = useState(false);

  // ===== ÉTATS FILTRES =====
  const [selectedType, setSelectedType] = useState('all');
  const [selectedDoctor, setSelectedDoctor] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('recent');
  const [activeTab, setActiveTab] = useState('documents'); // documents, requests
  const [requestStatusFilter, setRequestStatusFilter] = useState('all');

  // ===== ÉTATS POUR L'UPLOAD =====
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [newDocument, setNewDocument] = useState({
    doctorId: '',
    title: '',
    type: 'other',
    confidentiality: 'normal',
    description: '',
    file: null,
    tags: []
  });

  // ===== ÉTATS POUR LES DEMANDES =====
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [isCreatingRequest, setIsCreatingRequest] = useState(false);
  const [requestData, setRequestData] = useState({
    doctorId: '',
    documentType: 'certificate',
    title: '',
    description: '',
    urgency: 'normal'
  });

  // ===== ÉTATS POUR LA SAUVEGARDE SILENCIEUSE =====
  const [autoSaveTimer, setAutoSaveTimer] = useState(null);
  const [draftId, setDraftId] = useState(null);
  const [lastSaved, setLastSaved] = useState(null);
  const [showSavedIndicator, setShowSavedIndicator] = useState(false);

  // ===== ÉTATS POUR LES SUGGESTIONS =====
  const [documentSuggestions, setDocumentSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  // ===== ÉTATS POUR LES DOCUMENTS SIMILAIRES =====
  const [similarDocuments, setSimilarDocuments] = useState([]);
  const [showSimilarModal, setShowSimilarModal] = useState(false);
  const [pendingUploadData, setPendingUploadData] = useState(null);

  // ===== ÉTATS STATISTIQUES =====
  const [stats, setStats] = useState({
    total: 0,
    thisMonth: 0,
    pdf: 0,
    image: 0,
    byType: {},
    pendingRequests: 0,
    completedRequests: 0,
    sharedWith: []
  });

  // ===== ÉTATS POUR LA VISUALISATION =====
  const [showPreview, setShowPreview] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);
  const [pdfLoadError, setPdfLoadError] = useState(false);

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
      if (autoSaveTimer) clearInterval(autoSaveTimer);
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

  // ===== AUTO-SAVE SILENCIEUX =====
  useEffect(() => {
    if (showUploadModal && newDocument.doctorId && newDocument.file) {
      const timer = setInterval(() => {
        saveDraftSilently();
      }, 30000);
      
      setAutoSaveTimer(timer);
      restoreLastDraft();
      
      return () => clearInterval(timer);
    }
  }, [showUploadModal, newDocument.doctorId, newDocument.file]);

  // ===== INITIAL LOAD + POLLING =====
  useEffect(() => {
    const loadInitialData = async () => {
      if (initialLoadDone.current) return;
      
      setIsLoading(true);
      try {
        await Promise.all([
          fetchDocuments(),
          fetchDoctors(),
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
    
    loadInitialData();
    
    const pollingInterval = setInterval(() => {
      if (isMountedRef.current) {
        fetchDocuments(true);
        fetchDocumentRequests(true);
      }
    }, 30000);
    
    return () => clearInterval(pollingInterval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Vide car on veut que ça s'exécute une seule fois

  // ===== APPLY FILTERS =====
  useEffect(() => {
    applyDocumentFilters();
  }, [documents, selectedType, selectedDoctor, searchTerm, sortBy]);

  useEffect(() => {
    applyRequestFilters();
  }, [documentRequests, requestStatusFilter, searchTerm, selectedDoctor]);

  // ===== FONCTIONS DE SAUVEGARDE SILENCIEUSE =====
  const saveDraftSilently = () => {
    if (!newDocument.doctorId || !newDocument.file) return;
    
    try {
      const draftData = {
        ...newDocument,
        savedAt: new Date().toISOString(),
        draftId: draftId || 'new'
      };
      
      const draftForStorage = {
        ...draftData,
        file: draftData.file ? {
          name: draftData.file.name,
          size: draftData.file.size,
          type: draftData.file.type,
          lastModified: draftData.file.lastModified
        } : null
      };
      
      localStorage.setItem('patient_document_draft', JSON.stringify(draftForStorage));
      setLastSaved(new Date());
      setShowSavedIndicator(true);
      
      setTimeout(() => setShowSavedIndicator(false), 2000);
      
      if (!draftId) {
        setDraftId(Date.now().toString());
      }
    } catch (error) {
      console.error('Erreur sauvegarde brouillon:', error);
    }
  };

  const restoreLastDraft = () => {
    try {
      const draft = localStorage.getItem('patient_document_draft');
      if (draft) {
        const parsedDraft = JSON.parse(draft);
        const isRecent = (new Date() - new Date(parsedDraft.savedAt)) < 24 * 60 * 60 * 1000;
        
        if (isRecent && parsedDraft.file) {
          setNewDocument({
            ...parsedDraft,
            file: null
          });
          setDraftId(parsedDraft.draftId);
          
          showMessage('📝 Brouillon restauré. Veuillez re-sélectionner le fichier.', 'info');
        }
      }
    } catch (error) {
      console.error('Erreur restauration brouillon:', error);
    }
  };

  // ===== FETCH FUNCTIONS =====
  const fetchDocuments = useCallback(async (silent = false) => {
    try {
      if (!silent) setIsLoading(true);
      const token = localStorage.getItem('token');
      
      const res = await axios.get(`${API_BASE_URL}/documents/patient/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (isMountedRef.current) {
        setDocuments(res.data);
      }
      
    } catch (error) {
      console.error('❌ Erreur récupération documents:', error);
      if (isMountedRef.current && !silent) {
        showMessage('Erreur lors de la récupération des documents', 'error');
      }
    } finally {
      if (isMountedRef.current && !silent) {
        setIsLoading(false);
      }
    }
  }, []);

  const fetchDoctors = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${API_BASE_URL}/messages/conversations`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      const doctorsMap = new Map();
      res.data.forEach(conv => {
        const doctor = conv.user || conv.doctor;
        if (doctor && doctor._id) {
          doctorsMap.set(doctor._id, doctor);
        }
      });

      if (isMountedRef.current) {
        setDoctors(Array.from(doctorsMap.values()));
      }
    } catch (error) {
      console.error('❌ Erreur récupération médecins:', error);
    }
  }, []);

  const fetchDocumentRequests = useCallback(async (silent = false) => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${API_BASE_URL}/document-requests/patient/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (isMountedRef.current) {
        setDocumentRequests(res.data);
      }
    } catch (error) {
      console.error('❌ Erreur récupération demandes:', error);
    }
  }, []);

  // ===== STATS CALCULATION - SÉPARÉ DU FETCH =====
  useEffect(() => {
    if (documents.length > 0 || documentRequests.length > 0) {
      calculateStats();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documents, documentRequests, doctors]);

  const calculateStats = useCallback(() => {
    const now = new Date();
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    
    const byType = {};
    DOCUMENT_TYPES.forEach(type => {
      byType[type.value] = documents.filter(d => d.type === type.value).length;
    });

    // Médecins les plus sollicités
    const doctorCount = {};
    documents.forEach(doc => {
      if (doc.doctor?._id) {
        doctorCount[doc.doctor._id] = (doctorCount[doc.doctor._id] || 0) + 1;
      }
    });
    
    const sharedWith = Object.entries(doctorCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([id, count]) => {
        const doctor = doctors.find(d => d._id === id);
        return doctor ? { name: `Dr. ${doctor.lastname}`, count } : null;
      })
      .filter(Boolean);
    
    const stats = {
      total: documents.length,
      thisMonth: documents.filter(d => new Date(d.createdAt) >= thisMonthStart).length,
      pdf: documents.filter(d => d.fileType === 'application/pdf').length,
      image: documents.filter(d => d.fileType?.startsWith('image/')).length,
      byType,
      pendingRequests: documentRequests.filter(r => r.status === 'pending').length,
      completedRequests: documentRequests.filter(r => r.status === 'completed').length,
      sharedWith
    };
    
    setStats(stats);
  }, [documents, documentRequests, doctors]);

  // ===== FILTERS =====
  const applyDocumentFilters = useCallback(() => {
    let filtered = [...documents];
    
    if (selectedType !== 'all') {
      filtered = filtered.filter(doc => doc.type === selectedType);
    }
    
    if (selectedDoctor !== 'all') {
      filtered = filtered.filter(doc => doc.doctor?._id === selectedDoctor);
    }
    
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(doc =>
        doc.title?.toLowerCase().includes(term) ||
        doc.description?.toLowerCase().includes(term) ||
        doc.doctor?.firstname?.toLowerCase().includes(term) ||
        doc.doctor?.lastname?.toLowerCase().includes(term) ||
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
      case 'doctor':
        filtered.sort((a, b) => 
          `${a.doctor?.lastname} ${a.doctor?.firstname}`.localeCompare(
            `${b.doctor?.lastname} ${b.doctor?.firstname}`
          )
        );
        break;
      default:
        break;
    }
    
    setFilteredDocuments(filtered);
  }, [documents, selectedType, selectedDoctor, searchTerm, sortBy]);

  const applyRequestFilters = useCallback(() => {
    let filtered = [...documentRequests];
    
    if (requestStatusFilter !== 'all') {
      filtered = filtered.filter(r => r.status === requestStatusFilter);
    }
    
    if (selectedDoctor !== 'all') {
      filtered = filtered.filter(r => r.doctor?._id === selectedDoctor);
    }
    
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(r =>
        r.title?.toLowerCase().includes(term) ||
        r.description?.toLowerCase().includes(term) ||
        r.doctor?.firstname?.toLowerCase().includes(term) ||
        r.doctor?.lastname?.toLowerCase().includes(term)
      );
    }
    
    filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    
    setFilteredRequests(filtered);
  }, [documentRequests, requestStatusFilter, selectedDoctor, searchTerm]);

  // ===== CHECK SIMILAR DOCUMENTS =====
  const checkForSimilarDocuments = async (documentData) => {
    try {
      const token = localStorage.getItem('token');
      
      const res = await axios.post(
        `${API_BASE_URL}/documents/patient/check-similar`,
        {
          title: documentData.title,
          type: documentData.type,
          doctorId: documentData.doctorId
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      return res.data;
    } catch (error) {
      console.error('❌ Erreur vérification documents similaires:', error);
      return { hasSimilar: false };
    }
  };

  // ===== UPLOAD HANDLERS =====
  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    if (!validateFile(file)) return;
    
    const baseName = file.name.replace(/\.[^/.]+$/, "");
    
    generateSuggestions(baseName);
    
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

  const generateSuggestions = (fileName) => {
    const suggestions = [];
    const lowerName = fileName.toLowerCase();
    
    if (lowerName.includes('ordonnance') || lowerName.includes('prescription')) {
      suggestions.push({ type: 'prescription', title: 'Ordonnance externe' });
    }
    if (lowerName.includes('radio') || lowerName.includes('irm') || lowerName.includes('scan')) {
      suggestions.push({ type: 'imaging', title: "Compte rendu d'imagerie" });
    }
    if (lowerName.includes('analyse') || lowerName.includes('labo') || lowerName.includes('sang')) {
      suggestions.push({ type: 'lab_results', title: 'Résultats d\'analyse' });
    }
    if (lowerName.includes('crm') || lowerName.includes('compte rendu')) {
      suggestions.push({ type: 'medical_report', title: 'Compte rendu médical' });
    }
    if (lowerName.includes('certificat')) {
      suggestions.push({ type: 'certificate', title: 'Certificat médical' });
    }
    
    setDocumentSuggestions(suggestions);
    setShowSuggestions(suggestions.length > 0);
  };

  const applySuggestion = (suggestion) => {
    setNewDocument(prev => ({
      ...prev,
      title: suggestion.title,
      type: suggestion.type
    }));
    setShowSuggestions(false);
  };

  const loadTemplate = (template) => {
    setNewDocument(prev => ({
      ...prev,
      title: template.name,
      type: template.type,
      confidentiality: template.confidentiality,
      description: template.description
    }));
    showMessage(`✅ Template "${template.name}" chargé`, 'success');
  };

  const handleUpload = async () => {
    if (!newDocument.file) {
      showMessage('❌ Veuillez sélectionner un fichier', 'error');
      return;
    }
    
    if (!newDocument.title.trim()) {
      showMessage('❌ Veuillez saisir un titre', 'error');
      return;
    }

    if (!newDocument.doctorId) {
      showMessage('❌ Veuillez sélectionner un médecin destinataire', 'error');
      return;
    }
    
    try {
      setIsUploading(true);
      setUploadProgress(10);
      
      // Vérifier les documents similaires
      const similarCheck = await checkForSimilarDocuments({
        title: newDocument.title,
        type: newDocument.type,
        doctorId: newDocument.doctorId
      });

      if (similarCheck.hasSimilar) {
        setSimilarDocuments(similarCheck.documents);
        setPendingUploadData({ ...newDocument });
        setShowSimilarModal(true);
        setIsUploading(false);
        setUploadProgress(0);
        return;
      }

      await performUpload(newDocument);
      
    } catch (error) {
      console.error('❌ Erreur upload:', error);
      showMessage(error.response?.data?.msg || 'Erreur lors de l\'upload', 'error');
      setUploadProgress(0);
      setIsUploading(false);
    }
  };

  const performUpload = async (documentData) => {
    try {
      const formData = new FormData();
      formData.append('file', documentData.file);
      formData.append('title', documentData.title);
      formData.append('type', documentData.type);
      formData.append('confidentiality', documentData.confidentiality);
      formData.append('description', documentData.description || '');
      if (documentData.tags?.length) {
        formData.append('tags', JSON.stringify(documentData.tags));
      }
      if (documentData.doctorId) {
        formData.append('doctorId', documentData.doctorId);
      }
      
      const token = localStorage.getItem('token');
      
      await axios.post(`${API_BASE_URL}/documents/patient/upload`, formData, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        },
        onUploadProgress: (progressEvent) => {
          const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setUploadProgress(progress);
        }
      });
      
      setUploadProgress(100);
      showMessage('✅ Document partagé avec succès', 'success');
      
      setTimeout(() => {
        setShowUploadModal(false);
        setUploadProgress(0);
        setIsUploading(false);
        setNewDocument({
          doctorId: '',
          title: '',
          type: 'other',
          confidentiality: 'normal',
          description: '',
          file: null,
          tags: []
        });
        
        localStorage.removeItem('patient_document_draft');
        setDraftId(null);
      }, 1000);
      
      await fetchDocuments();
      
    } catch (error) {
      console.error('❌ Erreur upload:', error);
      showMessage(error.response?.data?.msg || 'Erreur lors de l\'upload', 'error');
      setUploadProgress(0);
      setIsUploading(false);
    }
  };

  const handleUploadWithOverwrite = () => {
    if (pendingUploadData) {
      performUpload(pendingUploadData);
      setShowSimilarModal(false);
      setPendingUploadData(null);
    }
  };

  // ===== REQUEST HANDLERS =====
  const handleCreateRequest = async () => {
    if (!requestData.doctorId) {
      showMessage('❌ Veuillez sélectionner un médecin', 'error');
      return;
    }
    
    if (!requestData.title.trim()) {
      showMessage('❌ Veuillez saisir un titre', 'error');
      return;
    }
    
    setIsCreatingRequest(true);
    
    try {
      const token = localStorage.getItem('token');
      await axios.post(`${API_BASE_URL}/document-requests`, requestData, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      showMessage('✅ Demande envoyée au médecin avec succès', 'success');
      
      setRequestData({
        doctorId: '',
        documentType: 'certificate',
        title: '',
        description: '',
        urgency: 'normal'
      });
      setShowRequestModal(false);
      
      await fetchDocumentRequests();
      
    } catch (error) {
      console.error('❌ Erreur création demande:', error);
      showMessage(
        error.response?.data?.msg || 'Erreur lors de la création de la demande',
        'error'
      );
    } finally {
      setIsCreatingRequest(false);
    }
  };

  const cancelRequest = async (requestId) => {
    if (!window.confirm('Êtes-vous sûr de vouloir annuler cette demande ?')) {
      return;
    }
    
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${API_BASE_URL}/document-requests/${requestId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      showMessage('✅ Demande annulée', 'success');
      await fetchDocumentRequests();
      
    } catch (error) {
      console.error('❌ Erreur annulation:', error);
      showMessage('❌ Erreur lors de l\'annulation', 'error');
    }
  };

  // ===== DOCUMENT HANDLERS =====
  const handleDeleteDocument = async (documentId) => {
    if (!window.confirm('Supprimer ce document ? Cette action est irréversible.')) return;
    
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${API_BASE_URL}/documents/${documentId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      showMessage('✅ Document supprimé', 'success');
      fetchDocuments();
    } catch (error) {
      console.error('❌ Erreur suppression:', error);
      showMessage('❌ Erreur lors de la suppression', 'error');
    }
  };

  const downloadDocument = async (documentId, fileName) => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${API_BASE_URL}/documents/download/${documentId}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          responseType: 'blob'
        }
      );
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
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
      setPdfLoadError(false);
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

  const getRequestStatusConfig = (status) => {
    const configs = {
      pending: { label: 'En attente', icon: '⏳', color: '#F59E0B', bg: '#FEF3C7' },
      approved: { label: 'Approuvée', icon: '✅', color: '#10B981', bg: '#D1FAE5' },
      rejected: { label: 'Refusée', icon: '❌', color: '#EF4444', bg: '#FEE2E2' },
      completed: { label: 'Complétée', icon: '✅', color: '#8B5CF6', bg: '#EDE9FE' }
    };
    return configs[status] || configs.pending;
  };

  const isNew = (createdAt) => {
    return (new Date() - new Date(createdAt)) < (7 * 24 * 60 * 60 * 1000);
  };

  // ===== STYLES DYNAMIQUES =====
  const styles = {
    container: {
      background: darkMode ? '#111827' : '#F9FAFB',
      color: darkMode ? '#F9FAFB' : '#111827',
      minHeight: '100vh',
      padding: '2rem',
      transition: 'all 0.3s ease'
    }
  };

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

        @keyframes fadeOut {
          from { opacity: 1; }
          to { opacity: 0; }
        }

        .pd-container {
          background: ${darkMode ? '#111827' : '#F9FAFB'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
          min-height: 100vh;
          padding: 2rem;
          transition: all 0.3s ease;
        }

        .pd-header {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          padding: 2rem;
          border-radius: 16px;
          margin-bottom: 2rem;
          box-shadow: 0 10px 25px rgba(102, 126, 234, 0.3);
        }

        .pd-header-inner {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 1rem;
        }

        .pd-header h1 {
          margin: 0 0 0.4rem 0;
          font-size: 2rem;
          font-weight: 700;
        }

        .pd-header p {
          margin: 0;
          opacity: 0.88;
          font-size: 1rem;
        }

        .pd-header-actions {
          display: flex;
          gap: 0.8rem;
          flex-wrap: wrap;
        }

        .pd-refresh-btn {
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

        .pd-refresh-btn:hover {
          background: rgba(255,255,255,0.15);
          border-color: white;
        }

        .pd-btn {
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

        .pd-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        }

        .pd-btn:active {
          transform: translateY(0);
        }

        .pd-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
          transform: none;
        }

        .pd-btn-primary {
          background: #3B82F6;
          color: white;
        }

        .pd-btn-primary:hover {
          background: #2563EB;
        }

        .pd-btn-success {
          background: #10B981;
          color: white;
        }

        .pd-btn-success:hover {
          background: #059669;
        }

        .pd-btn-danger {
          background: #EF4444;
          color: white;
        }

        .pd-btn-danger:hover {
          background: #DC2626;
        }

        .pd-btn-outline {
          background: transparent;
          color: #667eea;
          border: 2px solid #667eea;
        }

        .pd-btn-outline:hover {
          background: #667eea;
          color: white;
        }

        .pd-btn-warning {
          background: #F59E0B;
          color: white;
        }

        .pd-btn-warning:hover {
          background: #D97706;
        }

        .pd-stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
          gap: 1rem;
          margin-bottom: 2rem;
        }

        .pd-stat-card {
          background: ${darkMode ? '#1F2937' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
          padding: 1.2rem;
          border-radius: 12px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.08);
          transition: transform 0.3s ease, box-shadow 0.3s ease;
          animation: fadeIn 0.4s ease-out;
        }

        .pd-stat-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 20px rgba(0,0,0,0.13);
        }

        .pd-stat-icon {
          font-size: 2rem;
          margin-bottom: 0.3rem;
        }

        .pd-stat-label {
          color: ${darkMode ? '#9CA3AF' : '#6B7280'};
          font-size: 0.8rem;
          margin-bottom: 0.15rem;
          font-weight: 500;
        }

        .pd-stat-value {
          font-size: 1.6rem;
          font-weight: 700;
          color: ${darkMode ? '#F9FAFB' : '#1F2937'};
        }

        .pd-badge-new {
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

        .pd-tabs {
          background: ${darkMode ? '#1F2937' : 'white'};
          border-radius: 12px;
          padding: 0.5rem;
          display: flex;
          gap: 0.5rem;
          margin-bottom: 2rem;
          box-shadow: 0 2px 8px rgba(0,0,0,0.08);
        }

        .pd-tab {
          flex: 1;
          padding: 0.8rem;
          border-radius: 8px;
          border: none;
          background: transparent;
          cursor: pointer;
          font-weight: 600;
          color: ${darkMode ? '#9CA3AF' : '#6B7280'};
          transition: all 0.3s ease;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          position: relative;
        }

        .pd-tab:hover {
          background: ${darkMode ? '#374151' : '#F3F4F6'};
        }

        .pd-tab.active {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
        }

        .pd-filters-bar {
          background: ${darkMode ? '#1F2937' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
          padding: 1.2rem;
          border-radius: 12px;
          margin-bottom: 2rem;
          box-shadow: 0 2px 8px rgba(0,0,0,0.08);
        }

        .pd-filters-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
          gap: 1rem;
        }

        .pd-filter-group label {
          display: block;
          font-weight: 600;
          margin-bottom: 0.3rem;
          color: ${darkMode ? '#D1D5DB' : '#374151'};
          font-size: 0.8rem;
        }

        .pd-filter-group select,
        .pd-filter-group input {
          width: 100%;
          padding: 0.6rem;
          border: 2px solid ${darkMode ? '#374151' : '#E5E7EB'};
          border-radius: 8px;
          font-size: 0.85rem;
          transition: border-color 0.25s ease;
          background: ${darkMode ? '#374151' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
        }

        .pd-filter-group select:focus,
        .pd-filter-group input:focus {
          outline: none;
          border-color: #667eea;
        }

        .pd-list {
          display: grid;
          gap: 1.2rem;
        }

        .pd-card {
          background: ${darkMode ? '#1F2937' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
          border-radius: 12px;
          padding: 1.2rem;
          box-shadow: 0 2px 8px rgba(0,0,0,0.08);
          border-left: 4px solid #667eea;
          transition: all 0.3s ease;
          animation: fadeIn 0.4s ease-out;
        }

        .pd-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 10px 24px rgba(0,0,0,0.13);
        }

        .pd-card-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 0.8rem;
          padding-bottom: 0.8rem;
          border-bottom: 1px solid ${darkMode ? '#374151' : '#F1F5F9'};
          gap: 1rem;
        }

        .pd-card-title {
          font-size: 1.1rem;
          font-weight: 700;
          color: ${darkMode ? '#F9FAFB' : '#1F2937'};
          margin: 0 0 0.3rem 0;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          flex-wrap: wrap;
        }

        .pd-card-dates {
          display: flex;
          flex-direction: column;
          gap: 0.15rem;
        }

        .pd-date-line {
          font-size: 0.75rem;
          color: ${darkMode ? '#9CA3AF' : '#64748B'};
          display: flex;
          align-items: center;
          gap: 0.3rem;
        }

        .pd-badges {
          display: flex;
          gap: 0.4rem;
          flex-wrap: wrap;
          align-items: flex-start;
          flex-shrink: 0;
        }

        .pd-badge {
          padding: 0.25rem 0.6rem;
          border-radius: 20px;
          font-size: 0.7rem;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          gap: 0.25rem;
          white-space: nowrap;
        }

        .pd-doctor-block {
          display: flex;
          align-items: center;
          gap: 0.8rem;
          margin-bottom: 0.8rem;
          padding: 0.6rem;
          background: ${darkMode ? '#374151' : '#F8FAFC'};
          border-radius: 8px;
        }

        .pd-doctor-avatar {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-size: 1rem;
          font-weight: 700;
          flex-shrink: 0;
        }

        .pd-doctor-name {
          margin: 0 0 0.1rem 0;
          font-size: 0.9rem;
          font-weight: 600;
          color: ${darkMode ? '#F9FAFB' : '#1E293B'};
        }

        .pd-doctor-speciality {
          margin: 0;
          font-size: 0.7rem;
          color: ${darkMode ? '#9CA3AF' : '#64748B'};
        }

        .pd-document-meta {
          display: flex;
          gap: 1rem;
          flex-wrap: wrap;
          margin-bottom: 0.8rem;
        }

        .pd-meta-item {
          display: flex;
          align-items: center;
          gap: 0.4rem;
          color: ${darkMode ? '#9CA3AF' : '#6B7280'};
          font-size: 0.8rem;
        }

        .pd-description {
          background: ${darkMode ? '#374151' : '#F9FAFB'};
          padding: 0.8rem;
          border-radius: 8px;
          border-left: 4px solid #667eea;
          color: ${darkMode ? '#F9FAFB' : '#4B5563'};
          font-size: 0.8rem;
          margin-bottom: 0.8rem;
        }

        .pd-card-actions {
          display: flex;
          gap: 0.6rem;
          padding-top: 0.8rem;
          border-top: 1px solid ${darkMode ? '#374151' : '#F1F5F9'};
          flex-wrap: wrap;
        }

        .pd-request-card {
          background: ${darkMode ? '#1F2937' : 'white'};
          border-radius: 12px;
          padding: 1.2rem;
          box-shadow: 0 2px 8px rgba(0,0,0,0.08);
          margin-bottom: 1rem;
          border-left: 4px solid;
          transition: all 0.3s ease;
        }

        .pd-request-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 20px rgba(0,0,0,0.13);
        }

        .pd-request-card.pending {
          border-left-color: #F59E0B;
        }

        .pd-request-card.approved {
          border-left-color: #10B981;
        }

        .pd-request-card.rejected {
          border-left-color: #EF4444;
        }

        .pd-request-card.completed {
          border-left-color: #8B5CF6;
        }

        .pd-request-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 0.8rem;
        }

        .pd-request-title {
          font-size: 1rem;
          font-weight: 700;
          margin: 0.3rem 0;
        }

        .pd-status-badge {
          padding: 0.3rem 0.8rem;
          border-radius: 20px;
          font-weight: 600;
          font-size: 0.7rem;
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
        }

        .pd-request-response {
          margin-top: 1rem;
          padding: 0.8rem;
          background: ${darkMode ? '#374151' : '#F3F4F6'};
          border-radius: 8px;
        }

        .pd-request-response strong {
          display: block;
          margin-bottom: 0.3rem;
          font-size: 0.8rem;
        }

        .pd-request-response p {
          margin: 0;
          font-size: 0.8rem;
        }

        .pd-modal-overlay {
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

        .pd-modal-content {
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

        .pd-modal-header {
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

        .pd-modal-header h3 {
          margin: 0;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 1.2rem;
        }

        .pd-modal-body {
          padding: 1.5rem;
        }

        .pd-modal-footer {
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

        .pd-close-btn {
          background: none;
          border: none;
          font-size: 1.2rem;
          cursor: pointer;
          color: ${darkMode ? '#9CA3AF' : '#6B7280'};
          padding: 0.4rem;
          border-radius: 8px;
          transition: all 0.3s ease;
        }

        .pd-close-btn:hover {
          background: ${darkMode ? '#374151' : '#F3F4F6'};
          color: ${darkMode ? '#F9FAFB' : '#1F2937'};
        }

        .pd-form-group {
          margin-bottom: 1.2rem;
        }

        .pd-form-group label {
          display: block;
          font-weight: 600;
          margin-bottom: 0.3rem;
          color: ${darkMode ? '#D1D5DB' : '#374151'};
          font-size: 0.85rem;
        }

        .pd-form-group input,
        .pd-form-group select,
        .pd-form-group textarea {
          width: 100%;
          padding: 0.6rem;
          border: 2px solid ${darkMode ? '#374151' : '#E5E7EB'};
          border-radius: 8px;
          font-size: 0.85rem;
          transition: border-color 0.3s ease;
          background: ${darkMode ? '#374151' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
        }

        .pd-form-group input:focus,
        .pd-form-group select:focus,
        .pd-form-group textarea:focus {
          outline: none;
          border-color: #667eea;
        }

        .pd-form-group textarea {
          resize: vertical;
          min-height: 70px;
        }

        .pd-file-preview {
          display: flex;
          align-items: center;
          gap: 1rem;
          padding: 0.8rem;
          background: ${darkMode ? '#374151' : '#F9FAFB'};
          border-radius: 8px;
          border: 2px dashed ${darkMode ? '#4B5563' : '#D1D5DB'};
          margin-bottom: 1rem;
        }

        .pd-file-icon {
          font-size: 2rem;
        }

        .pd-file-info {
          flex: 1;
        }

        .pd-file-name {
          font-weight: 500;
          margin-bottom: 0.2rem;
          font-size: 0.85rem;
        }

        .pd-file-size {
          font-size: 0.7rem;
          color: ${darkMode ? '#9CA3AF' : '#6B7280'};
        }

        .pd-progress-bar {
          width: 100%;
          height: 8px;
          background: ${darkMode ? '#374151' : '#E5E7EB'};
          border-radius: 4px;
          overflow: hidden;
          margin-top: 1rem;
        }

        .pd-progress-fill {
          height: 100%;
          background: linear-gradient(90deg, #667eea 0%, #764ba2 100%);
          transition: width 0.3s ease;
          border-radius: 4px;
        }

        .pd-progress-text {
          display: block;
          text-align: center;
          margin-top: 0.5rem;
          color: ${darkMode ? '#9CA3AF' : '#6B7280'};
          font-size: 0.8rem;
          font-weight: 600;
        }

        .pd-templates-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
          gap: 0.5rem;
          margin-bottom: 1.5rem;
        }

        .pd-template-btn {
          padding: 0.6rem;
          background: ${darkMode ? '#374151' : '#F3F4F6'};
          border: 2px solid transparent;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.3s ease;
          text-align: left;
          display: flex;
          align-items: center;
          gap: 0.4rem;
          font-size: 0.8rem;
        }

        .pd-template-btn:hover {
          border-color: #667eea;
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(102, 126, 234, 0.2);
        }

        .pd-template-icon {
          font-size: 1.2rem;
        }

        .pd-category-title {
          margin: 0 0 0.6rem 0;
          color: #667eea;
          font-size: 0.85rem;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .pd-suggestions-box {
          background: ${darkMode ? '#374151' : '#F0FDF4'};
          border: 2px solid #667eea;
          border-radius: 8px;
          padding: 0.8rem;
          margin-bottom: 1rem;
        }

        .pd-suggestion-item {
          padding: 0.5rem;
          cursor: pointer;
          border-bottom: 1px solid ${darkMode ? '#4B5563' : '#E5E7EB'};
          transition: all 0.2s ease;
          font-size: 0.8rem;
        }

        .pd-suggestion-item:hover {
          background: #667eea20;
        }

        .pd-suggestion-item:last-child {
          border-bottom: none;
        }

        .pd-loading {
          display: flex;
          justify-content: center;
          align-items: center;
          flex-direction: column;
          gap: 1rem;
          min-height: 350px;
        }

        .pd-spinner {
          border: 4px solid ${darkMode ? '#374151' : '#E5E7EB'};
          border-top: 4px solid #667eea;
          border-radius: 50%;
          width: 40px;
          height: 40px;
          animation: spin 0.9s linear infinite;
        }

        .pd-empty {
          text-align: center;
          padding: 3rem 2rem;
          background: ${darkMode ? '#1F2937' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
          border-radius: 12px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.08);
          animation: fadeIn 0.4s ease-out;
        }

        .pd-empty i {
          font-size: 3.5rem;
          color: #CBD5E1;
          margin-bottom: 0.8rem;
        }

        .pd-empty h3 {
          margin-bottom: 0.3rem;
          font-size: 1.3rem;
        }

        .pd-empty p {
          color: ${darkMode ? '#9CA3AF' : '#64748B'};
          font-size: 0.9rem;
          margin-bottom: 1.5rem;
        }

        .pd-preview-modal {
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

        .pd-preview-content {
          background: ${darkMode ? '#1F2937' : 'white'};
          border-radius: 16px;
          width: 100%;
          max-width: 1200px;
          max-height: 90vh;
          display: flex;
          flex-direction: column;
        }

        .pd-preview-header {
          padding: 1rem 1.5rem;
          border-bottom: 1px solid ${darkMode ? '#374151' : '#E5E7EB'};
          display: flex;
          justify-content: space-between;
          align-items: center;
          background: ${darkMode ? '#111827' : '#1F2937'};
          color: white;
        }

        .pd-preview-header h5 {
          margin: 0;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .pd-preview-body {
          flex: 1;
          overflow: auto;
          padding: 1.5rem;
        }

        .pd-preview-footer {
          padding: 1rem 1.5rem;
          border-top: 1px solid ${darkMode ? '#374151' : '#E5E7EB'};
          display: flex;
          justify-content: center;
          gap: 1rem;
        }

        .pd-notification {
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

        .pd-notification.success {
          background: #D1FAE5;
          color: #065F46;
          border-left: 4px solid #10B981;
        }

        .pd-notification.error {
          background: #FEE2E2;
          color: #991B1B;
          border-left: 4px solid #EF4444;
        }

        .pd-notification.info {
          background: #DBEAFE;
          color: #1E40AF;
          border-left: 4px solid #3B82F6;
        }

        @media (max-width: 768px) {
          .pd-container { padding: 1rem; }
          .pd-header { padding: 1.2rem; }
          .pd-header-inner { flex-direction: column; align-items: flex-start; }
          .pd-stats-grid { grid-template-columns: 1fr 1fr; }
          .pd-filters-grid { grid-template-columns: 1fr; }
          .pd-header h1 { font-size: 1.4rem; }
          .pd-tabs { flex-direction: column; }
          .pd-tab { width: 100%; }
          .pd-card-header { flex-direction: column; }
          .pd-badges { justify-content: flex-start; }
          .pd-card-actions { flex-direction: column; }
          .pd-card-actions .pd-btn { width: 100%; justify-content: center; }
          .pd-modal-content { max-width: 100%; border-radius: 0; max-height: 100vh; }
          .pd-preview-content { max-width: 100%; border-radius: 0; max-height: 100vh; }
        }
      `}</style>

      <div className="pd-container">
        {/* ===== EN-TÊTE ===== */}
        <div className="pd-header">
          <div className="pd-header-inner">
            <div>
              <h1>
                <i className="fas fa-folder-medical"></i> Mes Documents Médicaux
              </h1>
              <p>Gérez vos documents et demandes auprès de vos médecins</p>
            </div>
            <div className="pd-header-actions">
              <button
                className="pd-refresh-btn"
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
                className="pd-btn pd-btn-success"
                onClick={() => {
                  setShowUploadModal(true);
                  restoreLastDraft();
                }}
              >
                <i className="fas fa-cloud-upload-alt"></i>
                Partager un document
              </button>
              <button
                className="pd-btn pd-btn-primary"
                onClick={() => setShowRequestModal(true)}
              >
                <i className="fas fa-paper-plane"></i>
                Demander un document
              </button>
              <button
                className="pd-refresh-btn"
                onClick={() => setDarkMode(!darkMode)}
                title={darkMode ? 'Mode clair' : 'Mode sombre'}
              >
                <i className={`fas fa-${darkMode ? 'sun' : 'moon'}`}></i>
              </button>
            </div>
          </div>
        </div>

        {/* ===== STATISTIQUES ===== */}
        {!isLoading && (
          <div className="pd-stats-grid">
            <div className="pd-stat-card">
              <div className="pd-stat-icon">📊</div>
              <div className="pd-stat-label">Total documents</div>
              <div className="pd-stat-value">{stats.total}</div>
            </div>
            
            <div className="pd-stat-card">
              <div className="pd-stat-icon">📅</div>
              <div className="pd-stat-label">Ce mois-ci</div>
              <div className="pd-stat-value">{stats.thisMonth}</div>
            </div>
            
            <div className="pd-stat-card">
              <div className="pd-stat-icon">📕</div>
              <div className="pd-stat-label">PDF</div>
              <div className="pd-stat-value">{stats.pdf}</div>
            </div>
            
            <div className="pd-stat-card">
              <div className="pd-stat-icon">🖼️</div>
              <div className="pd-stat-label">Images</div>
              <div className="pd-stat-value">{stats.image}</div>
            </div>

            <div className="pd-stat-card">
              <div className="pd-stat-icon">⏳</div>
              <div className="pd-stat-label">Demandes en cours</div>
              <div className="pd-stat-value">{stats.pendingRequests}</div>
            </div>

            <div className="pd-stat-card">
              <div className="pd-stat-icon">✅</div>
              <div className="pd-stat-label">Demandes complétées</div>
              <div className="pd-stat-value">{stats.completedRequests}</div>
            </div>

            {stats.sharedWith.length > 0 && (
              <div className="pd-stat-card">
                <div className="pd-stat-icon">👥</div>
                <div className="pd-stat-label">Médecins principaux</div>
                <div className="pd-stat-value" style={{ fontSize: '1rem', lineHeight: '1.4' }}>
                  {stats.sharedWith.map((doc, i) => (
                    <div key={i}>{doc.name} ({doc.count})</div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ===== TABS ===== */}
        <div className="pd-tabs">
          <button
            className={`pd-tab ${activeTab === 'documents' ? 'active' : ''}`}
            onClick={() => setActiveTab('documents')}
          >
            <i className="fas fa-folder"></i>
            Mes documents
            {stats.total > 0 && (
              <span className="pd-badge-new" style={{ 
                background: '#10B981',
                position: 'static',
                marginLeft: '0.3rem',
                fontSize: '0.6rem'
              }}>
                {stats.total}
              </span>
            )}
          </button>
          <button
            className={`pd-tab ${activeTab === 'requests' ? 'active' : ''}`}
            onClick={() => setActiveTab('requests')}
          >
            <i className="fas fa-paper-plane"></i>
            Mes demandes
            {stats.pendingRequests > 0 && (
              <span className="pd-badge-new" style={{ position: 'static', marginLeft: '0.3rem' }}>
                {stats.pendingRequests}
              </span>
            )}
          </button>
        </div>

        {/* ===== FILTRES ===== */}
        {((activeTab === 'documents' && documents.length > 0) || 
          (activeTab === 'requests' && documentRequests.length > 0)) && (
          <div className="pd-filters-bar">
            <div className="pd-filters-grid">
              <div className="pd-filter-group">
                <label htmlFor="pd-search">
                  <i className="fas fa-search"></i> Rechercher
                </label>
                <input
                  id="pd-search"
                  type="text"
                  placeholder={activeTab === 'documents' 
                    ? "Titre, description, médecin, tags..." 
                    : "Titre, description, médecin..."}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              {activeTab === 'documents' && (
                <>
                  <div className="pd-filter-group">
                    <label htmlFor="pd-type">
                      <i className="fas fa-tag"></i> Type
                    </label>
                    <select
                      id="pd-type"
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

                  <div className="pd-filter-group">
                    <label htmlFor="pd-sort">
                      <i className="fas fa-sort"></i> Trier par
                    </label>
                    <select
                      id="pd-sort"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                    >
                      <option value="recent">Plus récent</option>
                      <option value="oldest">Plus ancien</option>
                      <option value="type">Type</option>
                      <option value="doctor">Médecin</option>
                    </select>
                  </div>
                </>
              )}

              {activeTab === 'requests' && (
                <>
                  <div className="pd-filter-group">
                    <label htmlFor="pd-request-status">
                      <i className="fas fa-filter"></i> Statut
                    </label>
                    <select
                      id="pd-request-status"
                      value={requestStatusFilter}
                      onChange={(e) => setRequestStatusFilter(e.target.value)}
                    >
                      <option value="all">Tous les statuts</option>
                      <option value="pending">En attente</option>
                      <option value="approved">Approuvées</option>
                      <option value="completed">Complétées</option>
                      <option value="rejected">Refusées</option>
                    </select>
                  </div>
                </>
              )}

              <div className="pd-filter-group">
                <label htmlFor="pd-doctor">
                  <i className="fas fa-user-md"></i> Médecin
                </label>
                <select
                  id="pd-doctor"
                  value={selectedDoctor}
                  onChange={(e) => setSelectedDoctor(e.target.value)}
                >
                  <option value="all">Tous les médecins</option>
                  {doctors.map(doctor => (
                    <option key={doctor._id} value={doctor._id}>
                      Dr. {doctor.lastname} {doctor.firstname?.[0]}.
                      {doctor.speciality && ` - ${doctor.speciality}`}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}

        {/* ===== CHARGEMENT ===== */}
        {isLoading && (
          <div className="pd-loading">
            <div className="pd-spinner"></div>
            <p>Chargement de vos documents...</p>
          </div>
        )}

        {/* ===== DOCUMENTS TAB ===== */}
        {!isLoading && activeTab === 'documents' && (
          <>
            {filteredDocuments.length === 0 ? (
              <div className="pd-empty">
                <i className="fas fa-folder-open"></i>
                <h3>
                  {searchTerm || selectedType !== 'all' || selectedDoctor !== 'all'
                    ? 'Aucun document trouvé'
                    : 'Aucun document'}
                </h3>
                <p>
                  {searchTerm || selectedType !== 'all' || selectedDoctor !== 'all'
                    ? 'Essayez de modifier vos critères de recherche'
                    : 'Commencez par partager un document avec votre médecin'}
                </p>
                <button 
                  className="pd-btn pd-btn-primary"
                  onClick={() => {
                    setShowUploadModal(true);
                    restoreLastDraft();
                  }}
                >
                  <i className="fas fa-cloud-upload-alt"></i>
                  Partager un document
                </button>
              </div>
            ) : (
              <div className="pd-list">
                {filteredDocuments.map(doc => {
                  const typeConfig = getTypeConfig(doc.type);
                  const confidentialityConfig = getConfidentialityConfig(doc.confidentiality);
                  const newDocument = isNew(doc.createdAt);
                  
                  return (
                    <div key={doc._id} className="pd-card">
                      <div className="pd-card-header">
                        <div>
                          <div className="pd-card-title">
                            <span style={{ fontSize: '1.2rem', marginRight: '0.5rem' }}>
                              {getFileIcon(doc.fileType)}
                            </span>
                            {doc.title}
                            {newDocument && (
                              <span className="pd-badge-new">NOUVEAU</span>
                            )}
                          </div>
                          <div className="pd-card-dates">
                            <span className="pd-date-line">
                              <i className="fas fa-calendar-alt"></i>
                              {formatDate(doc.createdAt)}
                            </span>
                          </div>
                        </div>

                        <div className="pd-badges">
                          <span 
                            className="pd-badge"
                            style={{
                              background: typeConfig.color + '20',
                              color: typeConfig.color,
                              border: `1px solid ${typeConfig.color}40`
                            }}
                          >
                            {typeConfig.icon} {typeConfig.label}
                          </span>
                          
                          <span 
                            className="pd-badge"
                            style={{
                              background: confidentialityConfig.bg,
                              color: confidentialityConfig.color,
                              border: `1px solid ${confidentialityConfig.color}40`
                            }}
                          >
                            {confidentialityConfig.icon} {confidentialityConfig.label}
                          </span>
                          
                          <span 
                            className="pd-badge"
                            style={{
                              background: doc.uploadedByType === 'medecin' ? '#667eea20' : '#10B98120',
                              color: doc.uploadedByType === 'medecin' ? '#667eea' : '#10B981',
                              border: `1px solid ${doc.uploadedByType === 'medecin' ? '#667eea' : '#10B981'}`
                            }}
                          >
                            {doc.uploadedByType === 'medecin' ? '👨‍⚕️ Reçu du médecin' : '📤 Partagé par vous'}
                          </span>
                        </div>
                      </div>

                      {doc.doctor && (
                        <div className="pd-doctor-block">
                          <div className="pd-doctor-avatar">
                            <i className="fas fa-user-md"></i>
                          </div>
                          <div>
                            <p className="pd-doctor-name">
                              Dr. {doc.doctor.firstname} {doc.doctor.lastname}
                            </p>
                            {doc.doctor.speciality && (
                              <p className="pd-doctor-speciality">{doc.doctor.speciality}</p>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="pd-document-meta">
                        <span className="pd-meta-item">
                          <i className="fas fa-weight"></i>
                          {formatFileSize(doc.fileSize)}
                        </span>
                        {doc.tags && doc.tags.length > 0 && (
                          <span className="pd-meta-item">
                            <i className="fas fa-tags"></i>
                            {doc.tags.join(', ')}
                          </span>
                        )}
                      </div>

                      {doc.description && (
                        <div className="pd-description">
                          <i className="fas fa-align-left" style={{ marginRight: '0.5rem', opacity: 0.7 }}></i>
                          {doc.description}
                        </div>
                      )}

                      <div className="pd-card-actions">
                        <button
                          className="pd-btn pd-btn-primary"
                          onClick={() => previewDocument(doc)}
                          style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
                        >
                          <i className="fas fa-eye"></i>
                          Voir
                        </button>
                        <button
                          className="pd-btn pd-btn-success"
                          onClick={() => downloadDocument(doc._id, doc.fileName)}
                          style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
                        >
                          <i className="fas fa-download"></i>
                          Télécharger
                        </button>
                        {doc.uploadedByPatient && (
                          <button
                            className="pd-btn pd-btn-danger"
                            onClick={() => handleDeleteDocument(doc._id)}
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
          </>
        )}

        {/* ===== REQUESTS TAB ===== */}
        {!isLoading && activeTab === 'requests' && (
          <>
            {filteredRequests.length === 0 ? (
              <div className="pd-empty">
                <i className="fas fa-paper-plane"></i>
                <h3>
                  {searchTerm || requestStatusFilter !== 'all' || selectedDoctor !== 'all'
                    ? 'Aucune demande trouvée'
                    : 'Aucune demande en cours'}
                </h3>
                <p>
                  {searchTerm || requestStatusFilter !== 'all' || selectedDoctor !== 'all'
                    ? 'Essayez de modifier vos critères de recherche'
                    : 'Demandez un document à votre médecin'}
                </p>
                <button 
                  className="pd-btn pd-btn-primary"
                  onClick={() => setShowRequestModal(true)}
                >
                  <i className="fas fa-plus"></i>
                  Nouvelle demande
                </button>
              </div>
            ) : (
              <div className="pd-list">
                {filteredRequests.map(request => {
                  const statusConfig = getRequestStatusConfig(request.status);
                  
                  return (
                    <div key={request._id} className={`pd-request-card ${request.status}`}>
                      <div className="pd-request-header">
                        <div>
                          <div className="pd-card-title">
                            {request.title}
                          </div>
                          <div className="pd-doctor-block" style={{ marginTop: '0.3rem' }}>
                            <div className="pd-doctor-avatar" style={{ width: '32px', height: '32px' }}>
                              <i className="fas fa-user-md" style={{ fontSize: '0.9rem' }}></i>
                            </div>
                            <div>
                              <p className="pd-doctor-name" style={{ fontSize: '0.8rem' }}>
                                Dr. {request.doctor?.firstname} {request.doctor?.lastname}
                                {request.doctor?.speciality && ` - ${request.doctor.speciality}`}
                              </p>
                              <p className="pd-date-line" style={{ fontSize: '0.65rem' }}>
                                Demandé le {formatDate(request.createdAt)}
                              </p>
                            </div>
                          </div>
                        </div>
                        <span className="pd-status-badge" style={{ 
                          background: statusConfig.bg,
                          color: statusConfig.color
                        }}>
                          {statusConfig.icon} {statusConfig.label}
                        </span>
                      </div>
                      
                      {request.description && (
                        <div className="pd-description" style={{ marginTop: '0.5rem' }}>
                          <strong>Description :</strong> {request.description}
                        </div>
                      )}
                      
                      {request.responseMessage && (
                        <div className="pd-request-response">
                          <strong>Réponse du médecin :</strong>
                          <p>{request.responseMessage}</p>
                        </div>
                      )}
                      
                      <div className="pd-card-actions">
                        {request.status === 'completed' && request.completedDocument && (
                          <button
                            className="pd-btn pd-btn-success"
                            onClick={() => downloadDocument(
                              request.completedDocument._id,
                              request.completedDocument.fileName
                            )}
                          >
                            <i className="fas fa-download"></i>
                            Télécharger le document
                          </button>
                        )}
                        
                        {request.status === 'pending' && (
                          <button
                            className="pd-btn pd-btn-danger"
                            onClick={() => cancelRequest(request._id)}
                          >
                            <i className="fas fa-times"></i>
                            Annuler la demande
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* ===== MODALE D'UPLOAD ===== */}
      {showUploadModal && (
        <div className="pd-modal-overlay" onClick={() => {
          saveDraftSilently();
          setShowUploadModal(false);
        }}>
          <div className="pd-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="pd-modal-header">
              <h3>
                <i className="fas fa-cloud-upload-alt" style={{ color: '#667eea' }}></i>
                Partager un document
                {showSavedIndicator && (
                  <span style={{ 
                    fontSize: '0.7rem', 
                    color: '#10B981',
                    marginLeft: '1rem',
                    animation: 'fadeOut 2s ease'
                  }}>
                    <i className="fas fa-check-circle"></i> Sauvegardé
                  </span>
                )}
              </h3>
              {!isUploading && (
                <button
                  className="pd-close-btn"
                  onClick={() => {
                    saveDraftSilently();
                    setShowUploadModal(false);
                  }}
                >
                  <i className="fas fa-times"></i>
                </button>
              )}
            </div>

            <div className="pd-modal-body">
              {/* Templates par catégorie */}
              <div className="pd-form-group">
                <label style={{ fontWeight: '600', marginBottom: '0.6rem', display: 'block' }}>
                  <i className="fas fa-copy" style={{ marginRight: '0.4rem' }}></i>
                  Templates par catégorie
                </label>
                
                {DOCUMENT_TEMPLATES.map(category => (
                  <div key={category.category} style={{ marginBottom: '1rem' }}>
                    <h5 className="pd-category-title">
                      {category.icon} {category.category}
                    </h5>
                    <div className="pd-templates-grid">
                      {category.templates.map(template => (
                        <button
                          key={template.id}
                          type="button"
                          className="pd-template-btn"
                          onClick={() => loadTemplate(template)}
                        >
                          <span className="pd-template-icon">{category.icon}</span>
                          <span>{template.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pd-form-group">
                <label>
                  <i className="fas fa-user-md" style={{ marginRight: '0.4rem' }}></i>
                  Médecin destinataire *
                </label>
                <select
                  value={newDocument.doctorId}
                  onChange={(e) => setNewDocument(prev => ({ ...prev, doctorId: e.target.value }))}
                  disabled={isUploading}
                  style={{ borderColor: !newDocument.doctorId ? '#F59E0B' : '' }}
                >
                  <option value="">-- Sélectionner un médecin --</option>
                  {doctors.map(doctor => (
                    <option key={doctor._id} value={doctor._id}>
                      Dr. {doctor.firstname} {doctor.lastname}
                      {doctor.speciality && ` - ${doctor.speciality}`}
                    </option>
                  ))}
                </select>
              </div>

              {/* Zone de fichier */}
              <div className="pd-form-group">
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
                        generateSuggestions(baseName);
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
                  <div className="pd-file-preview">
                    <div className="pd-file-icon">
                      {getFileIcon(newDocument.file.type)}
                    </div>
                    <div className="pd-file-info">
                      <div className="pd-file-name">{newDocument.file.name}</div>
                      <div className="pd-file-size">{formatFileSize(newDocument.file.size)}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNewDocument(prev => ({ ...prev, file: null }))}
                      className="pd-close-btn"
                      disabled={isUploading}
                    >
                      <i className="fas fa-times"></i>
                    </button>
                  </div>
                )}
              </div>

              {/* Suggestions de titre */}
              {showSuggestions && documentSuggestions.length > 0 && (
                <div className="pd-suggestions-box">
                  <p style={{ fontSize: '0.8rem', fontWeight: '600', marginBottom: '0.5rem' }}>
                    Suggestions :
                  </p>
                  {documentSuggestions.map((suggestion, index) => (
                    <div
                      key={index}
                      className="pd-suggestion-item"
                      onClick={() => applySuggestion(suggestion)}
                    >
                      <strong>{suggestion.title}</strong>
                      <span style={{ marginLeft: '0.5rem', fontSize: '0.7rem', color: '#6B7280' }}>
                        ({DOCUMENT_TYPES.find(t => t.value === suggestion.type)?.label})
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="pd-form-group">
                <label>
                  <i className="fas fa-heading" style={{ marginRight: '0.4rem' }}></i>
                  Titre *
                </label>
                <input
                  type="text"
                  value={newDocument.title}
                  onChange={(e) => setNewDocument(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="Titre du document"
                  disabled={isUploading}
                  required
                />
              </div>

              <div className="pd-form-group">
                <label>
                  <i className="fas fa-tag" style={{ marginRight: '0.4rem' }}></i>
                  Type de document *
                </label>
                <select
                  value={newDocument.type}
                  onChange={(e) => setNewDocument(prev => ({ ...prev, type: e.target.value }))}
                  disabled={isUploading}
                >
                  {DOCUMENT_TYPES.map(type => (
                    <option key={type.value} value={type.value}>
                      {type.icon} {type.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pd-form-group">
                <label>
                  <i className="fas fa-lock" style={{ marginRight: '0.4rem' }}></i>
                  Niveau de confidentialité
                </label>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {CONFIDENTIALITY_LEVELS.map(level => (
                    <button
                      key={level.value}
                      type="button"
                      onClick={() => setNewDocument(prev => ({ ...prev, confidentiality: level.value }))}
                      disabled={isUploading}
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

              <div className="pd-form-group">
                <label>
                  <i className="fas fa-align-left" style={{ marginRight: '0.4rem' }}></i>
                  Description
                </label>
                <textarea
                  value={newDocument.description}
                  onChange={(e) => setNewDocument(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Notes ou observations sur ce document..."
                  rows={3}
                  disabled={isUploading}
                />
              </div>

              <div className="pd-form-group">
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
                  placeholder="important, urgent, à partager..."
                  disabled={isUploading}
                />
                <small style={{ fontSize: '0.7rem', color: '#6B7280', display: 'block', marginTop: '0.2rem' }}>
                  Séparez les tags par des virgules
                </small>
              </div>

              {isUploading && (
                <>
                  <div className="pd-progress-bar">
                    <div 
                      className="pd-progress-fill" 
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  <span className="pd-progress-text">{uploadProgress}%</span>
                </>
              )}
            </div>

            <div className="pd-modal-footer">
              <button
                className="pd-btn pd-btn-outline"
                onClick={() => {
                  saveDraftSilently();
                  setShowUploadModal(false);
                }}
                disabled={isUploading}
              >
                Annuler
              </button>
              <button
                className="pd-btn pd-btn-success"
                onClick={handleUpload}
                disabled={isUploading || !newDocument.file || !newDocument.title.trim() || !newDocument.doctorId}
              >
                {isUploading ? (
                  <>
                    <div className="pd-spinner" style={{ width: '14px', height: '14px', borderWidth: '2px' }}></div>
                    Upload...
                  </>
                ) : (
                  <>
                    <i className="fas fa-cloud-upload-alt"></i>
                    Partager
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== MODALE DE DEMANDE ===== */}
      {showRequestModal && (
        <div className="pd-modal-overlay" onClick={() => !isCreatingRequest && setShowRequestModal(false)}>
          <div className="pd-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="pd-modal-header">
              <h3>
                <i className="fas fa-paper-plane" style={{ color: '#667eea' }}></i>
                Demander un document
              </h3>
              {!isCreatingRequest && (
                <button className="pd-close-btn" onClick={() => setShowRequestModal(false)}>
                  <i className="fas fa-times"></i>
                </button>
              )}
            </div>

            <div className="pd-modal-body">
              <div className="pd-form-group">
                <label>
                  <i className="fas fa-user-md" style={{ marginRight: '0.4rem' }}></i>
                  Médecin *
                </label>
                <select
                  value={requestData.doctorId}
                  onChange={(e) => setRequestData(prev => ({ ...prev, doctorId: e.target.value }))}
                  disabled={isCreatingRequest}
                >
                  <option value="">-- Sélectionner un médecin --</option>
                  {doctors.map(doctor => (
                    <option key={doctor._id} value={doctor._id}>
                      Dr. {doctor.firstname} {doctor.lastname}
                      {doctor.speciality && ` - ${doctor.speciality}`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pd-form-group">
                <label>
                  <i className="fas fa-file" style={{ marginRight: '0.4rem' }}></i>
                  Type de document *
                </label>
                <select
                  value={requestData.documentType}
                  onChange={(e) => setRequestData(prev => ({ ...prev, documentType: e.target.value }))}
                  disabled={isCreatingRequest}
                >
                  {REQUEST_TYPES.map(type => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pd-form-group">
                <label>
                  <i className="fas fa-heading" style={{ marginRight: '0.4rem' }}></i>
                  Titre de la demande *
                </label>
                <input
                  type="text"
                  value={requestData.title}
                  onChange={(e) => setRequestData(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="Ex: Certificat médical pour dispense de sport"
                  disabled={isCreatingRequest}
                />
              </div>

              <div className="pd-form-group">
                <label>
                  <i className="fas fa-align-left" style={{ marginRight: '0.4rem' }}></i>
                  Description
                </label>
                <textarea
                  value={requestData.description}
                  onChange={(e) => setRequestData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Détails supplémentaires..."
                  rows={3}
                  disabled={isCreatingRequest}
                />
              </div>

              <div className="pd-form-group">
                <label>
                  <i className="fas fa-exclamation-triangle" style={{ marginRight: '0.4rem' }}></i>
                  Urgence
                </label>
                <select
                  value={requestData.urgency}
                  onChange={(e) => setRequestData(prev => ({ ...prev, urgency: e.target.value }))}
                  disabled={isCreatingRequest}
                >
                  <option value="low">Basse</option>
                  <option value="normal">Normale</option>
                  <option value="high">Haute</option>
                  <option value="urgent">Urgente</option>
                </select>
              </div>
            </div>

            <div className="pd-modal-footer">
              <button
                className="pd-btn pd-btn-outline"
                onClick={() => setShowRequestModal(false)}
                disabled={isCreatingRequest}
              >
                Annuler
              </button>
              <button
                className="pd-btn pd-btn-primary"
                onClick={handleCreateRequest}
                disabled={isCreatingRequest || !requestData.doctorId || !requestData.title.trim()}
              >
                {isCreatingRequest ? (
                  <>
                    <div className="pd-spinner" style={{ width: '14px', height: '14px', borderWidth: '2px' }}></div>
                    Envoi...
                  </>
                ) : (
                  <>
                    <i className="fas fa-paper-plane"></i>
                    Envoyer
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== MODALE DE DOCUMENTS SIMILAIRES ===== */}
      {showSimilarModal && similarDocuments.length > 0 && (
        <div className="pd-modal-overlay" onClick={() => setShowSimilarModal(false)}>
          <div className="pd-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="pd-modal-header">
              <h3 style={{ color: '#F59E0B' }}>
                <i className="fas fa-exclamation-triangle" style={{ marginRight: '0.5rem' }}></i>
                Documents similaires trouvés
              </h3>
            </div>

            <div className="pd-modal-body">
              <p style={{ marginBottom: '1rem', fontSize: '0.9rem' }}>
                Vous avez déjà partagé des documents similaires avec ce médecin :
              </p>

              <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                {similarDocuments.map(doc => (
                  <div key={doc._id} style={{
                    background: '#FFFBEB',
                    border: '2px solid #F59E0B',
                    borderRadius: '8px',
                    padding: '0.8rem',
                    marginBottom: '0.5rem'
                  }}>
                    <div style={{ fontWeight: '600', fontSize: '0.9rem' }}>{doc.title}</div>
                    <div style={{ fontSize: '0.75rem', color: '#6B7280', marginTop: '0.2rem' }}>
                      {formatDate(doc.createdAt)} • {formatFileSize(doc.fileSize)}
                    </div>
                  </div>
                ))}
              </div>

              <p style={{ marginTop: '1rem', fontSize: '0.85rem', color: '#6B7280' }}>
                Voulez-vous quand même partager ce document ?
              </p>
            </div>

            <div className="pd-modal-footer">
              <button
                onClick={() => setShowSimilarModal(false)}
                className="pd-btn pd-btn-danger"
              >
                <i className="fas fa-times"></i>
                Annuler
              </button>
              <button
                onClick={handleUploadWithOverwrite}
                className="pd-btn pd-btn-success"
                disabled={isUploading}
              >
                {isUploading ? (
                  <>
                    <div className="pd-spinner" style={{ width: '14px', height: '14px', borderWidth: '2px' }}></div>
                    Upload...
                  </>
                ) : (
                  <>
                    <i className="fas fa-cloud-upload-alt"></i>
                    Partager quand même
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== MODALE DE PRÉVISUALISATION - CORRECTION ANDROID FINALE ===== */}
      {showPreview && previewFile && (
        <div className="pd-preview-modal" onClick={() => {
          setShowPreview(false);
          if (previewFile.url) {
            window.URL.revokeObjectURL(previewFile.url);
          }
        }}>
          <div className="pd-preview-content" onClick={(e) => e.stopPropagation()}>
            <div className="pd-preview-header">
              <h5>
                <i className="fas fa-file"></i>
                {previewFile.name}
              </h5>
              <button className="pd-close-btn" onClick={() => {
                setShowPreview(false);
                if (previewFile.url) {
                  window.URL.revokeObjectURL(previewFile.url);
                }
              }}>
                <i className="fas fa-times"></i>
              </button>
            </div>
            
            <div className="pd-preview-body">
              {previewFile.type === 'application/pdf' ? (
                <div style={{ width: '100%', minHeight: '600px' }}>
                  {/* VERSION AMÉLIORÉE POUR ANDROID AVEC DÉTECTION D'ERREUR */}
                  {isAndroid ? (
                    <>
                      {/* Essayer d'abord avec iframe (meilleur support qu'embed) */}
                      <iframe
                        src={previewFile.url}
                        style={{
                          width: '100%',
                          height: '600px',
                          border: 'none',
                          borderRadius: '8px',
                          marginBottom: '1rem',
                          display: pdfLoadError ? 'none' : 'block'
                        }}
                        title="PDF Preview Android"
                        onError={() => {
                          console.log('❌ Iframe PDF failed on Android');
                          setPdfLoadError(true);
                        }}
                        onLoad={() => {
                          console.log('✅ Iframe PDF loaded successfully on Android');
                          setPdfLoadError(false);
                        }}
                      />
                      
                      {/* Fallback qui s'affiche seulement si l'iframe échoue */}
                      {pdfLoadError && (
                        <div 
                          style={{ 
                            marginTop: '1rem',
                            padding: '1.5rem',
                            background: darkMode ? '#374151' : '#F3F4F6',
                            borderRadius: '12px',
                            textAlign: 'center'
                          }}
                        >
                          <p style={{ 
                            marginBottom: '1rem',
                            color: darkMode ? '#F9FAFB' : '#111827',
                            fontSize: '1rem'
                          }}>
                            ⚡ Le PDF ne peut pas être affiché directement sur cet appareil.
                          </p>
                          <div style={{ 
                            display: 'flex', 
                            gap: '1rem', 
                            flexWrap: 'wrap', 
                            justifyContent: 'center' 
                          }}>
                            <a
                              href={previewFile.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="pd-btn pd-btn-primary"
                              style={{ padding: '0.75rem 1.5rem' }}
                              onClick={(e) => {
                                e.stopPropagation();
                              }}
                            >
                              <i className="fas fa-external-link-alt"></i>
                              Ouvrir dans le navigateur
                            </a>
                            <a
                              href={previewFile.url}
                              download={previewFile.name}
                              className="pd-btn pd-btn-success"
                              style={{ padding: '0.75rem 1.5rem', textDecoration: 'none' }}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <i className="fas fa-download"></i>
                              Télécharger
                            </a>
                          </div>
                          
                          {/* Instructions spécifiques Android */}
                          <div style={{
                            marginTop: '1.5rem',
                            padding: '1rem',
                            background: darkMode ? '#1F2937' : 'white',
                            borderRadius: '8px',
                            fontSize: '0.8rem',
                            color: darkMode ? '#9CA3AF' : '#6B7280',
                            textAlign: 'left'
                          }}>
                            <p style={{ marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <i className="fas fa-info-circle" style={{ color: '#3B82F6' }}></i>
                              <strong>Astuce Android :</strong>
                            </p>
                            <ul style={{ margin: '0.5rem 0 0 1.5rem', padding: 0 }}>
                              <li>Chrome pour Android peut ouvrir les PDF directement</li>
                              <li>Google PDF Viewer est recommandé</li>
                              <li>Le téléchargement fonctionne toujours</li>
                            </ul>
                          </div>
                        </div>
                      )}

                      {/* Bouton pour forcer l'ouverture dans une nouvelle fenêtre */}
                      <div style={{ 
                        marginTop: '0.5rem', 
                        display: 'flex', 
                        justifyContent: 'center',
                        gap: '0.5rem'
                      }}>
                        <button
                          className="pd-btn pd-btn-outline"
                          onClick={() => {
                            window.open(previewFile.url, '_blank');
                          }}
                          style={{ fontSize: '0.8rem' }}
                        >
                          <i className="fas fa-external-link-alt"></i>
                          Forcer l'ouverture externe
                        </button>
                      </div>
                    </>
                  ) : (
                    /* Version normale pour iOS et Desktop */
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
                  )}
                </div>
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
                <div className="pd-empty">
                  <i className="fas fa-file"></i>
                  <h3>Aperçu non disponible</h3>
                  <p>Ce type de fichier ne peut pas être prévisualisé</p>
                  <button
                    className="pd-btn pd-btn-primary"
                    onClick={() => window.open(previewFile.url, '_blank')}
                  >
                    <i className="fas fa-external-link-alt"></i>
                    Ouvrir dans un nouvel onglet
                  </button>
                </div>
              )}
            </div>
            
            <div className="pd-preview-footer">
              <a
                href={previewFile.url}
                download={previewFile.name}
                className="pd-btn pd-btn-success"
                style={{ textDecoration: 'none' }}
                onClick={(e) => e.stopPropagation()}
              >
                <i className="fas fa-download"></i>
                Télécharger
              </a>
              <button
                className="pd-btn pd-btn-outline"
                onClick={() => {
                  setShowPreview(false);
                  if (previewFile.url) {
                    window.URL.revokeObjectURL(previewFile.url);
                  }
                }}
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
        <div className={`pd-notification ${message.type}`}>
          <i className={`fas ${
            message.type === 'success' ? 'fa-check-circle' :
            message.type === 'error' ? 'fa-exclamation-circle' :
            'fa-info-circle'
          }`}></i>
          <span>{message.text}</span>
          <button
            className="pd-close-btn"
            onClick={() => setMessage({ text: '', type: '' })}
          >
            <i className="fas fa-times"></i>
          </button>
        </div>
      )}
    </>
  );
};

export default PatientDocuments;