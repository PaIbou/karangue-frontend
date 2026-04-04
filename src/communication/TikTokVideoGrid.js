// communication/TikTokVideoGrid.js - VERSION COMPLÈTE AVEC MODE PRÉSENTATEUR
// ✅ Mode présentateur amélioré
// ✅ Layout dynamique pour 3 participants
// ✅ Plein écran corrigé
// ✅ Détection auto du partage d'écran

import React, { useMemo, useEffect, useState, useCallback, useRef } from 'react';

// ─── CONSTANTES ─────────────────────────────────────────────────────────────
const LAYOUT_TYPES = {
  GRID: 'grid',
  SPOTLIGHT: 'spotlight',
  PRESENTER: 'presenter',
  CONSULTATION: 'consultation',
  SPEAKER_VIEW: 'speaker-view'
};

const PRESENTER_LAYOUT = {
  PRESENTER_SIZE_DESKTOP: 0.75,
  PRESENTER_SIZE_TABLET: 0.65,
  PRESENTER_SIZE_MOBILE: 0.55,
  GALLERY_COLS_DESKTOP: 4,
  GALLERY_COLS_TABLET: 3,
  GALLERY_COLS_MOBILE: 2,
};

// ─── Détection mobile (SSR-safe) ───────────────────────────────────────────
const getIsMobile = () => {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768;
};

const getIsTablet = () => {
  if (typeof window === 'undefined') return false;
  return window.innerWidth >= 768 && window.innerWidth < 1024;
};

