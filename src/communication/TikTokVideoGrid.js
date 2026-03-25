// communication/TikTokVideoGrid.js
// VERSION CORRIGÉE - FIX MOBILE 2 PARTICIPANTS

import React, { useMemo, useEffect, useState, useCallback, useRef } from 'react';

// ─── Détection mobile (SSR-safe) ─────────────────────────────────────────────
const getIsMobile = () =>
  typeof window !== 'undefined' && window.innerWidth < 768;

const getIsTablet = () =>
  typeof window !== 'undefined' &&
  window.innerWidth >= 768 &&
  window.innerWidth < 1024;

// ─── Calcul du layout TikTok AVEC CORRECTION MOBILE OPTIMISÉE ───────────────────
const computeTikTokLayout = (count, isMobile, isTablet, onLayoutCalculated = null) => {
  let result;
  
  if (count <= 0) {
    result = { type: 'empty' };
  }
  // ✅ CORRECTION MOBILE COMPLÈTE
  else if (isMobile) {
    console.log(`[TikTokGrid] Mobile layout - count: ${count}`);
    
    if (count === 1) {
      result = { type: 'single' };
      console.log(`[TikTokGrid] → single (1 participant)`);
    } 
    else if (count === 2) {
      // ✅ FIX CRITIQUE: 2 participants en mobile → 2 colonnes (50/50)
      result = { type: 'symmetric', cols: 2, rows: 1 };
      console.log(`[TikTokGrid] ✅ MOBILE FIX: 2 participants → layout symétrique 2×1`);
    }
    else if (count === 3) {
      // ✅ 3 participants: layout avec 1 grand + 2 petits
      result = { type: 'featured-plus-stack', featuredIndex: 0, stackCount: 2 };
      console.log(`[TikTokGrid] → 3 participants: featured + stack`);
    }
    else if (count <= 4) {
      result = { type: 'mobile-stack', columns: 2 };
      console.log(`[TikTokGrid] → mobile-stack 2 colonnes (${count} participants)`);
    }
    else {
      result = { type: 'mobile-stack', columns: 2 };
      console.log(`[TikTokGrid] → mobile-stack 2 colonnes (${count} participants)`);
    }
  }
  // Tablet : 2 colonnes max
  else if (isTablet) {
    if (count === 1) result = { type: 'single' };
    else if (count === 2) result = { type: 'symmetric', cols: 2, rows: 1 };
    else if (count <= 4) result = { type: 'symmetric', cols: 2, rows: 2 };
    else result = { type: 'symmetric', cols: 2, rows: Math.ceil(count / 2) };
  }
  // Desktop : logique TikTok
  else {
    switch (count) {
      case 1: result = { type: 'single' }; break;
      case 2: result = { type: 'symmetric', cols: 2, rows: 1 }; break;
      case 3: result = { type: 'featured-plus-stack', featuredIndex: 0, stackCount: 2 }; break;
      case 4: result = { type: 'symmetric', cols: 2, rows: 2 }; break;
      case 5: result = { type: 'featured-plus-grid', featuredIndex: 0, gridCols: 2, gridRows: 2 }; break;
      case 6: result = { type: 'symmetric', cols: 3, rows: 2 }; break;
      case 7: result = { type: 'grid-with-remainder', mainCols: 3, mainRows: 2, remainder: 1 }; break;
      case 8: result = { type: 'grid-with-remainder', mainCols: 3, mainRows: 2, remainder: 2 }; break;
      case 9: result = { type: 'symmetric', cols: 3, rows: 3 }; break;
      default: result = { type: 'symmetric', cols: 3, rows: Math.ceil(count / 3) };
    }
  }
  
  // Appeler le callback de log si fourni
  if (onLayoutCalculated) {
    onLayoutCalculated({ ...result, count, isMobile, isTablet });
  }
  
  return result;
};

