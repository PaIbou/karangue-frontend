// communication/TikTokVideoGrid.js - VERSION CORRIGÉE AVEC LAYOUT FORCÉ POUR 3 PARTICIPANTS
// Correction: utilisation du layout mobile 'tiktok-live-3' même sur desktop
// lorsque la hauteur du container est trop petite

import React, { useMemo, useEffect, useState, useCallback, useRef } from 'react';

// ─── Détection mobile (SSR-safe) ─────────────────────────────────────────────
const getIsMobile = () =>
  typeof window !== 'undefined' && window.innerWidth < 768;

const getIsTablet = () =>
  typeof window !== 'undefined' &&
  window.innerWidth >= 768 &&
  window.innerWidth < 1024;

// ─── Calcul du layout avec contrôle de ratio TIKTOK STYLE ────────────────────
const computeTikTokLayout = (count, containerHeight, containerWidth, isMobile, isTablet) => {
  // ✅ TIKTOK FIX: Si la hauteur est trop faible, on force 1 colonne
  const MIN_HEIGHT_FOR_2_COLUMNS = 400;
  const canFit2Columns = containerHeight >= MIN_HEIGHT_FOR_2_COLUMNS;
  
  let result;
  
  if (count <= 0) {
    result = { type: 'empty' };
  }
  // Layout mobile
  else if (isMobile) {
    console.log(`[TikTokGrid] Mobile - count: ${count}, height: ${containerHeight}px, width: ${containerWidth}px`);
    
    if (count === 1) {
      result = { type: 'single', aspectRatio: '9/16' };
    } 
    else if (count === 2) {
      if (canFit2Columns && containerWidth >= 500) {
        result = { 
          type: 'symmetric', 
          cols: 2, 
          rows: 1,
          aspectRatio: '9/16',
          useDynamicHeight: true
        };
        console.log(`[TikTokGrid] ✅ 2 participants → 2 colonnes`);
      } else {
        result = { type: 'mobile-stack', columns: 2, aspectRatio: '9/16' };
        console.log(`[TikTokGrid] ✅ 2 participants → 2 colonnes (stack)`);
      }
    }
    else if (count === 3) {
      result = { 
        type: 'tiktok-live-3', 
        aspectRatio: '9/16',
        mainHeight: 0.65,
        secondaryHeight: 0.35
      };
      console.log(`[TikTokGrid] ✅ 3 participants → layout TikTok Live (1 grand + 2 petits)`);
    }
    else if (count === 4) {
      result = { 
        type: 'symmetric', 
        cols: 2, 
        rows: 2, 
        aspectRatio: '9/16',
        useDynamicHeight: false
      };
      console.log(`[TikTokGrid] ✅ 4 participants → grille 2x2`);
    }
    else {
      result = { 
        type: 'mobile-scrollable', 
        columns: 2, 
        aspectRatio: '9/16' 
      };
      console.log(`[TikTokGrid] ✅ ${count} participants → grille défilable 2 colonnes`);
    }
  }
  // Tablet : 2 colonnes max
  else if (isTablet) {
    if (count === 1) result = { type: 'single', aspectRatio: '16/9' };
    else if (count === 2) result = { type: 'symmetric', cols: 2, rows: 1, aspectRatio: '16/9' };
    else if (count === 3) result = { type: 'featured-plus-stack', featuredIndex: 0, stackCount: 2, aspectRatio: '16/9' };
    else if (count <= 4) result = { type: 'symmetric', cols: 2, rows: 2, aspectRatio: '16/9' };
    else result = { type: 'symmetric', cols: 2, rows: Math.ceil(count / 2), aspectRatio: '16/9' };
  }
  // Desktop
  else {
    // ✅ CORRECTION MAJEURE: Si hauteur trop petite, utiliser layout mobile même sur desktop
    const isHeightTooSmall = containerHeight < 500;
    
    if (isHeightTooSmall && count === 3) {
      console.log(`[TikTokGrid] ⚠️ Desktop mais hauteur trop petite (${containerHeight}px) → utilisation layout mobile pour 3 participants`);
      result = { 
        type: 'tiktok-live-3', 
        aspectRatio: '9/16',
        mainHeight: 0.65,
        secondaryHeight: 0.35
      };
    } else if (isHeightTooSmall && count === 2) {
      console.log(`[TikTokGrid] ⚠️ Desktop mais hauteur trop petite (${containerHeight}px) → utilisation layout mobile pour 2 participants`);
      result = { 
        type: 'symmetric', 
        cols: 2, 
        rows: 1,
        aspectRatio: '9/16',
        useDynamicHeight: true
      };
    } else {
      switch (count) {
        case 1: result = { type: 'single', aspectRatio: '16/9' }; break;
        case 2: result = { type: 'symmetric', cols: 2, rows: 1, aspectRatio: '16/9' }; break;
        case 3: result = { type: 'featured-plus-stack', featuredIndex: 0, stackCount: 2, aspectRatio: '16/9' }; break;
        case 4: result = { type: 'symmetric', cols: 2, rows: 2, aspectRatio: '16/9' }; break;
        case 5: result = { type: 'featured-plus-grid', featuredIndex: 0, gridCols: 2, gridRows: 2, aspectRatio: '16/9' }; break;
        case 6: result = { type: 'symmetric', cols: 3, rows: 2, aspectRatio: '16/9' }; break;
        default: result = { type: 'symmetric', cols: 3, rows: Math.ceil(count / 3), aspectRatio: '16/9' };
      }
    }
  }
  
  return result;
};