// ─── Calcul du layout avec support mode présentateur ───────────────────────
const computeTikTokLayout = (count, containerHeight, containerWidth, isMobile, isTablet, currentLayout = null) => {
  const safeWidth = containerWidth > 0 
    ? containerWidth 
    : (typeof window !== 'undefined' ? window.innerWidth : 768);
  const safeHeight = containerHeight > 0 
    ? containerHeight 
    : (typeof window !== 'undefined' ? window.innerHeight : 800);
  
  const effectiveIsMobile = isMobile || safeWidth < 768;
  const effectiveIsTablet = isTablet || (safeWidth >= 768 && safeWidth < 1024);
  const MIN_HEIGHT_FOR_2_COLUMNS = 400;
  const canFit2Columns = safeHeight >= MIN_HEIGHT_FOR_2_COLUMNS;
  
  // 🔥 PRIORITÉ AU MODE PRÉSENTATEUR
  if (currentLayout === 'presenter') {
    return {
      type: 'presenter',
      aspectRatio: '16/9',
    };
  }
  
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

// ─── Styles CSS ────────────────────────────────────────────────────────────
const GRID_STYLES = `
  .tktk-grid-root {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    background: #000;
    overflow: hidden;
    box-sizing: border-box;
    width: 100% !important;
    height: 100% !important;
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
  .tktk-mobile-stack { display: grid; width: 100%; height: 100%; gap: 2px; }
  
  .tktk-tiktok-live {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    gap: 2px;
    background: #000;
  }
  .tktk-tiktok-live-main { flex: 2; min-height: 0; position: relative; background: #000; overflow: hidden; }
  .tktk-tiktok-live-secondary { flex: 1; display: flex; gap: 2px; overflow: hidden; background: #0F172A; min-height: 0; }
  .tktk-tiktok-live-secondary-item { flex: 1 1 0; min-width: 0; height: 100%; position: relative; overflow: hidden; background: #000; }
  
  .tktk-speaker-view {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    gap: 4px;
    background: #000;
  }
  .tktk-speaker-main { flex: 3; min-height: 0; position: relative; background: #000; overflow: hidden; border-radius: 12px; }
  .tktk-speaker-secondary { flex: 1; display: flex; gap: 4px; padding: 4px; overflow-x: auto; overflow-y: hidden; scroll-snap-type: x mandatory; background: #0F172A; border-radius: 12px; }
  .tktk-speaker-secondary-item { flex: 0 0 auto; width: 120px; height: 100%; position: relative; overflow: hidden; background: #000; scroll-snap-align: start; border-radius: 8px; }
  
  .tktk-consultation { display: flex; width: 100%; height: 100%; gap: 2px; background: #000; }
  .tktk-cell { position: relative; overflow: hidden; background: #111; min-height: 0; min-width: 0; width: 100%; height: 100%; }
  .tktk-cell-portrait { aspect-ratio: 9 / 16; }
  .tktk-cell-landscape { aspect-ratio: 16 / 9; }
  .tktk-video-element { width: 100%; height: 100%; object-fit: cover; object-position: center; }
  
  @keyframes pulse-slow {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.7; }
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

// ─── COMPOSANT DEBUG OVERLAY ───────────────────────────────────────────────
const DebugOverlay = ({ count, layout, containerSize, isMobile, participantsList, peersCount }) => {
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
      borderLeft: `4px solid ${layout?.type === 'presenter' ? '#F59E0B' : layout?.type === 'tiktok-live-3' ? '#10B981' : '#3B82F6'}`,
      fontFamily: 'monospace',
      fontSize: '11px',
      pointerEvents: 'auto',
      boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
      maxWidth: '280px'
    }}>
      <div onClick={() => setIsExpanded(!isExpanded)} style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        padding: '8px 12px', background: 'rgba(59,130,246,0.2)',
        borderRadius: '12px 12px 0 0', cursor: 'pointer'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ 
            display: 'inline-block', width: '10px', height: '10px', borderRadius: '50%',
            background: layout?.type === 'presenter' ? '#F59E0B' : '#10B981',
            boxShadow: layout?.type === 'presenter' ? '0 0 5px #F59E0B' : '0 0 5px #10B981'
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
              <span style={{ fontWeight: 'bold', color: layout?.type === 'presenter' ? '#F59E0B' : '#FCD34D' }}>
                {layout?.type === 'presenter' ? '🎤 PRÉSENTATEUR' : (layout?.type || '?')}
              </span>
            </div>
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
            Appuyez pour réduire
          </div>
        </div>
      )}
    </div>
  );
};

// ─── COMPOSANT MODE PRÉSENTATEUR ───────────────────────────────────────────
const PresenterMode = ({ 
  presenter, participants, renderCell, isMobile, isTablet, activeSpeaker 
}) => {
  const [expandedGallery, setExpandedGallery] = useState(false);
  const [fullscreenPresenter, setFullscreenPresenter] = useState(false);
  
  const otherParticipants = participants.filter(p => p.id !== presenter?.id);
  
  const presenterSize = isMobile 
    ? (fullscreenPresenter ? 1 : PRESENTER_LAYOUT.PRESENTER_SIZE_MOBILE)
    : isTablet 
      ? (fullscreenPresenter ? 1 : PRESENTER_LAYOUT.PRESENTER_SIZE_TABLET)
      : (fullscreenPresenter ? 1 : PRESENTER_LAYOUT.PRESENTER_SIZE_DESKTOP);
  
  const galleryCols = isMobile 
    ? PRESENTER_LAYOUT.GALLERY_COLS_MOBILE
    : isTablet 
      ? PRESENTER_LAYOUT.GALLERY_COLS_TABLET
      : PRESENTER_LAYOUT.GALLERY_COLS_DESKTOP;
  
  const isPresenterSpeaking = activeSpeaker === presenter?.id;
  
  if (!presenter) return null;
  
  return (
    <div style={{ 
      position: 'relative', width: '100%', height: '100%', background: '#000',
      display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: '2px',
    }}>
      {/* ZONE PRÉSENTATEUR */}
      <div style={{ 
        flex: presenterSize, position: 'relative', minHeight: 0, minWidth: 0,
        transition: 'flex 0.3s ease',
      }}>
        <div style={{ 
          position: 'relative', width: '100%', height: '100%',
          borderRadius: '12px', overflow: 'hidden',
          boxShadow: isPresenterSpeaking 
            ? '0 0 0 3px #22C55E, 0 0 20px rgba(34, 197, 94, 0.5)'
            : '0 0 0 2px rgba(59, 130, 246, 0.5)',
        }}>
          {renderCell(presenter, { width: '100%', height: '100%' })}
          
          {/* Badge PRÉSENTATEUR */}
          <div style={{
            position: 'absolute', top: '16px', left: '16px',
            background: 'linear-gradient(135deg, #F59E0B, #D97706)',
            padding: '6px 14px', borderRadius: '20px', fontSize: '12px',
            fontWeight: 'bold', color: 'white', display: 'flex', alignItems: 'center',
            gap: '8px', zIndex: 20, boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
            backdropFilter: 'blur(10px)',
          }}>
            <i className="fas fa-crown" style={{ fontSize: '12px' }} />
            <span>Présentateur</span>
          </div>
          
          {/* Badge PARTAGE D'ÉCRAN */}
          {presenter?.isScreenSharing && (
            <div style={{
              position: 'absolute', top: '16px', right: '16px',
              background: 'linear-gradient(135deg, #8B5CF6, #7C3AED)',
              padding: '6px 14px', borderRadius: '20px', fontSize: '12px',
              fontWeight: 'bold', color: 'white', display: 'flex', alignItems: 'center',
              gap: '8px', zIndex: 20, animation: 'pulse-slow 2s infinite',
            }}>
              <i className="fas fa-desktop" />
              <span>Partage d'écran</span>
            </div>
          )}
          
          {/* Contrôles flottants */}
          <div style={{
            position: 'absolute', bottom: '16px', right: '16px',
            display: 'flex', gap: '8px', zIndex: 20,
          }}>
            <button
              onClick={() => setFullscreenPresenter(!fullscreenPresenter)}
              style={{
                background: 'rgba(0,0,0,0.7)', border: 'none', borderRadius: '8px',
                padding: '8px 12px', color: 'white', cursor: 'pointer',
                backdropFilter: 'blur(10px)', fontSize: '12px',
              }}
              title={fullscreenPresenter ? "Réduire" : "Plein écran présentateur"}
            >
              <i className={`fas fa-${fullscreenPresenter ? 'compress' : 'expand'}`} />
            </button>
          </div>
        </div>
      </div>
      
      {/* ZONE GALERIE */}
      {!fullscreenPresenter && otherParticipants.length > 0 && (
        <div style={{ 
          flex: 1 - presenterSize, display: 'flex', flexDirection: 'column',
          gap: '8px', minHeight: 0, minWidth: 0, background: '#0F172A',
          borderRadius: '12px', padding: '8px', transition: 'flex 0.3s ease',
        }}>
          {/* En-tête */}
          <div style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '4px 8px', flexShrink: 0,
          }}>
            <span style={{ color: '#94A3B8', fontSize: '12px', fontWeight: 500 }}>
              <i className="fas fa-users" style={{ marginRight: '6px' }} />
              Participants ({otherParticipants.length})
            </span>
            <button
              onClick={() => setExpandedGallery(!expandedGallery)}
              style={{
                background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: '6px',
                padding: '4px 8px', color: '#94A3B8', cursor: 'pointer', fontSize: '10px',
              }}
            >
              <i className={`fas fa-chevron-${expandedGallery ? 'up' : 'down'}`} />
            </button>
          </div>
          
          {/* Grille */}
          <div style={{
            flex: 1, overflowY: 'auto', minHeight: 0,
            display: expandedGallery ? 'block' : 'flex', flexWrap: 'wrap',
            gap: '8px', justifyContent: 'center', alignItems: 'center',
          }}>
            {expandedGallery ? (
              <div style={{
                display: 'grid', gridTemplateColumns: `repeat(${galleryCols}, 1fr)`,
                gap: '8px', padding: '4px',
              }}>
                {otherParticipants.map(p => (
                  <div key={p.id} style={{
                    aspectRatio: '16/9', borderRadius: '8px', overflow: 'hidden',
                    background: '#1E293B',
                  }}>
                    {renderCell(p, { width: '100%', height: '100%' })}
                  </div>
                ))}
              </div>
            ) : (
              otherParticipants.slice(0, 6).map(p => (
                <div key={p.id} style={{
                  width: isMobile ? '70px' : '100px', aspectRatio: '16/9',
                  borderRadius: '8px', overflow: 'hidden', position: 'relative',
                  cursor: 'pointer', transition: 'transform 0.2s',
                  boxShadow: activeSpeaker === p.id ? '0 0 0 2px #22C55E' : 'none',
                }}>
                  {renderCell(p, { width: '100%', height: '100%' })}
                  {activeSpeaker === p.id && (
                    <div style={{
                      position: 'absolute', bottom: '4px', left: '4px',
                      background: '#22C55E', borderRadius: '12px',
                      padding: '2px 6px', fontSize: '8px', fontWeight: 'bold',
                      color: 'white',
                    }}>
                      PARLE
                    </div>
                  )}
                </div>
              ))
            )}
            
            {!expandedGallery && otherParticipants.length > 6 && (
              <div onClick={() => setExpandedGallery(true)} style={{
                width: isMobile ? '70px' : '100px', aspectRatio: '16/9',
                borderRadius: '8px', background: 'rgba(59, 130, 246, 0.2)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexDirection: 'column', cursor: 'pointer',
              }}>
                <i className="fas fa-ellipsis-h" style={{ fontSize: '20px', color: '#3B82F6' }} />
                <span style={{ fontSize: '10px', color: '#3B82F6', marginTop: '4px' }}>
                  +{otherParticipants.length - 6}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// ─── COMPOSANT PRINCIPAL ────────────────────────────────────────────────────
const TikTokVideoGrid = ({
  participants = [],
  localParticipant = null,
  activeSpeaker = null,
  isFullscreen = false,
  renderParticipant,
  onLayoutCalculated = null,
  showDebug = true,
  currentLayout = 'grid',
  onLayoutChange = null,
  userRole = 'participant',
}) => {
  injectStyles();

  const [isMobile, setIsMobile] = useState(getIsMobile);
  const [isTablet, setIsTablet] = useState(getIsTablet);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const containerRef = useRef(null);
  
  const renderCountRef = useRef(0);

  useEffect(() => {
    renderCountRef.current++;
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

  // 🔥 Détection auto du mode présentateur
  useEffect(() => {
    const hasScreenShare = allParticipants.some(p => p.isScreenSharing);
    if (hasScreenShare && currentLayout !== 'presenter' && onLayoutChange && userRole === 'host') {
      onLayoutChange('presenter');
    }
  }, [allParticipants, currentLayout, onLayoutChange, userRole]);

  const layout = useMemo(
    () => computeTikTokLayout(count, containerSize.height, containerSize.width, isMobile, isTablet, currentLayout),
    [count, containerSize.height, containerSize.width, isMobile, isTablet, currentLayout]
  );

  useEffect(() => {
    if (onLayoutCalculated) {
      onLayoutCalculated({ ...layout, count, containerHeight: containerSize.height, containerWidth: containerSize.width });
    }
  }, [layout, count, containerSize.height, containerSize.width, onLayoutCalculated]);

  const renderCell = useCallback(
    (participant, extraStyle = {}, key) => {
      if (!participant) return null;
      const skipAspectRatio = layout.type === 'consultation' || layout.type === 'tiktok-live-3' || layout.type === 'presenter';
      const aspectClass = skipAspectRatio
        ? ''
        : layout.aspectRatio === '9/16'
          ? 'tktk-cell-portrait'
          : 'tktk-cell-landscape';

      return (
        <div key={key ?? participant.id} className={`tktk-cell ${aspectClass}`} style={{ width: '100%', height: '100%', ...extraStyle }}>
          {renderParticipant(participant, { width: '100%', height: '100%' })}
        </div>
      );
    },
    [layout.aspectRatio, layout.type, renderParticipant]
  );

  const getFeaturedAndStack = useCallback(() => {
    if (layout.type !== 'featured-plus-stack') return { featured: null, stack: [] };
    return { featured: allParticipants[0], stack: allParticipants.slice(1, 3) };
  }, [layout, allParticipants]);

  // ═══════════════════════════════════════════════════════════════════════════
  // LAYOUT MODE PRÉSENTATEUR
  // ═══════════════════════════════════════════════════════════════════════════
  if (layout.type === 'presenter' || currentLayout === 'presenter') {
    const presenter = allParticipants.find(p => p.isScreenSharing) 
      || allParticipants.find(p => p.role === 'host')
      || allParticipants[0];
    
    if (!presenter) {
      // Fallback vers single si pas de présentateur
      if (count === 1) {
        return (
          <div ref={containerRef} className="tktk-grid-root" style={{ width: '100%', height: '100%' }}>
            <div className="tktk-single" style={{ width: '100%', height: '100%' }}>
              {renderCell(allParticipants[0], { width: '100%', height: '100%' })}
            </div>
          </div>
        );
      }
      return null;
    }
    
    return (
      <div ref={containerRef} className="tktk-grid-root" style={{ width: '100%', height: '100%' }}>
        <PresenterMode
          presenter={presenter}
          participants={allParticipants}
          renderCell={renderCell}
          isMobile={isMobile}
          isTablet={isTablet}
          activeSpeaker={activeSpeaker}
        />
        {showDebug && (
          <DebugOverlay 
            count={count}
            layout={{ ...layout, type: 'presenter' }}
            containerSize={containerSize}
            isMobile={isMobile}
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal, isScreenSharing: p.isScreenSharing }))}
            peersCount={peersCount}
          />
        )}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // LAYOUT TikTok Live pour 3 participants
  // ═══════════════════════════════════════════════════════════════════════════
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
        {showDebug && <DebugOverlay count={count} layout={layout} containerSize={containerSize} isMobile={isMobile} participantsList={[]} peersCount={peersCount} />}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // LAYOUT Speaker View
  // ═══════════════════════════════════════════════════════════════════════════
  if (layout.type === 'speaker-view') {
    const mainParticipant = allParticipants[0];
    const secondaryParticipants = allParticipants.slice(1);
    
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div className="tktk-speaker-view">
          <div className="tktk-speaker-main">
            {renderCell(mainParticipant, { width: '100%', height: '100%' })}
          </div>
          <div className="tktk-speaker-secondary">
            {secondaryParticipants.map((p) => (
              <div key={p.id} className="tktk-speaker-secondary-item">
                {renderCell(p, { width: '100%', height: '100%' })}
              </div>
            ))}
          </div>
        </div>
        {showDebug && <DebugOverlay count={count} layout={layout} containerSize={containerSize} isMobile={isMobile} participantsList={[]} peersCount={peersCount} />}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // LAYOUT Consultation pour 2 participants
  // ═══════════════════════════════════════════════════════════════════════════
  if (layout.type === 'consultation' && count === 2) {
    const doctor = allParticipants.find(p => p.role === 'host') || allParticipants[0];
    const patient = allParticipants.find(p => p.role !== 'host') || allParticipants[1];
    
    return (
      <div ref={containerRef} style={{ width: '100%', height: '100%', position: 'relative' }}>
        <div style={{ display: 'flex', width: '100%', height: '100%', gap: '2px', background: '#000' }}>
          <div style={{ flex: 1, position: 'relative', overflow: 'hidden', background: '#000' }}>
            <div style={{
              position: 'absolute', top: '12px', left: '12px',
              background: 'rgba(59, 130, 246, 0.9)', padding: '4px 10px',
              borderRadius: '20px', fontSize: '11px', fontWeight: 'bold',
              color: 'white', zIndex: 20,
            }}>👨‍⚕️ Médecin</div>
            {renderCell(doctor, { width: '100%', height: '100%' })}
          </div>
          <div style={{ flex: 1, position: 'relative', overflow: 'hidden', background: '#000' }}>
            <div style={{
              position: 'absolute', top: '12px', left: '12px',
              background: 'rgba(139, 92, 246, 0.9)', padding: '4px 10px',
              borderRadius: '20px', fontSize: '11px', fontWeight: 'bold',
              color: 'white', zIndex: 20,
            }}>👤 Patient</div>
            {renderCell(patient, { width: '100%', height: '100%' })}
          </div>
        </div>
        {showDebug && <DebugOverlay count={count} layout={layout} containerSize={containerSize} isMobile={isMobile} participantsList={[]} peersCount={peersCount} />}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // LAYOUT Empty
  // ═══════════════════════════════════════════════════════════════════════════
  if (layout.type === 'empty' || count === 0) {
    return (
      <div ref={containerRef} className="tktk-grid-root" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ color: '#555', fontSize: 14 }}>En attente de participants…</span>
        {showDebug && <DebugOverlay count={count} layout={layout} containerSize={containerSize} isMobile={isMobile} participantsList={[]} peersCount={peersCount} />}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // LAYOUT Single
  // ═══════════════════════════════════════════════════════════════════════════
  if (layout.type === 'single') {
    return (
      <div ref={containerRef} className="tktk-grid-root" style={{ width: '100%', height: '100%' }}>
        <div className="tktk-single" style={{ width: '100%', height: '100%' }}>
          {renderCell(allParticipants[0], { width: '100%', height: '100%' })}
        </div>
        {showDebug && <DebugOverlay count={count} layout={layout} containerSize={containerSize} isMobile={isMobile} participantsList={[]} peersCount={peersCount} />}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // LAYOUT Symmetric Grid
  // ═══════════════════════════════════════════════════════════════════════════
  if (layout.type === 'symmetric') {
    const { cols, rows, useDynamicHeight } = layout;
    
    if (useDynamicHeight) {
      return (
        <div ref={containerRef} className="tktk-grid-root" style={{ width: '100%', height: '100%' }}>
          <div className="tktk-symmetric-dynamic" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: '2px', height: '100%', width: '100%', alignItems: 'center' }}>
            {allParticipants.slice(0, cols * rows).map((p) => renderCell(p))}
          </div>
          {showDebug && <DebugOverlay count={count} layout={layout} containerSize={containerSize} isMobile={isMobile} participantsList={[]} peersCount={peersCount} />}
        </div>
      );
    }
    
    return (
      <div ref={containerRef} className="tktk-grid-root" style={{ width: '100%', height: '100%' }}>
        <div className="tktk-symmetric" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)`, width: '100%', height: '100%' }}>
          {allParticipants.slice(0, cols * rows).map((p) => renderCell(p))}
        </div>
        {showDebug && <DebugOverlay count={count} layout={layout} containerSize={containerSize} isMobile={isMobile} participantsList={[]} peersCount={peersCount} />}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // LAYOUT Featured + Stack
  // ═══════════════════════════════════════════════════════════════════════════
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
              <div key={p.id} className="tktk-cell" style={{ flex: 1, minHeight: 0, width: '100%', height: '100%' }}>
                {renderParticipant(p, { width: '100%', height: '100%' })}
              </div>
            ))}
          </div>
        </div>
        {showDebug && <DebugOverlay count={count} layout={layout} containerSize={containerSize} isMobile={isMobile} participantsList={[]} peersCount={peersCount} />}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // LAYOUT Featured + Grid
  // ═══════════════════════════════════════════════════════════════════════════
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
        {showDebug && <DebugOverlay count={count} layout={layout} containerSize={containerSize} isMobile={isMobile} participantsList={[]} peersCount={peersCount} />}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // LAYOUT Mobile Stack (fallback)
  // ═══════════════════════════════════════════════════════════════════════════
  if (layout.type === 'mobile-stack') {
    const { columns } = layout;
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div className="tktk-mobile-stack" style={{
          gridTemplateColumns: `repeat(${columns}, 1fr)`,
          gridTemplateRows: columns === 1 ? `repeat(${allParticipants.length}, 1fr)` : `repeat(${Math.ceil(allParticipants.length / 2)}, 1fr)`,
        }}>
          {allParticipants.map((p) => renderCell(p))}
        </div>
        {showDebug && <DebugOverlay count={count} layout={layout} containerSize={containerSize} isMobile={isMobile} participantsList={[]} peersCount={peersCount} />}
      </div>
    );
  }

  // Fallback
  return (
    <div ref={containerRef} className="tktk-grid-root" style={{ width: '100%', height: '100%' }}>
      {showDebug && <DebugOverlay count={count} layout={layout} containerSize={containerSize} isMobile={isMobile} participantsList={[]} peersCount={peersCount} />}
    </div>
  );
};

export default TikTokVideoGrid;