// communication/TikTokVideoGrid.js - VERSION FINALE (fusion des deux corrections)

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
const computeTikTokLayout = (count, containerHeight, containerWidth, isMobile, isTablet, activeSpeakerId, participantsList) => {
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
    else if (count === 3) result = { type: 'featured-plus-stack', featuredIndex: 0, stackCount: 2, aspectRatio: '16/9', useActiveSpeaker: true };
    else if (count <= 4) result = { type: 'symmetric', cols: 2, rows: 2, aspectRatio: '16/9' };
    else result = { type: 'symmetric', cols: 2, rows: Math.ceil(count / 2), aspectRatio: '16/9' };
  }
  else {
    // Desktop
    switch (count) {
      case 1: result = { type: 'single', aspectRatio: '16/9' }; break;
      case 2: result = { type: 'consultation', aspectRatio: '16/9', splitRatio: 0.5 }; break;
      // ✅ CORRECTION: featured-plus-stack avec mise en avant de l'orateur actif
      case 3: result = { type: 'featured-plus-stack', aspectRatio: '16/9', useActiveSpeaker: true }; break;
      case 4: result = { type: 'symmetric', cols: 2, rows: 2, aspectRatio: '16/9' }; break;
      case 5: result = { type: 'featured-plus-grid', featuredIndex: 0, gridCols: 2, gridRows: 2, aspectRatio: '16/9' }; break;
      case 6: result = { type: 'symmetric', cols: 3, rows: 2, aspectRatio: '16/9' }; break;
      default: result = { type: 'symmetric', cols: 3, rows: Math.ceil(count / 3), aspectRatio: '16/9' };
    }
  }
  
  return result;
};

