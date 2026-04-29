// components/ConsultationPanel.js
//
// ─── PANNEAU LATÉRAL PENDANT LA TÉLÉCONSULTATION ─────────────────────────────
//
// Intégré dans DoctorCalling.js pendant l'appel vidéo.
//
// Props :
//   appointmentId  {string}   — ID du rendez-vous en cours
//   patientId      {string}   — ID du patient
//   patientName    {string}   — Nom affiché du patient
//   reportId       {string}   — ID du ConsultationReport (créé par /init)
//   callDuration   {number}   — Durée en secondes (depuis useWebRTCCall)
//   onClose        {function} — Fermer le panneau
//
// 2 onglets :
//   📋 Dossier   → lecture seule : allergies sévères, traitements actifs,
//                  signes vitaux, antécédents, ordonnances récentes
//   📝 Diagnostic → saisie du médecin (4 champs) + auto-save toutes les 30s
//
// IMPORTANT : aucun formulaire médicament ici.
// Les prescriptions se font dans DoctorPrescriptions.js après la consultation.
//
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { API_BASE_URL } from './config';

const api = axios.create({ baseURL: `${API_BASE_URL}`, timeout: 15000 });
api.interceptors.request.use(cfg => {
  const t = localStorage.getItem('token');
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

// ─── Palette cohérente avec DoctorCalling ────────────────────────────────────
const C = {
  primary:    '#3B82F6',
  success:    '#10B981',
  warning:    '#F59E0B',
  danger:     '#EF4444',
  surface:    '#1E293B',
  surfaceAlt: '#0F172A',
  border:     '#334155',
  text:       '#F1F5F9',
  textMuted:  '#94A3B8',
  badge: {
    red:    { bg: '#7F1D1D', text: '#FCA5A5' },
    orange: { bg: '#7C2D12', text: '#FED7AA' },
    blue:   { bg: '#1E3A5F', text: '#93C5FD' },
    gray:   { bg: '#1E293B', text: '#94A3B8' },
  },
};

// ─── Composants UI ────────────────────────────────────────────────────────────

const Section = ({ title, icon, children, accent = C.primary }) => (
  <div style={{ marginBottom: '1.2rem' }}>
    <div style={{
      display: 'flex', alignItems: 'center', gap: '0.4rem',
      fontSize: '0.7rem', fontWeight: 700, color: accent,
      textTransform: 'uppercase', letterSpacing: '0.08em',
      marginBottom: '0.5rem', paddingBottom: '0.35rem',
      borderBottom: `1px solid ${C.border}`,
    }}>
      <span>{icon}</span>{title}
    </div>
    {children}
  </div>
);

const Badge = ({ label, variant = 'gray' }) => {
  const v = C.badge[variant] || C.badge.gray;
  return (
    <span style={{
      display: 'inline-block',
      background: v.bg, color: v.text,
      borderRadius: 12, padding: '0.1rem 0.5rem',
      fontSize: '0.68rem', fontWeight: 600,
    }}>
      {label}
    </span>
  );
};

const Empty = ({ msg }) => (
  <p style={{ color: C.textMuted, fontStyle: 'italic', fontSize: '0.78rem', margin: '0.25rem 0' }}>
    {msg}
  </p>
);

const Field = ({ label, value, onChange, rows = 3, placeholder }) => (
  <div style={{ marginBottom: '0.85rem' }}>
    <label style={{
      display: 'block', fontSize: '0.68rem', fontWeight: 700,
      color: C.textMuted, marginBottom: '0.25rem',
      textTransform: 'uppercase', letterSpacing: '0.07em',
    }}>
      {label}
    </label>
    <textarea
      value={value}
      onChange={e => onChange(e.target.value)}
      rows={rows}
      placeholder={placeholder}
      style={{
        width: '100%', boxSizing: 'border-box',
        background: C.surfaceAlt, color: C.text,
        border: `1px solid ${C.border}`, borderRadius: 7,
        padding: '0.55rem 0.7rem', fontSize: '0.82rem',
        resize: 'vertical', outline: 'none', lineHeight: 1.5,
        fontFamily: 'inherit', transition: 'border-color 0.15s',
      }}
      onFocus={e => e.target.style.borderColor = C.primary}
      onBlur={e  => e.target.style.borderColor = C.border}
    />
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// ONGLET 1 — Dossier patient (lecture seule)
// ─────────────────────────────────────────────────────────────────────────────

const DossierTab = ({ patientId }) => {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!patientId) return;
    
    const safe = p => p.catch(err => {
      console.warn('API call failed:', err?.response?.status, err?.config?.url);
      return null;
    });

    Promise.all([
      safe(api.get(`/patients/${patientId}/allergies`)),
      safe(api.get(`/patients/${patientId}/treatments`)),
      safe(api.get(`/patients/${patientId}/vital-signs`)),
      safe(api.get(`/patients/${patientId}`)),
      safe(api.get(`/prescriptions/patient/${patientId}/history`)),
    ]).then(([aRes, tRes, vsRes, pRes, rxRes]) => {
      // CORRECTION CRITIQUE : S'assurer que prescriptions est toujours un tableau
      let prescriptionsData = [];
      
      // Gérer différents formats de réponse possibles
      if (rxRes?.data?.data) {
        prescriptionsData = rxRes.data.data;
      } else if (rxRes?.data) {
        prescriptionsData = rxRes.data;
      } else if (Array.isArray(rxRes)) {
        prescriptionsData = rxRes;
      }
      
      // Forcer en tableau si ce n'est pas déjà le cas
      if (!Array.isArray(prescriptionsData)) {
        console.warn('Prescriptions data is not an array, forcing empty array');
        prescriptionsData = [];
      }
      
      setData({
        allergies:     aRes?.data?.data?.allergies    || aRes?.data?.allergies || [],
        treatments:    tRes?.data?.patient?.currentTreatments || tRes?.data?.currentTreatments || [],
        vitalSigns:    vsRes?.data?.patient?.vitalSigns || (Array.isArray(vsRes?.data) ? vsRes.data : []),
        history:       pRes?.data?.medicalHistory || [],
        prescriptions: prescriptionsData,
      });
      setLoading(false);
    }).catch(err => {
      console.error('Erreur chargement dossier:', err);
      setData({
        allergies: [],
        treatments: [],
        vitalSigns: [],
        history: [],
        prescriptions: [],
      });
      setLoading(false);
    });
  }, [patientId]);

  if (loading) return (
    <div style={{ textAlign: 'center', padding: '2rem 0', color: C.textMuted, fontSize: '0.82rem' }}>
      <div style={{
        width: 26, height: 26, border: `2px solid ${C.primary}`,
        borderTopColor: 'transparent', borderRadius: '50%',
        animation: 'spin .7s linear infinite', margin: '0 auto 0.6rem',
      }} />
      Chargement du dossier…
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );

  if (!data) return <Empty msg="Impossible de charger le dossier" />;

  const severeAllergies   = (data.allergies || []).filter(a => a.severity === 'sévère' || a.severity === 'anaphylaxie');
  const activeTreatments  = (data.treatments || []).filter(t => t.active !== false);
  const latestVS          = (data.vitalSigns || []).length > 0
    ? (data.vitalSigns || []).reduce((a, b) => new Date(a.date) > new Date(b.date) ? a : b)
    : null;
  // CORRECTION : data.prescriptions est maintenant TOUJOURS un tableau
  const lastPrescriptions = (data.prescriptions || []).slice(0, 3);

  return (
    <div style={{ padding: '0 0.2rem' }}>

      {/* Alerte allergies sévères — toujours visible en premier */}
      {severeAllergies.length > 0 && (
        <div style={{
          background: '#7F1D1D', border: '1px solid #DC2626',
          borderRadius: 8, padding: '0.6rem 0.9rem', marginBottom: '1rem',
        }}>
          <div style={{ color: '#FCA5A5', fontWeight: 700, fontSize: '0.78rem', marginBottom: '0.25rem' }}>
            🚨 ALLERGIE SÉVÈRE / ANAPHYLAXIE
          </div>
          {severeAllergies.map((a, i) => (
            <div key={i} style={{ color: '#FECACA', fontSize: '0.75rem' }}>
              {a.allergen || a.name} — {a.severity}
            </div>
          ))}
        </div>
      )}

      {/* Toutes les allergies */}
      <Section title="Allergies" icon="⚠️" accent={C.warning}>
        {(data.allergies || []).length === 0
          ? <Empty msg="Aucune allergie enregistrée" />
          : (data.allergies || []).map((a, i) => (
            <div key={i} style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '0.28rem 0', borderBottom: `1px solid ${C.border}22`,
            }}>
              <span style={{ color: C.text, fontSize: '0.8rem' }}>
                {a.allergen || a.name}
              </span>
              <Badge
                label={a.severity || 'inconnue'}
                variant={
                  a.severity === 'anaphylaxie' ? 'red' :
                  a.severity === 'sévère'      ? 'red' :
                  a.severity === 'modérée'     ? 'orange' : 'gray'
                }
              />
            </div>
          ))
        }
      </Section>

      {/* Traitements actifs */}
      <Section title={`Traitements actifs (${activeTreatments.length})`} icon="💊" accent={C.primary}>
        {activeTreatments.length === 0
          ? <Empty msg="Aucun traitement actif" />
          : activeTreatments.map((t, i) => (
            <div key={i} style={{ padding: '0.3rem 0', borderBottom: `1px solid ${C.border}22` }}>
              <div style={{ color: C.text, fontSize: '0.8rem', fontWeight: 500 }}>
                {t.name || t.medicationName}
              </div>
              <div style={{ color: C.textMuted, fontSize: '0.72rem' }}>
                {[t.dosage, t.frequency].filter(Boolean).join(' — ')}
              </div>
            </div>
          ))
        }
      </Section>

      {/* Signes vitaux récents */}
      <Section title="Derniers signes vitaux" icon="❤️" accent={C.danger}>
        {!latestVS
          ? <Empty msg="Aucune mesure enregistrée" />
          : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem' }}>
              {[
                { label: 'Tension',   val: latestVS.bloodPressure?.systolic ? `${latestVS.bloodPressure.systolic}/${latestVS.bloodPressure.diastolic} mmHg` : null },
                { label: 'FC',        val: latestVS.heartRate        ? `${latestVS.heartRate} bpm`    : null },
                { label: 'Temp.',     val: latestVS.temperature      ? `${latestVS.temperature} °C`  : null },
                { label: 'SpO₂',      val: latestVS.oxygenSaturation ? `${latestVS.oxygenSaturation}%` : null },
                { label: 'Poids',     val: latestVS.weight           ? `${latestVS.weight} kg`       : null },
                { label: 'Glycémie',  val: latestVS.bloodSugar       ? `${latestVS.bloodSugar} mg/dL`: null },
              ].filter(r => r.val).map((r, i) => (
                <div key={i} style={{
                  background: C.surfaceAlt, borderRadius: 5, padding: '0.3rem 0.55rem',
                }}>
                  <div style={{ color: C.textMuted, fontSize: '0.65rem', fontWeight: 600 }}>{r.label}</div>
                  <div style={{ color: C.text, fontSize: '0.8rem', fontWeight: 500 }}>{r.val}</div>
                </div>
              ))}
            </div>
          )
        }
        {latestVS?.date && (
          <div style={{ color: C.textMuted, fontSize: '0.68rem', marginTop: '0.35rem' }}>
            Mesuré le {new Date(latestVS.date).toLocaleDateString('fr-FR')}
          </div>
        )}
      </Section>

      {/* Antécédents */}
      <Section title="Antécédents" icon="📋" accent={C.textMuted}>
        {(data.history || []).length === 0
          ? <Empty msg="Aucun antécédent enregistré" />
          : (data.history || []).slice(0, 5).map((h, i) => (
            <div key={i} style={{
              display: 'flex', gap: '0.45rem',
              padding: '0.28rem 0', borderBottom: `1px solid ${C.border}22`,
            }}>
              <span style={{ fontSize: '0.8rem', flexShrink: 0 }}>
                {{ chirurgie: '🔪', hospitalisation: '🏥', maladie: '🤒', accident: '🚑' }[h.type] || '📌'}
              </span>
              <div>
                <div style={{ color: C.text, fontSize: '0.78rem' }}>{h.description || h.title}</div>
                {h.date && <div style={{ color: C.textMuted, fontSize: '0.68rem' }}>
                  {new Date(h.date).toLocaleDateString('fr-FR')}
                </div>}
              </div>
            </div>
          ))
        }
      </Section>

      {/* Ordonnances récentes */}
      <Section title="Ordonnances récentes" icon="📄" accent={C.primary}>
        {lastPrescriptions.length === 0
          ? <Empty msg="Aucune ordonnance antérieure" />
          : lastPrescriptions.map((rx, i) => (
            <div key={i} style={{
              background: C.surfaceAlt, borderRadius: 6,
              padding: '0.45rem 0.65rem', marginBottom: '0.35rem',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.15rem' }}>
                <span style={{ color: C.textMuted, fontSize: '0.68rem' }}>
                  {rx.issuedAt ? new Date(rx.issuedAt).toLocaleDateString('fr-FR') : 
                   rx.createdAt ? new Date(rx.createdAt).toLocaleDateString('fr-FR') : '—'}
                </span>
                {rx.status && <Badge label={rx.status === 'issued' ? 'Signée' : rx.status} variant="blue" />}
              </div>
              {(rx.medications || []).slice(0, 2).map((m, j) => (
                <div key={j} style={{ color: C.text, fontSize: '0.75rem' }}>
                  • {m.name}{m.dosage ? ` — ${m.dosage}` : ''}
                </div>
              ))}
              {(rx.medications || []).length > 2 && (
                <div style={{ color: C.textMuted, fontSize: '0.7rem' }}>
                  +{(rx.medications || []).length - 2} autre(s)
                </div>
              )}
            </div>
          ))
        }
      </Section>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// ONGLET 2 — Diagnostic (saisie médecin, 4 champs uniquement)
// ─────────────────────────────────────────────────────────────────────────────

const DiagnosticTab = ({ reportId, callDuration, onSaveStatus, formDataRef }) => {
  const [form, setForm] = useState({
    chiefComplaint:   '',
    symptoms:         '',
    clinicalFindings: '',
    diagnosis:        { primary: '' },
    patientNotes:     '',
  });

  const [saving, setSaving] = useState(false);
  const [saved,  setSaved]  = useState(false);
  const [error,  setError]  = useState(null);

  const formRef     = useRef(form);
  const durationRef = useRef(callDuration);

  useEffect(() => { 
    formRef.current = form;
    if (formDataRef) formDataRef.current = form;
  }, [form, formDataRef]);
  
  useEffect(() => { durationRef.current = callDuration; }, [callDuration]);

  // Charger les données existantes (reconnexion possible)
  useEffect(() => {
    if (!reportId) return;
    api.get(`/consultation-reports/${reportId}`)
      .then(res => {
        const r = res.data?.data;
        if (!r) return;
        setForm({
          chiefComplaint:   r.chiefComplaint   || '',
          symptoms:         r.symptoms         || '',
          clinicalFindings: r.clinicalFindings || '',
          diagnosis:        { primary: r.diagnosis?.primary || '' },
          patientNotes:     r.patientNotes     || '',
        });
      })
      .catch(() => {});
  }, [reportId]);

  const set = (key, val) => setForm(p => ({ ...p, [key]: val }));

  return (
    <div style={{ padding: '0 0.2rem' }}>

      <Field
        label="Motif de consultation"
        value={form.chiefComplaint}
        onChange={v => set('chiefComplaint', v)}
        rows={2}
        placeholder="Raison principale de la consultation…"
      />

      <Field
        label="Symptômes rapportés"
        value={form.symptoms}
        onChange={v => set('symptoms', v)}
        rows={3}
        placeholder="Symptômes décrits par le patient…"
      />

      <Field
        label="Observations cliniques"
        value={form.clinicalFindings}
        onChange={v => set('clinicalFindings', v)}
        rows={2}
        placeholder="Examen clinique, constantes observées…"
      />

      <Field
        label="🔬 Diagnostic"
        value={form.diagnosis.primary}
        onChange={v => setForm(p => ({ ...p, diagnosis: { primary: v } }))}
        rows={2}
        placeholder="Diagnostic retenu…"
      />

      <Field
        label="Notes pour le patient"
        value={form.patientNotes}
        onChange={v => set('patientNotes', v)}
        rows={2}
        placeholder="Conseils, règles hygiéno-diététiques, points à surveiller…"
      />

      <div style={{ height: '2rem' }} />

    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// COMPOSANT PRINCIPAL — ConsultationPanel
// ─────────────────────────────────────────────────────────────────────────────

const ConsultationPanel = ({
  appointmentId,
  patientId,
  patientName = 'Patient',
  reportId,
  callDuration = 0,
  onClose,
  formDataRef,
}) => {
  const [activeTab, setActiveTab] = useState('dossier');

  const tabs = [
    { id: 'dossier',    label: 'Dossier',    icon: '📋' },
    { id: 'diagnostic', label: 'Diagnostic', icon: '🔬' },
  ];

  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      height: '100%', background: C.surface, color: C.text,
      fontFamily: "'Inter', sans-serif",
    }}>
      <div style={{
        padding: '0.7rem 0.9rem',
        borderBottom: `1px solid ${C.border}`,
        flexShrink: 0,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>🏥 Consultation</div>
            <div style={{ color: C.textMuted, fontSize: '0.72rem' }}>{patientName}</div>
          </div>
          {onClose && (
            <button onClick={onClose} style={{
              background: 'none', border: 'none', color: C.textMuted,
              fontSize: '1rem', cursor: 'pointer', padding: '0.2rem',
              lineHeight: 1,
            }}>✕</button>
          )}
        </div>

        <div style={{ display: 'flex', gap: '0.3rem', marginTop: '0.55rem' }}>
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              style={{
                flex: 1,
                background: activeTab === t.id ? C.primary : 'transparent',
                border: `1px solid ${activeTab === t.id ? C.primary : C.border}`,
                borderRadius: 6, padding: '0.3rem',
                color: activeTab === t.id ? '#fff' : C.textMuted,
                fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer',
                transition: 'all 0.15s',
              }}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '0.85rem 0.8rem' }}>
        {activeTab === 'dossier' && (
          <DossierTab patientId={patientId} />
        )}
        {activeTab === 'diagnostic' && (
          <DiagnosticTab
            reportId={reportId}
            callDuration={callDuration}
            formDataRef={formDataRef}
          />
        )}
      </div>
    </div>
  );
};

export default ConsultationPanel;