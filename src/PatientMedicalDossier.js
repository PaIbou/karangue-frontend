// PatientMedicalDossier.js - Version avec thème sombre/clair
// ✅ Thème sombre/clair synchronisé avec PatientDocuments
// ✅ Design responsive - s'adapte à tous les écrans (mobile, tablette, desktop)
// ✅ Récupère toutes les données réelles depuis /api/patients/:id/*

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_BASE_URL } from './config';

const api = axios.create({
  baseURL: `${API_BASE_URL}`,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const fmt = (d) => d ? new Date(d).toLocaleDateString('fr-FR') : '—';

const calculateAge = (birthDate) => {
  if (!birthDate) return null;
  const today = new Date();
  const birth = new Date(birthDate);
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age;
};

const SEVERITY_COLORS = {
  légère:      { bg: '#FEF9C3', text: '#92400E', border: '#FDE68A' },
  modérée:     { bg: '#FEF3C7', text: '#B45309', border: '#FCD34D' },
  sévère:      { bg: '#FEE2E2', text: '#DC2626', border: '#FCA5A5' },
  anaphylaxie: { bg: '#7F1D1D', text: '#FFFFFF', border: '#991B1B' },
};

// Version sombre des couleurs de sévérité
const SEVERITY_COLORS_DARK = {
  légère:      { bg: '#92400E', text: '#FEF9C3', border: '#B45309' },
  modérée:     { bg: '#B45309', text: '#FEF3C7', border: '#D97706' },
  sévère:      { bg: '#991B1B', text: '#FEE2E2', border: '#B91C1C' },
  anaphylaxie: { bg: '#450A0A', text: '#FECACA', border: '#7F1D1D' },
};

const ALLERGY_ICONS = {
  médicament: '💊', aliment: '🍎', environnement: '🌿',
  insecte: '🐝', latex: '🧤', autre: '⚠️',
};

const HISTORY_ICONS = {
  chirurgie: '🔪', hospitalisation: '🏥', maladie: '🤒', accident: '🚑',
};

/* ── Composants UI responsifs avec support du thème sombre ───── */

const Card = ({ icon, title, badge, children, accent = '#3B82F6', darkMode = false }) => (
  <div style={{ 
    background: darkMode ? '#1F2937' : '#fff',
    borderRadius: 12, 
    border: darkMode ? '1px solid #374151' : '1px solid #E5E7EB',
    overflow: 'hidden', 
    boxShadow: darkMode ? '0 1px 4px rgba(0,0,0,.3)' : '0 1px 4px rgba(0,0,0,.06)',
    width: '100%'
  }}>
    <div style={{ 
      display: 'flex', 
      alignItems: 'center', 
      justifyContent: 'space-between',
      padding: '0.85rem 1.3rem', 
      borderBottom: darkMode ? '1px solid #374151' : '1px solid #F3F4F6', 
      background: darkMode ? '#111827' : '#FAFAFA',
      flexWrap: 'wrap',
      gap: '0.5rem'
    }}>
      <span style={{ 
        display: 'flex', 
        alignItems: 'center', 
        gap: '0.5rem',
        fontWeight: 700, 
        color: darkMode ? '#F9FAFB' : '#1E293B', 
        fontSize: '0.92rem' 
      }}>
        <span style={{ color: accent }}>{icon}</span>{title}
      </span>
      {badge !== undefined && (
        <span style={{ 
          background: darkMode ? `${accent}30` : `${accent}18`, 
          color: darkMode ? accent : accent, 
          borderRadius: 20,
          padding: '0.2rem 0.65rem', 
          fontSize: '0.75rem', 
          fontWeight: 600,
          whiteSpace: 'nowrap'
        }}>
          {badge}
        </span>
      )}
    </div>
    <div style={{ padding: '1.1rem 1.3rem' }}>{children}</div>
  </div>
);

const Empty = ({ msg, darkMode = false }) => (
  <p style={{ 
    color: darkMode ? '#6B7280' : '#9CA3AF', 
    fontStyle: 'italic', 
    margin: 0, 
    fontSize: '0.85rem' 
  }}>
    {msg}
  </p>
);

const Row = ({ label, value, darkMode = false }) => (
  <div style={{ 
    display: 'flex', 
    flexDirection: 'row',
    justifyContent: 'space-between', 
    padding: '0.4rem 0',
    borderBottom: darkMode ? '1px dashed #374151' : '1px dashed #F3F4F6',
    flexWrap: 'wrap',
    gap: '0.25rem'
  }}>
    <span style={{ 
      color: darkMode ? '#9CA3AF' : '#6B7280', 
      fontSize: '0.8rem', 
      minWidth: 130 
    }}>
      {label}
    </span>
    <span style={{ 
      color: darkMode ? '#F9FAFB' : '#1F2937', 
      fontWeight: 500, 
      fontSize: '0.85rem', 
      textAlign: 'right',
      wordBreak: 'break-word'
    }}>
      {value || <span style={{ color: darkMode ? '#6B7280' : '#9CA3AF', fontStyle: 'italic' }}>—</span>}
    </span>
  </div>
);

const Tag = ({ label, color = '#6B7280', darkMode = false }) => (
  <span style={{ 
    display: 'inline-block', 
    background: darkMode ? `${color}30` : `${color}18`, 
    color: darkMode ? color : color,
    border: darkMode ? `1px solid ${color}40` : `1px solid ${color}33`, 
    borderRadius: 20,
    padding: '0.2rem 0.65rem', 
    fontSize: '0.75rem', 
    fontWeight: 600,
    whiteSpace: 'nowrap'
  }}>
    {label}
  </span>
);

/* ── Composant principal responsive avec thème sombre ───────── */

const PatientMedicalDossier = ({ user }) => {
  // ===== ÉTATS DU THÈME SOMBRE =====
  const [darkMode, setDarkMode] = useState(false);

  // ===== DÉTECTION MODE SOMBRE =====
  useEffect(() => {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    setDarkMode(prefersDark);
  }, []);

  const [patientId,      setPatientId]      = useState(null);
  const [loading,        setLoading]        = useState(true);
  const [error,          setError]          = useState(null);
  const [activeSection,  setActiveSection]  = useState('overview');

  const [allergies,      setAllergies]      = useState([]);
  const [vaccinations,   setVaccinations]   = useState([]);
  const [treatments,     setTreatments]     = useState([]);
  const [vitalSigns,     setVitalSigns]     = useState([]);
  const [medicalHistory, setMedicalHistory] = useState([]);

  // ===== STYLES DYNAMIQUES POUR LE THÈME SOMBRE =====
  const styles = {
    container: {
      background: darkMode ? '#111827' : '#F9FAFB',
      color: darkMode ? '#F9FAFB' : '#111827',
      minHeight: '100vh',
      padding: '2rem',
      transition: 'all 0.3s ease'
    },
    header: {
      background: darkMode 
        ? 'linear-gradient(135deg,#1E293B 0%,#0F172A 100%)'
        : 'linear-gradient(135deg,#1D4ED8 0%,#3B82F6 100%)',
      borderRadius: 14, 
      padding: '1.5rem',
      display: 'flex', 
      alignItems: 'center', 
      gap: '1.5rem',
      marginBottom: '1.5rem', 
      color: '#fff',
      boxShadow: darkMode 
        ? '0 8px 24px rgba(0,0,0,.5)'
        : '0 8px 24px rgba(59,130,246,.35)',
      flexWrap: 'wrap',
    },
    headerInitials: {
      width: 72, 
      height: 72, 
      borderRadius: '50%',
      background: 'rgba(255,255,255,.2)', 
      display: 'flex',
      alignItems: 'center', 
      justifyContent: 'center',
      fontSize: '1.8rem', 
      fontWeight: 700,
      border: '2px solid rgba(255,255,255,.4)', 
      flexShrink: 0 
    },
    tab: (isActive) => ({
      flexShrink: 0, 
      padding: '0.55rem 1rem', 
      borderRadius: 8,
      border: isActive 
        ? darkMode ? '2px solid #60A5FA' : '2px solid #3B82F6'
        : darkMode ? '2px solid #374151' : '2px solid #E5E7EB',
      background: isActive 
        ? darkMode ? '#1E3A8A20' : '#EBF4FF'
        : darkMode ? '#1F2937' : '#fff',
      color: isActive 
        ? darkMode ? '#60A5FA' : '#1D4ED8'
        : darkMode ? '#9CA3AF' : '#6B7280',
      fontWeight: isActive ? 700 : 500,
      cursor: 'pointer', 
      fontSize: '0.8rem', 
      transition: 'all .2s',
      whiteSpace: 'nowrap'
    }),
    loadingContainer: {
      textAlign: 'center', 
      padding: '4rem 1rem', 
      color: darkMode ? '#9CA3AF' : '#6B7280'
    },
    errorContainer: {
      background: darkMode ? '#450A0A' : '#FEF2F2', 
      border: darkMode ? '1px solid #7F1D1D' : '1px solid #FECACA',
      borderRadius: 10, 
      padding: '1.5rem', 
      color: darkMode ? '#FCA5A5' : '#DC2626', 
      textAlign: 'center',
      margin: '1rem'
    }
  };

  /* 1. Résolution du patientId */
  useEffect(() => {
    api.get('/auth/me')
      .then(res => {
        const u = res.data.user;
        setPatientId(u.patientId || u.patient || u._id);
      })
      .catch(() => {
        setError('Impossible de récupérer votre profil.');
        setLoading(false);
      });
  }, []);

  /* 2. Chargement parallèle de toutes les données */
  useEffect(() => {
    if (!patientId) return;
    const safe = p => p.catch(() => null);

    Promise.all([
      safe(api.get(`/patients/${patientId}/allergies`)),
      safe(api.get(`/patients/${patientId}/vaccinations`)),
      safe(api.get(`/patients/${patientId}/treatments`)),
      safe(api.get(`/patients/${patientId}/vital-signs`)),
      safe(api.get(`/patients/${patientId}`)),
    ]).then(([aRes, vRes, tRes, vsRes, pRes]) => {
      // Allergies
      setAllergies(
        aRes?.data?.data?.allergies ||
        aRes?.data?.allergies || []
      );
      // Vaccinations
      setVaccinations(
        vRes?.data?.patient?.vaccinations ||
        vRes?.data?.vaccinations || []
      );
      // Traitements
      setTreatments(
        tRes?.data?.patient?.currentTreatments ||
        tRes?.data?.currentTreatments || []
      );
      // Signes vitaux
      setVitalSigns(
        vsRes?.data?.patient?.vitalSigns ||
        (Array.isArray(vsRes?.data) ? vsRes.data : [])
      );
      // Historique médical
      setMedicalHistory(pRes?.data?.medicalHistory || []);

      setLoading(false);
    });
  }, [patientId]);

  const latestVS = vitalSigns.length > 0
    ? vitalSigns.reduce((a,b) => new Date(a.date) > new Date(b.date) ? a : b)
    : null;
  const activeTreatments = treatments.filter(t => t.active !== false);
  const hasSevereAllergy = allergies.some(
    a => a.severity === 'sévère' || a.severity === 'anaphylaxie'
  );

  const SECTIONS = [
    { id:'overview',     label:"Vue d'ensemble",                       icon:'🏥' },
    { id:'allergies',    label:`Allergies (${allergies.length})`,      icon:'⚠️' },
    { id:'treatments',   label:`Traitements (${activeTreatments.length})`, icon:'💊' },
    { id:'vaccinations', label:`Vaccinations (${vaccinations.length})`,icon:'💉' },
    { id:'vitals',       label:'Signes vitaux',                        icon:'❤️' },
    { id:'history',      label:`Historique (${medicalHistory.length})`,icon:'📋' },
  ];

  /* ── Loading / Error ── */
  if (loading) return (
    <div style={styles.loadingContainer}>
      <div style={{ 
        width: 40, 
        height: 40, 
        border: darkMode ? '3px solid #60A5FA' : '3px solid #3B82F6',
        borderTopColor: 'transparent', 
        borderRadius: '50%',
        animation: 'spin .8s linear infinite', 
        margin: '0 auto 1rem' 
      }} />
      Chargement du dossier médical…
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );

  if (error) return (
    <div style={styles.errorContainer}>
      ⚠️ <p style={{ margin:'0.5rem 0 0' }}>{error}</p>
    </div>
  );

  /* ── Rendu responsive avec thème sombre ── */
  return (
    <div style={styles.container}>
      {/* Styles responsifs globaux */}
      <style>{`
        @media (max-width: 640px) {
          .responsive-grid {
            grid-template-columns: 1fr !important;
          }
          .responsive-header {
            flex-direction: column !important;
            align-items: flex-start !important;
            text-align: center !important;
          }
          .responsive-header-right {
            align-items: center !important;
            width: 100% !important;
          }
          .responsive-table {
            display: block;
            overflow-x: auto;
            white-space: nowrap;
          }
          .responsive-badge {
            width: 100%;
            text-align: center;
          }
        }
      `}</style>

      {/* Bouton de basculement du thème */}
      <div style={{ 
        position: 'fixed', 
        top: '1rem', 
        right: '1rem', 
        zIndex: 1000 
      }}>
        <button
          onClick={() => setDarkMode(!darkMode)}
          style={{
            padding: '0.75rem 1.5rem',
            borderRadius: '8px',
            border: darkMode ? '2px solid #374151' : '2px solid #E5E7EB',
            background: darkMode ? '#1F2937' : 'white',
            color: darkMode ? '#F9FAFB' : '#111827',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.9rem',
            transition: 'all 0.3s ease',
            boxShadow: darkMode ? '0 4px 12px rgba(0,0,0,0.3)' : '0 4px 12px rgba(0,0,0,0.1)'
          }}
          title={darkMode ? 'Mode clair' : 'Mode sombre'}
        >
          <i className={`fas fa-${darkMode ? 'sun' : 'moon'}`}></i>
          {darkMode ? 'Mode clair' : 'Mode sombre'}
        </button>
      </div>

      {/* En-tête responsive */}
      <div style={styles.header} className="responsive-header">
        <div style={styles.headerInitials}>
          {user?.firstname?.[0]}{user?.lastname?.[0]}
        </div>
        <div style={{ flex:1, minWidth:200 }}>
          <h2 style={{ 
            margin:0, 
            fontSize:'clamp(1.2rem, 4vw, 1.4rem)', 
            fontWeight:700 
          }}>
            {user?.firstname} {user?.lastname}
          </h2>
          <p style={{ 
            margin:'0.3rem 0 0', 
            opacity:.85, 
            fontSize:'clamp(0.8rem, 3vw, 0.9rem)',
            wordBreak:'break-word'
          }}>
            {user?.dateOfBirth && `${calculateAge(user.dateOfBirth)} ans · `}
            {user?.email}
          </p>
        </div>
        <div style={{ 
          display:'flex', 
          flexDirection:'column', 
          gap:'0.4rem', 
          alignItems:{ sm:'flex-end', xs:'center' },
          width:{ xs:'100%', sm:'auto' }
        }}
        className="responsive-header-right"
        >
          {hasSevereAllergy && (
            <span style={{ 
              background: '#EF4444', 
              color: '#fff', 
              borderRadius: 20,
              padding: '0.3rem 0.9rem', 
              fontSize: '0.75rem', 
              fontWeight: 700,
              whiteSpace: 'nowrap'
            }}
            className="responsive-badge"
            >
              🚨 ALLERGIE SÉVÈRE
            </span>
          )}
          <span style={{ 
            background: 'rgba(255,255,255,.2)', 
            borderRadius: 20,
            padding: '0.3rem 0.9rem', 
            fontSize: '0.75rem', 
            fontWeight: 600,
            whiteSpace: 'nowrap'
          }}
          className="responsive-badge"
          >
            Dossier actif
          </span>
        </div>
      </div>

      {/* Onglets de section responsifs - scroll horizontal sur mobile */}
      <div style={{ 
        display: 'flex', 
        gap: '0.5rem', 
        marginBottom: '1.5rem',
        overflowX: 'auto', 
        paddingBottom: '0.5rem',
        WebkitOverflowScrolling: 'touch',
        scrollbarWidth: 'thin'
      }}>
        {SECTIONS.map(s => (
          <button 
            key={s.id} 
            onClick={() => setActiveSection(s.id)} 
            style={styles.tab(activeSection === s.id)}
          >
            {s.icon} {s.label}
          </button>
        ))}
      </div>

      {/* ═══ VUE D'ENSEMBLE RESPONSIVE ═══ */}
      {activeSection === 'overview' && (
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', 
          gap: '1.2rem' 
        }}
        className="responsive-grid"
        >
          <Card icon="🪪" title="Informations générales" accent="#3B82F6" darkMode={darkMode}>
            <Row label="Date de naissance" darkMode={darkMode}
              value={user?.dateOfBirth
                ? `${fmt(user.dateOfBirth)} (${calculateAge(user.dateOfBirth)} ans)` : null} />
            <Row label="Groupe sanguin" darkMode={darkMode}
              value={user?.bloodType
                ? <span style={{ color:'#DC2626', fontWeight:700 }}>{user.bloodType}</span>
                : null} />
            <Row label="Téléphone" darkMode={darkMode} value={user?.phone} />
            <Row label="Adresse"   darkMode={darkMode} value={user?.address} />
          </Card>

          <Card icon="❤️" title="Dernières constantes"
            badge={latestVS ? fmt(latestVS.date) : 'Aucune mesure'} accent="#EF4444" darkMode={darkMode}>
            {latestVS ? <>
              {latestVS.bloodPressure?.systolic &&
                <Row label="Tension artérielle" darkMode={darkMode}
                  value={`${latestVS.bloodPressure.systolic}/${latestVS.bloodPressure.diastolic} mmHg`} />}
              {latestVS.heartRate       && <Row label="Fréquence cardiaque" darkMode={darkMode} value={`${latestVS.heartRate} bpm`} />}
              {latestVS.temperature     && <Row label="Température"         darkMode={darkMode} value={`${latestVS.temperature} °C`} />}
              {latestVS.weight          && <Row label="Poids"               darkMode={darkMode} value={`${latestVS.weight} kg`} />}
              {latestVS.height          && <Row label="Taille"              darkMode={darkMode} value={`${latestVS.height} cm`} />}
              {latestVS.bmi             && <Row label="IMC"                 darkMode={darkMode} value={latestVS.bmi.toFixed(1)} />}
              {latestVS.oxygenSaturation&& <Row label="SpO₂"               darkMode={darkMode} value={`${latestVS.oxygenSaturation} %`} />}
              {latestVS.bloodSugar      && <Row label="Glycémie"            darkMode={darkMode} value={`${latestVS.bloodSugar} g/L`} />}
            </> : <Empty msg="Aucun signe vital enregistré" darkMode={darkMode} />}
          </Card>

          <Card icon="⚠️" title="Allergies" badge={allergies.length} accent="#F59E0B" darkMode={darkMode}>
            {allergies.length === 0
              ? <Empty msg="Aucune allergie connue" darkMode={darkMode} />
              : <div style={{ display:'flex', flexWrap:'wrap', gap:'0.5rem' }}>
                  {allergies.map((a,i) => {
                    const colors = darkMode ? SEVERITY_COLORS_DARK : SEVERITY_COLORS;
                    const c = colors[a.severity] || colors.modérée;
                    return (
                      <span key={a._id||i} style={{
                        background: c.bg, 
                        color: c.text, 
                        border: `1px solid ${c.border}`,
                        borderRadius: 20, 
                        padding: '0.28rem 0.75rem',
                        fontSize: '0.78rem', 
                        fontWeight: 600,
                        whiteSpace: 'nowrap'
                      }}>
                        {ALLERGY_ICONS[a.type]||'⚠️'} {a.name}
                      </span>
                    );
                  })}
                </div>}
          </Card>

          <Card icon="💊" title="Traitements actifs"
            badge={activeTreatments.length} accent="#8B5CF6" darkMode={darkMode}>
            {activeTreatments.length === 0
              ? <Empty msg="Aucun traitement en cours" darkMode={darkMode} />
              : activeTreatments.slice(0,4).map((t,i) => (
                <div key={t._id||i} style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between',
                  padding: '0.38rem 0', 
                  borderBottom: darkMode ? '1px dashed #374151' : '1px dashed #F3F4F6',
                  flexWrap: 'wrap',
                  gap: '0.25rem'
                }}>
                  <span style={{ 
                    fontWeight: 600, 
                    color: darkMode ? '#F9FAFB' : '#1F2937', 
                    fontSize: '0.85rem' 
                  }}>
                    {t.medicationName}
                  </span>
                  <span style={{ 
                    color: darkMode ? '#9CA3AF' : '#6B7280', 
                    fontSize: '0.78rem' 
                  }}>
                    {t.dosage} · {t.frequency}
                  </span>
                </div>
              ))}
          </Card>

          <div style={{ gridColumn:'1/-1' }}>
            <Card icon="📋" title="Antécédents médicaux"
              badge={medicalHistory.length} accent="#0EA5E9" darkMode={darkMode}>
              {medicalHistory.length === 0
                ? <Empty msg="Aucun antécédent médical enregistré" darkMode={darkMode} />
                : <div style={{ display:'flex', flexDirection:'column', gap:'0.6rem' }}>
                    {medicalHistory.slice(0,5).map((h,i) => (
                      <div key={h._id||i} style={{
                        display: 'flex', 
                        flexDirection:{ xs:'column', sm:'row' },
                        alignItems:{ xs:'flex-start', sm:'center' }, 
                        gap: '1rem',
                        background: darkMode ? '#1F2937' : '#F9FAFB', 
                        borderRadius: 8,
                        padding: '0.65rem 1rem', 
                        border: darkMode ? '1px solid #374151' : '1px solid #E5E7EB'
                      }}>
                        <span style={{ fontSize:'1.1rem' }}>
                          {HISTORY_ICONS[h.type] || '📌'}
                        </span>
                        <div style={{ flex:1 }}>
                          <p style={{ 
                            margin:0, 
                            fontWeight:600, 
                            color: darkMode ? '#F9FAFB' : '#1F2937', 
                            fontSize:'0.85rem' 
                          }}>
                            {h.title}
                          </p>
                          {h.description && (
                            <p style={{ 
                              margin:'0.15rem 0 0', 
                              color: darkMode ? '#9CA3AF' : '#6B7280', 
                              fontSize:'0.78rem' 
                            }}>
                              {h.description}
                            </p>
                          )}
                        </div>
                        <span style={{ 
                          color: darkMode ? '#6B7280' : '#9CA3AF', 
                          fontSize:'0.75rem', 
                          flexShrink:0 
                        }}>
                          {fmt(h.date)}
                        </span>
                      </div>
                    ))}
                  </div>}
            </Card>
          </div>
        </div>
      )}

      {/* ═══ ALLERGIES RESPONSIVE ═══ */}
      {activeSection === 'allergies' && (
        <Card icon="⚠️" title="Allergies" badge={allergies.length} accent="#F59E0B" darkMode={darkMode}>
          {allergies.length === 0
            ? <Empty msg="Aucune allergie enregistrée" darkMode={darkMode} />
            : <div style={{ display:'flex', flexDirection:'column', gap:'1rem' }}>
                {allergies.map((a,i) => {
                  const colors = darkMode ? SEVERITY_COLORS_DARK : SEVERITY_COLORS;
                  const c = colors[a.severity] || colors.modérée;
                  return (
                    <div key={a._id||i} style={{
                      background: c.bg, 
                      border: `1px solid ${c.border}`, 
                      borderRadius: 10, 
                      padding: '1rem',
                    }}>
                      <div style={{ 
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        alignItems: 'center', 
                        marginBottom: '0.6rem',
                        flexWrap: 'wrap',
                        gap: '0.5rem'
                      }}>
                        <span style={{ 
                          fontWeight: 700, 
                          color: c.text, 
                          fontSize: '0.95rem' 
                        }}>
                          {ALLERGY_ICONS[a.type]||'⚠️'} {a.name}
                        </span>
                        <span style={{ 
                          background: c.text, 
                          color: c.bg, 
                          borderRadius: 20,
                          padding: '0.18rem 0.65rem', 
                          fontSize: '0.72rem', 
                          fontWeight: 700,
                          whiteSpace: 'nowrap'
                        }}>
                          {a.severity?.toUpperCase()}
                        </span>
                      </div>
                      <div style={{ 
                        display: 'grid', 
                        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', 
                        gap: '0.3rem' 
                      }}>
                        <Row label="Type" darkMode={darkMode} value={a.type} />
                        <Row label="Diagnostiquée le" darkMode={darkMode} value={fmt(a.diagnosedDate)} />
                        {a.symptoms     && <Row label="Symptômes"      darkMode={darkMode} value={a.symptoms} />}
                        {a.reactionTime && <Row label="Temps de réaction" darkMode={darkMode} value={a.reactionTime} />}
                        {a.notes && (
                          <div style={{ gridColumn:'1/-1' }}>
                            <Row label="Notes" darkMode={darkMode} value={a.notes} />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>}
        </Card>
      )}

      {/* ═══ TRAITEMENTS RESPONSIVE ═══ */}
      {activeSection === 'treatments' && (
        <div style={{ display:'flex', flexDirection:'column', gap:'1rem' }}>
          {treatments.length === 0
            ? <Card icon="💊" title="Traitements" accent="#8B5CF6" darkMode={darkMode}>
                <Empty msg="Aucun traitement enregistré" darkMode={darkMode} />
              </Card>
            : treatments.map((t,i) => (
              <Card key={t._id||i}
                icon={t.active !== false ? '💊' : '⛔'}
                title={t.medicationName}
                badge={t.active !== false ? 'En cours' : 'Arrêté'}
                accent={t.active !== false ? '#8B5CF6' : '#9CA3AF'}
                darkMode={darkMode}>
                <div style={{ 
                  display: 'grid', 
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', 
                  gap: '0.3rem' 
                }}>
                  {t.genericName  && <Row label="Nom générique" darkMode={darkMode} value={t.genericName} />}
                  <Row label="Posologie"   darkMode={darkMode} value={t.dosage} />
                  <Row label="Fréquence"   darkMode={darkMode} value={t.frequency} />
                  <Row label="Voie"        darkMode={darkMode} value={t.route} />
                  <Row label="Début"       darkMode={darkMode} value={fmt(t.startDate)} />
                  <Row label="Fin prévue"  darkMode={darkMode} value={t.endDate ? fmt(t.endDate) : 'Indéterminée'} />
                  {t.reason       && <Row label="Indication"   darkMode={darkMode} value={t.reason} />}
                  {t.instructions && <div style={{ gridColumn:'1/-1' }}><Row label="Instructions"    darkMode={darkMode} value={t.instructions} /></div>}
                  {t.sideEffects  && <div style={{ gridColumn:'1/-1' }}><Row label="Effets secondaires" darkMode={darkMode} value={t.sideEffects} /></div>}
                </div>
              </Card>
            ))}
        </div>
      )}

      {/* ═══ VACCINATIONS RESPONSIVE ═══ */}
      {activeSection === 'vaccinations' && (
        <Card icon="💉" title="Carnet de vaccination" badge={vaccinations.length} accent="#10B981" darkMode={darkMode}>
          {vaccinations.length === 0
            ? <Empty msg="Aucune vaccination enregistrée" darkMode={darkMode} />
            : <div style={{ display:'flex', flexDirection:'column', gap:'0.8rem' }}>
                {vaccinations.map((v,i) => {
                  const overdue = v.nextDueDate && new Date(v.nextDueDate) < new Date();
                  return (
                    <div key={v._id||i} style={{
                      background: darkMode 
                        ? (overdue ? '#450A0A' : '#064E3B')
                        : (overdue ? '#FEF2F2' : '#F0FDF4'),
                      border: darkMode 
                        ? `1px solid ${overdue ? '#7F1D1D' : '#065F46'}`
                        : `1px solid ${overdue ? '#FCA5A5' : '#BBF7D0'}`,
                      borderRadius: 10, 
                      padding: '1rem',
                      display: 'flex', 
                      gap: '1rem', 
                      alignItems: 'flex-start',
                      flexDirection:{ xs:'column', sm:'row' }
                    }}>
                      <span style={{ fontSize:'1.4rem' }}>💉</span>
                      <div style={{ flex:1, width:'100%' }}>
                        <div style={{ 
                          display: 'flex', 
                          justifyContent: 'space-between', 
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: '0.5rem',
                          marginBottom: '0.5rem'
                        }}>
                          <span style={{ 
                            fontWeight: 700, 
                            color: darkMode ? '#F9FAFB' : '#1F2937', 
                            fontSize: '0.92rem' 
                          }}>
                            {v.vaccineName}
                          </span>
                          {overdue && (
                            <span style={{ 
                              background: '#EF4444', 
                              color: '#fff', 
                              borderRadius: 20,
                              padding: '0.18rem 0.6rem', 
                              fontSize: '0.7rem', 
                              fontWeight: 700,
                              whiteSpace: 'nowrap'
                            }}>
                              ⚠️ RAPPEL EN RETARD
                            </span>
                          )}
                        </div>
                        <div style={{ 
                          display: 'grid', 
                          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', 
                          gap: '0.2rem' 
                        }}>
                          <Row label="Date" darkMode={darkMode} value={fmt(v.date)} />
                          {v.nextDueDate && (
                            <Row label="Prochain rappel" darkMode={darkMode}
                              value={<span style={{ color: overdue ? '#DC2626' : '#059669', fontWeight:600 }}>
                                {fmt(v.nextDueDate)}
                              </span>} />
                          )}
                          {v.brand       && <Row label="Marque"         darkMode={darkMode} value={v.brand} />}
                          {v.lotNumber   && <Row label="N° lot"          darkMode={darkMode} value={v.lotNumber} />}
                          {v.doseNumber  && v.totalDoses && (
                            <Row label="Dose" darkMode={darkMode} value={`${v.doseNumber} / ${v.totalDoses}`} />
                          )}
                          {v.location    && <Row label="Lieu"            darkMode={darkMode} value={v.location} />}
                          {v.reaction && v.reaction !== 'Aucune' &&
                            <Row label="Réaction" darkMode={darkMode} value={v.reaction} />}
                          {v.administeredByName &&
                            <Row label="Administré par" darkMode={darkMode} value={v.administeredByName} />}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>}
        </Card>
      )}

      {/* ═══ SIGNES VITAUX RESPONSIVE ═══ */}
      {activeSection === 'vitals' && (
        <Card icon="❤️" title="Historique des constantes vitales"
          badge={vitalSigns.length} accent="#EF4444" darkMode={darkMode}>
          {vitalSigns.length === 0
            ? <Empty msg="Aucune mesure enregistrée" darkMode={darkMode} />
            : <div className="responsive-table" style={{ overflowX:'auto' }}>
                <table style={{ 
                  width: '100%', 
                  borderCollapse: 'collapse', 
                  fontSize: '0.8rem',
                  minWidth: '600px'
                }}>
                  <thead>
                    <tr style={{ background: darkMode ? '#1F2937' : '#F9FAFB' }}>
                      {['Date','TA (mmHg)','FC (bpm)','Temp (°C)','SpO₂ (%)','Poids (kg)','Taille (cm)','IMC','Glycémie (g/L)']
                        .map(h => (
                        <th key={h} style={{ 
                          padding: '0.55rem 0.75rem', 
                          textAlign: 'left',
                          color: darkMode ? '#9CA3AF' : '#6B7280', 
                          fontWeight: 600, 
                          whiteSpace: 'nowrap',
                          borderBottom: darkMode ? '2px solid #374151' : '2px solid #E5E7EB' 
                        }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {vitalSigns.map((vs,i) => (
                      <tr key={vs._id||i} style={{
                        background: i%2===0 
                          ? (darkMode ? '#1F2937' : '#fff')
                          : (darkMode ? '#111827' : '#FAFAFA'),
                        borderBottom: darkMode ? '1px solid #374151' : '1px solid #F3F4F6',
                      }}>
                        <td style={{ 
                          padding: '0.55rem 0.75rem', 
                          fontWeight: 600, 
                          color: darkMode ? '#F9FAFB' : '#374151', 
                          whiteSpace: 'nowrap' 
                        }}>
                          {fmt(vs.date)}
                        </td>
                        <td style={{ padding: '0.55rem 0.75rem', color: darkMode ? '#F9FAFB' : '#1F2937' }}>
                          {vs.bloodPressure?.systolic
                            ? `${vs.bloodPressure.systolic}/${vs.bloodPressure.diastolic}` : '—'}
                        </td>
                        <td style={{ padding: '0.55rem 0.75rem', color: darkMode ? '#F9FAFB' : '#1F2937' }}>{vs.heartRate        ||'—'}</td>
                        <td style={{ padding: '0.55rem 0.75rem', color: darkMode ? '#F9FAFB' : '#1F2937' }}>{vs.temperature      ||'—'}</td>
                        <td style={{ padding: '0.55rem 0.75rem', color: darkMode ? '#F9FAFB' : '#1F2937' }}>{vs.oxygenSaturation ||'—'}</td>
                        <td style={{ padding: '0.55rem 0.75rem', color: darkMode ? '#F9FAFB' : '#1F2937' }}>{vs.weight           ||'—'}</td>
                        <td style={{ padding: '0.55rem 0.75rem', color: darkMode ? '#F9FAFB' : '#1F2937' }}>{vs.height           ||'—'}</td>
                        <td style={{ padding: '0.55rem 0.75rem', color: darkMode ? '#F9FAFB' : '#1F2937' }}>{vs.bmi ? vs.bmi.toFixed(1) : '—'}</td>
                        <td style={{ padding: '0.55rem 0.75rem', color: darkMode ? '#F9FAFB' : '#1F2937' }}>{vs.bloodSugar       ||'—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>}
        </Card>
      )}

      {/* ═══ HISTORIQUE MÉDICAL RESPONSIVE ═══ */}
      {activeSection === 'history' && (
        <Card icon="📋" title="Historique médical" badge={medicalHistory.length} accent="#0EA5E9" darkMode={darkMode}>
          {medicalHistory.length === 0
            ? <Empty msg="Aucun antécédent médical enregistré" darkMode={darkMode} />
            : <div style={{ display:'flex', flexDirection:'column', gap:'0.8rem' }}>
                {[...medicalHistory]
                  .sort((a,b) => new Date(b.date) - new Date(a.date))
                  .map((h,i) => (
                  <div key={h._id||i} style={{
                    background: darkMode ? '#1F2937' : '#F9FAFB', 
                    border: darkMode ? '1px solid #374151' : '1px solid #E5E7EB',
                    borderLeft: `4px solid ${
                      h.severity==='sévère' ? '#EF4444'
                      : h.severity==='modérée' ? '#F59E0B' : '#3B82F6'}`,
                    borderRadius: '0 10px 10px 0', 
                    padding: '1rem',
                  }}>
                    <div style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between', 
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '0.5rem',
                      marginBottom: '0.5rem'
                    }}>
                      <span style={{ 
                        fontWeight: 700, 
                        color: darkMode ? '#F9FAFB' : '#1F2937', 
                        fontSize: '0.92rem' 
                      }}>
                        {HISTORY_ICONS[h.type]||'📌'} {h.title}
                      </span>
                      <span style={{ 
                        color: darkMode ? '#9CA3AF' : '#9CA3AF', 
                        fontSize: '0.78rem' 
                      }}>{fmt(h.date)}</span>
                    </div>
                    {h.description && (
                      <p style={{ 
                        margin: '0 0 0.5rem 0', 
                        color: darkMode ? '#D1D5DB' : '#4B5563', 
                        fontSize: '0.85rem', 
                        lineHeight: 1.5 
                      }}>
                        {h.description}
                      </p>
                    )}
                    <div style={{ 
                      display: 'flex', 
                      gap: '0.45rem', 
                      flexWrap: 'wrap' 
                    }}>
                      {h.type     && <Tag label={h.type} color="#6B7280" darkMode={darkMode} />}
                      {h.severity && (
                        <Tag label={h.severity} darkMode={darkMode}
                          color={h.severity==='sévère' ? '#DC2626'
                                : h.severity==='modérée' ? '#D97706' : '#059669'} />
                      )}
                      {h.location && <Tag label={`📍 ${h.location}`} color="#0EA5E9" darkMode={darkMode} />}
                    </div>
                  </div>
                ))}
              </div>}
        </Card>
      )}
    </div>
  );
};

export default PatientMedicalDossier;