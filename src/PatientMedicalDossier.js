// PatientMedicalDossier.js
// Version responsive avec accordéon mobile et onglets desktop
// Récupère toutes les données réelles depuis /api/patients/:id/*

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

const ALLERGY_ICONS = {
  médicament: '💊', aliment: '🍎', environnement: '🌿',
  insecte: '🐝', latex: '🧤', autre: '⚠️',
};

const HISTORY_ICONS = {
  chirurgie: '🔪', hospitalisation: '🏥', maladie: '🤒', accident: '🚑',
};

/* ── Hook personnalisé pour détecter la taille d'écran ── */
const useMediaQuery = (query) => {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(query);
    if (media.matches !== matches) {
      setMatches(media.matches);
    }
    const listener = () => setMatches(media.matches);
    window.addEventListener('resize', listener);
    return () => window.removeEventListener('resize', listener);
  }, [matches, query]);

  return matches;
};

/* ── Composants UI responsifs ───────────────────────────────── */

const Card = ({ icon, title, badge, children, accent = '#3B82F6', collapsible, isOpen, onToggle }) => {
  const isMobile = useMediaQuery('(max-width: 768px)');
  
  // Version mobile avec accordéon
  if (isMobile && collapsible) {
    return (
      <div style={{ 
        background:'#fff', 
        borderRadius:12, 
        border:'1px solid #E5E7EB',
        overflow:'hidden', 
        boxShadow:'0 1px 4px rgba(0,0,0,.06)',
        width:'100%',
        marginBottom:'0.5rem'
      }}>
        <div 
          onClick={onToggle}
          style={{ 
            display:'flex', 
            alignItems:'center', 
            justifyContent:'space-between',
            padding:'1rem 1.3rem', 
            background:'#FAFAFA',
            cursor:'pointer',
            transition:'background 0.2s',
            borderBottom: isOpen ? '1px solid #F3F4F6' : 'none'
          }}
        >
          <span style={{ 
            display:'flex', 
            alignItems:'center', 
            gap:'0.5rem',
            fontWeight:700, 
            color:'#1E293B', 
            fontSize:'0.92rem' 
          }}>
            <span style={{ color:accent }}>{icon}</span>
            {title}
          </span>
          <div style={{ display:'flex', alignItems:'center', gap:'0.5rem' }}>
            {badge !== undefined && (
              <span style={{ 
                background:accent+'18', 
                color:accent, 
                borderRadius:20,
                padding:'0.2rem 0.65rem', 
                fontSize:'0.75rem', 
                fontWeight:600,
                whiteSpace:'nowrap'
              }}>
                {badge}
              </span>
            )}
            <span style={{ 
              color: accent, 
              fontSize: '1.2rem',
              transform: isOpen ? 'rotate(180deg)' : 'rotate(0)',
              transition: 'transform 0.3s'
            }}>
              ▼
            </span>
          </div>
        </div>
        {isOpen && (
          <div style={{ padding:'1.1rem 1.3rem' }}>{children}</div>
        )}
      </div>
    );
  }

  // Version desktop (originale)
  return (
    <div style={{ 
      background:'#fff', 
      borderRadius:12, 
      border:'1px solid #E5E7EB',
      overflow:'hidden', 
      boxShadow:'0 1px 4px rgba(0,0,0,.06)',
      width:'100%'
    }}>
      <div style={{ 
        display:'flex', 
        alignItems:'center', 
        justifyContent:'space-between',
        padding:'0.85rem 1.3rem', 
        borderBottom:'1px solid #F3F4F6', 
        background:'#FAFAFA',
        flexWrap:'wrap',
        gap:'0.5rem'
      }}>
        <span style={{ 
          display:'flex', 
          alignItems:'center', 
          gap:'0.5rem',
          fontWeight:700, 
          color:'#1E293B', 
          fontSize:'0.92rem' 
        }}>
          <span style={{ color:accent }}>{icon}</span>{title}
        </span>
        {badge !== undefined && (
          <span style={{ 
            background:accent+'18', 
            color:accent, 
            borderRadius:20,
            padding:'0.2rem 0.65rem', 
            fontSize:'0.75rem', 
            fontWeight:600,
            whiteSpace:'nowrap'
          }}>
            {badge}
          </span>
        )}
      </div>
      <div style={{ padding:'1.1rem 1.3rem' }}>{children}</div>
    </div>
  );
};

