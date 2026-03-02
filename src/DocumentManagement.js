// DocumentManagement.js - Module Premium de Gestion Documentaire
import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { useNotificationSound } from './useNotificationSound';

const DocumentManagement = () => {
  const [documents, setDocuments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [uploadProgress, setUploadProgress] = useState({});
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showEditPanel, setShowEditPanel] = useState(false);
  const [filters, setFilters] = useState({
    type: 'all',
    date: 'recent',
    search: ''
  });
  const [isDragging, setIsDragging] = useState(false);
  
  const { playSentSound } = useNotificationSound();
  
  // Références pour le drag & drop
  const fileInputRef = useRef(null);
  const dropZoneRef = useRef(null);
  
  // État pour le nouveau document
  const [newDocument, setNewDocument] = useState({
    file: null,
    title: '',
    type: 'non-specified',
    confidentiality: 'standard',
    description: '',
    patientId: ''
  });
  
  // Patients disponibles (à récupérer via API)
  const [patients, setPatients] = useState([]);

  // Charger les documents et patients au montage
  useEffect(() => {
    fetchDocuments();
    fetchPatients();
    
    // Configuration du drag & drop
    const dropZone = dropZoneRef.current;
    if (dropZone) {
      dropZone.addEventListener('dragover', handleDragOver);
      dropZone.addEventListener('dragleave', handleDragLeave);
      dropZone.addEventListener('drop', handleDrop);
    }
    
    return () => {
      if (dropZone) {
        dropZone.removeEventListener('dragover', handleDragOver);
        dropZone.removeEventListener('dragleave', handleDragLeave);
        dropZone.removeEventListener('drop', handleDrop);
      }
    };
  }, []);

  // Fonctions de drag & drop
  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      handleFiles(files);
    }
  };

  const handleFiles = (files) => {
    const file = files[0];
    
    // Vérification de l'extension
    const allowedExtensions = ['.pdf', '.jpg', '.jpeg', '.png'];
    const fileExtension = '.' + file.name.split('.').pop().toLowerCase();
    
    if (!allowedExtensions.includes(fileExtension)) {
      showMessage('Format non supporté. Formats autorisés : PDF, JPG, PNG', 'error');
      return;
    }
    
    // Vérification de la taille (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      showMessage('Fichier trop volumineux (max 10MB)', 'error');
      return;
    }
    
    // Pré-remplissage intelligent
    const cleanedTitle = file.name
      .replace(/\.[^/.]+$/, '') // Retirer l'extension
      .replace(/[-_]/g, ' ')    // Remplacer les tirets/underscores par des espaces
      .replace(/\s+/g, ' ')     // Normaliser les espaces
      .trim();
    
    setNewDocument({
      file: file,
      title: cleanedTitle,
      type: 'non-specified',
      confidentiality: 'standard',
      description: '',
      patientId: patients.length > 0 ? patients[0]._id : ''
    });
    
    // Démarrage automatique du mode Express
    setShowUploadModal(true);
    setTimeout(() => {
      handleUpload(); // Upload automatique après 500ms
    }, 500);
  };

  // Récupérer les documents
  const fetchDocuments = async () => {
    try {
      setIsLoading(true);
      const token = localStorage.getItem('token');
      
      const res = await axios.get('http://localhost:5000/api/documents', {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      setDocuments(res.data);
      setIsLoading(false);
    } catch (error) {
      console.error('Erreur récupération documents:', error);
      showMessage('Erreur lors du chargement des documents', 'error');
      setIsLoading(false);
    }
  };

  // Récupérer les patients
  const fetchPatients = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get('http://localhost:5000/api/appointments/patients', {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      const patientsList = Array.isArray(res.data) 
        ? res.data.map(item => item.patient || item)
        : [];
      
      setPatients(patientsList);
    } catch (error) {
      console.error('Erreur récupération patients:', error);
    }
  };

  // Upload de document
  const handleUpload = async () => {
    if (!newDocument.file) return;
    
    try {
      const token = localStorage.getItem('token');
      const formData = new FormData();
      
      formData.append('file', newDocument.file);
      formData.append('title', newDocument.title || newDocument.file.name);
      formData.append('type', newDocument.type);
      formData.append('confidentiality', newDocument.confidentiality);
      formData.append('description', newDocument.description);
      formData.append('patientId', newDocument.patientId);
      
      const res = await axios.post('http://localhost:5000/api/documents/upload', formData, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        },
        onUploadProgress: (progressEvent) => {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setUploadProgress(prev => ({
            ...prev,
            [newDocument.file.name]: percentCompleted
          }));
        }
      });
      
      playSentSound();
      showMessage('✅ Document uploadé avec succès');
      
      // Réinitialisation et fermeture
      setNewDocument({
        file: null,
        title: '',
        type: 'non-specified',
        confidentiality: 'standard',
        description: '',
        patientId: patients.length > 0 ? patients[0]._id : ''
      });
      
      setShowUploadModal(false);
      setShowEditPanel(false);
      
      // Recharger les documents
      setTimeout(() => fetchDocuments(), 300);
      
    } catch (error) {
      console.error('Erreur upload:', error);
      showMessage('❌ Erreur lors de l\'upload', 'error');
    }
  };

  // Télécharger un document
  const handleDownload = async (documentId, filename) => {
    try {
      const token = localStorage.getItem('token');
      
      const res = await axios.get(`http://localhost:5000/api/documents/download/${documentId}`, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob'
      });
      
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      
      showMessage('📥 Téléchargement démarré');
      
    } catch (error) {
      console.error('Erreur téléchargement:', error);
      showMessage('❌ Erreur lors du téléchargement', 'error');
    }
  };

  // Supprimer un document
  const handleDelete = async (documentId) => {
    if (!window.confirm('Êtes-vous sûr de vouloir supprimer ce document ?')) {
      return;
    }
    
    try {
      const token = localStorage.getItem('token');
      
      await axios.delete(`http://localhost:5000/api/documents/${documentId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      showMessage('🗑️ Document supprimé');
      fetchDocuments();
      
    } catch (error) {
      console.error('Erreur suppression:', error);
      showMessage('❌ Erreur lors de la suppression', 'error');
    }
  };

  // Message de notification
  const [message, setMessage] = useState('');
  
  const showMessage = (msg, type = 'success') => {
    setMessage(msg);
    setTimeout(() => setMessage(''), 3000);
  };

  // Formater la date
  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Obtenir l'icône selon le type de fichier
  const getFileIcon = (filename) => {
    if (filename.endsWith('.pdf')) return '📄';
    if (filename.match(/\.(jpg|jpeg|png|gif)$/i)) return '🖼️';
    return '📎';
  };

  // Obtenir la couleur selon le niveau de confidentialité
  const getConfidentialityColor = (level) => {
    switch(level) {
      case 'high': return '#EF4444';
      case 'medium': return '#F59E0B';
      case 'standard': return '#10B981';
      default: return '#6B7280';
    }
  };

  // Filtrage des documents
  const filteredDocuments = documents.filter(doc => {
    if (filters.type !== 'all' && doc.type !== filters.type) return false;
    if (filters.search && !doc.title.toLowerCase().includes(filters.search.toLowerCase())) return false;
    return true;
  });

  return (
    <>
      <style>{`
        /* Variables de design premium */
        :root {
          --color-primary: #0052FF;
          --color-primary-light: rgba(0, 82, 255, 0.1);
          --color-success: #10B981;
          --color-warning: #F59E0B;
          --color-danger: #EF4444;
          --color-text-primary: #111827;
          --color-text-secondary: #6B7280;
          --color-text-tertiary: #9CA3AF;
          --color-background: #FFFFFF;
          --color-background-alt: #F9FAFB;
          --color-border: #E5E7EB;
          --color-shadow: rgba(0, 0, 0, 0.08);
          --radius-lg: 12px;
          --radius-md: 8px;
          --radius-sm: 6px;
          --transition-fast: 150ms cubic-bezier(0.4, 0, 0.2, 1);
          --transition-normal: 250ms cubic-bezier(0.4, 0, 0.2, 1);
        }
        
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        @keyframes slideInRight {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
        
        /* Layout principal */
        .documents-container {
          background: var(--color-background);
          border-radius: var(--radius-lg);
          box-shadow: 0 1px 3px var(--color-shadow);
          overflow: hidden;
          animation: fadeIn var(--transition-normal);
        }
        
        .documents-header {
          padding: 2rem;
          background: linear-gradient(135deg, var(--color-primary) 0%, #3730A3 100%);
          color: white;
          position: relative;
          overflow: hidden;
        }
        
        .documents-header::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: url("data:image/svg+xml,%3Csvg width='100' height='100' viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M11 18c3.866 0 7-3.134 7-7s-3.134-7-7-7-7 3.134-7 7 3.134 7 7 7zm48 25c3.866 0 7-3.134 7-7s-3.134-7-7-7-7 3.134-7 7 3.134 7 7 7zm-43-7c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zm63 31c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zM34 90c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zM95 48c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zM46 59c.552 0 1-.448 1-1s-.448-1-1-1-1 .448-1 1 .448 1 1 1z' fill='%23ffffff' opacity='0.05'/%3E%3C/svg%3E");
        }
        
        /* Actions principales */
        .documents-actions {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 1.5rem 2rem;
          background: var(--color-background);
          border-bottom: 1px solid var(--color-border);
        }
        
        /* Zone de drag & drop */
        .drop-zone {
          border: 2px dashed var(--color-border);
          border-radius: var(--radius-lg);
          padding: 3rem 2rem;
          text-align: center;
          background: var(--color-background-alt);
          transition: all var(--transition-normal);
          cursor: pointer;
          position: relative;
          margin: 1.5rem 2rem;
        }
        
        .drop-zone:hover {
          border-color: var(--color-primary);
          background: var(--color-primary-light);
        }
        
        .drop-zone.dragging {
          border-color: var(--color-primary);
          background: var(--color-primary-light);
          transform: scale(1.02);
        }
        
        .drop-zone-content {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 1rem;
        }
        
        .upload-icon {
          font-size: 3rem;
          color: var(--color-primary);
          transition: transform var(--transition-normal);
        }
        
        .drop-zone:hover .upload-icon {
          transform: translateY(-5px);
        }
        
        /* Bouton principal d'upload */
        .upload-primary-btn {
          background: var(--color-primary);
          color: white;
          border: none;
          padding: 0.875rem 1.5rem;
          border-radius: var(--radius-md);
          font-weight: 600;
          font-size: 0.9375rem;
          cursor: pointer;
          transition: all var(--transition-normal);
          display: flex;
          align-items: center;
          gap: 0.5rem;
          box-shadow: 0 2px 4px rgba(0, 82, 255, 0.2);
        }
        
        .upload-primary-btn:hover {
          background: #0042D6;
          transform: translateY(-1px);
          box-shadow: 0 4px 8px rgba(0, 82, 255, 0.25);
        }
        
        .upload-primary-btn:active {
          transform: translateY(0);
        }
        
        /* Liste des documents */
        .documents-list {
          padding: 0 2rem 2rem;
        }
        
        .document-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
          gap: 1.5rem;
          margin-top: 1.5rem;
        }
        
        .document-card {
          background: var(--color-background);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-md);
          padding: 1.5rem;
          transition: all var(--transition-normal);
          position: relative;
          overflow: hidden;
        }
        
        .document-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 25px var(--color-shadow);
          border-color: var(--color-primary);
        }
        
        .document-header {
          display: flex;
          align-items: flex-start;
          gap: 1rem;
          margin-bottom: 1rem;
        }
        
        .document-icon {
          font-size: 2rem;
          flex-shrink: 0;
        }
        
        .document-info {
          flex: 1;
          min-width: 0;
        }
        
        .document-title {
          font-weight: 600;
          color: var(--color-text-primary);
          margin-bottom: 0.25rem;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        
        .document-meta {
          font-size: 0.8125rem;
          color: var(--color-text-tertiary);
          display: flex;
          align-items: center;
          gap: 0.75rem;
          flex-wrap: wrap;
        }
        
        .confidentiality-badge {
          display: inline-flex;
          align-items: center;
          gap: 0.25rem;
          padding: 0.25rem 0.5rem;
          border-radius: var(--radius-sm);
          font-size: 0.75rem;
          font-weight: 500;
        }
        
        .document-actions {
          display: flex;
          gap: 0.5rem;
          margin-top: 1rem;
          opacity: 0;
          transition: opacity var(--transition-normal);
        }
        
        .document-card:hover .document-actions {
          opacity: 1;
        }
        
        /* Boutons d'action */
        .btn-icon {
          width: 32px;
          height: 32px;
          border-radius: var(--radius-sm);
          border: 1px solid var(--color-border);
          background: var(--color-background);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all var(--transition-fast);
          color: var(--color-text-secondary);
        }
        
        .btn-icon:hover {
          background: var(--color-background-alt);
          color: var(--color-text-primary);
          border-color: var(--color-text-tertiary);
        }
        
        .btn-icon.download:hover {
          color: var(--color-primary);
          border-color: var(--color-primary);
        }
        
        .btn-icon.delete:hover {
          color: var(--color-danger);
          border-color: var(--color-danger);
        }
        
        /* Panel d'édition latéral */
        .edit-panel {
          position: fixed;
          top: 0;
          right: 0;
          bottom: 0;
          width: 400px;
          background: var(--color-background);
          box-shadow: -4px 0 20px var(--color-shadow);
          z-index: 1000;
          animation: slideInRight var(--transition-normal);
          overflow-y: auto;
        }
        
        .edit-panel-header {
          padding: 1.5rem;
          border-bottom: 1px solid var(--color-border);
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        
        .edit-panel-body {
          padding: 1.5rem;
        }
        
        .form-group {
          margin-bottom: 1.5rem;
        }
        
        .form-label {
          display: block;
          margin-bottom: 0.5rem;
          font-weight: 500;
          color: var(--color-text-primary);
          font-size: 0.875rem;
        }
        
        .form-input, .form-select, .form-textarea {
          width: 100%;
          padding: 0.75rem;
          border: 1px solid var(--color-border);
          border-radius: var(--radius-md);
          font-size: 0.9375rem;
          transition: all var(--transition-fast);
          background: var(--color-background);
        }
        
        .form-input:focus, .form-select:focus, .form-textarea:focus {
          outline: none;
          border-color: var(--color-primary);
          box-shadow: 0 0 0 3px rgba(0, 82, 255, 0.1);
        }
        
        /* Barre de progression */
        .progress-bar {
          width: 100%;
          height: 4px;
          background: var(--color-border);
          border-radius: 2px;
          overflow: hidden;
          margin-top: 0.5rem;
        }
        
        .progress-fill {
          height: 100%;
          background: var(--color-success);
          transition: width var(--transition-normal);
          border-radius: 2px;
        }
        
        /* État de chargement */
        .skeleton {
          background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
          background-size: 200% 100%;
          animation: pulse 1.5s ease-in-out infinite;
          border-radius: var(--radius-md);
        }
        
        .skeleton-card {
          height: 120px;
          margin-bottom: 1.5rem;
        }
        
        /* Filtres */
        .filters-bar {
          display: flex;
          gap: 1rem;
          align-items: center;
          flex-wrap: wrap;
        }
        
        .filter-select, .search-input {
          padding: 0.5rem 0.75rem;
          border: 1px solid var(--color-border);
          border-radius: var(--radius-md);
          font-size: 0.875rem;
          background: var(--color-background);
        }
        
        .search-input {
          min-width: 200px;
          padding-left: 2.25rem;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%236B7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='11' cy='11' r='8'%3E%3C/circle%3E%3Cpath d='m21 21-4.35-4.35'%3E%3C/path%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: 0.75rem center;
          background-size: 16px;
        }
        
        /* Message de notification */
        .notification {
          position: fixed;
          top: 1.5rem;
          right: 1.5rem;
          padding: 1rem 1.5rem;
          border-radius: var(--radius-md);
          background: var(--color-background);
          box-shadow: 0 4px 12px var(--color-shadow);
          display: flex;
          align-items: center;
          gap: 0.75rem;
          z-index: 1001;
          animation: fadeIn var(--transition-fast);
          border-left: 4px solid var(--color-success);
        }
        
        .notification.error {
          border-left-color: var(--color-danger);
        }
        
        /* Responsive */
        @media (max-width: 768px) {
          .document-grid {
            grid-template-columns: 1fr;
          }
          
          .edit-panel {
            width: 100%;
          }
          
          .documents-actions {
            flex-direction: column;
            gap: 1rem;
            align-items: stretch;
          }
          
          .filters-bar {
            flex-direction: column;
            align-items: stretch;
          }
        }
        
        @media (min-width: 769px) and (max-width: 1024px) {
          .document-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }
        
        /* Impression */
        @media print {
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div className="documents-container">
        {/* En-tête premium */}
        <div className="documents-header">
          <h2 style={{ margin: 0, fontSize: '1.75rem', fontWeight: '700', position: 'relative' }}>
            <i className="fas fa-folder-open" style={{ marginRight: '0.75rem' }}></i>
            Gestion Documentaire
          </h2>
          <p style={{ margin: '0.5rem 0 0 0', opacity: 0.9, fontSize: '0.9375rem', position: 'relative' }}>
            Archive sécurisée des documents patients • Interface Zéro Friction
          </p>
        </div>

        {/* Barre d'actions */}
        <div className="documents-actions">
          <div className="filters-bar">
            <select 
              className="filter-select"
              value={filters.type}
              onChange={(e) => setFilters({...filters, type: e.target.value})}
            >
              <option value="all">Tous les types</option>
              <option value="prescription">Ordonnance</option>
              <option value="report">Compte-rendu</option>
              <option value="scan">Scanner</option>
              <option value="analysis">Analyse</option>
              <option value="non-specified">Non spécifié</option>
            </select>
            
            <select 
              className="filter-select"
              value={filters.date}
              onChange={(e) => setFilters({...filters, date: e.target.value})}
            >
              <option value="recent">Plus récents</option>
              <option value="oldest">Plus anciens</option>
              <option value="today">Aujourd'hui</option>
              <option value="week">Cette semaine</option>
            </select>
            
            <input
              type="text"
              className="search-input"
              placeholder="Rechercher un document..."
              value={filters.search}
              onChange={(e) => setFilters({...filters, search: e.target.value})}
            />
          </div>
          
          <button 
            className="upload-primary-btn no-print"
            onClick={() => fileInputRef.current?.click()}
          >
            <i className="fas fa-cloud-upload-alt"></i>
            Nouveau document
          </button>
          
          <input
            type="file"
            ref={fileInputRef}
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files.length > 0) {
                handleFiles(Array.from(e.target.files));
              }
            }}
            accept=".pdf,.jpg,.jpeg,.png"
          />
        </div>

        {/* Zone de drag & drop (visible seulement quand vide) */}
        {documents.length === 0 && !isLoading && (
          <div 
            ref={dropZoneRef}
            className={`drop-zone ${isDragging ? 'dragging' : ''}`}
            onClick={() => fileInputRef.current?.click()}
          >
            <div className="drop-zone-content">
              <div className="upload-icon">
                <i className="fas fa-cloud-upload-alt"></i>
              </div>
              <div>
                <h3 style={{ margin: '0 0 0.5rem 0', color: 'var(--color-text-primary)' }}>
                  Glissez-déposez vos documents ici
                </h3>
                <p style={{ margin: 0, color: 'var(--color-text-tertiary)', fontSize: '0.9375rem' }}>
                  Formats supportés : PDF, JPG, PNG • Max 10MB
                </p>
              </div>
              <button className="upload-primary-btn" style={{ marginTop: '1rem' }}>
                <i className="fas fa-plus"></i>
                Sélectionner un fichier
              </button>
            </div>
          </div>
        )}

        {/* Liste des documents */}
        <div className="documents-list">
          {isLoading ? (
            // Skeleton loading
            <>
              {[1, 2, 3].map(i => (
                <div key={i} className="skeleton skeleton-card"></div>
              ))}
            </>
          ) : filteredDocuments.length === 0 ? (
            // État vide
            <div style={{ textAlign: 'center', padding: '4rem 2rem', color: 'var(--color-text-tertiary)' }}>
              <i className="fas fa-file-alt" style={{ fontSize: '4rem', marginBottom: '1rem', opacity: 0.2 }}></i>
              <h3 style={{ margin: '0 0 0.5rem 0', color: 'var(--color-text-secondary)' }}>
                Aucun document
              </h3>
              <p style={{ margin: 0 }}>
                Commencez par uploader votre premier document
              </p>
            </div>
          ) : (
            // Grille de documents
            <div className="document-grid">
              {filteredDocuments.map(doc => (
                <div key={doc._id} className="document-card">
                  <div className="document-header">
                    <div className="document-icon">
                      {getFileIcon(doc.filename)}
                    </div>
                    <div className="document-info">
                      <div className="document-title" title={doc.title}>
                        {doc.title}
                      </div>
                      <div className="document-meta">
                        <span>{formatDate(doc.uploadedAt)}</span>
                        <span>•</span>
                        <span>{doc.size ? `${(doc.size / 1024 / 1024).toFixed(1)} MB` : 'Taille inconnue'}</span>
                        <span>•</span>
                        <span className="confidentiality-badge" style={{ 
                          backgroundColor: getConfidentialityColor(doc.confidentiality) + '20',
                          color: getConfidentialityColor(doc.confidentiality)
                        }}>
                          <i className="fas fa-lock" style={{ fontSize: '0.75rem' }}></i>
                          {doc.confidentiality === 'high' ? 'Haute' : 
                           doc.confidentiality === 'medium' ? 'Moyenne' : 'Standard'}
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  {doc.description && (
                    <p style={{ 
                      margin: '0.75rem 0', 
                      color: 'var(--color-text-secondary)', 
                      fontSize: '0.875rem',
                      lineHeight: 1.5 
                    }}>
                      {doc.description}
                    </p>
                  )}
                  
                  {doc.patient && (
                    <div style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      gap: '0.5rem',
                      marginTop: '0.75rem',
                      fontSize: '0.8125rem',
                      color: 'var(--color-text-tertiary)'
                    }}>
                      <i className="fas fa-user"></i>
                      <span>{doc.patient.firstname} {doc.patient.lastname}</span>
                    </div>
                  )}
                  
                  <div className="document-actions">
                    <button 
                      className="btn-icon download"
                      onClick={() => handleDownload(doc._id, doc.filename)}
                      title="Télécharger"
                    >
                      <i className="fas fa-download"></i>
                    </button>
                    
                    <button 
                      className="btn-icon"
                      onClick={() => {
                        setSelectedDocument(doc);
                        setShowEditPanel(true);
                      }}
                      title="Modifier"
                    >
                      <i className="fas fa-edit"></i>
                    </button>
                    
                    <button 
                      className="btn-icon delete"
                      onClick={() => handleDelete(doc._id)}
                      title="Supprimer"
                    >
                      <i className="fas fa-trash"></i>
                    </button>
                    
                    <div style={{ flex: 1 }}></div>
                    
                    <span style={{ 
                      fontSize: '0.75rem', 
                      color: 'var(--color-text-tertiary)',
                      padding: '0.5rem'
                    }}>
                      {doc.type === 'non-specified' ? 'Non spécifié' : 
                       doc.type === 'prescription' ? 'Ordonnance' :
                       doc.type === 'report' ? 'Compte-rendu' :
                       doc.type === 'scan' ? 'Scanner' : 'Analyse'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal d'upload (simplifié) */}
      {showUploadModal && newDocument.file && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 999
        }}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: 'var(--radius-lg)',
            padding: '2rem',
            width: '90%',
            maxWidth: '500px',
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.1)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
              <div style={{ 
                width: '48px', 
                height: '48px', 
                borderRadius: '50%', 
                background: 'var(--color-primary-light)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--color-primary)'
              }}>
                <i className="fas fa-file-upload"></i>
              </div>
              <div>
                <h3 style={{ margin: 0, color: 'var(--color-text-primary)' }}>
                  {newDocument.title}
                </h3>
                <p style={{ margin: '0.25rem 0 0 0', color: 'var(--color-text-tertiary)', fontSize: '0.875rem' }}>
                  {newDocument.file.size ? `${(newDocument.file.size / 1024 / 1024).toFixed(1)} MB` : ''}
                </p>
              </div>
            </div>
            
            {/* Barre de progression */}
            {uploadProgress[newDocument.file.name] > 0 && (
              <div style={{ marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <span style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                    Upload en cours...
                  </span>
                  <span style={{ fontSize: '0.875rem', fontWeight: '600', color: 'var(--color-primary)' }}>
                    {uploadProgress[newDocument.file.name]}%
                  </span>
                </div>
                <div className="progress-bar">
                  <div 
                    className="progress-fill" 
                    style={{ width: `${uploadProgress[newDocument.file.name]}%` }}
                  ></div>
                </div>
              </div>
            )}
            
            {/* Options avancées (disclosed progressively) */}
            {!uploadProgress[newDocument.file.name] && (
              <div style={{ marginBottom: '1.5rem' }}>
                <button 
                  onClick={() => setShowEditPanel(true)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--color-primary)',
                    fontSize: '0.875rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: 0
                  }}
                >
                  <i className="fas fa-cog"></i>
                  Options avancées
                </button>
              </div>
            )}
            
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
              <button 
                onClick={() => {
                  setShowUploadModal(false);
                  setNewDocument({
                    file: null,
                    title: '',
                    type: 'non-specified',
                    confidentiality: 'standard',
                    description: '',
                    patientId: patients.length > 0 ? patients[0]._id : ''
                  });
                }}
                style={{
                  padding: '0.75rem 1.5rem',
                  background: 'var(--color-background-alt)',
                  color: 'var(--color-text-secondary)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-md)',
                  cursor: 'pointer',
                  fontWeight: '500'
                }}
              >
                Annuler
              </button>
              
              {!uploadProgress[newDocument.file.name] ? (
                <button 
                  onClick={handleUpload}
                  style={{
                    padding: '0.75rem 1.5rem',
                    background: 'var(--color-primary)',
                    color: 'white',
                    border: 'none',
                    borderRadius: 'var(--radius-md)',
                    cursor: 'pointer',
                    fontWeight: '600'
                  }}
                >
                  <i className="fas fa-upload" style={{ marginRight: '0.5rem' }}></i>
                  Uploader
                </button>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Panel d'édition latéral */}
      {showEditPanel && (
        <div className="edit-panel">
          <div className="edit-panel-header">
            <h3 style={{ margin: 0, fontSize: '1.25rem' }}>
              <i className="fas fa-sliders-h" style={{ marginRight: '0.75rem' }}></i>
              Configuration du document
            </h3>
            <button 
              onClick={() => setShowEditPanel(false)}
              className="btn-icon"
              style={{ width: '40px', height: '40px' }}
            >
              <i className="fas fa-times"></i>
            </button>
          </div>
          
          <div className="edit-panel-body">
            <div className="form-group">
              <label className="form-label">Titre du document</label>
              <input
                type="text"
                className="form-input"
                value={newDocument.title}
                onChange={(e) => setNewDocument({...newDocument, title: e.target.value})}
                placeholder="Nom du document"
              />
            </div>
            
            <div className="form-group">
              <label className="form-label">Type de document</label>
              <select 
                className="form-select"
                value={newDocument.type}
                onChange={(e) => setNewDocument({...newDocument, type: e.target.value})}
              >
                <option value="non-specified">Non spécifié</option>
                <option value="prescription">Ordonnance</option>
                <option value="report">Compte-rendu</option>
                <option value="scan">Scanner / Imagerie</option>
                <option value="analysis">Analyse médicale</option>
                <option value="certificate">Certificat</option>
                <option value="consent">Consentement</option>
                <option value="other">Autre</option>
              </select>
            </div>
            
            <div className="form-group">
              <label className="form-label">Niveau de confidentialité</label>
              <select 
                className="form-select"
                value={newDocument.confidentiality}
                onChange={(e) => setNewDocument({...newDocument, confidentiality: e.target.value})}
              >
                <option value="standard">Standard</option>
                <option value="medium">Moyenne confidentialité</option>
                <option value="high">Haute confidentialité</option>
              </select>
              <small style={{ display: 'block', marginTop: '0.25rem', color: 'var(--color-text-tertiary)' }}>
                {newDocument.confidentiality === 'high' ? 'Accès restreint au médecin uniquement' :
                 newDocument.confidentiality === 'medium' ? 'Accès médecin et personnel autorisé' :
                 'Accès standard'}
              </small>
            </div>
            
            {patients.length > 0 && (
              <div className="form-group">
                <label className="form-label">Patient associé</label>
                <select 
                  className="form-select"
                  value={newDocument.patientId}
                  onChange={(e) => setNewDocument({...newDocument, patientId: e.target.value})}
                >
                  <option value="">Sans patient spécifique</option>
                  {patients.map(patient => (
                    <option key={patient._id} value={patient._id}>
                      {patient.firstname} {patient.lastname}
                    </option>
                  ))}
                </select>
              </div>
            )}
            
            <div className="form-group">
              <label className="form-label">Description (optionnelle)</label>
              <textarea
                className="form-textarea"
                value={newDocument.description}
                onChange={(e) => setNewDocument({...newDocument, description: e.target.value})}
                placeholder="Notes, observations, contexte..."
                rows="3"
              />
            </div>
            
            <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem' }}>
              <button 
                onClick={() => setShowEditPanel(false)}
                style={{
                  flex: 1,
                  padding: '0.875rem',
                  background: 'var(--color-background-alt)',
                  color: 'var(--color-text-secondary)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-md)',
                  cursor: 'pointer',
                  fontWeight: '500'
                }}
              >
                Fermer
              </button>
              
              <button 
                onClick={handleUpload}
                style={{
                  flex: 1,
                  padding: '0.875rem',
                  background: 'var(--color-primary)',
                  color: 'white',
                  border: 'none',
                  borderRadius: 'var(--radius-md)',
                  cursor: 'pointer',
                  fontWeight: '600'
                }}
              >
                <i className="fas fa-save" style={{ marginRight: '0.5rem' }}></i>
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notifications */}
      {message && (
        <div className={`notification ${message.includes('❌') ? 'error' : ''}`}>
          <i className={`fas ${message.includes('❌') ? 'fa-exclamation-triangle' : 'fa-check-circle'}`}></i>
          <span>{message.replace('❌', '').replace('✅', '').trim()}</span>
          <button 
            onClick={() => setMessage('')}
            className="btn-icon"
            style={{ marginLeft: '0.5rem', width: '28px', height: '28px' }}
          >
            <i className="fas fa-times"></i>
          </button>
        </div>
      )}
    </>
  );
};

export default DocumentManagement;