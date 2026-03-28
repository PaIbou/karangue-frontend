// communication/TikTokVideoGrid.js
// VERSION TIKTOK LIVE STYLE - Layout optimisé pour 3 participants sur mobile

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
  // ✅ CORRECTION MAJEURE: Layout mobile optimisé pour TikTok Live
  else if (isMobile) {
    console.log(`[TikTokGrid] Mobile - count: ${count}, height: ${containerHeight}px, width: ${containerWidth}px`);
    
    if (count === 1) {
      // 1 participant : plein écran
      result = { type: 'single', aspectRatio: '9/16' };
    } 
    else if (count === 2) {
      // ✅ FIX: La condition containerWidth >= 500 était trop restrictive sur mobile.
      // Un iPhone fait ~375-430px CSS. On retire cette contrainte.
      if (canFit2Columns) {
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
      // ✅ TIKTOK LIVE STYLE: 3 participants = 1 grand + 2 petits en bas
      result = { 
        type: 'tiktok-live-3', 
        aspectRatio: '9/16',
        mainHeight: 0.65,  // 65% pour le participant principal
        secondaryHeight: 0.35  // 35% pour les 2 petits
      };
      console.log(`[TikTokGrid] ✅ 3 participants → layout TikTok Live (1 grand + 2 petits)`);
    }
    else if (count === 4) {
      // 4 participants : grille 2x2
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
      // 5+ participants : grille défilable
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
  /* ✅ NOUVEAU: Layout TikTok Live pour 3 participants */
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
    /* ✅ FIX: Garantir une hauteur minimale même si le container est à 0px au premier rendu */
    height: 100%;
    position: relative;
    background: #000;
    overflow: hidden;
  }
  .tktk-tiktok-live-secondary {
    flex: 1;
    min-height: 80px; /* ✅ FIX: hauteur minimale pour les vignettes secondaires */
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
  /* ✅ NOUVEAU: Layout scrollable pour plus de participants */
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
  
  /* Media queries pour ajuster les petits participants sur mobile */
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

// ─── Composant principal TIKTOK STYLE ────────────────────────────────────────
const TikTokVideoGrid = ({
  participants = [],
  localParticipant = null,
  activeSpeaker = null,
  isFullscreen = false,
  renderParticipant,
  onLayoutCalculated = null,
}) => {
  injectStyles();

  const [isMobile, setIsMobile] = useState(getIsMobile);
  const [isTablet, setIsTablet] = useState(getIsTablet);
  // ✅ FIX: Initialiser avec les dimensions de la fenêtre pour éviter le rendu à 0px
  const [containerSize, setContainerSize] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 375,
    height: typeof window !== 'undefined' ? window.innerHeight - 180 : 600,
  }));
  const containerRef = useRef(null);

  // Observer la taille du container
  useEffect(() => {
    if (!containerRef.current) return;
    
    const updateSize = () => {
      if (containerRef.current) {
        // ✅ FIX: Utiliser getBoundingClientRect pour plus de précision
        const rect = containerRef.current.getBoundingClientRect();
        const newSize = {
          width: rect.width || containerRef.current.clientWidth,
          height: rect.height || containerRef.current.clientHeight
        };
        // ✅ FIX: Ne mettre à jour que si les dimensions sont non-nulles ou si c'était 0 avant
        if (newSize.width > 0 || newSize.height > 0) {
          setContainerSize(prev => 
            (prev.width === newSize.width && prev.height === newSize.height) ? prev : newSize
          );
        }
      }
    };
    
    // Mesure immédiate
    updateSize();
    
    // Double mesure après un frame pour capturer la vraie taille après layout CSS
    const raf = requestAnimationFrame(updateSize);
    
    const observer = new ResizeObserver(updateSize);
    observer.observe(containerRef.current);
    
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
    };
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

  // Layout avec la hauteur et largeur du container
  const layout = useMemo(
    () => computeTikTokLayout(count, containerSize.height, containerSize.width, isMobile, isTablet),
    [count, containerSize.height, containerSize.width, isMobile, isTablet]
  );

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

  // ── Layout TikTok Live pour 3 participants (mobile) ──
  if (layout.type === 'tiktok-live-3') {
    const mainParticipant = allParticipants[0];
    const secondaryParticipants = allParticipants.slice(1, 3);
    
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div className="tktk-tiktok-live">
          {/* Participant principal (grand) */}
          <div className="tktk-tiktok-live-main">
            {renderCell(mainParticipant, { width: '100%', height: '100%' })}
          </div>
          {/* Participants secondaires (2 petits en bas) */}
          <div className="tktk-tiktok-live-secondary">
            {secondaryParticipants.map((p, idx) => (
              <div key={p.id} className="tktk-tiktok-live-secondary-item">
                {renderCell(p, { width: '100%', height: '100%' })}
              </div>
            ))}
          </div>
        </div>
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
      </div>
    );
  }
  
  if (layout.type === 'empty' || count === 0) {
    return (
      <div ref={containerRef} className="tktk-grid-root" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ color: '#555', fontSize: 14 }}>En attente de participants…</span>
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
      </div>
    );
  }

  return null;
};

export default TikTokVideoGrid;