// communication/TikTokVideoGrid.js — VERSION CORRIGÉE
//
// ✅ CORRECTIONS APPLIQUÉES :
// 1. currentLayout et onLayoutChange sont maintenant respectés
//    → le layout choisi par l'utilisateur prime sur le calcul automatique
// 2. La détection responsive utilise uniquement le containerRef (ResizeObserver)
//    → plus de window.innerWidth qui donne des résultats incohérents selon les rôles
// 3. isMobile/isTablet calculés depuis la largeur du container, pas de la fenêtre
//    → médecin et patient desktop voient le même layout pour le même nombre de participants

import React, { useMemo, useEffect, useState, useCallback, useRef } from 'react';

// ─── Calcul du layout ──────────────────────────────────────────────────────────
// Utilise uniquement containerWidth/containerHeight (plus window.innerWidth)
const computeAutoLayout = (count, containerWidth, containerHeight, activeSpeaker, allParticipants) => {
  const isMobileContainer = containerWidth > 0 && containerWidth < 768;
  const isTabletContainer = containerWidth >= 768 && containerWidth < 1024;

  if (count <= 0) return { type: 'empty' };

  // ── MOBILE (container < 768px) ─────────────────────────────────────────────
  if (isMobileContainer) {
    if (count === 1) return { type: 'single' };
    if (count === 2) return { type: 'symmetric', cols: 1, rows: 2 };
    if (count === 3) return { type: 'featured-plus-stack', useActiveSpeaker: false };
    if (count === 4) return { type: 'symmetric', cols: 2, rows: 2 };
    return { type: 'speaker-view' };
  }

  // ── TABLETTE (768 ≤ container < 1024px) ───────────────────────────────────
  if (isTabletContainer) {
    if (count === 1) return { type: 'single' };
    if (count === 2) return { type: 'symmetric', cols: 2, rows: 1 };
    if (count === 3) return { type: 'featured-plus-stack', useActiveSpeaker: false };
    if (count <= 4) return { type: 'symmetric', cols: 2, rows: 2 };
    return { type: 'symmetric', cols: 2, rows: Math.ceil(count / 2) };
  }

  // ── DESKTOP (container ≥ 1024px) ──────────────────────────────────────────
  switch (count) {
    case 1:  return { type: 'single' };
    case 2:  return { type: 'symmetric', cols: 2, rows: 1 };
    case 3:  return { type: 'featured-plus-stack', useActiveSpeaker: false };
    case 4:  return { type: 'symmetric', cols: 2, rows: 2 };
    case 5:  return { type: 'featured-plus-grid' };
    case 6:  return { type: 'symmetric', cols: 3, rows: 2 };
    default: return { type: 'symmetric', cols: 3, rows: Math.ceil(count / 3) };
  }
};