// ─── Styles CSS TIKTOK STYLE ─────────────────────────────────────────────────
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
  .tktk-single {
    width: 100%;
    height: 100%;
  }
  .tktk-symmetric {
    display: grid;
    width: 100%;
    height: 100%;
    gap: 2px;
  }
  .tktk-symmetric-dynamic {
    display: grid;
    width: 100%;
    gap: 2px;
    align-items: center;
    height: 100%;
  }
  .tktk-featured-stack {
    display: flex;
    width: 100%;
    height: 100%;
    gap: 2px;
  }
  .tktk-featured-stack .tktk-featured-cell { flex: 1; min-width: 0; height: 100%; }
  .tktk-featured-stack .tktk-stack-col { flex: 1; min-width: 0; height: 100%; display: flex; flex-direction: column; gap: 2px; }
  .tktk-featured-stack .tktk-stack-col .tktk-cell { flex: 1; min-height: 0; }
  .tktk-featured-grid {
    display: flex;
    width: 100%;
    height: 100%;
    gap: 2px;
  }
  .tktk-featured-grid .tktk-featured-cell { flex: 1; min-width: 0; height: 100%; }
  .tktk-featured-grid .tktk-grid-right {
    flex: 1;
    min-width: 0;
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: 1fr 1fr;
    gap: 2px;
    height: 100%;
  }
  .tktk-grid-remainder {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    gap: 2px;
  }
  .tktk-grid-remainder .tktk-main-grid {
    flex: 1;
    min-height: 0;
    display: grid;
    gap: 2px;
  }
  .tktk-grid-remainder .tktk-remainder-row {
    display: flex;
    justify-content: center;
    gap: 2px;
    flex-shrink: 0;
  }
  .tktk-grid-remainder .tktk-remainder-row .tktk-cell { flex: 0 0 auto; }
  .tktk-mobile-stack {
    display: grid;
    width: 100%;
    height: 100%;
    gap: 2px;
  }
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
    padding: 0;
    overflow-x: auto;
    overflow-y: hidden;
    scroll-snap-type: x mandatory;
    background: #0F172A;
  }
  .tktk-tiktok-live-secondary-item {
    flex: 0 0 auto;
    width: 33.33%;
    height: 100%;
    position: relative;
    overflow: hidden;
    background: #000;
    scroll-snap-align: start;
  }
  .tktk-mobile-scrollable {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 2px;
    width: 100%;
    height: 100%;
    overflow-y: auto;
    align-content: flex-start;
  }
  .tktk-mobile-scrollable .tktk-cell {
    aspect-ratio: 9 / 16;
  }
  .tktk-cell {
    position: relative;
    overflow: hidden;
    background: #111;
    min-height: 0;
    min-width: 0;
  }
  .tktk-cell-portrait {
    aspect-ratio: 9 / 16;
  }
  .tktk-cell-landscape {
    aspect-ratio: 16 / 9;
  }
  .tktk-cell.tktk-speaking {
    outline: 2px solid #22c55e;
    outline-offset: -2px;
    z-index: 1;
  }
  .tktk-video-element {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center;
  }
  
  @media (max-width: 768px) {
    .tktk-tiktok-live-secondary-item {
      width: 40%;
    }
  }
  @media (max-width: 480px) {
    .tktk-tiktok-live-secondary-item {
      width: 45%;
    }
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

// ─── COMPOSANT DEBUG OVERLAY VISIBLE ────────────────────────────────────────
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
          <span style={{ fontWeight: 'bold', color: '#fff' }}>
            🎥 DEBUG 3P
          </span>
        </div>
        <span style={{ color: '#9CA3AF', fontSize: '14px' }}>
          {isExpanded ? '▼' : '▲'}
        </span>
      </div>
      
      {isExpanded && (
        <div style={{ padding: '12px', color: '#E5E7EB', lineHeight: '1.5' }}>
          
          {/* Nombre de participants */}
          <div style={{ marginBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#60A5FA' }}>👥 Participants:</span>
              <span style={{ fontWeight: 'bold', color: count === 3 ? '#10B981' : '#F59E0B' }}>
                {count}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
              <span style={{ color: '#60A5FA' }}>📡 Peers reçus:</span>
              <span style={{ fontWeight: 'bold', color: '#FCD34D' }}>
                {peersCount}
              </span>
            </div>
          </div>
          
          {/* Layout info */}
          <div style={{ marginBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#60A5FA' }}>🎨 Layout type:</span>
              <span style={{ fontWeight: 'bold', color: '#FCD34D' }}>
                {layout?.type || '?'}
              </span>
            </div>
            {layout?.type === 'tiktok-live-3' && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
                <span style={{ color: '#60A5FA' }}>✅ Layout 3P:</span>
                <span style={{ fontWeight: 'bold', color: '#10B981' }}>
                  1 grand + 2 petits
                </span>
              </div>
            )}
            {layout?.cols && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
                <span style={{ color: '#60A5FA' }}>📊 Colonnes:</span>
                <span style={{ fontWeight: 'bold', color: '#FCD34D' }}>{layout.cols}</span>
              </div>
            )}
          </div>
          
          {/* Container size */}
          <div style={{ marginBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#60A5FA' }}>📦 Container:</span>
              <span style={{ fontWeight: 'bold', color: '#FCD34D' }}>
                {Math.round(containerSize.width)} × {Math.round(containerSize.height)} px
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
              <span style={{ color: '#60A5FA' }}>📱 Mobile:</span>
              <span style={{ fontWeight: 'bold', color: isMobile ? '#10B981' : '#F59E0B' }}>
                {isMobile ? '✅ OUI' : '❌ NON'}
              </span>
            </div>
          </div>
          
          {/* Liste des participants */}
          <div style={{ marginBottom: '4px' }}>
            <span style={{ color: '#60A5FA' }}>👤 Participants:</span>
            <div style={{ marginTop: '4px', fontSize: '9px', color: '#9CA3AF' }}>
              {participantsList.map((p, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '2px 0' }}>
                  <span style={{ 
                    width: '8px', 
                    height: '8px', 
                    borderRadius: '50%', 
                    background: p.isLocal ? '#3B82F6' : '#8B5CF6' 
                  }}></span>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {p.name?.substring(0, 15)} {p.isLocal ? '(Vous)' : ''}
                  </span>
                  <span style={{ color: p.hasStream ? '#10B981' : '#EF4444' }}>
                    {p.hasStream ? '📹' : '🔴'}
                  </span>
                </div>
              ))}
            </div>
          </div>
          
          <div style={{ 
            marginTop: '8px', 
            paddingTop: '6px', 
            borderTop: '1px solid rgba(255,255,255,0.1)',
            fontSize: '9px',
            color: '#6B7280',
            textAlign: 'center'
          }}>
            Appuyez pour réduire | {count === 3 && layout?.type === 'tiktok-live-3' ? '✅ Layout 3P actif' : '⚠️ Problème 3P'}
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Composant principal TIKTOK STYLE AVEC DEBUG ────────────────────────────────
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
  const [renderCount, setRenderCount] = useState(0);
  const containerRef = useRef(null);

  // Compter les rendus pour debug
  useEffect(() => {
    setRenderCount(prev => prev + 1);
    console.log(`[TikTokGrid] Rendu #${renderCount + 1}, participants: ${participants.length + (localParticipant ? 1 : 0)}`);
  });

  // Observer la taille du container
  useEffect(() => {
    if (!containerRef.current) return;
    
    const updateSize = () => {
      if (containerRef.current) {
        const newSize = {
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight
        };
        setContainerSize(newSize);
        console.log(`[TikTokGrid] Container size mis à jour: ${newSize.width}x${newSize.height}`);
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
    console.log(`[TikTokGrid] allParticipants calculé: ${list.length} participants`);
    return list;
  }, [localParticipant, participants]);

  const count = allParticipants.length;
  const peersCount = participants.length;

  // Layout avec la hauteur et largeur du container
  const layout = useMemo(
    () => computeTikTokLayout(count, containerSize.height, containerSize.width, isMobile, isTablet),
    [count, containerSize.height, containerSize.width, isMobile, isTablet]
  );

  // Log détaillé pour 3 participants
  useEffect(() => {
    if (count === 3) {
      console.log('═══════════════════════════════════════════════');
      console.log('🔍 DEBUG 3 PARTICIPANTS');
      console.log('───────────────────────────────────────────────');
      console.log(`📊 Count: ${count}`);
      console.log(`📦 Container: ${containerSize.width}x${containerSize.height}`);
      console.log(`📱 Mobile: ${isMobile}`);
      console.log(`🎨 Layout choisi:`, layout);
      console.log(`👥 Participants list:`, allParticipants.map(p => ({ 
        id: p.id, 
        name: p.name, 
        hasStream: !!p.stream,
        isLocal: p.isLocal,
        isVideoEnabled: p.isVideoEnabled
      })));
      console.log('═══════════════════════════════════════════════');
    }
  }, [count, containerSize, isMobile, layout, allParticipants]);

  // Callback pour debug
  useEffect(() => {
    if (onLayoutCalculated) {
      onLayoutCalculated({ ...layout, count, containerHeight: containerSize.height, containerWidth: containerSize.width });
    }
  }, [layout, count, containerSize.height, containerSize.width, onLayoutCalculated]);

  // Rendu d'une cellule
  const renderCell = useCallback(
    (participant, extraStyle = {}, key) => {
      if (!participant) return null;
      const isSpeaking = activeSpeaker === participant.id;
      const aspectClass = layout.aspectRatio === '9/16' ? 'tktk-cell-portrait' : 'tktk-cell-landscape';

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
    [activeSpeaker, layout.aspectRatio, renderParticipant]
  );

  // ── Layout TikTok Live pour 3 participants (mobile ET desktop avec hauteur faible) ──
  if (layout.type === 'tiktok-live-3') {
    const mainParticipant = allParticipants[0];
    const secondaryParticipants = allParticipants.slice(1, 3);
    
    console.log(`[TikTokGrid] Rendu layout tiktok-live-3: main=${mainParticipant?.name}, secondaires=${secondaryParticipants.length}`);
    
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div className="tktk-tiktok-live">
          <div className="tktk-tiktok-live-main">
            {renderCell(mainParticipant, { width: '100%', height: '100%' })}
          </div>
          <div className="tktk-tiktok-live-secondary">
            {secondaryParticipants.map((p, idx) => (
              <div key={p.id} className="tktk-tiktok-live-secondary-item">
                {renderCell(p, { width: '100%', height: '100%' })}
              </div>
            ))}
          </div>
        </div>
        {/* Overlay de debug visible */}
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
              hasStream: !!p.stream 
            }))}
            peersCount={peersCount}
          />
        )}
      </div>
    );
  }

  // ── Layout scrollable pour 5+ participants ──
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
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal, hasStream: !!p.stream }))}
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

  // --- Single ---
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
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal, hasStream: !!p.stream }))}
            peersCount={peersCount}
          />
        )}
      </div>
    );
  }

  // --- Symmetric grid ---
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
              participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal, hasStream: !!p.stream }))}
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
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal, hasStream: !!p.stream }))}
            peersCount={peersCount}
          />
        )}
      </div>
    );
  }

  // --- Featured + stack ---
  if (layout.type === 'featured-plus-stack') {
    const featured = allParticipants[0];
    const stackItems = allParticipants.slice(1, 3);
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div className="tktk-featured-stack">
          <div className="tktk-featured-cell">
            {renderCell(featured, { width: '100%', height: '100%' })}
          </div>
          <div className="tktk-stack-col">
            {stackItems.map((p) => (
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
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal, hasStream: !!p.stream }))}
            peersCount={peersCount}
          />
        )}
      </div>
    );
  }

  // --- Featured + grid 2×2 ---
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
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal, hasStream: !!p.stream }))}
            peersCount={peersCount}
          />
        )}
      </div>
    );
  }

  // --- Grid + remainder ---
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
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal, hasStream: !!p.stream }))}
            peersCount={peersCount}
          />
        )}
      </div>
    );
  }

  // --- Mobile stack ---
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
            participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal, hasStream: !!p.stream }))}
            peersCount={peersCount}
          />
        )}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="tktk-grid-root">
      {showDebug && (
        <DebugOverlay 
          count={count}
          layout={layout}
          containerSize={containerSize}
          isMobile={isMobile}
          participantsList={allParticipants.map(p => ({ id: p.id, name: p.name, isLocal: p.isLocal, hasStream: !!p.stream }))}
          peersCount={peersCount}
        />
      )}
    </div>
  );
};

export default TikTokVideoGrid;