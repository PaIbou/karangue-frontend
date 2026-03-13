// components/PatientPrescriptions.js - VERSION PRODUCTION READY
// ✅ Style professionnel aligné sur PatientDocuments.js
// ✅ Système de notifications toast
// ✅ Polling automatique toutes les 30 secondes
// ✅ Statistiques avec cartes animées
// ✅ Filtres avancés + tri
// ✅ Badge "nouveau" pour les ordonnances récentes
// ✅ UI/UX moderne et responsive
// ✅ Gestion d'erreurs complète

import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { API_BASE_URL } from './config';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import PrescriptionView from './PrescriptionView';

const PatientPrescriptions = () => {
  // ===== ÉTATS PRINCIPAUX =====
  const [prescriptions, setPrescriptions] = useState([]);
  const [filteredPrescriptions, setFilteredPrescriptions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [doctors, setDoctors] = useState([]);

  // ===== ÉTATS PRESCRIPTION VIEW =====
  const [selectedPrescription, setSelectedPrescription] = useState(null);
  const [showPrescriptionView, setShowPrescriptionView] = useState(false);

  // ===== ÉTATS FILTRES =====
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedDoctor, setSelectedDoctor] = useState('all');
  const [sortOrder, setSortOrder] = useState('newest');

  // ===== ÉTATS STATS =====
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    expired: 0,
    newThisWeek: 0
  });

  // ===== DARK MODE =====
  const [darkMode, setDarkMode] = useState(false);

  // ===== REFS =====
  const isMountedRef = useRef(true);

  // ===== CONFIG =====

  // ===== DARK MODE — détection préférence système =====
  useEffect(() => {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    setDarkMode(prefersDark);
    // Écoute les changements en temps réel
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e) => setDarkMode(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // ===== CLEANUP ON UNMOUNT =====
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
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  // ===== INITIAL LOAD + POLLING 30s =====
  useEffect(() => {
    fetchPrescriptions();
    fetchDoctors();
    const pollingInterval = setInterval(() => {
      if (isMountedRef.current) fetchPrescriptions(true);
    }, 30000);
    return () => clearInterval(pollingInterval);
  }, []);

  // ===== APPLY FILTERS =====
  useEffect(() => {
    applyFiltersAndSort();
  }, [prescriptions, searchTerm, statusFilter, selectedDoctor, sortOrder]);

  // ===== FETCH =====
  const fetchPrescriptions = useCallback(async (silent = false) => {
    try {
      if (!silent) setIsLoading(true);
      const token = localStorage.getItem('token');

      const res = await axios.get(`${API_BASE_URL}/prescriptions/patient`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      let data = [];
      if (res.data?.success && Array.isArray(res.data.data)) {
        data = res.data.data;
      } else if (Array.isArray(res.data)) {
        data = res.data;
      } else if (Array.isArray(res.data?.prescriptions)) {
        data = res.data.prescriptions;
      }

      if (isMountedRef.current) {
        setPrescriptions(data);
        calculateStats(data);
      }
    } catch (error) {
      console.error('❌ Erreur récupération ordonnances:', error);
      if (isMountedRef.current && !silent) {
        showMessage(
          error.response?.data?.message || 'Erreur lors du chargement des ordonnances',
          'error'
        );
      }
    } finally {
      if (isMountedRef.current) setIsLoading(false);
    }
  }, [API_BASE_URL]);

  // ===== FETCH DOCTORS (same source as PatientDocuments) =====
  const fetchDoctors = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${API_BASE_URL}/messages/conversations`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      const map = new Map();
      res.data.forEach(conv => {
        const doctor = conv.user || conv.doctor;
        if (doctor?._id) map.set(doctor._id, doctor);
      });

      if (isMountedRef.current) {
        setDoctors(Array.from(map.values()));
      }
    } catch (error) {
      console.error('❌ Erreur récupération médecins:', error);
    }
  }, [API_BASE_URL]);


  const calculateStats = useCallback((data) => {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const active = data.filter(p =>
      p.status === 'issued' &&
      (!p.expiresAt || new Date(p.expiresAt) >= now)
    ).length;

    const expired = data.filter(p =>
      p.status === 'issued' &&
      p.expiresAt &&
      new Date(p.expiresAt) < now
    ).length;

    const newThisWeek = data.filter(p =>
      new Date(p.createdAt) >= sevenDaysAgo
    ).length;

    setStats({ total: data.length, active, expired, newThisWeek });
  }, []);

  // ===== FILTERS =====
  const applyFiltersAndSort = useCallback(() => {
    let filtered = [...prescriptions];
    const now = new Date();

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(p =>
        p.prescriptionNumber?.toLowerCase().includes(term) ||
        p.diagnosis?.toLowerCase().includes(term) ||
        p.doctor?.firstname?.toLowerCase().includes(term) ||
        p.doctor?.lastname?.toLowerCase().includes(term) ||
        p.medications?.some(m => m.name.toLowerCase().includes(term))
      );
    }

    if (selectedDoctor !== 'all') {
      filtered = filtered.filter(p => p.doctor?._id === selectedDoctor);
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter(p => {
        if (statusFilter === 'active')
          return p.status === 'issued' && (!p.expiresAt || new Date(p.expiresAt) >= now);
        if (statusFilter === 'expired')
          return p.status === 'issued' && p.expiresAt && new Date(p.expiresAt) < now;
        if (statusFilter === 'cancelled') return p.status === 'cancelled';
        return true;
      });
    }

    filtered.sort((a, b) => {
      const dA = new Date(a.issuedAt || a.createdAt);
      const dB = new Date(b.issuedAt || b.createdAt);
      return sortOrder === 'newest' ? dB - dA : dA - dB;
    });

    setFilteredPrescriptions(filtered);
  }, [prescriptions, searchTerm, statusFilter, selectedDoctor, sortOrder]);

  // ===== UTILITIES =====
  const showMessage = (text, type = 'info') => setMessage({ text, type });

  const formatDate = (dateString) => {
    if (!dateString) return 'Non spécifié';
    try {
      return format(new Date(dateString), 'dd/MM/yyyy à HH:mm', { locale: fr });
    } catch {
      return 'Date invalide';
    }
  };

  const getStatusConfig = (prescription) => {
    const now = new Date();
    if (prescription.status === 'cancelled')
      return { text: 'Annulée', icon: 'fa-ban', bg: '#FEE2E2', color: '#991B1B', borderColor: '#EF4444' };
    if (prescription.status === 'issued') {
      if (prescription.expiresAt && new Date(prescription.expiresAt) < now)
        return { text: 'Expirée', icon: 'fa-clock', bg: '#FEF3C7', color: '#92400E', borderColor: '#F59E0B' };
      return { text: 'Active', icon: 'fa-check-circle', bg: '#D1FAE5', color: '#065F46', borderColor: '#10B981' };
    }
    return { text: 'Inconnu', icon: 'fa-question-circle', bg: '#F3F4F6', color: '#374151', borderColor: '#9CA3AF' };
  };

  const isNew = (createdAt) => {
    return (new Date() - new Date(createdAt)) < (7 * 24 * 60 * 60 * 1000);
  };

  // ===== HANDLERS =====
  const handleViewPrescription = (prescription) => {
    setSelectedPrescription(prescription);
    setShowPrescriptionView(true);
  };

  const handleClosePrescriptionView = () => {
    setShowPrescriptionView(false);
    setSelectedPrescription(null);
  };

  // ===== RENDER =====
  return (
    <>
      {/* ===== STYLES ===== */}
      <style>{`
        @keyframes slideInRight {
          from { transform: translateX(110%); opacity: 0; }
          to   { transform: translateX(0);    opacity: 1; }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.55; }
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }

        /* ===== LAYOUT ===== */
        .pp-container {
          background: ${darkMode ? '#111827' : '#F9FAFB'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
          min-height: 100vh;
          padding: 2rem;
          transition: background 0.3s ease, color 0.3s ease;
        }

        /* ===== HEADER ===== */
        .pp-header {
          background: linear-gradient(135deg, #1e40af 0%, #3730a3 100%);
          color: white;
          padding: 2rem;
          border-radius: 16px;
          margin-bottom: 2rem;
          box-shadow: 0 10px 25px rgba(30, 64, 175, 0.3);
        }
        .pp-header-inner {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 1rem;
        }
        .pp-header h1 { margin: 0 0 0.4rem 0; font-size: 2rem; font-weight: 700; }
        .pp-header p  { margin: 0; opacity: 0.88; font-size: 1rem; }

        .pp-header-btns { display: flex; gap: 0.75rem; align-items: center; }

        .pp-refresh-btn {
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
        .pp-refresh-btn:hover { background: rgba(255,255,255,0.15); border-color: white; }

        .pp-dark-toggle {
          width: 38px; height: 38px;
          border-radius: 50%;
          border: 2px solid rgba(255,255,255,0.6);
          background: transparent;
          color: white;
          font-size: 1.1rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          transition: all 0.25s ease;
          flex-shrink: 0;
        }
        .pp-dark-toggle:hover { background: rgba(255,255,255,0.15); border-color: white; }

        /* ===== STATS ===== */
        .pp-stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
          gap: 1.5rem;
          margin-bottom: 2rem;
        }
        .pp-stat-card {
          background: ${darkMode ? '#1F2937' : 'white'};
          padding: 1.5rem;
          border-radius: 12px;
          box-shadow: 0 2px 8px rgba(0,0,0,${darkMode ? '0.3' : '0.08'});
          transition: transform 0.3s ease, box-shadow 0.3s ease, background 0.3s ease;
          animation: fadeIn 0.4s ease-out;
        }
        .pp-stat-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 8px 20px rgba(0,0,0,${darkMode ? '0.4' : '0.13'});
        }
        .pp-stat-icon  { font-size: 2.4rem; margin-bottom: 0.5rem; }
        .pp-stat-label { color: ${darkMode ? '#9CA3AF' : '#6B7280'}; font-size: 0.875rem; margin-bottom: 0.25rem; font-weight: 500; }
        .pp-stat-value { font-size: 2rem; font-weight: 700; color: ${darkMode ? '#F9FAFB' : '#1F2937'}; }

        /* ===== FILTERS BAR ===== */
        .pp-filters-bar {
          background: ${darkMode ? '#1F2937' : 'white'};
          padding: 1.5rem;
          border-radius: 12px;
          margin-bottom: 2rem;
          box-shadow: 0 2px 8px rgba(0,0,0,${darkMode ? '0.3' : '0.08'});
        }
        .pp-filters-grid {
          display: grid;
          grid-template-columns: 2fr 1fr 1fr 1fr;
          gap: 1rem;
        }
        .pp-filter-group label {
          display: block;
          font-weight: 600;
          margin-bottom: 0.5rem;
          color: ${darkMode ? '#D1D5DB' : '#374151'};
          font-size: 0.875rem;
        }
        .pp-filter-group select,
        .pp-filter-group input {
          width: 100%;
          padding: 0.75rem;
          border: 2px solid ${darkMode ? '#374151' : '#E5E7EB'};
          border-radius: 8px;
          font-size: 0.9rem;
          transition: border-color 0.25s ease, background 0.3s ease;
          background: ${darkMode ? '#374151' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
        }
        .pp-filter-group select:focus,
        .pp-filter-group input:focus {
          outline: none;
          border-color: #3b82f6;
        }
        .pp-filter-group option {
          background: ${darkMode ? '#374151' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
        }

        /* ===== PRESCRIPTION LIST ===== */
        .pp-list { display: grid; gap: 1.5rem; }

        /* ===== PRESCRIPTION CARD ===== */
        .pp-card {
          background: ${darkMode ? '#1F2937' : 'white'};
          border-radius: 12px;
          padding: 1.5rem;
          box-shadow: 0 2px 8px rgba(0,0,0,${darkMode ? '0.3' : '0.08'});
          border-left: 4px solid #3b82f6;
          transition: all 0.3s ease;
          cursor: pointer;
          animation: fadeIn 0.4s ease-out;
        }
        .pp-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 10px 24px rgba(0,0,0,${darkMode ? '0.4' : '0.13'});
        }
        .pp-card.status-cancelled { border-left-color: #EF4444; opacity: 0.82; }
        .pp-card.status-expired   { border-left-color: #F59E0B; }
        .pp-card.status-active    { border-left-color: #10B981; }

        .pp-card-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 1rem;
          padding-bottom: 1rem;
          border-bottom: 1px solid ${darkMode ? '#374151' : '#F1F5F9'};
          gap: 1rem;
        }
        .pp-card-title-row {
          display: flex; align-items: center; gap: 0.6rem;
          flex-wrap: wrap; margin-bottom: 0.35rem;
        }
        .pp-rx-number { font-size: 1.15rem; font-weight: 700; color: ${darkMode ? '#F9FAFB' : '#1E293B'}; }

        .pp-badge-new {
          display: inline-block; background: #EF4444; color: white;
          padding: 0.2rem 0.65rem; border-radius: 12px;
          font-size: 0.7rem; font-weight: 700; letter-spacing: 0.05em;
          animation: pulse 2s infinite;
        }
        .pp-card-dates { display: flex; flex-direction: column; gap: 0.2rem; }
        .pp-date-line {
          font-size: 0.8rem; color: ${darkMode ? '#9CA3AF' : '#64748B'};
          display: flex; align-items: center; gap: 0.4rem;
        }
        .pp-date-line i { color: ${darkMode ? '#6B7280' : '#94A3B8'}; font-size: 0.75rem; }

        .pp-badges { display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: flex-start; flex-shrink: 0; }
        .pp-badge {
          padding: 0.35rem 0.75rem; border-radius: 20px;
          font-size: 0.75rem; font-weight: 600;
          display: inline-flex; align-items: center; gap: 0.35rem; white-space: nowrap;
        }
        .pp-badge-med {
          background: ${darkMode ? '#312e81' : '#E0E7FF'};
          color: ${darkMode ? '#a5b4fc' : '#3730A3'};
        }

        /* Doctor block */
        .pp-doctor-block {
          display: flex; align-items: center; gap: 1rem;
          margin-bottom: 1rem; padding: 0.75rem;
          background: ${darkMode ? '#374151' : '#F8FAFC'};
          border-radius: 8px;
        }
        .pp-doctor-avatar {
          width: 46px; height: 46px; border-radius: 50%;
          background: linear-gradient(135deg, #1e40af 0%, #3730a3 100%);
          display: flex; align-items: center; justify-content: center;
          color: white; font-size: 1.1rem; font-weight: 700; flex-shrink: 0;
        }
        .pp-doctor-name     { margin: 0 0 0.2rem 0; font-size: 0.975rem; font-weight: 600; color: ${darkMode ? '#F9FAFB' : '#1E293B'}; }
        .pp-doctor-speciality { margin: 0; font-size: 0.825rem; color: ${darkMode ? '#9CA3AF' : '#64748B'}; }

        /* Diagnosis */
        .pp-diagnosis {
          margin-bottom: 1rem; padding: 0.85rem 1rem;
          background: ${darkMode ? '#2d2a1f' : '#FFFBEB'};
          border-left: 3px solid #F59E0B; border-radius: 6px;
        }
        .pp-section-label {
          font-weight: 600; color: ${darkMode ? '#F9FAFB' : '#1E293B'};
          font-size: 0.85rem; margin-bottom: 0.35rem;
          display: flex; align-items: center; gap: 0.4rem;
        }
        .pp-diagnosis-text { color: ${darkMode ? '#D1D5DB' : '#374151'}; font-size: 0.9375rem; }

        /* Medications */
        .pp-meds-section { margin-bottom: 1rem; }
        .pp-meds-list { display: grid; gap: 0.65rem; margin-top: 0.5rem; }
        .pp-med-item {
          padding: 0.85rem;
          background: ${darkMode ? '#0c2a3a' : '#F0F9FF'};
          border-left: 3px solid #0EA5E9; border-radius: 6px;
        }
        .pp-med-name   { font-weight: 600; color: ${darkMode ? '#7dd3fc' : '#0C4A6E'}; margin-bottom: 0.3rem; font-size: 0.975rem; }
        .pp-med-details {
          display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
          gap: 0.4rem; font-size: 0.85rem; color: ${darkMode ? '#9CA3AF' : '#475569'};
        }
        .pp-med-detail strong { color: ${darkMode ? '#F9FAFB' : '#1E293B'}; }
        .pp-more-meds { text-align: center; color: ${darkMode ? '#9CA3AF' : '#64748B'}; font-size: 0.85rem; font-style: italic; padding: 0.4rem; }

        /* Card actions */
        .pp-card-actions {
          display: flex; gap: 0.75rem;
          padding-top: 1rem;
          border-top: 1px solid ${darkMode ? '#374151' : '#F1F5F9'};
          flex-wrap: wrap;
        }

        /* ===== BUTTONS ===== */
        .pp-btn {
          padding: 0.625rem 1.25rem; border: none; border-radius: 8px;
          cursor: pointer; font-weight: 600; font-size: 0.875rem;
          display: inline-flex; align-items: center; gap: 0.5rem; transition: all 0.25s ease;
        }
        .pp-btn:hover   { transform: translateY(-1px); box-shadow: 0 4px 10px rgba(0,0,0,0.15); }
        .pp-btn:disabled { opacity: 0.55; cursor: not-allowed; transform: none; }
        .pp-btn-primary       { background: #1e40af; color: white; }
        .pp-btn-primary:hover  { background: #1d4ed8; }
        .pp-btn-success       { background: #10B981; color: white; }
        .pp-btn-success:hover  { background: #059669; }
        .pp-btn-outline {
          background: ${darkMode ? 'transparent' : 'white'};
          color: ${darkMode ? '#93c5fd' : '#1e40af'};
          border: 2px solid ${darkMode ? '#3b82f6' : '#1e40af'};
        }
        .pp-btn-outline:hover { background: #1e40af; color: white; border-color: #1e40af; }

        /* ===== LOADING ===== */
        .pp-loading {
          display: flex; justify-content: center; align-items: center;
          flex-direction: column; gap: 1rem; min-height: 350px;
        }
        .pp-spinner {
          border: 4px solid ${darkMode ? '#374151' : '#E5E7EB'};
          border-top: 4px solid #3b82f6;
          border-radius: 50%; width: 48px; height: 48px;
          animation: spin 0.9s linear infinite;
        }

        /* ===== EMPTY STATE ===== */
        .pp-empty {
          text-align: center; padding: 4rem 2rem;
          background: ${darkMode ? '#1F2937' : 'white'};
          border-radius: 12px;
          box-shadow: 0 2px 8px rgba(0,0,0,${darkMode ? '0.3' : '0.08'});
          animation: fadeIn 0.4s ease-out;
        }
        .pp-empty i    { font-size: 4rem; color: ${darkMode ? '#4B5563' : '#CBD5E1'}; margin-bottom: 1rem; }
        .pp-empty h3   { color: ${darkMode ? '#F9FAFB' : '#1E293B'}; margin-bottom: 0.5rem; font-size: 1.4rem; }
        .pp-empty p    { color: ${darkMode ? '#9CA3AF' : '#64748B'}; font-size: 1rem; }

        /* ===== NOTIFICATION TOAST ===== */
        .pp-notification {
          position: fixed; top: 20px; right: 20px;
          padding: 1rem 1.5rem; border-radius: 12px;
          box-shadow: 0 10px 25px rgba(0,0,0,0.18);
          z-index: 1200; display: flex; align-items: center; gap: 1rem;
          max-width: 420px; animation: slideInRight 0.4s ease-out; font-weight: 500;
        }
        .pp-notification.success { background: #D1FAE5; color: #065F46; border-left: 4px solid #10B981; }
        .pp-notification.error   { background: #FEE2E2; color: #991B1B; border-left: 4px solid #EF4444; }
        .pp-notification.info    { background: #DBEAFE; color: #1E40AF; border-left: 4px solid #3B82F6; }
        .pp-notification i { font-size: 1.4rem; }
        .pp-notification-text { flex: 1; }
        .pp-close-btn {
          background: none; border: none; cursor: pointer; color: inherit;
          padding: 4px; border-radius: 4px; transition: background 0.2s ease; line-height: 1;
        }
        .pp-close-btn:hover { background: rgba(0,0,0,0.1); }

        /* ===== MODAL VIEW ===== */
        .pp-modal-overlay {
          position: fixed; inset: 0; background: rgba(0,0,0,0.82);
          display: flex; align-items: center; justify-content: center;
          z-index: 1100; padding: 2rem; overflow: auto;
          animation: fadeIn 0.25s ease-out;
        }
        .pp-modal-inner {
          background: ${darkMode ? '#1F2937' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
          border-radius: 14px; width: 100%; max-width: 920px;
          max-height: 90vh; overflow: auto; position: relative;
          animation: slideInRight 0.35s ease-out;
        }

        /* ===== RESPONSIVE ===== */
        @media (max-width: 768px) {
          .pp-container { padding: 1rem; }
          .pp-header { padding: 1.5rem; }
          .pp-header-inner { flex-direction: column; align-items: flex-start; }
          .pp-header h1 { font-size: 1.5rem; }
          .pp-stats-grid { grid-template-columns: 1fr 1fr; }
          .pp-filters-grid { grid-template-columns: 1fr; }
          .pp-card-header { flex-direction: column; }
          .pp-badges { justify-content: flex-start; }
          .pp-med-details { grid-template-columns: 1fr; }
          .pp-card-actions { flex-direction: column; }
          .pp-card-actions .pp-btn { width: 100%; justify-content: center; }
        }
      `}</style>

      <div className="pp-container">

        {/* ===== EN-TÊTE ===== */}
        <div className="pp-header">
          <div className="pp-header-inner">
            <div>
              <h1><i className="fas fa-file-prescription"></i> Mes Ordonnances</h1>
              <p>Consultez, téléchargez et suivez vos ordonnances médicales</p>
            </div>
            <div className="pp-header-btns">
              <button
                className="pp-refresh-btn"
                onClick={() => fetchPrescriptions()}
                disabled={isLoading}
              >
                <i className={`fas fa-sync-alt ${isLoading ? 'fa-spin' : ''}`}></i>
                Actualiser
              </button>
              <button
                className="pp-dark-toggle"
                onClick={() => setDarkMode(d => !d)}
                title={darkMode ? 'Mode clair' : 'Mode sombre'}
              >
                <i className={`fas fa-${darkMode ? 'sun' : 'moon'}`}></i>
              </button>
            </div>
          </div>
        </div>

        {/* ===== STATISTIQUES ===== */}
        {!isLoading && (
          <div className="pp-stats-grid">
            <div className="pp-stat-card">
              <div className="pp-stat-icon">📋</div>
              <div className="pp-stat-label">Total</div>
              <div className="pp-stat-value">{stats.total}</div>
            </div>
            <div className="pp-stat-card">
              <div className="pp-stat-icon">✅</div>
              <div className="pp-stat-label">Actives</div>
              <div className="pp-stat-value">{stats.active}</div>
            </div>
            <div className="pp-stat-card">
              <div className="pp-stat-icon">⏰</div>
              <div className="pp-stat-label">Expirées</div>
              <div className="pp-stat-value">{stats.expired}</div>
            </div>
            <div className="pp-stat-card">
              <div className="pp-stat-icon">🆕</div>
              <div className="pp-stat-label">Cette semaine</div>
              <div className="pp-stat-value">{stats.newThisWeek}</div>
            </div>
          </div>
        )}

        {/* ===== FILTRES ===== */}
        {!isLoading && prescriptions.length > 0 && (
          <div className="pp-filters-bar">
            <div className="pp-filters-grid">
              <div className="pp-filter-group">
                <label htmlFor="pp-search">
                  <i className="fas fa-search"></i> Rechercher
                </label>
                <input
                  id="pp-search"
                  type="text"
                  placeholder="Numéro, diagnostic, médicament, médecin..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              <div className="pp-filter-group">
                <label htmlFor="pp-status">
                  <i className="fas fa-filter"></i> Statut
                </label>
                <select
                  id="pp-status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">Toutes</option>
                  <option value="active">Actives</option>
                  <option value="expired">Expirées</option>
                  <option value="cancelled">Annulées</option>
                </select>
              </div>

              <div className="pp-filter-group">
                <label htmlFor="pp-doctor">
                  <i className="fas fa-user-md"></i> Médecin
                </label>
                <select
                  id="pp-doctor"
                  value={selectedDoctor}
                  onChange={(e) => setSelectedDoctor(e.target.value)}
                >
                  <option value="all">Tous les médecins</option>
                  {doctors.map(doctor => (
                    <option key={doctor._id} value={doctor._id}>
                      Dr. {doctor.firstname} {doctor.lastname}
                      {doctor.speciality ? ` — ${doctor.speciality}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pp-filter-group">
                <label htmlFor="pp-sort">
                  <i className="fas fa-sort"></i> Trier par
                </label>
                <select
                  id="pp-sort"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                >
                  <option value="newest">Plus récentes</option>
                  <option value="oldest">Plus anciennes</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* ===== CHARGEMENT ===== */}
        {isLoading && (
          <div className="pp-loading">
            <div className="pp-spinner"></div>
            <p style={{ color: '#64748B' }}>Chargement de vos ordonnances...</p>
          </div>
        )}

        {/* ===== ÉTAT VIDE ===== */}
        {!isLoading && filteredPrescriptions.length === 0 && (
          <div className="pp-empty">
            <i className="fas fa-file-medical"></i>
            <h3>
              {searchTerm || statusFilter !== 'all'
                ? 'Aucune ordonnance trouvée'
                : 'Aucune ordonnance'}
            </h3>
            <p>
              {searchTerm || statusFilter !== 'all'
                ? 'Essayez de modifier vos critères de recherche'
                : "Vous n'avez pas encore d'ordonnance médicale"}
            </p>
          </div>
        )}

        {/* ===== LISTE DES ORDONNANCES ===== */}
        {!isLoading && filteredPrescriptions.length > 0 && (
          <div className="pp-list">
            {filteredPrescriptions.map((prescription) => {
              const statusCfg = getStatusConfig(prescription);
              const cardClass = `pp-card status-${
                prescription.status === 'cancelled' ? 'cancelled' :
                (prescription.expiresAt && new Date(prescription.expiresAt) < new Date()) ? 'expired' :
                'active'
              }`;
              const prescNew = isNew(prescription.createdAt);

              return (
                <div
                  key={prescription._id}
                  className={cardClass}
                  onClick={() => prescription.status !== 'cancelled' && handleViewPrescription(prescription)}
                  style={{ cursor: prescription.status === 'cancelled' ? 'default' : 'pointer' }}
                >
                  {/* ── Header ── */}
                  <div className="pp-card-header">
                    <div>
                      <div className="pp-card-title-row">
                        <span className="pp-rx-number">
                          <i className="fas fa-hashtag" style={{ fontSize: '0.85em', color: '#94A3B8' }}></i>{' '}
                          {prescription.prescriptionNumber || 'Sans numéro'}
                        </span>
                        {prescNew && (
                          <span className="pp-badge-new">NOUVEAU</span>
                        )}
                      </div>
                      <div className="pp-card-dates">
                        <span className="pp-date-line">
                          <i className="fas fa-calendar-alt"></i>
                          {formatDate(prescription.issuedAt || prescription.createdAt)}
                        </span>
                        {prescription.expiresAt && (
                          <span className="pp-date-line">
                            <i className="fas fa-clock"></i>
                            Valide jusqu'au {formatDate(prescription.expiresAt)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="pp-badges">
                      {/* Badge statut */}
                      <span
                        className="pp-badge"
                        style={{ background: statusCfg.bg, color: statusCfg.color }}
                      >
                        <i className={`fas ${statusCfg.icon}`}></i>
                        {statusCfg.text}
                      </span>

                      {/* Badge médicaments */}
                      {prescription.medications?.length > 0 && (
                        <span className="pp-badge pp-badge-med">
                          <i className="fas fa-pills"></i>
                          {prescription.medications.length}{' '}
                          {prescription.medications.length > 1 ? 'médicaments' : 'médicament'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* ── Body ── */}
                  <div>
                    {/* Médecin */}
                    {prescription.doctor && (
                      <div className="pp-doctor-block">
                        <div className="pp-doctor-avatar">
                          {prescription.doctor.firstname?.[0]}
                          {prescription.doctor.lastname?.[0]}
                        </div>
                        <div>
                          <p className="pp-doctor-name">
                            Dr. {prescription.doctor.firstname} {prescription.doctor.lastname}
                          </p>
                          <p className="pp-doctor-speciality">
                            {prescription.doctor.speciality || 'Médecin généraliste'}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Diagnostic */}
                    {prescription.diagnosis && (
                      <div className="pp-diagnosis">
                        <div className="pp-section-label">
                          <i className="fas fa-stethoscope"></i> Diagnostic
                        </div>
                        <div className="pp-diagnosis-text">{prescription.diagnosis}</div>
                      </div>
                    )}

                    {/* Médicaments */}
                    {prescription.medications?.length > 0 && (
                      <div className="pp-meds-section">
                        <div className="pp-section-label">
                          <i className="fas fa-pills"></i>
                          Traitement prescrit ({prescription.medications.length})
                        </div>
                        <div className="pp-meds-list">
                          {prescription.medications.slice(0, 2).map((med, idx) => (
                            <div key={idx} className="pp-med-item">
                              <div className="pp-med-name">{med.name}</div>
                              <div className="pp-med-details">
                                <div className="pp-med-detail"><strong>Dosage :</strong> {med.dosage}</div>
                                <div className="pp-med-detail"><strong>Fréquence :</strong> {med.frequency}</div>
                                <div className="pp-med-detail"><strong>Durée :</strong> {med.duration}</div>
                              </div>
                            </div>
                          ))}
                          {prescription.medications.length > 2 && (
                            <div className="pp-more-meds">
                              + {prescription.medications.length - 2} autre{prescription.medications.length - 2 > 1 ? 's' : ''} médicament{prescription.medications.length - 2 > 1 ? 's' : ''}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* ── Actions ── */}
                  <div
                    className="pp-card-actions"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {prescription.status === 'cancelled' ? (
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        padding: '0.5rem 1rem',
                        background: '#FEE2E2',
                        color: '#991B1B',
                        borderRadius: '8px',
                        fontSize: '0.85rem',
                        fontWeight: '600'
                      }}>
                        <i className="fas fa-ban"></i>
                        Cette ordonnance a été annulée par votre médecin
                      </span>
                    ) : (
                      <button
                        className="pp-btn pp-btn-primary"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleViewPrescription(prescription);
                        }}
                      >
                        <i className="fas fa-eye"></i>
                        Voir l'ordonnance
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ===== MODALE PRESCRIPTION VIEW ===== */}
      {showPrescriptionView && selectedPrescription && (
        <div
          className="pp-modal-overlay"
          onClick={handleClosePrescriptionView}
        >
          <div
            className="pp-modal-inner"
            onClick={(e) => e.stopPropagation()}
          >
            <PrescriptionView
              prescription={selectedPrescription}
              onClose={handleClosePrescriptionView}
              onPrint={() => window.print()}
              onDownloadPDF={() => {}}
            />
          </div>
        </div>
      )}

      {/* ===== NOTIFICATION TOAST ===== */}
      {message.text && (
        <div className={`pp-notification ${message.type || 'info'}`}>
          <i className={`fas ${
            message.type === 'success' ? 'fa-check-circle' :
            message.type === 'error'   ? 'fa-exclamation-circle' :
            'fa-info-circle'
          }`}></i>
          <span className="pp-notification-text">{message.text}</span>
          <button
            className="pp-close-btn"
            onClick={() => setMessage({ text: '', type: '' })}
            title="Fermer"
          >
            <i className="fas fa-times"></i>
          </button>
        </div>
      )}
    </>
  );
};

export default PatientPrescriptions;