// ─── Styles CSS ────────────────────────────────────────────────────────────────
const GRID_STYLES = `
  .tktk-grid-root {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    background: #000;
    overflow: hidden;
    box-sizing: border-box;
  }
  .tktk-single { width: 100%; height: 100%; }
  .tktk-symmetric {
    display: grid;
    width: 100%;
    height: 100%;
    gap: 2px;
  }
  .tktk-featured-stack {
    display: flex;
    width: 100%;
    height: 100%;
    gap: 2px;
  }
  .tktk-featured-stack .tktk-featured-cell {
    flex: 2;
    min-width: 0;
    height: 100%;
  }
  .tktk-featured-stack .tktk-stack-col {
    flex: 1;
    min-width: 0;
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .tktk-featured-stack .tktk-stack-col .tktk-cell {
    flex: 1;
    min-height: 0;
  }
  .tktk-featured-grid {
    display: flex;
    width: 100%;
    height: 100%;
    gap: 2px;
  }
  .tktk-featured-grid .tktk-featured-cell {
    flex: 1;
    min-width: 0;
    height: 100%;
  }
  .tktk-featured-grid .tktk-grid-right {
    flex: 1;
    min-width: 0;
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: 1fr 1fr;
    gap: 2px;
    height: 100%;
  }

  /* TikTok Live — 3 participants mobile */
  .tktk-tiktok-live {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    gap: 2px;
    background: #000;
  }
  .tktk-tiktok-live-main {
    flex: 2;
    min-height: 0;
    position: relative;
    background: #000;
    overflow: hidden;
  }
  .tktk-tiktok-live-secondary {
    flex: 1;
    display: flex;
    gap: 2px;
    overflow: hidden;
    background: #0F172A;
    min-height: 0;
  }
  .tktk-tiktok-live-secondary-item {
    flex: 1 1 0;
    min-width: 0;
    height: 100%;
    position: relative;
    overflow: hidden;
    background: #000;
  }

  /* Speaker View — 5+ participants */
  .tktk-speaker-view {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    gap: 4px;
    background: #000;
  }
  .tktk-speaker-main {
    flex: 3;
    min-height: 0;
    position: relative;
    background: #000;
    overflow: hidden;
    border-radius: 12px;
  }
  .tktk-speaker-secondary {
    flex: 1;
    display: flex;
    gap: 4px;
    padding: 4px;
    overflow-x: auto;
    overflow-y: hidden;
    scroll-snap-type: x mandatory;
    background: #0F172A;
    border-radius: 12px;
  }
  .tktk-speaker-secondary-item {
    flex: 0 0 auto;
    width: 120px;
    height: 100%;
    position: relative;
    overflow: hidden;
    background: #000;
    scroll-snap-align: start;
    border-radius: 8px;
  }

  /* Consultation — 2 participants desktop */
  .tktk-consultation {
    display: flex;
    width: 100%;
    height: 100%;
    gap: 2px;
    background: #000;
  }
  .tktk-doctor-view, .tktk-patient-view {
    flex: 1;
    position: relative;
    overflow: hidden;
    background: #000;
  }
  .tktk-doctor-badge, .tktk-patient-badge {
    position: absolute;
    top: 12px;
    left: 12px;
    padding: 4px 10px;
    border-radius: 20px;
    font-size: 11px;
    font-weight: bold;
    z-index: 20;
    backdrop-filter: blur(4px);
  }
  .tktk-doctor-badge { background: rgba(59,130,246,0.9); color: white; }
  .tktk-patient-badge { background: rgba(139,92,246,0.9); color: white; }

  /* Triple — 3 participants : 2 en haut + 1 centrée en bas */
  .tktk-triple {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    gap: 2px;
  }
  .tktk-triple-top {
    flex: 1;
    display: flex;
    gap: 2px;
    min-height: 0;
  }
  .tktk-triple-top .tktk-cell {
    flex: 1;
    min-width: 0;
    height: 100%;
  }
  .tktk-triple-bottom {
    flex: 1;
    display: flex;
    justify-content: center;
    min-height: 0;
  }
  .tktk-triple-bottom .tktk-cell {
    /* Même largeur qu'une cellule du haut (50%) */
    width: 50%;
    height: 100%;
  }

  /* Indicateur orateur actif */
  .tktk-speaking {
    outline: 3px solid #22c55e;
    outline-offset: -3px;
    animation: speakingGlow 1.5s ease-in-out infinite;
  }
  @keyframes speakingGlow {
    0%, 100% { box-shadow: 0 0 0 0 rgba(34,197,94,0.4); }
    50%       { box-shadow: 0 0 0 8px rgba(34,197,94,0); }
  }

  .tktk-cell {
    position: relative;
    overflow: hidden;
    background: #111;
    min-height: 0;
    min-width: 0;
  }

  @media (max-width: 768px) {
    .tktk-speaker-secondary-item { width: 100px; }
  }
  @media (max-width: 480px) {
    .tktk-speaker-secondary-item { width: 80px; }
  }
`;

let stylesInjected = false;
const injectStyles = () => {
  if (stylesInjected || typeof document === 'undefined') return;
  const tag = document.createElement('style');
  tag.setAttribute('data-tiktok-grid', '1');
  tag.textContent = GRID_STYLES;
  document.head.appendChild(tag);
  stylesInjected = true;
};

