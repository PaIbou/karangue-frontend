// communication/TikTokVideoGrid.js - VERSION FINALE AVEC PRÉSENTATEUR DYNAMIQUE

import React, { useMemo, useEffect, useState, useCallback, useRef } from 'react';

// ─── Détection mobile (SSR-safe) AVEC FALLBACK ─────────────────────────────────
const getIsMobile = () => {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768;
};

const getIsTablet = () => {
  if (typeof window === 'undefined') return false;
  return window.innerWidth >= 768 && window.innerWidth < 1024;
};

// ─── Calcul du layout avec fallback pour les valeurs initiales ─────────────────
const computeTikTokLayout = (count, containerHeight, containerWidth, isMobile, isTablet, hasScreenShare = false) => {
  const safeWidth = containerWidth > 0 
    ? containerWidth 
    : (typeof window !== 'undefined' ? window.innerWidth : 768);
  const safeHeight = containerHeight > 0 
    ? containerHeight 
    : (typeof window !== 'undefined' ? window.innerHeight : 800);
  
  const effectiveIsMobile = isMobile || safeWidth < 768;
  const effectiveIsTablet = isTablet || (safeWidth >= 768 && safeWidth < 1024);
  
  // ✅ NOUVEAU : Si quelqu'un partage son écran ET qu'il y a au moins 2 participants
  if (hasScreenShare && count >= 2) {
    return {
      type: 'presenter-overlay',
      aspectRatio: '16/9',
      overlayPosition: 'bottom-right',
      maxOverlayParticipants: 4
    };
  }
  
  const MIN_HEIGHT_FOR_2_COLUMNS = 400;
  const canFit2Columns = safeHeight >= MIN_HEIGHT_FOR_2_COLUMNS;
  
  let result;
  
  if (count <= 0) {
    result = { type: 'empty' };
  }
  else if (effectiveIsMobile) {
    if (count === 1) {
      result = { type: 'single', aspectRatio: '9/16' };
    } 
    else if (count === 2) {
      if (canFit2Columns && safeWidth >= 500) {
        result = { 
          type: 'symmetric', 
          cols: 2, 
          rows: 1,
          aspectRatio: '9/16',
          useDynamicHeight: true
        };
      } else {
        result = { type: 'mobile-stack', columns: 2, aspectRatio: '9/16' };
      }
    }
    else if (count === 3) {
      result = { 
        type: 'tiktok-live-3', 
        aspectRatio: '9/16',
        mainHeight: 0.65,
        secondaryHeight: 0.35
      };
    }
    else if (count === 4) {
      result = { 
        type: 'symmetric', 
        cols: 2, 
        rows: 2, 
        aspectRatio: '9/16',
        useDynamicHeight: false
      };
    }
    else {
      result = { 
        type: 'speaker-view', 
        aspectRatio: '9/16',
        mainHeight: 0.6,
        secondaryHeight: 0.4
      };
    }
  }
  else if (effectiveIsTablet) {
    if (count === 1) result = { type: 'single', aspectRatio: '16/9' };
    else if (count === 2) result = { type: 'symmetric', cols: 2, rows: 1, aspectRatio: '16/9' };
    else if (count === 3) result = { type: 'featured-plus-stack', featuredIndex: 0, stackCount: 2, aspectRatio: '16/9' };
    else if (count <= 4) result = { type: 'symmetric', cols: 2, rows: 2, aspectRatio: '16/9' };
    else result = { type: 'symmetric', cols: 2, rows: Math.ceil(count / 2), aspectRatio: '16/9' };
  }
  else {
    // Desktop
    switch (count) {
      case 1: result = { type: 'single', aspectRatio: '16/9' }; break;
      case 2: result = { type: 'consultation', aspectRatio: '16/9', splitRatio: 0.5 }; break;
      case 3: result = { type: 'featured-plus-stack', aspectRatio: '16/9' }; break;
      case 4: result = { type: 'symmetric', cols: 2, rows: 2, aspectRatio: '16/9' }; break;
      case 5: result = { type: 'featured-plus-grid', featuredIndex: 0, gridCols: 2, gridRows: 2, aspectRatio: '16/9' }; break;
      case 6: result = { type: 'symmetric', cols: 3, rows: 2, aspectRatio: '16/9' }; break;
      default: result = { type: 'symmetric', cols: 3, rows: Math.ceil(count / 3), aspectRatio: '16/9' };
    }
  }
  
  return result;
};

