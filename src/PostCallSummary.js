// components/PostCallSummary.js
//
// ─── FICHE DE SORTIE — APRÈS LA TÉLÉCONSULTATION ─────────────────────────────
//
// Affiché dans DoctorCalling.js quand l'appel se termine (onCallEnded).
//
// Props :
//   reportId       {string}   — ID du ConsultationReport (draft à finaliser)
//   patientId      {string}   — ID du patient
//   patientName    {string}   — Nom complet du patient
//   callDuration   {number}   — Durée de l'appel en secondes
//   onNavigate     {function} — (path: string) → navigation vers un autre module
//   onDone         {function} — Appelé après finalisation (fermer l'écran d'appel)
//
// Ce composant :
//   1. Affiche un résumé du diagnostic saisi pendant l'appel
//   2. Demande "Que voulez-vous faire ?" → liens vers les modules existants
//   3. Finalise le rapport quand le médecin clique "Terminer la consultation"
//
// Les actions (ordonnance, traitement, etc.) sont des navigations.
// Ce composant ne crée rien d'autre que le rapport finalisé.
//
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const api = axios.create({ baseURL: API_BASE, timeout: 15000 });
api.interceptors.request.use(cfg => {
  const t = localStorage.getItem('token');
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

// ─── Utilitaires ─────────────────────────────────────────────────────────────

const formatDuration = (seconds) => {
  if (!seconds || seconds < 1) return '< 1 min';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m === 0) return `${s}s`;
  if (s  === 0) return `${m} min`;
  return `${m} min ${s}s`;
};

// ─── Styles partagés ─────────────────────────────────────────────────────────

const S = {
  // Couleurs générales — fond clair (fiche médicale)
  bg:         '#F8FAFC',
  surface:    '#FFFFFF',
  border:     '#E2E8F0',
  borderDark: '#CBD5E1',
  text:       '#1E293B',
  textMuted:  '#64748B',
  primary:    '#2563EB',
  success:    '#059669',
  warning:    '#D97706',
  danger:     '#DC2626',
};

// ─── Composants UI internes ───────────────────────────────────────────────────

const Card = ({ children, style = {} }) => (
  <div style={{
    background: S.surface, border: `1px solid ${S.border}`,
    borderRadius: 12, padding: '1.25rem 1.5rem',
    boxShadow: '0 1px 4px rgba(0,0,0,.06)',
    ...style,
  }}>
    {children}
  </div>
);

const SectionTitle = ({ icon, label, color = S.primary }) => (
  <div style={{
    display: 'flex', alignItems: 'center', gap: '0.45rem',
    fontSize: '0.72rem', fontWeight: 800, color,
    textTransform: 'uppercase', letterSpacing: '0.09em',
    marginBottom: '0.85rem', paddingBottom: '0.5rem',
    borderBottom: `2px solid ${color}22`,
  }}>
    <span style={{ fontSize: '0.9rem' }}>{icon}</span>{label}
  </div>
);

const DiagRow = ({ label, value }) => {
  if (!value) return null;
  return (
    <div style={{ marginBottom: '0.6rem' }}>
      <div style={{ fontSize: '0.7rem', fontWeight: 700, color: S.textMuted,
                    textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.15rem' }}>
        {label}
      </div>
      <div style={{ color: S.text, fontSize: '0.875rem', lineHeight: 1.55 }}>
        {value}
      </div>
    </div>
  );
};

// Bouton d'action — lien vers un module
const ActionButton = ({ icon, label, description, color, onClick, disabled = false }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    style={{
      display: 'flex', alignItems: 'flex-start', gap: '0.75rem',
      background: disabled ? '#F1F5F9' : S.surface,
      border: `1.5px solid ${disabled ? S.border : color + '55'}`,
      borderRadius: 10, padding: '0.85rem 1rem',
      cursor: disabled ? 'default' : 'pointer',
      textAlign: 'left', width: '100%',
      transition: 'all 0.15s',
      opacity: disabled ? 0.5 : 1,
    }}
    onMouseEnter={e => { if (!disabled) e.currentTarget.style.borderColor = color; }}
    onMouseLeave={e => { if (!disabled) e.currentTarget.style.borderColor = color + '55'; }}
  >
    <span style={{ fontSize: '1.35rem', lineHeight: 1, flexShrink: 0 }}>{icon}</span>
    <div>
      <div style={{ fontWeight: 700, fontSize: '0.85rem', color: disabled ? S.textMuted : S.text }}>
        {label}
      </div>
      {description && (
        <div style={{ fontSize: '0.75rem', color: S.textMuted, marginTop: '0.1rem', lineHeight: 1.4 }}>
          {description}
        </div>
      )}
    </div>
    <span style={{ marginLeft: 'auto', color: S.textMuted, fontSize: '0.85rem', alignSelf: 'center' }}>
      →
    </span>
  </button>
);

// ─────────────────────────────────────────────────────────────────────────────
// COMPOSANT PRINCIPAL
// ─────────────────────────────────────────────────────────────────────────────

const PostCallSummary = ({
  reportId,
  patientId,
  patientName  = 'Patient',
  callDuration = 0,
  onNavigate,   // (path: string) → void
  onDone,       // () → void  (après finalisation)
}) => {
  const [report,     setReport]     = useState(null);
  const [loading,    setLoading]    = useState(true);
  const [finalizing, setFinalizing] = useState(false);
  const [finalized,  setFinalized]  = useState(false);
  const [error,      setError]      = useState(null);

  // Charger le rapport ET le finaliser automatiquement dès l'affichage.
  // Le médecin n'a pas à cliquer "Finaliser" — la fiche s'affiche = la consultation est terminée.
  useEffect(() => {
    if (!reportId) { setLoading(false); return; }

    const loadAndFinalize = async () => {
      try {
        // 1. Charger les données du rapport (ce qui a été saisi pendant l'appel)
        const res = await api.get(`/consultation-reports/${reportId}`);
        setReport(res.data?.data);

        // 2. Finaliser immédiatement si pas déjà fait
        if (res.data?.data?.status !== 'finalized') {
          setFinalizing(true);
          await api.put(`/consultation-reports/${reportId}/finalize`, { callDuration });
        }
        setFinalized(true);
      } catch (err) {
        // La finalisation a échoué — on affiche quand même la fiche,
        // le médecin peut réessayer manuellement si besoin.
        setError('Le compte-rendu n\'a pas pu être finalisé automatiquement.');
      } finally {
        setLoading(false);
        setFinalizing(false);
      }
    };

    loadAndFinalize();
  }, [reportId, callDuration]);

  // Navigation vers un module — passe le contexte de la consultation en paramètre URL
  // Le module cible peut ainsi pré-remplir les champs pertinents.
  const navigate = useCallback((path) => {
    const params = new URLSearchParams({
      patientId,
      fromReportId: reportId || '',
    });
    onNavigate?.(`${path}?${params.toString()}`);
  }, [patientId, reportId, onNavigate]);

  // ── Chargement ──
  if (loading) return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', height: '100%', gap: '1rem',
      background: S.bg, color: S.textMuted, fontSize: '0.9rem',
    }}>
      <div style={{
        width: 36, height: 36, border: `3px solid ${S.primary}`,
        borderTopColor: 'transparent', borderRadius: '50%',
        animation: 'spin .7s linear infinite',
      }} />
      Chargement du compte-rendu…
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );

  const diag = report?.diagnosis || {};
  const hasAnyClinicalData = !!(
    report?.chiefComplaint || report?.symptoms ||
    report?.clinicalFindings || diag.primary
  );

  // ── Rendu ──
  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      height: '100%', overflowY: 'auto',
      background: S.bg, fontFamily: "'Inter', sans-serif",
      padding: '1.5rem',
    }}>

      {/* ── En-tête : résumé de l'appel ── */}
      <div style={{
        background: finalized
          ? 'linear-gradient(135deg, #065F46, #059669)'
          : 'linear-gradient(135deg, #1E40AF, #2563EB)',
        borderRadius: 12, padding: '1.25rem 1.5rem',
        color: '#fff', marginBottom: '1.25rem',
        boxShadow: '0 4px 16px rgba(37,99,235,.25)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
          <span style={{ fontSize: '1.5rem' }}>
            {finalized ? '✅' : '📋'}
          </span>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>
              {finalized ? 'Consultation terminée' : 'Fin de consultation'}
            </div>
            <div style={{ opacity: 0.85, fontSize: '0.82rem' }}>
              {patientName} · {formatDuration(callDuration)}
            </div>
          </div>
        </div>
        {finalized && (
          <div style={{
            background: 'rgba(255,255,255,.18)', borderRadius: 7,
            padding: '0.45rem 0.8rem', fontSize: '0.78rem', marginTop: '0.35rem',
          }}>
            ✓ Compte-rendu finalisé — conservé dans votre historique de consultations
          </div>
        )}
      </div>

      {/* ── Diagnostic posé ── */}
      <Card style={{ marginBottom: '1.25rem' }}>
        <SectionTitle icon="🔬" label="Diagnostic posé" color={S.primary} />

        {!hasAnyClinicalData ? (
          <div style={{
            background: '#FEF9C3', border: '1px solid #FDE68A',
            borderRadius: 8, padding: '0.75rem 1rem',
            color: '#92400E', fontSize: '0.82rem',
          }}>
            ⚠️ Aucune donnée clinique saisie pendant la consultation.
            Vous pouvez encore compléter le compte-rendu avant de finaliser.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem' }}>
            <DiagRow label="Motif"           value={report?.chiefComplaint} />
            <DiagRow label="Symptômes"       value={report?.symptoms} />
            <DiagRow label="Observations"    value={report?.clinicalFindings} />
            {diag.primary && (
              <div style={{
                background: '#EFF6FF', border: '1px solid #BFDBFE',
                borderRadius: 8, padding: '0.7rem 1rem', marginTop: '0.35rem',
              }}>
                <div style={{ fontWeight: 800, color: S.primary, fontSize: '0.95rem' }}>
                  {diag.primary}
                </div>
                {diag.icdCode && (
                  <div style={{ fontSize: '0.75rem', color: S.textMuted, marginTop: '0.15rem' }}>
                    Code CIM-10 : {diag.icdCode}
                  </div>
                )}
              </div>
            )}
            {report?.patientNotes && (
              <div style={{ marginTop: '0.5rem' }}>
                <DiagRow label="Notes pour le patient" value={report.patientNotes} />
              </div>
            )}
          </div>
        )}
      </Card>

      {/* ── Actions après consultation ── */}
      <Card style={{ marginBottom: '1.25rem' }}>
        <SectionTitle icon="⚡" label="Que voulez-vous faire ?" color={S.textMuted} />

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>

          <ActionButton
            icon="💊"
            label="Nouvelle ordonnance"
            description={`Prescrire des médicaments pour ${patientName}`}
            color="#7C3AED"
            onClick={() => navigate('/doctor/prescriptions')}
          />

          <ActionButton
            icon="🔄"
            label="Renouveler un traitement"
            description="Prolonger un traitement en cours du patient"
            color={S.primary}
            onClick={() => navigate('/doctor/patients/treatments')}
          />

          <ActionButton
            icon="⛔"
            label="Arrêter un traitement"
            description="Interrompre un traitement actif du patient"
            color={S.danger}
            onClick={() => navigate('/doctor/patients/treatments')}
          />

          <ActionButton
            icon="🧪"
            label="Demander un examen"
            description="Prescrire un bilan biologique, imagerie ou autre"
            color={S.warning}
            onClick={() => navigate('/doctor/documents')}
          />

          <ActionButton
            icon="📅"
            label="Planifier un suivi"
            description="Créer un prochain rendez-vous avec ce patient"
            color={S.success}
            onClick={() => navigate('/doctor/calendar')}
          />

        </div>
      </Card>

      {/* ── Pied de fiche : statut + fermer ── */}
      <Card>
        {/* Statut de l'enregistrement */}
        {finalizing && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: '0.6rem',
            color: S.textMuted, fontSize: '0.82rem', marginBottom: '0.85rem',
          }}>
            <div style={{
              width: 16, height: 16, border: `2px solid ${S.primary}`,
              borderTopColor: 'transparent', borderRadius: '50%',
              animation: 'spin .7s linear infinite', flexShrink: 0,
            }} />
            Enregistrement du compte-rendu…
          </div>
        )}

        {error && (
          <div style={{
            background: '#FEF3C7', border: '1px solid #FDE68A',
            borderRadius: 8, padding: '0.6rem 0.9rem',
            color: '#92400E', fontSize: '0.82rem', marginBottom: '0.85rem',
            display: 'flex', alignItems: 'flex-start', gap: '0.5rem',
          }}>
            <span style={{ flexShrink: 0 }}>⚠️</span>
            <span>{error} Le compte-rendu sera tout de même accessible depuis votre historique.</span>
          </div>
        )}

        {finalized && !error && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: '0.5rem',
            color: S.success, fontSize: '0.82rem',
            fontWeight: 600, marginBottom: '0.85rem',
          }}>
            ✅ Compte-rendu enregistré dans votre historique de consultations.
          </div>
        )}

        <button
          onClick={onDone}
          style={{
            width: '100%', padding: '0.85rem',
            background: S.primary, color: '#fff',
            border: 'none', borderRadius: 9,
            fontWeight: 700, fontSize: '0.92rem',
            cursor: 'pointer',
          }}
        >
          Fermer
        </button>
      </Card>

    </div>
  );
};

export default PostCallSummary;