// ─── COMPOSANT PRINCIPAL ───────────────────────────────────────────────────────
const TikTokVideoGrid = ({
  participants    = [],
  localParticipant = null,
  activeSpeaker   = null,
  isFullscreen    = false,
  renderParticipant,
  showDebug       = false,
  // ✅ Props respectées : layout choisi par l'utilisateur dans CommunicationRoom
  currentLayout   = null,   // 'grid' | 'spotlight' | 'speaker-view' | 'presenter' | null
  onLayoutChange  = null,
  userRole        = 'participant',
}) => {
  injectStyles();

  // ── Taille du container via ResizeObserver ────────────────────────────────
  // On utilise la taille du CONTAINER, pas window.innerWidth
  // → identique pour médecin et patient sur le même type d'écran
  const containerRef  = useRef(null);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!containerRef.current) return;
    const update = () => {
      if (containerRef.current) {
        setContainerSize({
          width:  containerRef.current.clientWidth,
          height: containerRef.current.clientHeight,
        });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  // ── Liste complète des participants ───────────────────────────────────────
  const allParticipants = useMemo(() => {
    const list = [];
    if (localParticipant) list.push(localParticipant);
    list.push(...participants);
    return list;
  }, [localParticipant, participants]);

  const count = allParticipants.length;

  // ── Calcul du layout ──────────────────────────────────────────────────────
  // Si currentLayout est fourni par CommunicationRoom, on le respecte.
  // Sinon on calcule automatiquement depuis la taille du container.
  const layout = useMemo(() => {
    // Layout forcé depuis l'extérieur
    if (currentLayout) {
      switch (currentLayout) {
        case 'grid':
          if (count === 1) return { type: 'single' };
          if (count === 2) return { type: 'symmetric', cols: 2, rows: 1 };
          if (count === 3) return { type: 'featured-plus-stack', useActiveSpeaker: false };
          if (count <= 4) return { type: 'symmetric', cols: 2, rows: 2 };
          if (count <= 6) return { type: 'symmetric', cols: 3, rows: Math.ceil(count / 3) };
          return { type: 'symmetric', cols: 3, rows: Math.ceil(count / 3) };

        case 'spotlight':
        case 'speaker-view':
          if (count === 1) return { type: 'single' };
          return { type: 'featured-plus-stack', useActiveSpeaker: true };

        case 'presenter':
          if (count === 1) return { type: 'single' };
          return { type: 'featured-plus-stack', useActiveSpeaker: false };

        case 'consultation':
          if (count <= 2) return { type: 'consultation' };
          return { type: 'featured-plus-stack', useActiveSpeaker: true };

        default:
          break;
      }
    }

    // Calcul automatique si pas de layout forcé
    return computeAutoLayout(
      count,
      containerSize.width,
      containerSize.height,
      activeSpeaker,
      allParticipants
    );
  }, [currentLayout, count, containerSize.width, containerSize.height, activeSpeaker, allParticipants]);

  // ── Debug log ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (showDebug) {
      console.log(
        `[TikTokGrid] count=${count} container=${Math.round(containerSize.width)}×${Math.round(containerSize.height)}` +
        ` currentLayout="${currentLayout}" → layout.type="${layout.type}"`
      );
    }
  }, [count, containerSize, currentLayout, layout, showDebug]);

  // ── renderCell ────────────────────────────────────────────────────────────
  const renderCell = useCallback(
    (participant, extraStyle = {}) => {
      if (!participant) return null;
      const isSpeaking = activeSpeaker === participant.id;
      return (
        <div
          key={participant.id}
          className={`tktk-cell${isSpeaking ? ' tktk-speaking' : ''}`}
          style={{ width: '100%', height: '100%', ...extraStyle }}
        >
          {renderParticipant(participant, { width: '100%', height: '100%' })}
        </div>
      );
    },
    [activeSpeaker, renderParticipant]
  );

  // ── Featured + Stack : choisir qui est mis en avant ───────────────────────
  const getFeaturedAndStack = useCallback(() => {
    if (layout.useActiveSpeaker && activeSpeaker) {
      const featured = allParticipants.find(p => p.id === activeSpeaker) || allParticipants[0];
      const stack    = allParticipants.filter(p => p.id !== featured.id);
      return { featured, stack };
    }
    return { featured: allParticipants[0], stack: allParticipants.slice(1) };
  }, [layout, activeSpeaker, allParticipants]);

  // ════════════════════════════════════════════════════════════════════════════
  // RENDU DES LAYOUTS
  // ════════════════════════════════════════════════════════════════════════════

  // Empty
  if (layout.type === 'empty' || count === 0) {
    return (
      <div ref={containerRef} className="tktk-grid-root"
        style={{ alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ color: '#555', fontSize: 14 }}>En attente de participants…</span>
      </div>
    );
  }

  // Single
  if (layout.type === 'single') {
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div className="tktk-single">
          {renderCell(allParticipants[0], { width: '100%', height: '100%' })}
        </div>
      </div>
    );
  }

  // Featured + Stack
  // Desktop / Tablette : grande à gauche + petites empilées à droite
  // Mobile            : grande en haut + petites côte à côte en bas
  if (layout.type === 'featured-plus-stack') {
    const { featured, stack } = getFeaturedAndStack();
    if (!featured) return null;

    const isMobileContainer = containerSize.width > 0 && containerSize.width < 768;

    // ── MOBILE ────────────────────────────────────────────────────────────────
    if (isMobileContainer) {
      return (
        <div ref={containerRef} className="tktk-grid-root">
          <div style={{
            display: 'flex', flexDirection: 'column',
            width: '100%', height: '100%', gap: '2px',
          }}>
            {/* Grande vidéo en haut — prend 60% de la hauteur */}
            <div style={{ flex: 3, minHeight: 0, position: 'relative', overflow: 'hidden' }}>
              {renderCell(featured, { width: '100%', height: '100%' })}
            </div>
            {/* Petites vidéos côte à côte en bas — prennent 40% */}
            <div style={{ flex: 2, display: 'flex', gap: '2px', minHeight: 0 }}>
              {stack.map(p => (
                <div key={p.id} style={{
                  flex: 1, minWidth: 0,
                  position: 'relative', overflow: 'hidden', background: '#111',
                }}>
                  {renderParticipant(p, { width: '100%', height: '100%' })}
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    }

    // ── DESKTOP / TABLETTE ────────────────────────────────────────────────────
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div className="tktk-featured-stack">
          <div className="tktk-featured-cell">
            {renderCell(featured, { width: '100%', height: '100%' })}
          </div>
          <div className="tktk-stack-col">
            {stack.map(p => (
              <div key={p.id} className="tktk-cell" style={{ flex: 1, minHeight: 0 }}>
                {renderParticipant(p, { width: '100%', height: '100%' })}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }
  if (layout.type === 'symmetric') {
    const { cols, rows } = layout;
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div
          className="tktk-symmetric"
          style={{
            gridTemplateColumns: `repeat(${cols}, 1fr)`,
            gridTemplateRows:    rows ? `repeat(${rows}, 1fr)` : `repeat(${Math.ceil(count / cols)}, 1fr)`,
          }}
        >
          {allParticipants.map(p => renderCell(p))}
        </div>
      </div>
    );
  }

  // Consultation — 2 participants côte à côte avec badges
  if (layout.type === 'consultation') {
    const doctor  = allParticipants.find(p => p.role === 'host') || allParticipants[0];
    const patient = allParticipants.find(p => p.role !== 'host') || allParticipants[1];
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div className="tktk-consultation">
          <div className="tktk-doctor-view">
            <div className="tktk-doctor-badge">👨‍⚕️ Médecin</div>
            {renderCell(doctor, { width: '100%', height: '100%' })}
          </div>
          {patient && (
            <div className="tktk-patient-view">
              <div className="tktk-patient-badge">👤 Patient</div>
              {renderCell(patient, { width: '100%', height: '100%' })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // TikTok Live — 3 participants sur mobile
  if (layout.type === 'tiktok-live-3') {
    const main      = allParticipants[0];
    const secondary = allParticipants.slice(1, 3);
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div className="tktk-tiktok-live">
          <div className="tktk-tiktok-live-main">
            {renderCell(main, { width: '100%', height: '100%' })}
          </div>
          <div className="tktk-tiktok-live-secondary">
            {secondary.map(p => (
              <div key={p.id} className="tktk-tiktok-live-secondary-item">
                {renderParticipant(p, { width: '100%', height: '100%' })}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Speaker View — orateur principal + bande de miniatures
  if (layout.type === 'speaker-view') {
    const main = activeSpeaker
      ? allParticipants.find(p => p.id === activeSpeaker) || allParticipants[0]
      : allParticipants[0];
    const secondary = allParticipants.filter(p => p.id !== main?.id);
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div className="tktk-speaker-view">
          <div className="tktk-speaker-main">
            {renderCell(main, { width: '100%', height: '100%' })}
          </div>
          <div className="tktk-speaker-secondary">
            {secondary.map(p => (
              <div key={p.id} className="tktk-speaker-secondary-item">
                {renderCell(p, { width: '100%', height: '100%' })}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Featured + Grid (5 participants desktop)
  if (layout.type === 'featured-plus-grid') {
    const featured   = activeSpeaker
      ? allParticipants.find(p => p.id === activeSpeaker) || allParticipants[0]
      : allParticipants[0];
    const gridItems = allParticipants.filter(p => p.id !== featured.id).slice(0, 4);
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div className="tktk-featured-grid">
          <div className="tktk-featured-cell">
            {renderCell(featured, { width: '100%', height: '100%' })}
          </div>
          <div className="tktk-grid-right">
            {gridItems.map(p => renderCell(p))}
          </div>
        </div>
      </div>
    );
  }

  // Fallback — grille automatique
  return (
    <div ref={containerRef} className="tktk-grid-root">
      <div
        className="tktk-symmetric"
        style={{
          gridTemplateColumns: `repeat(${Math.min(count, 3)}, 1fr)`,
          gridTemplateRows:    `repeat(${Math.ceil(count / 3)}, 1fr)`,
        }}
      >
        {allParticipants.map(p => renderCell(p))}
      </div>
    </div>
  );
};

export default TikTokVideoGrid;