const Empty = ({ msg }) => (
  <p style={{ color:'#9CA3AF', fontStyle:'italic', margin:0, fontSize:'0.85rem' }}>{msg}</p>
);

const Row = ({ label, value }) => (
  <div style={{ 
    display:'flex', 
    flexDirection:'row',
    justifyContent:'space-between', 
    padding:'0.4rem 0',
    borderBottom:'1px dashed #F3F4F6',
    flexWrap:'wrap',
    gap:'0.25rem'
  }}>
    <span style={{ color:'#6B7280', fontSize:'0.8rem', minWidth:130 }}>{label}</span>
    <span style={{ 
      color:'#1F2937', 
      fontWeight:500, 
      fontSize:'0.85rem', 
      textAlign:'right',
      wordBreak:'break-word'
    }}>
      {value || <span style={{ color:'#9CA3AF', fontStyle:'italic' }}>—</span>}
    </span>
  </div>
);

const Tag = ({ label, color='#6B7280' }) => (
  <span style={{ 
    display:'inline-block', 
    background:color+'18', 
    color,
    border:`1px solid ${color}33`, 
    borderRadius:20,
    padding:'0.2rem 0.65rem', 
    fontSize:'0.75rem', 
    fontWeight:600,
    whiteSpace:'nowrap'
  }}>
    {label}
  </span>
);

/* ── Composant principal responsive ─────────────────────────── */