// ─── Styles CSS complets (corrigés) ────────────────────────────────────────────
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
  
  /* TikTok Live Layout pour 3 participants sur mobile - CORRIGÉ */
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
  /* ✅ CORRECTION BUG MOBILE: flex:1 au lieu de width:33.33% fixe */
  .tktk-tiktok-live-secondary-item {
    flex: 1 1 0;
    min-width: 0;
    height: 100%;
    position: relative;
    overflow: hidden;
    background: #000;
  }
  
  /* Speaker View pour 5+ participants */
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
  
  /* Consultation view pour 2 participants (desktop) */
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
  
  /* Amélioration orateur actif */
  .tktk-speaking {
    outline: 3px solid #22c55e;
    outline-offset: -3px;
    box-shadow: 0 0 0 2px rgba(34, 197, 94, 0.3);
    animation: speakingGlow 1.5s ease-in-out infinite;
  }
  
  @keyframes speakingGlow {
    0%, 100% {
      box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.4);
    }
    50% {
      box-shadow: 0 0 0 8px rgba(34, 197, 94, 0);
    }
  }
  
  .tktk-cell { position: relative; overflow: hidden; background: #111; min-height: 0; min-width: 0; }
  .tktk-cell-portrait { aspect-ratio: 9 / 16; }
  .tktk-cell-landscape { aspect-ratio: 16 / 9; }
  .tktk-video-element { width: 100%; height: 100%; object-fit: cover; object-position: center; }
  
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
      borderLeft: `4px solid ${count === 3 && layout?.type === 'tiktok-live-3' ? '#10B981' : '#3B82F6'}`,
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
            background: count === 3 ? '#10B981' : '#EF4444',
            boxShadow: count === 3 ? '0 0 5px #10B981' : 'none'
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
              <span style={{ fontWeight: 'bold', color: count === 3 ? '#10B981' : '#F59E0B' }}>{count}</span>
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
            {layout?.type === 'tiktok-live-3' && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
                <span style={{ color: '#60A5FA' }}>✅ Layout 3P:</span>
                <span style={{ fontWeight: 'bold', color: '#10B981' }}>1 grand + 2 petits</span>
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
            Appuyez pour réduire | {count === 3 ? '✅ Layout 3P actif' : '⚠️ Layout standard'}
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
}) => {
  injectStyles();

  const [isMobile, setIsMobile] = useState(getIsMobile);
  const [isTablet, setIsTablet] = useState(getIsTablet);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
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

  // ✅ CORRECTION: passer activeSpeaker et allParticipants au calcul du layout
  const layout = useMemo(
    () => computeTikTokLayout(count, containerSize.height, containerSize.width, isMobile, isTablet, activeSpeaker, allParticipants),
    [count, containerSize.height, containerSize.width, isMobile, isTablet, activeSpeaker, allParticipants]
  );

  useEffect(() => {
    if (count === 3 && process.env.NODE_ENV !== 'production') {
      console.log('═══════════════════════════════════════════════');
      console.log('🔍 DEBUG 3 PARTICIPANTS');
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

  // ✅ CORRECTION: renderCell avec gestion spéciale pour tiktok-live-3
  const renderCell = useCallback(
    (participant, extraStyle = {}, key) => {
      if (!participant) return null;
      const isSpeaking = activeSpeaker === participant.id;
      
      // ✅ FIX: pour le layout tiktok-live-3, on ne force PAS l'aspect-ratio
      // car les items secondaires ont height:100% et flex:1
      const skipAspectRatio = layout.type === 'tiktok-live-3';
      const aspectClass = skipAspectRatio
        ? ''
        : layout.aspectRatio === '9/16'
          ? 'tktk-cell-portrait'
          : 'tktk-cell-landscape';

      return (
        <div
          key={key ?? participant.id}
          className={`tktk-cell ${aspectClass} ${isSpeaking ? 'tktk-speaking' : ''}`}
          style={extraStyle}
        >
          {renderParticipant(participant, { width: '100%', height: '100%' })}
        </div>
      );
    },
    [activeSpeaker, layout.aspectRatio, layout.type, renderParticipant]
  );

  // ✅ CORRECTION: fonction pour déterminer le participant à mettre en avant (orateur actif)
  const getFeaturedAndStack = useCallback(() => {
    if (layout.type !== 'featured-plus-stack') return { featured: null, stack: [] };
    
    // Si useActiveSpeaker est true, mettre l'orateur actif en avant
    if (layout.useActiveSpeaker && activeSpeaker) {
      const featured = allParticipants.find(p => p.id === activeSpeaker);
      const stack = allParticipants.filter(p => p.id !== activeSpeaker);
      return { featured, stack: stack.slice(0, 2) };
    }
    
    // Sinon, premier participant en avant (fallback)
    return { featured: allParticipants[0], stack: allParticipants.slice(1, 3) };
  }, [layout, activeSpeaker, allParticipants]);

  // ═══════════════════════════════════════════════════════════════════════════
  // RENDU DES DIFFÉRENTS LAYOUTS
  // ═══════════════════════════════════════════════════════════════════════════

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
                {/* ✅ FIX: passer aspectRatio:'unset' pour éviter le conflit */}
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
            participantsList={allParticipants.map(p => ({ 
              id: p.id, 
              name: p.name, 
              isLocal: p.isLocal,
              hasStream: !!(p.stream || p.videoTrack) 
            }))}
            peersCount={peersCount}
          />
        )}
      </div>
    );
  }

  // Layout Speaker View pour 5+ participants
  if (layout.type === 'speaker-view') {
    const mainParticipant = activeSpeaker 
      ? allParticipants.find(p => p.id === activeSpeaker) || allParticipants[0]
      : allParticipants[0];
    const secondaryParticipants = allParticipants.filter(p => p.id !== mainParticipant?.id);
    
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
        {showDebug && (
          <DebugOverlay 
            count={count}
            layout={layout}
            containerSize={containerSize}
            isMobile={isMobile}
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal, hasStream: !!(p.stream || p.videoTrack) }))}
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
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal, hasStream: !!(p.stream || p.videoTrack) }))}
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
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal, hasStream: !!(p.stream || p.videoTrack) }))}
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
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal, hasStream: !!(p.stream || p.videoTrack) }))}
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
              participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal, hasStream: !!(p.stream || p.videoTrack) }))}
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
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal, hasStream: !!(p.stream || p.videoTrack) }))}
            peersCount={peersCount}
          />
        )}
      </div>
    );
  }

  // ✅ CORRECTION: Layout Featured + Stack avec mise en avant de l'orateur actif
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
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal, hasStream: !!(p.stream || p.videoTrack) }))}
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
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal, hasStream: !!(p.stream || p.videoTrack) }))}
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
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal, hasStream: !!(p.stream || p.videoTrack) }))}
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
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal, hasStream: !!(p.stream || p.videoTrack) }))}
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
          participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal, hasStream: !!(p.stream || p.videoTrack) }))}
          peersCount={peersCount}
        />
      )}
    </div>
  );
};

export default TikTokVideoGrid;