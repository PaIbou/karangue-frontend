// AdminDashboard.js — KARANGUE Admin — v2
//
// Corrections v2 :
//   - Mise à jour OPTIMISTE sur suspend/delete (UI instantanée, pas de re-fetch)
//   - Compteurs par type dans l'onglet Utilisateurs
//   - Rafraîchissement automatique du tableau de bord au retour sur l'onglet
//   - Bouton "Rafraîchir" visible sur chaque onglet
//   - Indicateur "dernière mise à jour"
//   - Gestion propre du chargement par action (spinner inline)

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from './config';

const API = axios.create({ baseURL: `${API_BASE_URL}` });
API.interceptors.request.use(cfg => {
  const t = localStorage.getItem('token');
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

// ─── Palette ─────────────────────────────────────────────────────────────────
const C = {
  bg:      '#0F1117',
  surface: '#1A1D27',
  card:    '#21253A',
  border:  '#2E3347',
  primary: '#6366F1',
  success: '#10B981',
  warning: '#F59E0B',
  danger:  '#EF4444',
  text:    '#F1F5F9',
  textMid: '#94A3B8',
  textMute:'#4B5563',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
const fmt = (d) => {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fr-FR', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
};
const fmtDate = (d) => {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
};
const fmtDur = (s) => {
  if (!s || s <= 0) return '—';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`;
};
const fmtTime = (d) => {
  if (!d) return '';
  return new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
};

// ─── Composants UI ────────────────────────────────────────────────────────────
const Badge = ({ color, children }) => (
  <span style={{
    background: color + '22', color, border: `1px solid ${color}44`,
    padding: '2px 10px', borderRadius: 20, fontSize: 11, fontWeight: 700,
    letterSpacing: '0.04em', whiteSpace: 'nowrap',
  }}>{children}</span>
);

const StatCard = ({ icon, label, value, color, sub }) => (
  <div style={{
    background: C.card, borderRadius: 14, padding: '1.4rem 1.5rem',
    border: `1px solid ${C.border}`, position: 'relative', overflow: 'hidden',
    transition: 'transform .15s', cursor: 'default',
  }}
    onMouseOver={e => e.currentTarget.style.transform = 'translateY(-2px)'}
    onMouseOut={e => e.currentTarget.style.transform = 'none'}
  >
    <div style={{
      position: 'absolute', top: 0, right: 0, width: 90, height: 90,
      background: `radial-gradient(circle at 80% 20%, ${color}22, transparent 70%)`,
    }} />
    <div style={{ fontSize: 22, marginBottom: 8 }}>{icon}</div>
    <div style={{ fontSize: '1.9rem', fontWeight: 800, color, lineHeight: 1 }}>{value}</div>
    <div style={{ color: C.text, fontWeight: 600, fontSize: '0.85rem', marginTop: 6 }}>{label}</div>
    {sub && <div style={{ color: C.textMid, fontSize: '0.72rem', marginTop: 3 }}>{sub}</div>}
  </div>
);

const Btn = ({ children, onClick, color = C.primary, outline = false, small = false, disabled = false, loading = false }) => (
  <button onClick={onClick} disabled={disabled || loading} style={{
    padding: small ? '0.3rem 0.8rem' : '0.55rem 1.2rem',
    borderRadius: 8, border: outline ? `1px solid ${color}` : 'none',
    background: outline ? 'transparent' : color,
    color: outline ? color : 'white',
    fontWeight: 600, fontSize: small ? '0.75rem' : '0.82rem',
    cursor: (disabled || loading) ? 'not-allowed' : 'pointer',
    opacity: (disabled || loading) ? 0.6 : 1, transition: 'all .15s',
    whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
  }}
    onMouseOver={e => { if (!disabled && !loading) e.currentTarget.style.opacity = '0.82'; }}
    onMouseOut={e => { if (!disabled && !loading) e.currentTarget.style.opacity = '1'; }}
  >
    {loading ? <span style={{ display: 'inline-block', width: 12, height: 12, border: '2px solid currentColor', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin .7s linear infinite' }} /> : null}
    {children}
  </button>
);

const RefreshBar = ({ lastUpdate, onRefresh, loading }) => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.75rem', marginBottom: '1.25rem' }}>
    {lastUpdate && (
      <span style={{ color: C.textMute, fontSize: '0.72rem' }}>
        Mis à jour à {fmtTime(lastUpdate)}
      </span>
    )}
    <Btn small outline color={C.textMid} onClick={onRefresh} loading={loading}>
      🔄 Rafraîchir
    </Btn>
  </div>
);

const InputField = ({ value, onChange, placeholder, style = {} }) => (
  <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
    style={{
      background: C.card, border: `1px solid ${C.border}`, borderRadius: 8,
      padding: '0.5rem 0.9rem', color: C.text, fontSize: '0.82rem', outline: 'none',
      width: '100%', boxSizing: 'border-box', ...style,
    }}
  />
);

const SelectField = ({ value, onChange, children, style = {} }) => (
  <select value={value} onChange={e => onChange(e.target.value)} style={{
    background: C.card, border: `1px solid ${C.border}`, borderRadius: 8,
    padding: '0.5rem 0.9rem', color: C.text, fontSize: '0.82rem',
    outline: 'none', cursor: 'pointer', ...style,
  }}>{children}</select>
);

const TableHead = ({ cols }) => (
  <thead>
    <tr style={{ borderBottom: `1px solid ${C.border}` }}>
      {cols.map(h => (
        <th key={h} style={{
          padding: '0.85rem 1.1rem', textAlign: 'left',
          color: C.textMid, fontSize: '0.7rem', fontWeight: 700,
          textTransform: 'uppercase', letterSpacing: '0.07em',
          background: C.surface, whiteSpace: 'nowrap',
        }}>{h}</th>
      ))}
    </tr>
  </thead>
);

const Pagination = ({ page, pages, setPage }) => pages <= 1 ? null : (
  <div style={{ padding: '0.85rem 1.25rem', borderTop: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'flex-end' }}>
    <Btn small outline color={C.textMid} onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>←</Btn>
    <span style={{ color: C.textMid, fontSize: '0.8rem' }}>{page} / {pages}</span>
    <Btn small outline color={C.textMid} onClick={() => setPage(p => Math.min(pages, p + 1))} disabled={page === pages}>→</Btn>
  </div>
);

const ConfirmModal = ({ title, message, onConfirm, onCancel, danger = true }) => (
  <div style={{
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999,
  }}>
    <div style={{
      background: C.card, borderRadius: 14, padding: '2rem', maxWidth: 420, width: '90%',
      border: `1px solid ${C.border}`, boxShadow: '0 24px 60px rgba(0,0,0,0.5)',
    }}>
      <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>{danger ? '⚠️' : 'ℹ️'}</div>
      <h3 style={{ color: C.text, margin: '0 0 0.75rem', fontSize: '1.05rem' }}>{title}</h3>
      <p style={{ color: C.textMid, margin: '0 0 1.5rem', fontSize: '0.875rem', lineHeight: 1.6 }}>{message}</p>
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
        <Btn onClick={onCancel} outline color={C.textMid}>Annuler</Btn>
        <Btn onClick={onConfirm} color={danger ? C.danger : C.primary}>{danger ? 'Confirmer' : 'OK'}</Btn>
      </div>
    </div>
  </div>
);

const Toast = ({ message, type, onClose }) => {
  useEffect(() => { const t = setTimeout(onClose, 3500); return () => clearTimeout(t); }, [onClose]);
  const color = type === 'error' ? C.danger : type === 'warning' ? C.warning : C.success;
  return (
    <div style={{
      position: 'fixed', bottom: 24, right: 24, zIndex: 9999,
      background: C.card, border: `1px solid ${color}`, borderRadius: 10,
      padding: '0.85rem 1.25rem', color: C.text, fontSize: '0.875rem', fontWeight: 500,
      boxShadow: `0 8px 32px ${color}33`, display: 'flex', alignItems: 'center',
      gap: '0.6rem', animation: 'slideUp .3s ease', maxWidth: 380,
    }}>
      <span style={{ color }}>{type === 'error' ? '❌' : type === 'warning' ? '⚠️' : '✅'}</span>
      <span style={{ flex: 1 }}>{message}</span>
      <button onClick={onClose} style={{ background: 'none', border: 'none', color: C.textMid, cursor: 'pointer', fontSize: '1rem' }}>✕</button>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// ONGLET 1 — DASHBOARD
// ─────────────────────────────────────────────────────────────────────────────
const TabDashboard = ({ stats, recentUsers, recentAppointments, onRefresh, refreshing }) => (
  <div>
    <RefreshBar lastUpdate={stats._loadedAt} onRefresh={onRefresh} loading={refreshing} />

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
      <StatCard icon="🏥" label="Patients inscrits"     value={stats.totalPatients ?? 0}          color={C.primary}  sub="Total plateforme" />
      <StatCard icon="👨‍⚕️" label="Médecins actifs"      value={stats.totalDoctors ?? 0}           color={C.success}  sub="Comptes validés" />
      <StatCard icon="📅" label="Rendez-vous totaux"    value={stats.totalAppointments ?? 0}      color={C.warning}  sub="Depuis l'ouverture" />
      <StatCard icon="🎥" label="Consultations"         value={stats.totalConsultations ?? '—'}   color="#8B5CF6"    sub="Téléconsultations finalisées" />
      <StatCard icon="📆" label="RDV aujourd'hui"       value={stats.todayAppointments ?? 0}      color="#EC4899"    sub="Programmés" />
      <StatCard icon="⏳" label="Créneaux sans patient" value={stats.pendingAppointments ?? 0}    color="#6366F1"    sub="En attente" />
    </div>

    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
      {/* Derniers inscrits */}
      <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, overflow: 'hidden' }}>
        <div style={{ padding: '1rem 1.4rem', borderBottom: `1px solid ${C.border}`, fontWeight: 700, color: C.text, fontSize: '0.875rem' }}>
          👥 Derniers inscrits
        </div>
        <div style={{ maxHeight: 380, overflowY: 'auto' }}>
          {recentUsers.length === 0
            ? <div style={{ padding: '2rem', color: C.textMid, textAlign: 'center', fontSize: '0.82rem' }}>Aucun utilisateur récent</div>
            : recentUsers.map(u => (
              <div key={u._id} style={{ padding: '0.85rem 1.4rem', borderBottom: `1px solid ${C.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 600, color: C.text, fontSize: '0.85rem' }}>{u.firstname} {u.lastname}</div>
                  <div style={{ color: C.textMid, fontSize: '0.72rem', marginTop: 2 }}>{u.email}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <Badge color={u.userType === 'medecin' ? C.success : u.userType === 'admin' ? '#8B5CF6' : C.primary}>
                    {u.userType === 'medecin' ? 'Médecin' : u.userType === 'admin' ? 'Admin' : 'Patient'}
                  </Badge>
                  <div style={{ color: C.textMute, fontSize: '0.68rem', marginTop: 3 }}>{fmtDate(u.createdAt)}</div>
                </div>
              </div>
            ))}
        </div>
      </div>

      {/* RDV récents */}
      <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, overflow: 'hidden' }}>
        <div style={{ padding: '1rem 1.4rem', borderBottom: `1px solid ${C.border}`, fontWeight: 700, color: C.text, fontSize: '0.875rem' }}>
          📅 Rendez-vous récents
        </div>
        <div style={{ maxHeight: 380, overflowY: 'auto' }}>
          {recentAppointments.length === 0
            ? <div style={{ padding: '2rem', color: C.textMid, textAlign: 'center', fontSize: '0.82rem' }}>Aucun rendez-vous récent</div>
            : recentAppointments.map(a => (
              <div key={a._id} style={{ padding: '0.85rem 1.4rem', borderBottom: `1px solid ${C.border}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
                  <div>
                    <div style={{ fontWeight: 600, color: C.text, fontSize: '0.85rem' }}>Dr. {a.doctor?.firstname} {a.doctor?.lastname}</div>
                    <div style={{ color: C.textMid, fontSize: '0.72rem' }}>
                      {a.patient ? `avec ${a.patient.firstname} ${a.patient.lastname}` : 'Créneau libre'}
                    </div>
                  </div>
                  <Badge color={a.status === 'completed' ? C.success : a.status === 'cancelled' ? C.danger : a.patient ? C.primary : C.warning}>
                    {a.status === 'completed' ? 'Terminé' : a.status === 'cancelled' ? 'Annulé' : a.patient ? 'Confirmé' : 'Libre'}
                  </Badge>
                </div>
                <div style={{ color: C.textMute, fontSize: '0.68rem' }}>{fmt(a.date)}</div>
              </div>
            ))}
        </div>
      </div>
    </div>
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// ONGLET 2 — UTILISATEURS
// ─────────────────────────────────────────────────────────────────────────────
const TabUsers = ({ toast }) => {
  const [users,      setUsers]      = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [actionId,   setActionId]   = useState(null); // id de l'user en cours d'action
  const [search,     setSearch]     = useState('');
  const [filterType, setFilterType] = useState('all');
  const [confirm,    setConfirm]    = useState(null);
  const [page,       setPage]       = useState(1);
  const PER_PAGE = 15;

  const load = useCallback(async (silent = false) => {
    try {
      silent ? setRefreshing(true) : setLoading(true);
      const res = await API.get('/admin/users');
      const raw = res.data?.users || res.data?.data || res.data;
      setUsers(Array.isArray(raw) ? raw : []);
      setLastUpdate(new Date());
    } catch { toast('Erreur chargement utilisateurs', 'error'); }
    finally { setLoading(false); setRefreshing(false); }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  // ── MISE À JOUR OPTIMISTE : on modifie le state local IMMÉDIATEMENT ─────────
  const handleSuspend = async (user) => {
    setConfirm(null);
    setActionId(user._id);
    const newState = !user.suspended;

    // 1. Mettre à jour l'UI instantanément
    setUsers(prev => prev.map(u =>
      u._id === user._id ? { ...u, suspended: newState } : u
    ));

    try {
      await API.put(`/admin/users/${user._id}/suspend`, { suspended: newState });
      toast(`Compte ${newState ? 'suspendu' : 'réactivé'} — ${user.firstname} ${user.lastname}`);
    } catch {
      // 2. Annuler si le serveur répond en erreur (rollback)
      setUsers(prev => prev.map(u =>
        u._id === user._id ? { ...u, suspended: user.suspended } : u
      ));
      toast('Erreur lors de la modification', 'error');
    } finally {
      setActionId(null);
    }
  };

  const handleResetPassword = async (user) => {
    setConfirm(null);
    setActionId(user._id);
    try {
      await API.post(`/admin/users/${user._id}/reset-password`);
      toast(`Email de réinitialisation envoyé à ${user.email}`);
    } catch {
      toast('Erreur lors de l\'envoi de l\'email', 'error');
    } finally {
      setActionId(null);
    }
  };

  const handleDelete = async (user) => {
    setConfirm(null);
    setActionId(user._id);

    // 1. Retirer de la liste immédiatement
    setUsers(prev => prev.filter(u => u._id !== user._id));

    try {
      await API.delete(`/admin/users/${user._id}`);
      toast(`Compte supprimé — ${user.firstname} ${user.lastname}`);
    } catch {
      // 2. Rollback : remettre l'utilisateur si échec
      setUsers(prev => [...prev, user].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
      toast('Erreur lors de la suppression', 'error');
    } finally {
      setActionId(null);
    }
  };

  const filtered = users.filter(u => {
    const matchType = filterType === 'all' || u.userType === filterType;
    const q = search.toLowerCase();
    const matchSearch = !q || `${u.firstname} ${u.lastname} ${u.email}`.toLowerCase().includes(q);
    return matchType && matchSearch;
  });

  const pages     = Math.ceil(filtered.length / PER_PAGE);
  const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  // Compteurs par type (sur la liste complète, pas filtrée)
  const counts = users.reduce((acc, u) => {
    acc[u.userType] = (acc[u.userType] || 0) + 1;
    return acc;
  }, {});

  return (
    <div>
      {/* Compteurs rapides */}
      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        {[
          { label: 'Total',    value: users.length,               color: C.textMid },
          { label: 'Patients', value: counts.patient || 0,        color: C.primary },
          { label: 'Médecins', value: counts.medecin || 0,        color: C.success },
          { label: 'Admins',   value: counts.admin   || 0,        color: '#8B5CF6' },
          { label: 'Suspendus',value: users.filter(u=>u.suspended).length, color: C.danger },
        ].map(c => (
          <div key={c.label} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: '0.5rem 1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <span style={{ color: c.color, fontWeight: 800, fontSize: '1.05rem' }}>{c.value}</span>
            <span style={{ color: C.textMid, fontSize: '0.78rem' }}>{c.label}</span>
          </div>
        ))}
        <div style={{ marginLeft: 'auto' }}>
          <RefreshBar lastUpdate={lastUpdate} onRefresh={() => load(true)} loading={refreshing} />
        </div>
      </div>

      {/* Filtres */}
      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.25rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <InputField value={search} onChange={v => { setSearch(v); setPage(1); }} placeholder="🔍  Rechercher par nom ou email…" style={{ maxWidth: 320 }} />
        <SelectField value={filterType} onChange={v => { setFilterType(v); setPage(1); }}>
          <option value="all">Tous les types</option>
          <option value="patient">Patients</option>
          <option value="medecin">Médecins</option>
          <option value="admin">Admins</option>
        </SelectField>
        <div style={{ marginLeft: 'auto', color: C.textMid, fontSize: '0.8rem' }}>
          {filtered.length} résultat{filtered.length !== 1 ? 's' : ''}
        </div>
      </div>

      <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <TableHead cols={['Utilisateur', 'Email', 'Type', 'Inscription', 'Statut', 'Actions']} />
            <tbody>
              {loading
                ? <tr><td colSpan={6} style={{ padding: '3rem', textAlign: 'center', color: C.textMid }}>Chargement…</td></tr>
                : paginated.length === 0
                ? <tr><td colSpan={6} style={{ padding: '3rem', textAlign: 'center', color: C.textMid }}>Aucun utilisateur trouvé</td></tr>
                : paginated.map((u, i) => (
                  <tr key={u._id} style={{
                    borderBottom: `1px solid ${C.border}`,
                    background: actionId === u._id
                      ? C.primary + '11'
                      : i % 2 === 0 ? 'transparent' : C.surface + '60',
                    opacity: actionId === u._id ? 0.7 : 1,
                    transition: 'all .2s',
                  }}>
                    <td style={{ padding: '0.85rem 1.1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <div style={{
                          width: 34, height: 34, borderRadius: '50%',
                          background: u.suspended
                            ? `linear-gradient(135deg, ${C.textMute}, #374151)`
                            : `linear-gradient(135deg, ${C.primary}, #8B5CF6)`,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          color: 'white', fontWeight: 700, fontSize: '0.8rem', flexShrink: 0,
                        }}>
                          {u.firstname?.[0]}{u.lastname?.[0]}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, color: u.suspended ? C.textMid : C.text, fontSize: '0.85rem' }}>
                            {u.firstname} {u.lastname}
                            {u.suspended && <span style={{ color: C.danger, fontSize: '0.68rem', marginLeft: 6 }}>• suspendu</span>}
                          </div>
                          {u.speciality && <div style={{ color: C.textMid, fontSize: '0.7rem' }}>{u.speciality}</div>}
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '0.85rem 1.1rem', color: C.textMid, fontSize: '0.82rem' }}>{u.email}</td>
                    <td style={{ padding: '0.85rem 1.1rem' }}>
                      <Badge color={u.userType === 'medecin' ? C.success : u.userType === 'admin' ? '#8B5CF6' : C.primary}>
                        {u.userType === 'medecin' ? 'Médecin' : u.userType === 'admin' ? 'Admin' : 'Patient'}
                      </Badge>
                    </td>
                    <td style={{ padding: '0.85rem 1.1rem', color: C.textMid, fontSize: '0.78rem' }}>{fmtDate(u.createdAt)}</td>
                    <td style={{ padding: '0.85rem 1.1rem' }}>
                      <Badge color={u.suspended ? C.danger : C.success}>{u.suspended ? 'Suspendu' : 'Actif'}</Badge>
                    </td>
                    <td style={{ padding: '0.85rem 1.1rem' }}>
                      {u.userType !== 'admin'
                        ? <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <Btn
                              small
                              color={u.suspended ? C.success : C.warning}
                              loading={actionId === u._id}
                              onClick={() => setConfirm({ type: 'suspend', user: u })}
                            >
                              {u.suspended ? '✅ Réactiver' : '⏸ Suspendre'}
                            </Btn>
                            <Btn
                              small color={C.primary} outline
                              loading={actionId === u._id}
                              onClick={() => setConfirm({ type: 'reset-password', user: u })}
                            >
                              🔑 Réinit. mdp
                            </Btn>
                            <Btn
                              small color={C.danger} outline
                              loading={actionId === u._id}
                              onClick={() => setConfirm({ type: 'delete', user: u })}
                            >
                              🗑 Supprimer
                            </Btn>
                          </div>
                        : <span style={{ color: C.textMute, fontSize: '0.72rem' }}>Protégé</span>
                      }
                    </td>
                  </tr>
                ))
              }
            </tbody>
          </table>
        </div>
        <Pagination page={page} pages={pages} setPage={setPage} />
      </div>

      {confirm?.type === 'reset-password' && (
        <ConfirmModal
          title="Réinitialiser le mot de passe ?"
          message={`Un email de réinitialisation sera envoyé à ${confirm.user.firstname} ${confirm.user.lastname} (${confirm.user.email}). L'utilisateur pourra choisir un nouveau mot de passe en cliquant sur le lien.`}
          onConfirm={() => handleResetPassword(confirm.user)}
          onCancel={() => setConfirm(null)}
        />
      )}
      {confirm?.type === 'suspend' && (
        <ConfirmModal
          danger={!confirm.user.suspended}
          title={confirm.user.suspended ? 'Réactiver ce compte ?' : 'Suspendre ce compte ?'}
          message={confirm.user.suspended
            ? `${confirm.user.firstname} ${confirm.user.lastname} pourra à nouveau se connecter et utiliser la plateforme.`
            : `${confirm.user.firstname} ${confirm.user.lastname} ne pourra plus se connecter. Ses données sont conservées.`
          }
          onConfirm={() => handleSuspend(confirm.user)}
          onCancel={() => setConfirm(null)}
        />
      )}
      {confirm?.type === 'delete' && (
        <ConfirmModal
          danger
          title="Supprimer définitivement ce compte ?"
          message={`Cette action est irréversible. Le compte de ${confirm.user.firstname} ${confirm.user.lastname} et toutes ses données associées seront supprimés.`}
          onConfirm={() => handleDelete(confirm.user)}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// ONGLET 3 — RENDEZ-VOUS
// ─────────────────────────────────────────────────────────────────────────────
const TabAppointments = ({ toast }) => {
  const [appointments, setAppointments] = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [refreshing,   setRefreshing]   = useState(false);
  const [lastUpdate,   setLastUpdate]   = useState(null);
  const [search,       setSearch]       = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterPeriod, setFilterPeriod] = useState('all');
  const [page,         setPage]         = useState(1);
  const PER_PAGE = 20;

  const load = useCallback(async (silent = false) => {
    try {
      silent ? setRefreshing(true) : setLoading(true);
      const res = await API.get('/admin/appointments');
      const raw = res.data?.appointments || res.data?.data || res.data;
      setAppointments(Array.isArray(raw) ? raw : []);
      setLastUpdate(new Date());
    } catch { toast('Erreur chargement rendez-vous', 'error'); }
    finally { setLoading(false); setRefreshing(false); }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const filtered = appointments.filter(a => {
    const q = search.toLowerCase();
    const matchSearch = !q || [a.doctor?.firstname, a.doctor?.lastname, a.patient?.firstname, a.patient?.lastname].join(' ').toLowerCase().includes(q);
    const now = new Date();
    const d   = new Date(a.date);
    const matchPeriod =
      filterPeriod === 'all'    ? true :
      filterPeriod === 'past'   ? d < now :
      filterPeriod === 'future' ? d > now :
      d.toDateString() === now.toDateString();
    const matchStatus =
      filterStatus === 'all'       ? true :
      filterStatus === 'free'      ? !a.patient :
      filterStatus === 'booked'    ? !!a.patient && a.status !== 'completed' :
      filterStatus === 'completed' ? a.status === 'completed' : true;
    return matchSearch && matchPeriod && matchStatus;
  });

  const pages     = Math.ceil(filtered.length / PER_PAGE);
  const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const statusColor = (a) => a.status === 'completed' ? C.success : a.status === 'cancelled' ? C.danger : !a.patient ? C.warning : C.primary;
  const statusLabel = (a) => a.status === 'completed' ? 'Terminé' : a.status === 'cancelled' ? 'Annulé' : !a.patient ? 'Libre' : 'Confirmé';

  return (
    <div>
      <RefreshBar lastUpdate={lastUpdate} onRefresh={() => load(true)} loading={refreshing} />

      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.25rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <InputField value={search} onChange={v => { setSearch(v); setPage(1); }} placeholder="🔍  Médecin ou patient…" style={{ maxWidth: 280 }} />
        <SelectField value={filterStatus} onChange={v => { setFilterStatus(v); setPage(1); }}>
          <option value="all">Tous statuts</option>
          <option value="free">Libres</option>
          <option value="booked">Confirmés</option>
          <option value="completed">Terminés</option>
        </SelectField>
        <SelectField value={filterPeriod} onChange={v => { setFilterPeriod(v); setPage(1); }}>
          <option value="all">Toutes périodes</option>
          <option value="today">Aujourd'hui</option>
          <option value="past">Passés</option>
          <option value="future">À venir</option>
        </SelectField>
        <div style={{ marginLeft: 'auto', color: C.textMid, fontSize: '0.8rem' }}>{filtered.length} rendez-vous</div>
      </div>

      <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <TableHead cols={['Date & Heure', 'Médecin', 'Patient', 'Statut', 'Durée consultation']} />
            <tbody>
              {loading
                ? <tr><td colSpan={5} style={{ padding: '3rem', textAlign: 'center', color: C.textMid }}>Chargement…</td></tr>
                : paginated.length === 0
                ? <tr><td colSpan={5} style={{ padding: '3rem', textAlign: 'center', color: C.textMid }}>Aucun rendez-vous trouvé</td></tr>
                : paginated.map((a, i) => (
                  <tr key={a._id} style={{ borderBottom: `1px solid ${C.border}`, background: i % 2 === 0 ? 'transparent' : C.surface + '60' }}>
                    <td style={{ padding: '0.85rem 1.1rem', color: C.text, fontSize: '0.82rem', whiteSpace: 'nowrap' }}>{fmt(a.date)}</td>
                    <td style={{ padding: '0.85rem 1.1rem' }}>
                      {a.doctor
                        ? <div>
                            <div style={{ fontWeight: 600, color: C.text, fontSize: '0.85rem' }}>Dr. {a.doctor.firstname} {a.doctor.lastname}</div>
                            {a.doctor.speciality && <div style={{ color: C.textMid, fontSize: '0.7rem' }}>{a.doctor.speciality}</div>}
                          </div>
                        : <span style={{ color: C.textMute }}>—</span>
                      }
                    </td>
                    <td style={{ padding: '0.85rem 1.1rem' }}>
                      {a.patient
                        ? <div>
                            <div style={{ fontWeight: 500, color: C.text, fontSize: '0.85rem' }}>{a.patient.firstname} {a.patient.lastname}</div>
                            <div style={{ color: C.textMid, fontSize: '0.7rem' }}>{a.patient.email}</div>
                          </div>
                        : <span style={{ color: C.textMute, fontSize: '0.78rem' }}>Créneau libre</span>
                      }
                    </td>
                    <td style={{ padding: '0.85rem 1.1rem' }}>
                      <Badge color={statusColor(a)}>{statusLabel(a)}</Badge>
                    </td>
                    <td style={{ padding: '0.85rem 1.1rem', color: C.textMid, fontSize: '0.82rem' }}>
                      {fmtDur(a.callDuration)}
                    </td>
                  </tr>
                ))
              }
            </tbody>
          </table>
        </div>
        <Pagination page={page} pages={pages} setPage={setPage} />
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// ONGLET 4 — CONSULTATIONS
// ─────────────────────────────────────────────────────────────────────────────
const TabConsultations = ({ toast }) => {
  const [data,      setData]      = useState(null);
  const [loading,   setLoading]   = useState(true);
  const [refreshing,setRefreshing]= useState(false);
  const [lastUpdate,setLastUpdate]= useState(null);

  const load = useCallback(async (silent = false) => {
    try {
      silent ? setRefreshing(true) : setLoading(true);
      const res = await API.get('/admin/consultations-stats');
      setData(res.data?.stats || res.data || null);
      setLastUpdate(new Date());
    } catch { toast('Erreur chargement statistiques', 'error'); }
    finally { setLoading(false); setRefreshing(false); }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <div style={{ textAlign: 'center', padding: '4rem', color: C.textMid }}>Chargement…</div>;
  if (!data)   return <div style={{ textAlign: 'center', padding: '4rem', color: C.textMid }}>Données non disponibles</div>;

  const avgMin = data.avgDuration ? Math.round(data.avgDuration / 60) : 0;

  return (
    <div>
      <RefreshBar lastUpdate={lastUpdate} onRefresh={() => load(true)} loading={refreshing} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '1rem', marginBottom: '1.75rem' }}>
        <StatCard icon="🎥" label="Total téléconsultations"  value={data.total ?? 0}               color={C.primary} />
        <StatCard icon="⏱"  label="Durée moyenne"            value={`${avgMin} min`}               color={C.success} />
        <StatCard icon="✅" label="Taux de finalisation"     value={`${data.finalizedRate ?? 0}%`} color="#8B5CF6"   />
        <StatCard icon="📋" label="Avec diagnostic"          value={data.withDiagnosis ?? '—'}     color={C.warning} />
        <StatCard icon="💊" label="Avec ordonnance"          value={data.withPrescription ?? '—'}  color="#EC4899"   />
      </div>

      <div style={{
        background: '#6366F111', border: `1px solid #6366F133`,
        borderRadius: 10, padding: '0.85rem 1.1rem',
        color: '#A5B4FC', fontSize: '0.82rem',
        display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.5rem',
      }}>
        <span>🔒</span>
        <span>Le contenu des rapports médicaux est confidentiel. Seules les statistiques agrégées sont accessibles ici.</span>
      </div>

      {/* Top médecins */}
      {data.topDoctors?.length > 0 && (
        <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, overflow: 'hidden', marginBottom: '1.5rem' }}>
          <div style={{ padding: '1rem 1.4rem', borderBottom: `1px solid ${C.border}`, fontWeight: 700, color: C.text, fontSize: '0.875rem' }}>
            🏆 Médecins les plus actifs
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <TableHead cols={['#', 'Médecin', 'Spécialité', 'Consultations', 'Durée totale', 'Durée moyenne']} />
              <tbody>
                {data.topDoctors.map((d, i) => (
                  <tr key={d._id} style={{ borderBottom: `1px solid ${C.border}`, background: i % 2 === 0 ? 'transparent' : C.surface + '60' }}>
                    <td style={{ padding: '0.8rem 1.1rem', color: i < 3 ? C.warning : C.textMid, fontWeight: 700, fontSize: '0.9rem' }}>
                      {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}
                    </td>
                    <td style={{ padding: '0.8rem 1.1rem', fontWeight: 600, color: C.text, fontSize: '0.85rem' }}>
                      Dr. {d.firstname} {d.lastname}
                    </td>
                    <td style={{ padding: '0.8rem 1.1rem', color: C.textMid, fontSize: '0.78rem' }}>{d.speciality || '—'}</td>
                    <td style={{ padding: '0.8rem 1.1rem' }}><Badge color={C.primary}>{d.count}</Badge></td>
                    <td style={{ padding: '0.8rem 1.1rem', color: C.textMid, fontSize: '0.82rem' }}>{fmtDur(d.totalDuration)}</td>
                    <td style={{ padding: '0.8rem 1.1rem', color: C.textMid, fontSize: '0.82rem' }}>
                      {d.count > 0 ? fmtDur(Math.round(d.totalDuration / d.count)) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Graphe barres — activité par mois */}
      {data.byMonth?.length > 0 ? (
        <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, padding: '1.4rem' }}>
          <div style={{ fontWeight: 700, color: C.text, fontSize: '0.875rem', marginBottom: '1.25rem' }}>
            📈 Consultations par mois (6 derniers mois)
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.6rem', height: 130 }}>
            {data.byMonth.map((m, i) => {
              const max = Math.max(...data.byMonth.map(x => x.count), 1);
              const h   = Math.max(6, Math.round((m.count / max) * 110));
              return (
                <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.35rem' }}>
                  <div style={{ color: C.textMid, fontSize: '0.68rem', fontWeight: 600 }}>{m.count}</div>
                  <div style={{
                    width: '100%', height: h,
                    background: `linear-gradient(to top, ${C.primary}, #8B5CF6)`,
                    borderRadius: '4px 4px 0 0', transition: 'height .3s ease', opacity: 0.85,
                  }} />
                  <div style={{ color: C.textMute, fontSize: '0.65rem', textAlign: 'center', whiteSpace: 'nowrap' }}>{m.label}</div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, padding: '2.5rem', textAlign: 'center', color: C.textMid, fontSize: '0.85rem' }}>
          📊 Pas encore assez de données pour afficher le graphique mensuel.<br />
          <span style={{ fontSize: '0.75rem', color: C.textMute, marginTop: '0.5rem', display: 'block' }}>Les données apparaîtront après les premières consultations finalisées.</span>
        </div>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// COMPOSANT PRINCIPAL
// ─────────────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
// ONGLET 5 — MESSAGES (demandes de déblocage de compte)
// ─────────────────────────────────────────────────────────────────────────────
const TabMessages = ({ toast, onUnreadChange }) => {
  const [requests,   setRequests]   = React.useState([]);
  const [loading,    setLoading]    = React.useState(true);
  const [expanded,   setExpanded]   = React.useState(null); // id de la demande ouverte

  const load = React.useCallback(async () => {
    try {
      setLoading(true);
      const res = await API.get('/admin/suspension-requests');
      setRequests(res.data.data || []);
      onUnreadChange(res.data.unreadCount || 0);
    } catch {
      toast('Erreur chargement des messages', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast, onUnreadChange]);

  React.useEffect(() => { load(); }, [load]);

  const markRead = async (id) => {
    // Mise à jour optimiste
    setRequests(prev => prev.map(r => r._id === id ? { ...r, read: true } : r));
    onUnreadChange(prev => Math.max(0, prev - 1));
    try {
      await API.put(`/admin/suspension-requests/${id}/read`);
    } catch { load(); } // rollback si erreur
  };

  const handleExpand = async (req) => {
    if (expanded === req._id) {
      setExpanded(null);
      return;
    }
    setExpanded(req._id);
    if (!req.read) await markRead(req._id);
  };

  const handleDelete = async (id) => {
    setRequests(prev => prev.filter(r => r._id !== id));
    try {
      await API.delete(`/admin/suspension-requests/${id}`);
      toast('Demande supprimée');
    } catch {
      toast('Erreur lors de la suppression', 'error');
      load();
    }
  };

  const handleReactivate = async (req) => {
    if (!req.user?._id) return;
    try {
      await API.put(`/admin/users/${req.user._id}/suspend`, { suspended: false });
      toast(`✅ Compte de ${req.user.firstname} ${req.user.lastname} réactivé`);
      load();
    } catch {
      toast('Erreur lors de la réactivation', 'error');
    }
  };

  if (loading) return (
    <div style={{ textAlign: 'center', padding: '3rem', color: C.textMid }}>
      <div style={{ width: 32, height: 32, border: `3px solid ${C.border}`, borderTop: `3px solid ${C.primary}`, borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 1rem' }} />
      Chargement des messages…
    </div>
  );

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
        <div style={{ color: C.textMid, fontSize: '0.83rem' }}>
          {requests.length} demande{requests.length > 1 ? 's' : ''} au total —{' '}
          <span style={{ color: requests.filter(r => !r.read).length > 0 ? C.warning : C.textMute, fontWeight: 600 }}>
            {requests.filter(r => !r.read).length} non lue{requests.filter(r => !r.read).length > 1 ? 's' : ''}
          </span>
        </div>
        <Btn small onClick={load} outline color={C.textMid}>🔄 Rafraîchir</Btn>
      </div>

      {requests.length === 0 ? (
        <div style={{
          background: C.card, borderRadius: 12, padding: '3rem',
          textAlign: 'center', border: `1px solid ${C.border}`,
        }}>
          <div style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>📭</div>
          <p style={{ color: C.textMid, margin: 0, fontSize: '0.9rem' }}>
            Aucune demande de déblocage pour le moment.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          {requests.map(req => (
            <div key={req._id} style={{
              background: C.card, borderRadius: 10,
              border: `1px solid ${req.read ? C.border : C.warning + '66'}`,
              overflow: 'hidden', transition: 'border-color .2s',
            }}>
              {/* En-tête de la demande — toujours visible */}
              <div
                onClick={() => handleExpand(req)}
                style={{
                  display: 'flex', alignItems: 'center', gap: '0.75rem',
                  padding: '0.85rem 1rem', cursor: 'pointer',
                  background: req.read ? 'transparent' : C.warning + '11',
                }}
              >
                {/* Badge non-lu */}
                <div style={{
                  width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                  background: req.read ? 'transparent' : C.warning,
                }} />

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.88rem', color: C.text }}>
                      {req.firstname} {req.lastname}
                    </span>
                    {!req.read && (
                      <span style={{
                        background: C.warning, color: '#000', fontSize: '0.65rem',
                        fontWeight: 700, padding: '0.1rem 0.45rem', borderRadius: 20,
                      }}>NOUVEAU</span>
                    )}
                    {req.user?.suspended === false && (
                      <span style={{
                        background: C.success + '22', color: C.success, fontSize: '0.65rem',
                        fontWeight: 700, padding: '0.1rem 0.45rem', borderRadius: 20, border: `1px solid ${C.success}44`,
                      }}>RÉACTIVÉ</span>
                    )}
                  </div>
                  <div style={{ color: C.textMid, fontSize: '0.78rem', marginTop: 2 }}>
                    {req.email} · {new Date(req.createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>

                <span style={{ color: C.textMute, fontSize: '0.8rem', flexShrink: 0 }}>
                  {expanded === req._id ? '▲' : '▼'}
                </span>
              </div>

              {/* Corps expandé */}
              {expanded === req._id && (
                <div style={{ padding: '0 1rem 1rem', borderTop: `1px solid ${C.border}` }}>
                  {/* Message */}
                  <div style={{
                    background: C.surface, borderRadius: 8, padding: '0.85rem',
                    marginTop: '0.85rem', marginBottom: '1rem',
                  }}>
                    <div style={{ color: C.textMid, fontSize: '0.72rem', fontWeight: 700, marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      MESSAGE
                    </div>
                    <p style={{ color: C.text, fontSize: '0.88rem', lineHeight: 1.65, margin: 0 }}>
                      {req.message}
                    </p>
                  </div>

                  {/* Infos compte lié */}
                  {req.user ? (
                    <div style={{
                      background: C.surface, borderRadius: 8, padding: '0.75rem',
                      marginBottom: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem',
                    }}>
                      <div>
                        <div style={{ color: C.textMid, fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>
                          COMPTE IDENTIFIÉ
                        </div>
                        <div style={{ color: C.text, fontSize: '0.85rem', fontWeight: 600 }}>
                          {req.user.firstname} {req.user.lastname}
                        </div>
                        <div style={{ color: C.textMid, fontSize: '0.78rem' }}>
                          {req.user.userType} · {req.user.suspended ? <span style={{ color: C.danger }}>Suspendu</span> : <span style={{ color: C.success }}>Actif</span>}
                        </div>
                      </div>
                      {req.user.suspended && (
                        <Btn small onClick={() => handleReactivate(req)} color={C.success}>
                          ✅ Réactiver le compte
                        </Btn>
                      )}
                    </div>
                  ) : (
                    <div style={{ color: C.textMute, fontSize: '0.78rem', marginBottom: '0.85rem', fontStyle: 'italic' }}>
                      ⚠️ Aucun compte suspendu trouvé pour cet email.
                    </div>
                  )}

                  {/* Actions */}
                  <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'flex-end' }}>
                    <Btn small outline color={C.danger} onClick={() => handleDelete(req._id)}>
                      🗑 Supprimer
                    </Btn>
                    <a
                      href={`mailto:${req.email}?subject=Réponse à votre demande de déblocage&body=Bonjour ${req.firstname},%0A%0ANous avons bien reçu votre demande de déblocage de compte.%0A%0A`}
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
                        padding: '0.3rem 0.85rem', borderRadius: 7, fontSize: '0.78rem',
                        background: C.primary, color: '#fff', textDecoration: 'none', fontWeight: 600,
                      }}
                    >
                      ✉️ Répondre par email
                    </a>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [tab,                setTab]                = useState('dashboard');
  const [unreadMessages,     setUnreadMessages]     = useState(0);
  const [stats,              setStats]              = useState({ totalPatients: 0, totalDoctors: 0, totalAppointments: 0, todayAppointments: 0, pendingAppointments: 0 });
  const [recentUsers,        setRecentUsers]        = useState([]);
  const [recentAppointments, setRecentAppointments] = useState([]);
  const [loading,            setLoading]            = useState(true);
  const [dashRefreshing,     setDashRefreshing]     = useState(false);
  const [toast,              setToast]              = useState(null);

  const showToast = useCallback((message, type = 'success') => setToast({ message, type }), []);

  const loadDashboard = useCallback(async (silent = false) => {
    try {
      silent ? setDashRefreshing(true) : setLoading(true);
      const [s, u, a] = await Promise.all([
        API.get('/admin/stats'),
        API.get('/admin/recent-users'),
        API.get('/admin/recent-appointments'),
      ]);
      const normalize = (d) => Array.isArray(d) ? d : (Array.isArray(d?.data) ? d.data : Array.isArray(d?.users) ? d.users : Array.isArray(d?.appointments) ? d.appointments : []);
      setStats({ ...(s.data?.stats || s.data || {}), _loadedAt: new Date() });
      setRecentUsers(normalize(u.data));
      setRecentAppointments(normalize(a.data));
    } catch { showToast('Erreur chargement des données', 'error'); }
    finally { setLoading(false); setDashRefreshing(false); }
  }, [showToast]);

  // Chargement initial
  useEffect(() => {
    const token    = localStorage.getItem('token');
    const userType = localStorage.getItem('userType');
    if (!token || userType !== 'admin') { navigate('/login'); return; }
    loadDashboard();
  }, [navigate, loadDashboard]);

  // ── Rafraîchissement automatique quand on revient sur l'onglet dashboard ──
  const prevTab = useRef(tab);
  useEffect(() => {
    if (tab === 'dashboard' && prevTab.current !== 'dashboard') {
      loadDashboard(true);
    }
    prevTab.current = tab;
  }, [tab, loadDashboard]);

  const TABS = [
    { id: 'dashboard',     label: '📊 Tableau de bord' },
    { id: 'users',         label: '👥 Utilisateurs' },
    { id: 'appointments',  label: '📅 Rendez-vous' },
    { id: 'consultations', label: '🎥 Consultations' },
    { id: 'messages',      label: '📬 Messages', badge: unreadMessages },
  ];

  if (loading) return (
    <div style={{ minHeight: '100vh', background: C.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'DM Sans', sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
      <div style={{ textAlign: 'center' }}>
        <div style={{ width: 44, height: 44, border: `3px solid ${C.border}`, borderTop: `3px solid ${C.primary}`, borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 1rem' }} />
        <p style={{ color: C.textMid, fontFamily: 'DM Sans, sans-serif' }}>Chargement du panneau d'administration…</p>
      </div>
    </div>
  );

  return (
    <div style={{ minHeight: '100vh', background: C.bg, fontFamily: "'DM Sans', sans-serif", color: C.text }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
        @keyframes spin    { to { transform: rotate(360deg); } }
        @keyframes slideUp { from { transform: translateY(12px); opacity: 0; } to { transform: none; opacity: 1; } }
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 5px; height: 5px; }
        ::-webkit-scrollbar-track { background: ${C.surface}; }
        ::-webkit-scrollbar-thumb { background: ${C.border}; border-radius: 3px; }
        input::placeholder { color: ${C.textMute}; }
        select option { background: ${C.card}; color: ${C.text}; }
      `}</style>

      <header style={{
        background: C.surface, borderBottom: `1px solid ${C.border}`,
        padding: '0 2rem', position: 'sticky', top: 0, zIndex: 100,
        boxShadow: '0 2px 16px rgba(0,0,0,0.3)',
      }}>
        <div style={{ maxWidth: 1320, margin: '0 auto', display: 'flex', alignItems: 'center', height: 58, gap: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', flexShrink: 0 }}>
            <div style={{
              width: 34, height: 34, borderRadius: 9,
              background: `linear-gradient(135deg, ${C.primary}, #8B5CF6)`,
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17,
            }}>🏥</div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.92rem', lineHeight: 1.1 }}>KARANGUE</div>
              <div style={{ fontSize: '0.6rem', color: C.textMid, textTransform: 'uppercase', letterSpacing: '0.12em' }}>Administration</div>
            </div>
          </div>

          <nav style={{ display: 'flex', flex: 1, gap: '0.2rem', height: '100%' }}>
            {TABS.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)} style={{
                height: '100%', padding: '0 1.1rem', border: 'none', background: 'transparent',
                color: tab === t.id ? C.primary : C.textMid,
                fontWeight: tab === t.id ? 700 : 500, fontSize: '0.83rem',
                cursor: 'pointer', transition: 'all .15s',
                borderBottom: tab === t.id ? `2px solid ${C.primary}` : '2px solid transparent',
                fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: '0.35rem',
              }}
                onMouseOver={e => { if (tab !== t.id) e.currentTarget.style.color = C.text; }}
                onMouseOut={e => { if (tab !== t.id) e.currentTarget.style.color = C.textMid; }}
              >
                {t.label}
                {/* Badge non-lus pour l'onglet Messages */}
                {t.badge > 0 && (
                  <span style={{
                    background: C.danger, color: '#fff', borderRadius: 20,
                    fontSize: '0.6rem', fontWeight: 800,
                    padding: '0.1rem 0.4rem', lineHeight: 1.4,
                    minWidth: 16, textAlign: 'center',
                  }}>
                    {t.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>

          <button onClick={() => {
            localStorage.removeItem('token');
            localStorage.removeItem('userType');
            localStorage.removeItem('userId');
            navigate('/');
          }} style={{
            padding: '0.42rem 1rem', borderRadius: 8,
            border: `1px solid ${C.danger}55`, background: `${C.danger}11`,
            color: C.danger, fontWeight: 600, fontSize: '0.8rem',
            cursor: 'pointer', transition: 'all .15s', flexShrink: 0, fontFamily: 'inherit',
          }}
            onMouseOver={e => e.currentTarget.style.background = `${C.danger}22`}
            onMouseOut={e => e.currentTarget.style.background = `${C.danger}11`}
          >
            🚪 Déconnexion
          </button>
        </div>
      </header>

      <main style={{ maxWidth: 1320, margin: '0 auto', padding: '2rem 1.5rem' }}>
        <div style={{ marginBottom: '1.75rem' }}>
          <h1 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800 }}>
            {TABS.find(t => t.id === tab)?.label}
          </h1>
          <p style={{ margin: '0.3rem 0 0', color: C.textMid, fontSize: '0.82rem' }}>
            {tab === 'dashboard'     && 'Vue globale de la plateforme KARANGUE'}
            {tab === 'users'         && 'Gestion des comptes médecins et patients'}
            {tab === 'appointments'  && 'Tous les rendez-vous de la plateforme'}
            {tab === 'consultations' && 'Statistiques agrégées des téléconsultations — contenu confidentiel non affiché'}
            {tab === 'messages'      && 'Demandes de déblocage envoyées par les utilisateurs suspendus'}
          </p>
        </div>

        {tab === 'dashboard'     && <TabDashboard stats={stats} recentUsers={recentUsers} recentAppointments={recentAppointments} onRefresh={() => loadDashboard(true)} refreshing={dashRefreshing} />}
        {tab === 'users'         && <TabUsers toast={showToast} />}
        {tab === 'appointments'  && <TabAppointments toast={showToast} />}
        {tab === 'consultations' && <TabConsultations toast={showToast} />}
        {tab === 'messages'      && <TabMessages toast={showToast} onUnreadChange={setUnreadMessages} />}
      </main>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
};

export default AdminDashboard;