// ─── Styles CSS avec corrections mobiles ──────────────────────────────────────────────
const GRID_STYLES = `
  .tktk-grid-root {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    background: #000;
    overflow: hidden;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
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
  .tktk-cell {
    position: relative;
    overflow: hidden;
    background: #111;
    min-height: 0;
    min-width: 0;
  }
  .tktk-cell.tktk-speaking {
    outline: 2px solid #22c55e;
    outline-offset: -2px;
    z-index: 1;
  }
  
  /* ✅ CORRECTIONS CSS MOBILE URGENTES */
  @media (max-width: 768px) {
    .tktk-grid-root {
      position: relative !important;
      width: 100% !important;
      height: 100% !important;
      min-height: 0 !important;
    }
    
    .tktk-symmetric {
      display: grid !important;
      width: 100% !important;
      height: 100% !important;
      gap: 2px !important;
    }
    
    .tktk-cell {
      min-height: 0 !important;
      min-width: 0 !important;
      overflow: hidden !important;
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

// ─── Composant principal ──────────────────────────────────────────────────────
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
  const [forceUpdate, setForceUpdate] = useState(0);
  const containerRef = useRef(null);

  // Log au montage pour vérifier
  useEffect(() => {
    console.log('[TikTokGrid] Composant monté - isMobile:', isMobile);
  }, [isMobile]);

  useEffect(() => {
    const onResize = () => {
      const newIsMobile = getIsMobile();
      console.log('[TikTokGrid] Resize - isMobile:', newIsMobile);
      setIsMobile(newIsMobile);
      setIsTablet(getIsTablet());
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // ✅ FORCE LAYOUT POUR 2 PARTICIPANTS EN MOBILE
  useEffect(() => {
    const forceCorrectLayout = () => {
      if (isMobile && allParticipants.length === 2 && containerRef.current) {
        // Vérifie si la grille est bien à 2 colonnes
        const grid = containerRef.current.querySelector('.tktk-symmetric');
        if (grid) {
          const computedStyle = window.getComputedStyle(grid);
          const gridTemplateColumns = computedStyle.gridTemplateColumns;
          
          // Si pas 2 colonnes, force un re-render
          if (!gridTemplateColumns || !gridTemplateColumns.includes('1fr 1fr')) {
            console.log('[TikTokGrid] ⚠️ Force re-render pour corriger le layout 2×1');
            setForceUpdate(prev => prev + 1);
          } else {
            console.log('[TikTokGrid] ✅ Layout 2×1 déjà correct');
          }
        }
      }
    };
    
    // Exécuter après le rendu
    const timeout = setTimeout(forceCorrectLayout, 100);
    
    // Observer les changements de taille
    const observer = new ResizeObserver(forceCorrectLayout);
    if (containerRef.current) {
      observer.observe(containerRef.current);
    }
    
    return () => {
      clearTimeout(timeout);
      observer.disconnect();
    };
  }, [isMobile, allParticipants.length, forceUpdate]);

  const allParticipants = useMemo(() => {
    const list = [];
    if (localParticipant) list.push(localParticipant);
    list.push(...participants);
    console.log('[TikTokGrid] All participants count:', list.length);
    return list;
  }, [localParticipant, participants]);

  const count = allParticipants.length;

  // Layout avec callback pour logs
  const layout = useMemo(
    () => computeTikTokLayout(count, isMobile, isTablet, onLayoutCalculated),
    [count, isMobile, isTablet, onLayoutCalculated]
  );

  // Log supplémentaire pour le layout final
  useEffect(() => {
    console.log('[TikTokGrid] Layout final:', layout);
  }, [layout]);

  const renderCell = useCallback(
    (participant, extraStyle = {}, key) => {
      if (!participant) return null;
      const isSpeaking = activeSpeaker === participant.id;

      return (
        <div
          key={key ?? participant.id}
          className={`tktk-cell${isSpeaking ? ' tktk-speaking' : ''}`}
          style={extraStyle}
        >
          {renderParticipant(participant, { width: '100%', height: '100%' })}
        </div>
      );
    },
    [activeSpeaker, renderParticipant]
  );

  // ── Rendu selon le layout ──────────────────────────────────────────────────
  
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
    const { cols, rows } = layout;
    console.log('[TikTokGrid] Rendering symmetric grid:', cols, 'x', rows);
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div
          className="tktk-symmetric"
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${cols}, 1fr)`,
            gridTemplateRows: `repeat(${rows}, 1fr)`,
            gap: '2px',
            width: '100%',
            height: '100%'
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
            display: 'grid',
            gridTemplateColumns: `repeat(${columns}, 1fr)`,
            gap: '2px',
            width: '100%',
            height: '100%'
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