const PatientMedicalDossier = ({ user }) => {
  const [patientId,      setPatientId]      = useState(null);
  const [loading,        setLoading]        = useState(true);
  const [error,          setError]          = useState(null);
  const [activeSection,  setActiveSection]  = useState('overview');
  const [openAccordions, setOpenAccordions] = useState({
    allergies: true,
    treatments: false,
    vaccinations: false,
    vitals: false,
    history: false
  });

  const [allergies,      setAllergies]      = useState([]);
  const [vaccinations,   setVaccinations]   = useState([]);
  const [treatments,     setTreatments]     = useState([]);
  const [vitalSigns,     setVitalSigns]     = useState([]);
  const [medicalHistory, setMedicalHistory] = useState([]);

  const isMobile = useMediaQuery('(max-width: 768px)');

  const toggleAccordion = (section) => {
    setOpenAccordions(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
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
    <div style={{ textAlign:'center', padding:'4rem 1rem', color:'#6B7280' }}>
      <div style={{ 
        width:40, 
        height:40, 
        border:'3px solid #3B82F6',
        borderTopColor:'transparent', 
        borderRadius:'50%',
        animation:'spin .8s linear infinite', 
        margin:'0 auto 1rem' 
      }} />
      Chargement du dossier médical…
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );

  if (error) return (
    <div style={{ 
      background:'#FEF2F2', 
      border:'1px solid #FECACA',
      borderRadius:10, 
      padding:'1.5rem', 
      color:'#DC2626', 
      textAlign:'center',
      margin:'1rem'
    }}>
      ⚠️ <p style={{ margin:'0.5rem 0 0' }}>{error}</p>
    </div>
  );

  /* ── Rendu responsive ── */
  return (
    <div style={{ 
      fontFamily:"'Inter',sans-serif", 
      maxWidth:960, 
      margin:'0 auto',
      padding:'0 1rem'
    }}>
      {/* Styles responsifs globaux */}
      <style>{`
        @media (max-width: 640px) {
          .responsive-header {
            flex-direction: column !important;
            align-items: center !important;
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

      {/* En-tête responsive */}
      <div style={{
        background:'linear-gradient(135deg,#1D4ED8 0%,#3B82F6 100%)',
        borderRadius:14, 
        padding:'1.5rem',
        display:'flex', 
        alignItems:'center', 
        gap:'1.5rem',
        marginBottom:'1.5rem', 
        color:'#fff',
        boxShadow:'0 8px 24px rgba(59,130,246,.35)',
        flexWrap:'wrap',
      }}
      className="responsive-header"
      >
        <div style={{ 
          width:72, 
          height:72, 
          borderRadius:'50%',
          background:'rgba(255,255,255,.2)', 
          display:'flex',
          alignItems:'center', 
          justifyContent:'center',
          fontSize:'1.8rem', 
          fontWeight:700,
          border:'2px solid rgba(255,255,255,.4)', 
          flexShrink:0 
        }}>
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
              background:'#EF4444', 
              color:'#fff', 
              borderRadius:20,
              padding:'0.3rem 0.9rem', 
              fontSize:'0.75rem', 
              fontWeight:700,
              whiteSpace:'nowrap'
            }}
            className="responsive-badge"
            >
              🚨 ALLERGIE SÉVÈRE
            </span>
          )}
          <span style={{ 
            background:'rgba(255,255,255,.2)', 
            borderRadius:20,
            padding:'0.3rem 0.9rem', 
            fontSize:'0.75rem', 
            fontWeight:600,
            whiteSpace:'nowrap'
          }}
          className="responsive-badge"
          >
            Dossier actif
          </span>
        </div>
      </div>

      {/* Navigation - Onglets sur desktop, simple en-tête sur mobile */}
      {!isMobile && (
        <div style={{ 
          display:'flex', 
          gap:'0.5rem', 
          marginBottom:'1.5rem',
          overflowX:'auto', 
          paddingBottom:'0.5rem',
          WebkitOverflowScrolling:'touch',
          scrollbarWidth:'thin'
        }}>
          {SECTIONS.map(s => (
            <button 
              key={s.id} 
              onClick={() => setActiveSection(s.id)} 
              style={{
                flexShrink:0, 
                padding:'0.55rem 1rem', 
                borderRadius:8,
                border: activeSection===s.id ? '2px solid #3B82F6' : '2px solid #E5E7EB',
                background: activeSection===s.id ? '#EBF4FF' : '#fff',
                color: activeSection===s.id ? '#1D4ED8' : '#6B7280',
                fontWeight: activeSection===s.id ? 700 : 500,
                cursor:'pointer', 
                fontSize:'0.8rem', 
                transition:'all .2s',
                whiteSpace:'nowrap'
              }}
            >
              {s.icon} {s.label}
            </button>
          ))}
        </div>
      )}

      {/* Vue d'ensemble - toujours visible */}
      <div style={{ marginBottom: '1.5rem' }}>
        <h3 style={{ 
          fontSize: '1.1rem', 
          color: '#1E293B', 
          marginBottom: '1rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem'
        }}>
          <span>🏥</span> Vue d'ensemble
        </h3>
        
        {/* Grille responsive pour la vue d'ensemble */}
        <div style={{ 
          display:'grid', 
          gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fit, minmax(300px, 1fr))', 
          gap:'1.2rem' 
        }}>
          {/* Informations générales */}
          <Card icon="🪪" title="Informations générales" accent="#3B82F6">
            <Row label="Date de naissance"
              value={user?.dateOfBirth
                ? `${fmt(user.dateOfBirth)} (${calculateAge(user.dateOfBirth)} ans)` : null} />
            <Row label="Groupe sanguin"
              value={user?.bloodType
                ? <span style={{ color:'#DC2626', fontWeight:700 }}>{user.bloodType}</span>
                : null} />
            <Row label="Téléphone" value={user?.phone} />
            <Row label="Adresse"   value={user?.address} />
          </Card>

          {/* Dernières constantes */}
          <Card icon="❤️" title="Dernières constantes"
            badge={latestVS ? fmt(latestVS.date) : 'Aucune mesure'} accent="#EF4444">
            {latestVS ? <>
              {latestVS.bloodPressure?.systolic &&
                <Row label="Tension artérielle"
                  value={`${latestVS.bloodPressure.systolic}/${latestVS.bloodPressure.diastolic} mmHg`} />}
              {latestVS.heartRate       && <Row label="Fréquence cardiaque" value={`${latestVS.heartRate} bpm`} />}
              {latestVS.temperature     && <Row label="Température"         value={`${latestVS.temperature} °C`} />}
              {latestVS.weight          && <Row label="Poids"               value={`${latestVS.weight} kg`} />}
              {latestVS.height          && <Row label="Taille"              value={`${latestVS.height} cm`} />}
              {latestVS.bmi             && <Row label="IMC"                 value={latestVS.bmi.toFixed(1)} />}
              {latestVS.oxygenSaturation&& <Row label="SpO₂"               value={`${latestVS.oxygenSaturation} %`} />}
              {latestVS.bloodSugar      && <Row label="Glycémie"            value={`${latestVS.bloodSugar} g/L`} />}
            </> : <Empty msg="Aucun signe vital enregistré" />}
          </Card>
        </div>
      </div>

      {/* Sections supplémentaires en accordéon sur mobile, en onglets sur desktop */}
      {isMobile ? (
        // Version mobile avec accordéon
        <div style={{ marginTop: '1rem' }}>
          <h3 style={{ 
            fontSize: '1.1rem', 
            color: '#1E293B', 
            marginBottom: '1rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}>
            <span>📋</span> Détails du dossier
          </h3>

          {/* Allergies Accordéon */}
          <Card 
            icon="⚠️" 
            title={`Allergies (${allergies.length})`} 
            accent="#F59E0B"
            collapsible
            isOpen={openAccordions.allergies}
            onToggle={() => toggleAccordion('allergies')}
          >
            {allergies.length === 0 ? (
              <Empty msg="Aucune allergie enregistrée" />
            ) : (
              <div style={{ display:'flex', flexDirection:'column', gap:'1rem' }}>
                {allergies.map((a,i) => {
                  const c = SEVERITY_COLORS[a.severity] || SEVERITY_COLORS.modérée;
                  return (
                    <div key={a._id||i} style={{
                      background:c.bg, 
                      border:`1px solid ${c.border}`, 
                      borderRadius:10, 
                      padding:'1rem',
                    }}>
                      <div style={{ 
                        display:'flex', 
                        justifyContent:'space-between', 
                        alignItems:'center', 
                        marginBottom:'0.6rem',
                        flexWrap:'wrap',
                        gap:'0.5rem'
                      }}>
                        <span style={{ 
                          fontWeight:700, 
                          color:c.text, 
                          fontSize:'0.95rem' 
                        }}>
                          {ALLERGY_ICONS[a.type]||'⚠️'} {a.name}
                        </span>
                        <span style={{ 
                          background:c.text, 
                          color:c.bg, 
                          borderRadius:20,
                          padding:'0.18rem 0.65rem', 
                          fontSize:'0.72rem', 
                          fontWeight:700,
                          whiteSpace:'nowrap'
                        }}>
                          {a.severity?.toUpperCase()}
                        </span>
                      </div>
                      <div style={{ 
                        display:'grid', 
                        gridTemplateColumns:'1fr', 
                        gap:'0.3rem' 
                      }}>
                        <Row label="Type" value={a.type} />
                        <Row label="Diagnostiquée le" value={fmt(a.diagnosedDate)} />
                        {a.symptoms && <Row label="Symptômes" value={a.symptoms} />}
                        {a.reactionTime && <Row label="Temps de réaction" value={a.reactionTime} />}
                        {a.notes && <Row label="Notes" value={a.notes} />}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Traitements Accordéon */}
          <Card 
            icon="💊" 
            title={`Traitements (${activeTreatments.length})`} 
            accent="#8B5CF6"
            collapsible
            isOpen={openAccordions.treatments}
            onToggle={() => toggleAccordion('treatments')}
          >
            {treatments.length === 0 ? (
              <Empty msg="Aucun traitement enregistré" />
            ) : (
              treatments.map((t,i) => (
                <div key={t._id||i} style={{
                  background:'#F9FAFB',
                  borderRadius:8,
                  padding:'0.85rem 1rem',
                  marginBottom:'0.5rem',
                  border:'1px solid #E5E7EB'
                }}>
                  <div style={{ 
                    display:'flex', 
                    justifyContent:'space-between',
                    alignItems:'center',
                    marginBottom:'0.5rem'
                  }}>
                    <span style={{ fontWeight:700, color:'#1F2937' }}>
                      {t.medicationName}
                    </span>
                    <Tag 
                      label={t.active !== false ? 'En cours' : 'Arrêté'} 
                      color={t.active !== false ? '#8B5CF6' : '#9CA3AF'} 
                    />
                  </div>
                  <Row label="Posologie" value={t.dosage} />
                  <Row label="Fréquence" value={t.frequency} />
                  <Row label="Début" value={fmt(t.startDate)} />
                  {t.endDate && <Row label="Fin" value={fmt(t.endDate)} />}
                </div>
              ))
            )}
          </Card>

          {/* Vaccinations Accordéon */}
          <Card 
            icon="💉" 
            title={`Vaccinations (${vaccinations.length})`} 
            accent="#10B981"
            collapsible
            isOpen={openAccordions.vaccinations}
            onToggle={() => toggleAccordion('vaccinations')}
          >
            {vaccinations.length === 0 ? (
              <Empty msg="Aucune vaccination enregistrée" />
            ) : (
              vaccinations.map((v,i) => {
                const overdue = v.nextDueDate && new Date(v.nextDueDate) < new Date();
                return (
                  <div key={v._id||i} style={{
                    background: overdue ? '#FEF2F2' : '#F0FDF4',
                    border:`1px solid ${overdue ? '#FCA5A5' : '#BBF7D0'}`,
                    borderRadius:8,
                    padding:'0.85rem 1rem',
                    marginBottom:'0.5rem'
                  }}>
                    <div style={{ 
                      display:'flex', 
                      justifyContent:'space-between',
                      alignItems:'center',
                      marginBottom:'0.5rem'
                    }}>
                      <span style={{ fontWeight:700, color:'#1F2937' }}>
                        {v.vaccineName}
                      </span>
                      {overdue && (
                        <span style={{ 
                          background:'#EF4444', 
                          color:'#fff', 
                          borderRadius:20,
                          padding:'0.18rem 0.6rem', 
                          fontSize:'0.7rem', 
                          fontWeight:700
                        }}>
                          ⚠️ RETARD
                        </span>
                      )}
                    </div>
                    <Row label="Date" value={fmt(v.date)} />
                    {v.nextDueDate && (
                      <Row label="Rappel" value={fmt(v.nextDueDate)} />
                    )}
                  </div>
                );
              })
            )}
          </Card>

          {/* Signes vitaux Accordéon */}
          <Card 
            icon="❤️" 
            title={`Signes vitaux (${vitalSigns.length})`} 
            accent="#EF4444"
            collapsible
            isOpen={openAccordions.vitals}
            onToggle={() => toggleAccordion('vitals')}
          >
            {vitalSigns.length === 0 ? (
              <Empty msg="Aucune mesure enregistrée" />
            ) : (
              <div className="responsive-table">
                <table style={{ width:'100%', borderCollapse:'collapse', fontSize:'0.8rem' }}>
                  <thead>
                    <tr style={{ background:'#F9FAFB' }}>
                      <th style={{ padding:'0.55rem 0.75rem', textAlign:'left' }}>Date</th>
                      <th style={{ padding:'0.55rem 0.75rem', textAlign:'left' }}>TA</th>
                      <th style={{ padding:'0.55rem 0.75rem', textAlign:'left' }}>FC</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vitalSigns.slice(0,5).map((vs,i) => (
                      <tr key={vs._id||i}>
                        <td style={{ padding:'0.55rem 0.75rem' }}>{fmt(vs.date)}</td>
                        <td style={{ padding:'0.55rem 0.75rem' }}>
                          {vs.bloodPressure?.systolic
                            ? `${vs.bloodPressure.systolic}/${vs.bloodPressure.diastolic}`
                            : '—'}
                        </td>
                        <td style={{ padding:'0.55rem 0.75rem' }}>{vs.heartRate || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Historique Accordéon */}
          <Card 
            icon="📋" 
            title={`Historique (${medicalHistory.length})`} 
            accent="#0EA5E9"
            collapsible
            isOpen={openAccordions.history}
            onToggle={() => toggleAccordion('history')}
          >
            {medicalHistory.length === 0 ? (
              <Empty msg="Aucun antécédent médical enregistré" />
            ) : (
              medicalHistory.slice(0,5).map((h,i) => (
                <div key={h._id||i} style={{
                  background:'#F9FAFB',
                  border:'1px solid #E5E7EB',
                  borderRadius:8,
                  padding:'0.85rem 1rem',
                  marginBottom:'0.5rem'
                }}>
                  <div style={{ 
                    display:'flex', 
                    justifyContent:'space-between',
                    marginBottom:'0.25rem'
                  }}>
                    <span style={{ fontWeight:700, color:'#1F2937' }}>
                      {h.title}
                    </span>
                    <span style={{ color:'#9CA3AF', fontSize:'0.75rem' }}>
                      {fmt(h.date)}
                    </span>
                  </div>
                  {h.description && (
                    <p style={{ margin:'0.25rem 0 0', color:'#6B7280', fontSize:'0.8rem' }}>
                      {h.description}
                    </p>
                  )}
                </div>
              ))
            )}
          </Card>
        </div>
      ) : (
        // Version desktop avec onglets
        <>
          {/* ═══ ALLERGIES ═══ */}
          {activeSection === 'allergies' && (
            <Card icon="⚠️" title="Allergies" badge={allergies.length} accent="#F59E0B">
              {allergies.length === 0
                ? <Empty msg="Aucune allergie enregistrée" />
                : <div style={{ display:'flex', flexDirection:'column', gap:'1rem' }}>
                    {allergies.map((a,i) => {
                      const c = SEVERITY_COLORS[a.severity] || SEVERITY_COLORS.modérée;
                      return (
                        <div key={a._id||i} style={{
                          background:c.bg, 
                          border:`1px solid ${c.border}`, 
                          borderRadius:10, 
                          padding:'1rem',
                        }}>
                          <div style={{ 
                            display:'flex', 
                            justifyContent:'space-between', 
                            alignItems:'center', 
                            marginBottom:'0.6rem',
                            flexWrap:'wrap',
                            gap:'0.5rem'
                          }}>
                            <span style={{ 
                              fontWeight:700, 
                              color:c.text, 
                              fontSize:'0.95rem' 
                            }}>
                              {ALLERGY_ICONS[a.type]||'⚠️'} {a.name}
                            </span>
                            <span style={{ 
                              background:c.text, 
                              color:c.bg, 
                              borderRadius:20,
                              padding:'0.18rem 0.65rem', 
                              fontSize:'0.72rem', 
                              fontWeight:700,
                              whiteSpace:'nowrap'
                            }}>
                              {a.severity?.toUpperCase()}
                            </span>
                          </div>
                          <div style={{ 
                            display:'grid', 
                            gridTemplateColumns:'repeat(auto-fit, minmax(200px, 1fr))', 
                            gap:'0.3rem' 
                          }}>
                            <Row label="Type"            value={a.type} />
                            <Row label="Diagnostiquée le" value={fmt(a.diagnosedDate)} />
                            {a.symptoms     && <Row label="Symptômes"      value={a.symptoms} />}
                            {a.reactionTime && <Row label="Temps de réaction" value={a.reactionTime} />}
                            {a.notes && (
                              <div style={{ gridColumn:'1/-1' }}>
                                <Row label="Notes" value={a.notes} />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>}
            </Card>
          )}

          {/* ═══ TRAITEMENTS ═══ */}
          {activeSection === 'treatments' && (
            <div style={{ display:'flex', flexDirection:'column', gap:'1rem' }}>
              {treatments.length === 0
                ? <Card icon="💊" title="Traitements" accent="#8B5CF6">
                    <Empty msg="Aucun traitement enregistré" />
                  </Card>
                : treatments.map((t,i) => (
                  <Card key={t._id||i}
                    icon={t.active !== false ? '💊' : '⛔'}
                    title={t.medicationName}
                    badge={t.active !== false ? 'En cours' : 'Arrêté'}
                    accent={t.active !== false ? '#8B5CF6' : '#9CA3AF'}>
                    <div style={{ 
                      display:'grid', 
                      gridTemplateColumns:'repeat(auto-fit, minmax(200px, 1fr))', 
                      gap:'0.3rem' 
                    }}>
                      {t.genericName  && <Row label="Nom générique" value={t.genericName} />}
                      <Row label="Posologie"   value={t.dosage} />
                      <Row label="Fréquence"   value={t.frequency} />
                      <Row label="Voie"        value={t.route} />
                      <Row label="Début"       value={fmt(t.startDate)} />
                      <Row label="Fin prévue"  value={t.endDate ? fmt(t.endDate) : 'Indéterminée'} />
                      {t.reason       && <Row label="Indication"   value={t.reason} />}
                      {t.instructions && <div style={{ gridColumn:'1/-1' }}><Row label="Instructions"    value={t.instructions} /></div>}
                      {t.sideEffects  && <div style={{ gridColumn:'1/-1' }}><Row label="Effets secondaires" value={t.sideEffects} /></div>}
                    </div>
                  </Card>
                ))}
            </div>
          )}

          {/* ═══ VACCINATIONS ═══ */}
          {activeSection === 'vaccinations' && (
            <Card icon="💉" title="Carnet de vaccination" badge={vaccinations.length} accent="#10B981">
              {vaccinations.length === 0
                ? <Empty msg="Aucune vaccination enregistrée" />
                : <div style={{ display:'flex', flexDirection:'column', gap:'0.8rem' }}>
                    {vaccinations.map((v,i) => {
                      const overdue = v.nextDueDate && new Date(v.nextDueDate) < new Date();
                      return (
                        <div key={v._id||i} style={{
                          background: overdue ? '#FEF2F2' : '#F0FDF4',
                          border:`1px solid ${overdue ? '#FCA5A5' : '#BBF7D0'}`,
                          borderRadius:10, 
                          padding:'1rem',
                          display:'flex', 
                          gap:'1rem', 
                          alignItems:'flex-start',
                          flexDirection:{ xs:'column', sm:'row' }
                        }}>
                          <span style={{ fontSize:'1.4rem' }}>💉</span>
                          <div style={{ flex:1, width:'100%' }}>
                            <div style={{ 
                              display:'flex', 
                              justifyContent:'space-between', 
                              alignItems:'center',
                              flexWrap:'wrap',
                              gap:'0.5rem',
                              marginBottom:'0.5rem'
                            }}>
                              <span style={{ 
                                fontWeight:700, 
                                color:'#1F2937', 
                                fontSize:'0.92rem' 
                              }}>
                                {v.vaccineName}
                              </span>
                              {overdue && (
                                <span style={{ 
                                  background:'#EF4444', 
                                  color:'#fff', 
                                  borderRadius:20,
                                  padding:'0.18rem 0.6rem', 
                                  fontSize:'0.7rem', 
                                  fontWeight:700,
                                  whiteSpace:'nowrap'
                                }}>
                                  ⚠️ RAPPEL EN RETARD
                                </span>
                              )}
                            </div>
                            <div style={{ 
                              display:'grid', 
                              gridTemplateColumns:'repeat(auto-fit, minmax(150px, 1fr))', 
                              gap:'0.2rem' 
                            }}>
                              <Row label="Date" value={fmt(v.date)} />
                              {v.nextDueDate && (
                                <Row label="Prochain rappel"
                                  value={<span style={{ color: overdue ? '#DC2626' : '#059669', fontWeight:600 }}>
                                    {fmt(v.nextDueDate)}
                                  </span>} />
                              )}
                              {v.brand       && <Row label="Marque"         value={v.brand} />}
                              {v.lotNumber   && <Row label="N° lot"          value={v.lotNumber} />}
                              {v.doseNumber  && v.totalDoses && (
                                <Row label="Dose" value={`${v.doseNumber} / ${v.totalDoses}`} />
                              )}
                              {v.location    && <Row label="Lieu"            value={v.location} />}
                              {v.reaction && v.reaction !== 'Aucune' &&
                                <Row label="Réaction" value={v.reaction} />}
                              {v.administeredByName &&
                                <Row label="Administré par" value={v.administeredByName} />}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>}
            </Card>
          )}

          {/* ═══ SIGNES VITAUX ═══ */}
          {activeSection === 'vitals' && (
            <Card icon="❤️" title="Historique des constantes vitales"
              badge={vitalSigns.length} accent="#EF4444">
              {vitalSigns.length === 0
                ? <Empty msg="Aucune mesure enregistrée" />
                : <div className="responsive-table" style={{ overflowX:'auto' }}>
                    <table style={{ 
                      width:'100%', 
                      borderCollapse:'collapse', 
                      fontSize:'0.8rem',
                      minWidth:'600px'
                    }}>
                      <thead>
                        <tr style={{ background:'#F9FAFB' }}>
                          {['Date','TA (mmHg)','FC (bpm)','Temp (°C)','SpO₂ (%)','Poids (kg)','Taille (cm)','IMC','Glycémie (g/L)']
                            .map(h => (
                            <th key={h} style={{ 
                              padding:'0.55rem 0.75rem', 
                              textAlign:'left',
                              color:'#6B7280', 
                              fontWeight:600, 
                              whiteSpace:'nowrap',
                              borderBottom:'2px solid #E5E7EB' 
                            }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {vitalSigns.map((vs,i) => (
                          <tr key={vs._id||i} style={{
                            background: i%2===0 ? '#fff' : '#FAFAFA',
                            borderBottom:'1px solid #F3F4F6',
                          }}>
                            <td style={{ 
                              padding:'0.55rem 0.75rem', 
                              fontWeight:600, 
                              color:'#374151', 
                              whiteSpace:'nowrap' 
                            }}>
                              {fmt(vs.date)}
                            </td>
                            <td style={{ padding:'0.55rem 0.75rem' }}>
                              {vs.bloodPressure?.systolic
                                ? `${vs.bloodPressure.systolic}/${vs.bloodPressure.diastolic}` : '—'}
                            </td>
                            <td style={{ padding:'0.55rem 0.75rem' }}>{vs.heartRate        ||'—'}</td>
                            <td style={{ padding:'0.55rem 0.75rem' }}>{vs.temperature      ||'—'}</td>
                            <td style={{ padding:'0.55rem 0.75rem' }}>{vs.oxygenSaturation ||'—'}</td>
                            <td style={{ padding:'0.55rem 0.75rem' }}>{vs.weight           ||'—'}</td>
                            <td style={{ padding:'0.55rem 0.75rem' }}>{vs.height           ||'—'}</td>
                            <td style={{ padding:'0.55rem 0.75rem' }}>{vs.bmi ? vs.bmi.toFixed(1) : '—'}</td>
                            <td style={{ padding:'0.55rem 0.75rem' }}>{vs.bloodSugar       ||'—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>}
            </Card>
          )}

          {/* ═══ HISTORIQUE MÉDICAL ═══ */}
          {activeSection === 'history' && (
            <Card icon="📋" title="Historique médical" badge={medicalHistory.length} accent="#0EA5E9">
              {medicalHistory.length === 0
                ? <Empty msg="Aucun antécédent médical enregistré" />
                : <div style={{ display:'flex', flexDirection:'column', gap:'0.8rem' }}>
                    {[...medicalHistory]
                      .sort((a,b) => new Date(b.date) - new Date(a.date))
                      .map((h,i) => (
                      <div key={h._id||i} style={{
                        background:'#F9FAFB', 
                        border:'1px solid #E5E7EB',
                        borderLeft:`4px solid ${
                          h.severity==='sévère' ? '#EF4444'
                          : h.severity==='modérée' ? '#F59E0B' : '#3B82F6'}`,
                        borderRadius:'0 10px 10px 0', 
                        padding:'1rem',
                      }}>
                        <div style={{ 
                          display:'flex', 
                          justifyContent:'space-between', 
                          alignItems:'center',
                          flexWrap:'wrap',
                          gap:'0.5rem',
                          marginBottom:'0.5rem'
                        }}>
                          <span style={{ 
                            fontWeight:700, 
                            color:'#1F2937', 
                            fontSize:'0.92rem' 
                          }}>
                            {HISTORY_ICONS[h.type]||'📌'} {h.title}
                          </span>
                          <span style={{ 
                            color:'#9CA3AF', 
                            fontSize:'0.78rem' 
                          }}>{fmt(h.date)}</span>
                        </div>
                        {h.description && (
                          <p style={{ 
                            margin:'0 0 0.5rem 0', 
                            color:'#4B5563', 
                            fontSize:'0.85rem', 
                            lineHeight:1.5 
                          }}>
                            {h.description}
                          </p>
                        )}
                        <div style={{ 
                          display:'flex', 
                          gap:'0.45rem', 
                          flexWrap:'wrap' 
                        }}>
                          {h.type     && <Tag label={h.type} color="#6B7280" />}
                          {h.severity && (
                            <Tag label={h.severity}
                              color={h.severity==='sévère' ? '#DC2626'
                                    : h.severity==='modérée' ? '#D97706' : '#059669'} />
                          )}
                          {h.location && <Tag label={`📍 ${h.location}`} color="#0EA5E9" />}
                        </div>
                      </div>
                    ))}
                  </div>}
            </Card>
          )}
        </>
      )}
    </div>
  );
};

export default PatientMedicalDossier;