// ─── Styles CSS complets ────────────────────────────────────────────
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
  .tktk-symmetric { display: grid; width: 100%; height: 100%; gap: 2px; }
  .tktk-symmetric-dynamic { display: grid; width: 100%; gap: 2px; align-items: center; height: 100%; }
  .tktk-featured-stack { display: flex; width: 100%; height: 100%; gap: 2px; }
  .tktk-featured-stack .tktk-featured-cell { flex: 2; min-width: 0; height: 100%; }
  .tktk-featured-stack .tktk-stack-col { flex: 1; min-width: 0; height: 100%; display: flex; flex-direction: column; gap: 2px; }
  .tktk-featured-stack .tktk-stack-col .tktk-cell { flex: 1; min-height: 0; }
  .tktk-featured-grid { display: flex; width: 100%; height: 100%; gap: 2px; }
  .tktk-featured-grid .tktk-featured-cell { flex: 1; min-width: 0; height: 100%; }
  .tktk-featured-grid .tktk-grid-right { flex: 1; min-width: 0; display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; gap: 2px; height: 100%; }
  .tktk-grid-remainder { display: flex; flex-direction: column; width: 100%; height: 100%; gap: 2px; }
  .tktk-grid-remainder .tktk-main-grid { flex: 1; min-height: 0; display: grid; gap: 2px; }
  .tktk-grid-remainder .tktk-remainder-row { display: flex; justify-content: center; gap: 2px; flex-shrink: 0; }
  .tktk-grid-remainder .tktk-remainder-row .tktk-cell { flex: 0 0 auto; }
  .tktk-mobile-stack { display: grid; width: 100%; height: 100%; gap: 2px; }
  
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
    background: rgba(0,0,0,0.7);
    padding: 4px 10px;
    border-radius: 20px;
    font-size: 11px;
    font-weight: bold;
    z-index: 20;
    backdrop-filter: blur(4px);
  }
  .tktk-doctor-badge {
    background: rgba(59, 130, 246, 0.9);
    color: white;
  }
  .tktk-patient-badge {
    background: rgba(139, 92, 246, 0.9);
    color: white;
  }
  
  .tktk-cell { position: relative; overflow: hidden; background: #111; min-height: 0; min-width: 0; }
  .tktk-cell-portrait { aspect-ratio: 9 / 16; }
  .tktk-cell-landscape { aspect-ratio: 16 / 9; }
  .tktk-video-element { width: 100%; height: 100%; object-fit: cover; object-position: center; }
  
  /* Animations pour l'overlay */
  .participants-overlay {
    animation: slideUp 0.3s ease-out;
  }
  
  @keyframes slideUp {
    from {
      opacity: 0;
      transform: translateY(20px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  
  .participant-overlay-item {
    transition: transform 0.2s ease, box-shadow 0.2s ease;
  }
  
  .participant-overlay-item:hover {
    transform: scale(1.05);
    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    z-index: 25;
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

// ─── COMPOSANT DEBUG OVERLAY ───────────────────────────────────────────────────
const DebugOverlay = ({ 
  count, 
  layout, 
  containerSize, 
  isMobile, 
  participantsList,
  peersCount 
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  
  return (
    <div style={{
      position: 'fixed',
      bottom: '80px',
      right: '10px',
      zIndex: 99999,
      background: 'rgba(0,0,0,0.85)',
      backdropFilter: 'blur(10px)',
      borderRadius: '12px',
      borderLeft: `4px solid ${layout?.type === 'presenter-overlay' ? '#10B981' : '#3B82F6'}`,
      fontFamily: 'monospace',
      fontSize: '11px',
      pointerEvents: 'auto',
      boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
      maxWidth: '280px'
    }}>
      <div 
        onClick={() => setIsExpanded(!isExpanded)}
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '8px 12px',
          background: 'rgba(59,130,246,0.2)',
          borderRadius: '12px 12px 0 0',
          cursor: 'pointer'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ 
            display: 'inline-block', 
            width: '10px', 
            height: '10px', 
            borderRadius: '50%',
            background: layout?.type === 'presenter-overlay' ? '#10B981' : '#EF4444',
            boxShadow: layout?.type === 'presenter-overlay' ? '0 0 5px #10B981' : 'none'
          }}></span>
          <span style={{ fontWeight: 'bold', color: '#fff' }}>🎥 DEBUG</span>
        </div>
        <span style={{ color: '#9CA3AF', fontSize: '14px' }}>{isExpanded ? '▼' : '▲'}</span>
      </div>
      
      {isExpanded && (
        <div style={{ padding: '12px', color: '#E5E7EB', lineHeight: '1.5' }}>
          <div style={{ marginBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#60A5FA' }}>👥 Participants:</span>
              <span style={{ fontWeight: 'bold', color: '#FCD34D' }}>{count}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
              <span style={{ color: '#60A5FA' }}>📡 Peers reçus:</span>
              <span style={{ fontWeight: 'bold', color: '#FCD34D' }}>{peersCount}</span>
            </div>
          </div>
          
          <div style={{ marginBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#60A5FA' }}>🎨 Layout type:</span>
              <span style={{ fontWeight: 'bold', color: '#FCD34D' }}>{layout?.type || '?'}</span>
            </div>
            {layout?.type === 'presenter-overlay' && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
                <span style={{ color: '#60A5FA' }}>✅ Mode Présentateur:</span>
                <span style={{ fontWeight: 'bold', color: '#10B981' }}>Écran partagé + overlay</span>
              </div>
            )}
          </div>
          
          <div style={{ marginBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#60A5FA' }}>📦 Container:</span>
              <span style={{ fontWeight: 'bold', color: '#FCD34D' }}>
                {Math.round(containerSize.width)} × {Math.round(containerSize.height)} px
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
              <span style={{ color: '#60A5FA' }}>📱 Mobile:</span>
              <span style={{ fontWeight: 'bold', color: isMobile ? '#10B981' : '#F59E0B' }}>{isMobile ? '✅ OUI' : '❌ NON'}</span>
            </div>
          </div>
          
          <div style={{ marginTop: '8px', paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.1)', fontSize: '9px', color: '#6B7280', textAlign: 'center' }}>
            Appuyez pour réduire | {layout?.type === 'presenter-overlay' ? '✅ Mode Présentateur actif' : 'Layout standard'}
          </div>
        </div>
      )}
    </div>
  );
};

// ─── COMPOSANT PRINCIPAL TIKTOK VIDEO GRID ─────────────────────────────────────
const TikTokVideoGrid = ({
  participants = [],
  localParticipant = null,
  activeSpeaker = null,
  isFullscreen = false,
  renderParticipant,
  onLayoutCalculated = null,
  showDebug = true,
  currentLayout: externalLayout = null,
  onLayoutChange = null,
  userRole = 'participant',
  pinnedParticipantId = null,
  onPinParticipant = null,
}) => {
  injectStyles();

  const [isMobile, setIsMobile] = useState(getIsMobile);
  const [isTablet, setIsTablet] = useState(getIsTablet);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const [overlayVisible, setOverlayVisible] = useState(true);
  const containerRef = useRef(null);
  
  const renderCountRef = useRef(0);

  useEffect(() => {
    renderCountRef.current++;
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[TikTokGrid] Rendu #${renderCountRef.current} - Participants: ${participants.length + (localParticipant ? 1 : 0)}`);
    }
  }, [participants, localParticipant]);

  useEffect(() => {
    if (!containerRef.current) return;
    
    const updateSize = () => {
      if (containerRef.current) {
        setContainerSize({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight
        });
      }
    };
    
    updateSize();
    
    const observer = new ResizeObserver(updateSize);
    observer.observe(containerRef.current);
    
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onResize = () => {
      setIsMobile(getIsMobile());
      setIsTablet(getIsTablet());
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const allParticipants = useMemo(() => {
    const list = [];
    if (localParticipant) list.push(localParticipant);
    list.push(...participants);
    return list;
  }, [localParticipant, participants]);

  const count = allParticipants.length;
  const peersCount = participants.length;

  // Calcul du layout avec prise en compte du partage d'écran
  const computedLayout = useMemo(
    () => {
      const hasScreenShare = allParticipants.some(p => p.isScreenSharing === true);
      return computeTikTokLayout(
        count, 
        containerSize.height, 
        containerSize.width, 
        isMobile, 
        isTablet,
        hasScreenShare
      );
    },
    [count, containerSize.height, containerSize.width, isMobile, isTablet, allParticipants]
  );

  // Utiliser le layout externe s'il est fourni, sinon le layout calculé
  const layout = externalLayout ? { type: externalLayout, aspectRatio: '16/9' } : computedLayout;

  useEffect(() => {
    if (count === 3 && process.env.NODE_ENV !== 'production') {
      console.log('═══════════════════════════════════════════════');
      console.log('🔍 DEBUG LAYOUT');
      console.log(`📊 Count: ${count}`);
      console.log(`📦 Container: ${containerSize.width}x${containerSize.height}`);
      console.log(`📱 Mobile: ${isMobile}`);
      console.log(`🎨 Layout choisi:`, layout);
      console.log('═══════════════════════════════════════════════');
    }
  }, [count, containerSize, isMobile, layout]);

  useEffect(() => {
    if (onLayoutCalculated) {
      onLayoutCalculated({ ...layout, count, containerHeight: containerSize.height, containerWidth: containerSize.width });
    }
  }, [layout, count, containerSize.height, containerSize.width, onLayoutCalculated]);

  const renderCell = useCallback(
    (participant, extraStyle = {}, key) => {
      if (!participant) return null;
      
      const skipAspectRatio = layout.type === 'tiktok-live-3' || layout.type === 'presenter-overlay';
      const aspectClass = skipAspectRatio
        ? ''
        : layout.aspectRatio === '9/16'
          ? 'tktk-cell-portrait'
          : 'tktk-cell-landscape';

      return (
        <div
          key={key ?? participant.id}
          className={`tktk-cell ${aspectClass}`}
          style={extraStyle}
        >
          {renderParticipant(participant, { width: '100%', height: '100%' })}
        </div>
      );
    },
    [layout.aspectRatio, layout.type, renderParticipant]
  );

  // Fonction améliorée pour le layout featured+stack avec gestion de l'orateur actif et de l'épinglage
  const getFeaturedAndStack = useCallback(() => {
    if (layout.type !== 'featured-plus-stack' && layout.type !== 'speaker-view') {
      return { featured: null, stack: [] };
    }
    
    // ✅ Si un participant est épinglé, on le met en avant
    if (pinnedParticipantId) {
      const pinned = allParticipants.find(p => p.id === pinnedParticipantId);
      if (pinned) {
        const stack = allParticipants.filter(p => p.id !== pinnedParticipantId);
        return { featured: pinned, stack };
      }
    }
    
    // ✅ Trouver l'orateur actif
    // 1. Chercher la personne qui parle (activeSpeaker)
    let featuredParticipant = allParticipants.find(p => p.id === activeSpeaker && !p.isLocal);
    
    // 2. Si personne ne parle, prendre le partage d'écran
    if (!featuredParticipant) {
      featuredParticipant = allParticipants.find(p => p.isScreenSharing === true);
    }
    
    // 3. Sinon, prendre le premier participant non-local
    if (!featuredParticipant) {
      featuredParticipant = allParticipants.find(p => !p.isLocal);
    }
    
    // 4. En dernier recours, prendre le local
    if (!featuredParticipant) {
      featuredParticipant = allParticipants[0];
    }
    
    // Les autres (stack) sont tous les autres participants
    const stack = allParticipants.filter(p => p.id !== featuredParticipant.id);
    
    return { featured: featuredParticipant, stack };
  }, [layout, allParticipants, activeSpeaker, pinnedParticipantId]);

  // ═══════════════════════════════════════════════════════════════════════════
  // RENDU DES DIFFÉRENTS LAYOUTS
  // ═══════════════════════════════════════════════════════════════════════════

  // ✅ NOUVEAU LAYOUT : PRESENTER OVERLAY (comme Google Meet/Zoom)
  if (layout.type === 'presenter-overlay') {
    // Trouver la personne qui partage son écran
    const screenSharer = allParticipants.find(p => p.isScreenSharing === true);
    // Les autres participants
    const otherParticipants = allParticipants.filter(p => p.id !== screenSharer?.id);
    
    // Si pour une raison X, on n'a pas de screenSharer, on utilise le premier participant
    const mainParticipant = screenSharer || allParticipants[0];
    const overlayParticipants = otherParticipants;
    const maxOverlay = 4;
    
    return (
      <div ref={containerRef} className="tktk-grid-root" style={{ position: 'relative' }}>
        {/* Flux principal : l'écran partagé ou la personne qui parle */}
        <div className="presenter-main" style={{ 
          width: '100%', 
          height: '100%', 
          position: 'relative',
          background: '#000'
        }}>
          {renderCell(mainParticipant, { width: '100%', height: '100%' })}
          
          {/* Badge "Partage d'écran" */}
          {screenSharer && (
            <div style={{
              position: 'absolute',
              top: '16px',
              left: '16px',
              background: 'rgba(0,0,0,0.7)',
              backdropFilter: 'blur(8px)',
              padding: '6px 12px',
              borderRadius: '20px',
              color: '#F59E0B',
              fontSize: '12px',
              fontWeight: '600',
              zIndex: 20,
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <i className="fas fa-desktop"></i>
              <span>Partage d'écran • {screenSharer.name}</span>
            </div>
          )}
        </div>

        {/* Overlay des participants (comme Google Meet) */}
        {overlayVisible && overlayParticipants.length > 0 && (
          <div className="participants-overlay" style={{
            position: 'absolute',
            bottom: '20px',
            right: '20px',
            display: 'flex',
            gap: '8px',
            background: 'rgba(0,0,0,0.6)',
            backdropFilter: 'blur(12px)',
            padding: '12px',
            borderRadius: '16px',
            zIndex: 20,
            border: '1px solid rgba(255,255,255,0.2)',
            transition: 'all 0.3s ease'
          }}>
            {overlayParticipants.slice(0, maxOverlay).map((p) => (
              <div 
                key={p.id} 
                className="participant-overlay-item"
                style={{
                  width: isMobile ? '80px' : '140px',
                  height: isMobile ? '45px' : '79px',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  position: 'relative',
                  cursor: 'pointer',
                  border: p.isSpeaking ? '2px solid #22C55E' : 'none',
                  transition: 'all 0.2s ease'
                }}
                onClick={() => {
                  if (onPinParticipant) {
                    onPinParticipant(pinnedParticipantId === p.id ? null : p.id);
                  }
                }}
              >
                {renderCell(p, { width: '100%', height: '100%' })}
                
                {/* Nom du participant en overlay */}
                <div style={{
                  position: 'absolute',
                  bottom: 0,
                  left: 0,
                  right: 0,
                  background: 'linear-gradient(to top, rgba(0,0,0,0.8), transparent)',
                  padding: '4px 6px',
                  fontSize: '10px',
                  color: 'white',
                  textAlign: 'center',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}>
                  {p.name}
                  {!p.isAudioEnabled && <i className="fas fa-microphone-slash" style={{ marginLeft: '4px', fontSize: '8px', color: '#EF4444' }}></i>}
                </div>
              </div>
            ))}
            
            {/* Indicateur "plus de participants" */}
            {overlayParticipants.length > maxOverlay && (
              <div style={{
                width: isMobile ? '80px' : '140px',
                height: isMobile ? '45px' : '79px',
                borderRadius: '8px',
                background: 'rgba(255,255,255,0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '14px',
                fontWeight: 'bold',
                color: 'white',
                cursor: 'pointer'
              }}>
                +{overlayParticipants.length - maxOverlay}
              </div>
            )}
          </div>
        )}

        {/* Bouton pour masquer/afficher l'overlay */}
        {overlayParticipants.length > 0 && (
          <button
            onClick={() => setOverlayVisible(!overlayVisible)}
            style={{
              position: 'absolute',
              bottom: '20px',
              right: overlayParticipants.length > 0 ? 'calc(20px + ' + (isMobile ? '80px' : '140px') + ' * ' + Math.min(overlayParticipants.length, maxOverlay) + ' + 20px)' : '20px',
              background: 'rgba(0,0,0,0.6)',
              border: 'none',
              borderRadius: '20px',
              padding: '6px 10px',
              color: 'white',
              cursor: 'pointer',
              fontSize: '12px',
              zIndex: 21
            }}
            title={overlayVisible ? "Masquer les participants" : "Afficher les participants"}
          >
            <i className={`fas fa-${overlayVisible ? 'eye-slash' : 'eye'}`}></i>
          </button>
        )}
        
        {showDebug && (
          <DebugOverlay 
            count={count}
            layout={layout}
            containerSize={containerSize}
            isMobile={isMobile}
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal }))}
            peersCount={peersCount}
          />
        )}
      </div>
    );
  }

  // Layout TikTok Live pour 3 participants (mobile)
  if (layout.type === 'tiktok-live-3') {
    const mainParticipant = allParticipants[0];
    const secondaryParticipants = allParticipants.slice(1, 3);
    
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div className="tktk-tiktok-live">
          <div className="tktk-tiktok-live-main">
            {renderCell(mainParticipant, { width: '100%', height: '100%' })}
          </div>
          <div className="tktk-tiktok-live-secondary">
            {secondaryParticipants.map((p) => (
              <div key={p.id} className="tktk-tiktok-live-secondary-item">
                {renderCell(p, { width: '100%', height: '100%', aspectRatio: 'unset' })}
              </div>
            ))}
          </div>
        </div>
        {showDebug && (
          <DebugOverlay 
            count={count}
            layout={layout}
            containerSize={containerSize}
            isMobile={isMobile}
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal }))}
            peersCount={peersCount}
          />
        )}
      </div>
    );
  }

  // Layout Speaker View pour 5+ participants
  if (layout.type === 'speaker-view') {
    const { featured, stack } = getFeaturedAndStack();
    
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div className="tktk-speaker-view">
          <div className="tktk-speaker-main">
            {featured && renderCell(featured, { width: '100%', height: '100%' })}
          </div>
          <div className="tktk-speaker-secondary">
            {stack.map((p) => (
              <div key={p.id} className="tktk-speaker-secondary-item">
                {renderCell(p, { width: '100%', height: '100%' })}
              </div>
            ))}
          </div>
        </div>
        {showDebug && (
          <DebugOverlay 
            count={count}
            layout={layout}
            containerSize={containerSize}
            isMobile={isMobile}
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal }))}
            peersCount={peersCount}
          />
        )}
      </div>
    );
  }

  // Layout Consultation pour 2 participants (desktop)
  if (layout.type === 'consultation' && count === 2) {
    const doctor = allParticipants.find(p => p.role === 'host') || allParticipants[0];
    const patient = allParticipants.find(p => p.role !== 'host') || allParticipants[1];
    
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div className="tktk-consultation">
          <div className="tktk-doctor-view">
            <div className="tktk-doctor-badge">👨‍⚕️ Médecin</div>
            {renderCell(doctor, { width: '100%', height: '100%' })}
          </div>
          <div className="tktk-patient-view">
            <div className="tktk-patient-badge">👤 Patient</div>
            {renderCell(patient, { width: '100%', height: '100%' })}
          </div>
        </div>
        {showDebug && (
          <DebugOverlay 
            count={count}
            layout={layout}
            containerSize={containerSize}
            isMobile={isMobile}
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal }))}
            peersCount={peersCount}
          />
        )}
      </div>
    );
  }

  // Layout scrollable pour mobile
  if (layout.type === 'mobile-scrollable') {
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div className="tktk-mobile-scrollable">
          {allParticipants.map((p) => renderCell(p))}
        </div>
        {showDebug && (
          <DebugOverlay 
            count={count}
            layout={layout}
            containerSize={containerSize}
            isMobile={isMobile}
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal }))}
            peersCount={peersCount}
          />
        )}
      </div>
    );
  }
  
  if (layout.type === 'empty' || count === 0) {
    return (
      <div ref={containerRef} className="tktk-grid-root" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ color: '#555', fontSize: 14 }}>En attente de participants…</span>
        {showDebug && (
          <DebugOverlay 
            count={count}
            layout={layout}
            containerSize={containerSize}
            isMobile={isMobile}
            participantsList={[]}
            peersCount={peersCount}
          />
        )}
      </div>
    );
  }

  // Layout Single
  if (layout.type === 'single') {
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div className="tktk-single">
          {renderCell(allParticipants[0], { width: '100%', height: '100%' })}
        </div>
        {showDebug && (
          <DebugOverlay 
            count={count}
            layout={layout}
            containerSize={containerSize}
            isMobile={isMobile}
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal }))}
            peersCount={peersCount}
          />
        )}
      </div>
    );
  }

  // Layout Symmetric Grid
  if (layout.type === 'symmetric') {
    const { cols, rows, useDynamicHeight } = layout;
    
    if (useDynamicHeight) {
      return (
        <div ref={containerRef} className="tktk-grid-root">
          <div
            className="tktk-symmetric-dynamic"
            style={{
              gridTemplateColumns: `repeat(${cols}, 1fr)`,
              gap: '2px',
              height: '100%',
              alignItems: 'center'
            }}
          >
            {allParticipants.slice(0, cols * rows).map((p) => renderCell(p))}
          </div>
          {showDebug && (
            <DebugOverlay 
              count={count}
              layout={layout}
              containerSize={containerSize}
              isMobile={isMobile}
              participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal }))}
              peersCount={peersCount}
            />
          )}
        </div>
      );
    }
    
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div
          className="tktk-symmetric"
          style={{
            gridTemplateColumns: `repeat(${cols}, 1fr)`,
            gridTemplateRows: `repeat(${rows}, 1fr)`,
          }}
        >
          {allParticipants.slice(0, cols * rows).map((p) => renderCell(p))}
        </div>
        {showDebug && (
          <DebugOverlay 
            count={count}
            layout={layout}
            containerSize={containerSize}
            isMobile={isMobile}
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal }))}
            peersCount={peersCount}
          />
        )}
      </div>
    );
  }

  // Layout Featured + Stack avec mise en avant de l'orateur actif
  if (layout.type === 'featured-plus-stack') {
    const { featured, stack } = getFeaturedAndStack();
    if (!featured) return null;
    
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div className="tktk-featured-stack">
          <div className="tktk-featured-cell">
            {renderCell(featured, { width: '100%', height: '100%' })}
          </div>
          <div className="tktk-stack-col">
            {stack.map((p) => (
              <div key={p.id} className="tktk-cell" style={{ flex: 1, minHeight: 0 }}>
                {renderParticipant(p, { width: '100%', height: '100%' })}
              </div>
            ))}
          </div>
        </div>
        {showDebug && (
          <DebugOverlay 
            count={count}
            layout={layout}
            containerSize={containerSize}
            isMobile={isMobile}
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal }))}
            peersCount={peersCount}
          />
        )}
      </div>
    );
  }

  // Layout Featured + Grid
  if (layout.type === 'featured-plus-grid') {
    const featured = allParticipants[0];
    const gridItems = allParticipants.slice(1, 5);
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div className="tktk-featured-grid">
          <div className="tktk-featured-cell">
            {renderCell(featured, { width: '100%', height: '100%' })}
          </div>
          <div className="tktk-grid-right">
            {gridItems.map((p) => renderCell(p))}
          </div>
        </div>
        {showDebug && (
          <DebugOverlay 
            count={count}
            layout={layout}
            containerSize={containerSize}
            isMobile={isMobile}
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal }))}
            peersCount={peersCount}
          />
        )}
      </div>
    );
  }

  // Layout Grid with Remainder
  if (layout.type === 'grid-with-remainder') {
    const { mainCols, mainRows, remainder } = layout;
    const mainCount = mainCols * mainRows;
    const mainItems = allParticipants.slice(0, mainCount);
    const remainderItems = allParticipants.slice(mainCount, mainCount + remainder);
    const cellWidthPercent = 100 / mainCols;
    const remainderHeightFraction = 1 / (mainRows + 1);

    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div className="tktk-grid-remainder">
          <div
            className="tktk-main-grid"
            style={{
              gridTemplateColumns: `repeat(${mainCols}, 1fr)`,
              gridTemplateRows: `repeat(${mainRows}, 1fr)`,
              flex: mainRows,
            }}
          >
            {mainItems.map((p) => renderCell(p))}
          </div>
          <div
            className="tktk-remainder-row"
            style={{ height: `calc(100% * ${remainderHeightFraction})` }}
          >
            {remainderItems.map((p) => (
              <div
                key={p.id}
                className={`tktk-cell${activeSpeaker === p.id ? ' tktk-speaking' : ''}`}
                style={{
                  width: `${cellWidthPercent}%`,
                  height: '100%',
                  position: 'relative',
                  overflow: 'hidden',
                  background: '#111',
                }}
              >
                {renderParticipant(p, { width: '100%', height: '100%' })}
              </div>
            ))}
          </div>
        </div>
        {showDebug && (
          <DebugOverlay 
            count={count}
            layout={layout}
            containerSize={containerSize}
            isMobile={isMobile}
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal }))}
            peersCount={peersCount}
          />
        )}
      </div>
    );
  }

  // Layout Mobile Stack
  if (layout.type === 'mobile-stack') {
    const { columns } = layout;
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div
          className="tktk-mobile-stack"
          style={{
            gridTemplateColumns: `repeat(${columns}, 1fr)`,
            gridTemplateRows: columns === 1
              ? `repeat(${allParticipants.length}, 1fr)`
              : `repeat(${Math.ceil(allParticipants.length / 2)}, 1fr)`,
          }}
        >
          {allParticipants.map((p) => renderCell(p))}
        </div>
        {showDebug && (
          <DebugOverlay 
            count={count}
            layout={layout}
            containerSize={containerSize}
            isMobile={isMobile}
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal }))}
            peersCount={peersCount}
          />
        )}
      </div>
    );
  }

  // Fallback
  return (
    <div ref={containerRef} className="tktk-grid-root">
      {showDebug && (
        <DebugOverlay 
          count={count}
          layout={layout}
          containerSize={containerSize}
          isMobile={isMobile}
          participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal }))}
          peersCount={peersCount}
        />
      )}
    </div>
  );
};

export default TikTokVideoGrid;