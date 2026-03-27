// communication/TikTokVideoGrid.js
// VERSION TIKTOK LIVE STYLE - CORRIGÉE POUR 2 ET 3 PARTICIPANTS SUR MOBILE
// ✅ 2 participants : côte à côte (2 colonnes)
// ✅ 3 participants : 1 grand en haut, 2 petits en bas (style TikTok Live)
// ✅ Centrage parfait des vidéos

import React, { useMemo, useEffect, useState, useCallback, useRef } from 'react';

// ─── Détection mobile (SSR-safe) ─────────────────────────────────────────────
const getIsMobile = () =>
  typeof window !== 'undefined' && window.innerWidth < 768;

const getIsTablet = () =>
  typeof window !== 'undefined' &&
  window.innerWidth >= 768 &&
  window.innerWidth < 1024;

// ─── Calcul du layout TIKTOK STYLE avec gestion 2 et 3 participants ─────────
const computeTikTokLayout = (count, containerHeight, isMobile, isTablet) => {
  // Seuil minimum pour afficher 2 colonnes (style TikTok)
  const MIN_HEIGHT_FOR_2_COLUMNS = 400;
  const canFit2Columns = containerHeight >= MIN_HEIGHT_FOR_2_COLUMNS;
  
  let result;
  
  if (count <= 0) {
    result = { type: 'empty' };
  }
  // ==================== MOBILE ====================
  else if (isMobile) {
    console.log(`[TikTokGrid] Mobile - count: ${count}, height: ${containerHeight}px, canFit2Columns: ${canFit2Columns}`);
    
    if (count === 1) {
      // 1 participant : plein écran
      result = { type: 'single', aspectRatio: '9/16' };
    } 
    else if (count === 2) {
      if (canFit2Columns) {
        // ✅ 2 participants : côte à côte (2 colonnes) - Style TikTok Live
        result = { 
          type: 'symmetric', 
          cols: 2, 
          rows: 1,
          aspectRatio: '9/16',
          useDynamicHeight: true
        };
        console.log(`[TikTokGrid] ✅ 2 participants → 2 colonnes côte à côte`);
      } else {
        // Fallback si hauteur insuffisante
        result = { type: 'mobile-stack', columns: 1, aspectRatio: '9/16' };
        console.log(`[TikTokGrid] ⚠️ Hauteur trop faible → 1 colonne`);
      }
    }
    else if (count === 3) {
      if (canFit2Columns) {
        // ✅ 3 participants : 1 grand en haut, 2 petits en bas - Style TikTok Live
        result = { 
          type: 'featured-plus-stack-mobile',
          featuredIndex: 0,
          stackCount: 2,
          aspectRatio: '9/16',
          useDynamicHeight: true
        };
        console.log(`[TikTokGrid] ✅ 3 participants → featured+stack (1 en haut, 2 en bas)`);
      } else {
        // Fallback si hauteur insuffisante
        result = { type: 'mobile-stack', columns: 1, aspectRatio: '9/16' };
        console.log(`[TikTokGrid] ⚠️ Hauteur trop faible → 1 colonne`);
      }
    }
    else if (count <= 4) {
      result = { type: 'mobile-stack', columns: 1, aspectRatio: '9/16' };
    }
    else {
      result = { type: 'mobile-stack', columns: 2, aspectRatio: '9/16' };
    }
  }
  // ==================== TABLETTE ====================
  else if (isTablet) {
    console.log(`[TikTokGrid] Tablet - count: ${count}`);
    
    if (count === 1) {
      result = { type: 'single', aspectRatio: '9/16' };
    }
    else if (count === 2) {
      result = { type: 'symmetric', cols: 2, rows: 1, aspectRatio: '9/16' };
    }
    else if (count === 3) {
      result = { type: 'featured-plus-stack', featuredIndex: 0, stackCount: 2, aspectRatio: '9/16' };
    }
    else if (count <= 4) {
      result = { type: 'symmetric', cols: 2, rows: 2, aspectRatio: '9/16' };
    }
    else {
      result = { type: 'symmetric', cols: 2, rows: Math.ceil(count / 2), aspectRatio: '9/16' };
    }
  }
  // ==================== DESKTOP ====================
  else {
    console.log(`[TikTokGrid] Desktop - count: ${count}`);
    
    switch (count) {
      case 1:
        result = { type: 'single', aspectRatio: '16/9' };
        break;
      case 2:
        result = { type: 'symmetric', cols: 2, rows: 1, aspectRatio: '16/9' };
        break;
      case 3:
        result = { type: 'featured-plus-stack', featuredIndex: 0, stackCount: 2, aspectRatio: '16/9' };
        break;
      case 4:
        result = { type: 'symmetric', cols: 2, rows: 2, aspectRatio: '16/9' };
        break;
      case 5:
        result = { type: 'featured-plus-grid', featuredIndex: 0, gridCols: 2, gridRows: 2, aspectRatio: '16/9' };
        break;
      case 6:
        result = { type: 'symmetric', cols: 3, rows: 2, aspectRatio: '16/9' };
        break;
      default:
        result = { type: 'symmetric', cols: 3, rows: Math.ceil(count / 3), aspectRatio: '16/9' };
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
  
  /* Hauteur dynamique pour les vidéos (style TikTok) */
  .tktk-symmetric-dynamic {
    display: grid;
    width: 100%;
    gap: 2px;
    align-items: center;
    justify-items: center;
  }
  
  /* Layout featured + stack (pour 3 participants sur desktop/tablette) */
  .tktk-featured-stack {
    display: flex;
    width: 100%;
    height: 100%;
    gap: 2px;
  }
  
  .tktk-featured-stack .tktk-featured-cell {
    flex: 1;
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
  
  /* ✅ NOUVEAU : Layout featured + stack pour mobile (3 participants) */
  .tktk-featured-stack-mobile {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    gap: 4px;
  }
  
  .tktk-featured-stack-mobile .tktk-featured-cell {
    flex: 2;
    min-height: 0;
    width: 100%;
  }
  
  .tktk-featured-stack-mobile .tktk-stack-row {
    flex: 1;
    display: flex;
    gap: 4px;
    min-height: 0;
    width: 100%;
  }
  
  .tktk-featured-stack-mobile .tktk-stack-row .tktk-cell {
    flex: 1;
    min-width: 0;
  }
  
  /* Layout featured + grid (pour 5 participants) */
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
  
  /* Layout grid avec remainder */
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
  
  .tktk-grid-remainder .tktk-remainder-row .tktk-cell {
    flex: 0 0 auto;
  }
  
  /* Mobile stack */
  .tktk-mobile-stack {
    display: grid;
    width: 100%;
    height: 100%;
    gap: 2px;
    overflow-y: auto;
  }
  
  /* Cellule vidéo */
  .tktk-cell {
    position: relative;
    overflow: hidden;
    background: #111;
    min-height: 0;
    min-width: 0;
  }
  
  /* Ratio 9:16 pour mobile (portrait) */
  .tktk-cell-portrait {
    aspect-ratio: 9 / 16;
  }
  
  /* Ratio 16:9 pour desktop (paysage) */
  .tktk-cell-landscape {
    aspect-ratio: 16 / 9;
  }
  
  /* Indicateur de parole active */
  .tktk-cell.tktk-speaking {
    outline: 2px solid #22c55e;
    outline-offset: -2px;
    z-index: 1;
  }
  
  /* ✅ Vidéo parfaitement centrée (style TikTok) */
  .tktk-video-element {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center;
  }
  
  /* Styles responsifs supplémentaires */
  @media (max-width: 768px) {
    .tktk-featured-stack-mobile .tktk-featured-cell {
      flex: 2;
    }
    .tktk-featured-stack-mobile .tktk-stack-row {
      flex: 1;
    }
  }
  
  @media (max-width: 480px) {
    .tktk-featured-stack-mobile {
      gap: 2px;
    }
    .tktk-featured-stack-mobile .tktk-stack-row {
      gap: 2px;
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
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const containerRef = useRef(null);

  // Observer la taille du container (clé pour le calcul TikTok style)
  useEffect(() => {
    if (!containerRef.current) return;
    
    const updateSize = () => {
      if (containerRef.current) {
        const newSize = {
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight
        };
        setContainerSize(newSize);
        console.log('[TikTokGrid] Container size updated:', newSize.width, 'x', newSize.height);
      }
    };
    
    // Initialiser
    updateSize();
    
    // Observer les changements de taille
    const observer = new ResizeObserver(updateSize);
    observer.observe(containerRef.current);
    
    return () => observer.disconnect();
  }, []);

  // Détection des changements d'orientation
  useEffect(() => {
    const onResize = () => {
      setIsMobile(getIsMobile());
      setIsTablet(getIsTablet());
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Forcer un recalcul quand le nombre de participants change
  useEffect(() => {
    if (containerRef.current) {
      const newSize = {
        width: containerRef.current.clientWidth,
        height: containerRef.current.clientHeight
      };
      setContainerSize(newSize);
    }
  }, [participants.length, localParticipant ? 1 : 0]);

  // Liste complète des participants (local + distants)
  const allParticipants = useMemo(() => {
    const list = [];
    if (localParticipant) list.push(localParticipant);
    list.push(...participants);
    return list;
  }, [localParticipant, participants]);

  const count = allParticipants.length;

  // Calcul du layout avec la hauteur du container
  const layout = useMemo(
    () => computeTikTokLayout(count, containerSize.height, isMobile, isTablet),
    [count, containerSize.height, isMobile, isTablet]
  );

  // Callback pour debug
  useEffect(() => {
    if (onLayoutCalculated) {
      onLayoutCalculated({ ...layout, count, containerHeight: containerSize.height, isMobile });
    }
  }, [layout, count, containerSize.height, isMobile, onLayoutCalculated]);

  // Rendu d'une cellule vidéo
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

  // ── Rendu selon le layout ──────────────────────────────────────────────────
  
  // Cas vide
  if (layout.type === 'empty' || count === 0) {
    return (
      <div ref={containerRef} className="tktk-grid-root" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ color: '#555', fontSize: 14 }}>En attente de participants…</span>
      </div>
    );
  }

  // --- Single (1 participant) ---
  if (layout.type === 'single') {
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div className="tktk-single">
          {renderCell(allParticipants[0], { width: '100%', height: '100%' })}
        </div>
      </div>
    );
  }

  // --- Symmetric grid (2 participants côte à côte) ---
  if (layout.type === 'symmetric') {
    const { cols, rows, useDynamicHeight } = layout;
    console.log('[TikTokGrid] Rendering symmetric grid:', cols, 'x', rows, 'dynamicHeight:', useDynamicHeight);
    
    if (useDynamicHeight) {
      // Version avec hauteur dynamique (style TikTok)
      return (
        <div ref={containerRef} className="tktk-grid-root">
          <div
            className="tktk-symmetric-dynamic"
            style={{
              gridTemplateColumns: `repeat(${cols}, 1fr)`,
              gap: '2px',
              height: 'auto',
              alignItems: 'center'
            }}
          >
            {allParticipants.slice(0, cols * rows).map((p, idx) => renderCell(p, {}, idx))}
          </div>
        </div>
      );
    }
    
    // Version standard
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div
          className="tktk-symmetric"
          style={{
            gridTemplateColumns: `repeat(${cols}, 1fr)`,
            gridTemplateRows: `repeat(${rows}, 1fr)`,
          }}
        >
          {allParticipants.slice(0, cols * rows).map((p, idx) => renderCell(p, {}, idx))}
        </div>
      </div>
    );
  }

  // --- Featured + stack (pour 3 participants sur desktop/tablette) ---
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

  // --- ✅ NOUVEAU : Featured + stack pour mobile (3 participants : 1 en haut, 2 en bas) ---
  if (layout.type === 'featured-plus-stack-mobile') {
    const featured = allParticipants[0];
    const stackItems = allParticipants.slice(1, 3);
    console.log('[TikTokGrid] Rendering featured-plus-stack-mobile pour 3 participants');
    
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div className="tktk-featured-stack-mobile">
          {/* Participant principal en haut (prend 2/3 de l'espace) */}
          <div className="tktk-featured-cell">
            {renderCell(featured, { width: '100%', height: '100%' })}
          </div>
          {/* Les 2 autres participants en bas (côte à côte) */}
          <div className="tktk-stack-row">
            {stackItems.map((p) => (
              <div key={p.id} className="tktk-cell">
                {renderParticipant(p, { width: '100%', height: '100%' })}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // --- Featured + grid (pour 5 participants) ---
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
            {gridItems.map((p) => renderCell(p, {}, p.id))}
          </div>
        </div>
      </div>
    );
  }

  // --- Grid avec remainder ---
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
            {mainItems.map((p) => renderCell(p, {}, p.id))}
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

  // --- Mobile stack (fallback) ---
  if (layout.type === 'mobile-stack') {
    const { columns } = layout;
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div
          className="tktk-mobile-stack"
          style={{
            gridTemplateColumns: `repeat(${columns}, 1fr)`,
            gridAutoRows: columns === 1 ? '1fr' : 'minmax(200px, auto)',
            overflowY: 'auto',
          }}
        >
          {allParticipants.map((p, idx) => renderCell(p, {}, idx))}
        </div>
      </div>
    );
  }

  // Fallback générique
  return (
    <div ref={containerRef} className="tktk-grid-root">
      <div className="tktk-symmetric" style={{ gridTemplateColumns: '1fr', gridTemplateRows: '1fr' }}>
        {allParticipants.map((p, idx) => renderCell(p, {}, idx))}
      </div>
    </div>
  );
};

export default TikTokVideoGrid;