// communication/TikTokVideoGrid.js
// VERSION FINALE CORRIGÉE - MOBILE FIXED ✅

import React, { useMemo, useEffect, useState, useCallback, useRef } from 'react';

// ─── Styles CSS ──────────────────────────────────────────────────────────────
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

// ─── Calcul du layout AVEC LOGS ET CORRECTION MOBILE ─────────────────────────
const computeTikTokLayout = (count, containerWidth, onLayoutCalculated = null) => {
  // ✅ FIX 1: Détection mobile basée sur la taille RÉELLE du container
  const isMobile = containerWidth < 768;
  const isTablet = containerWidth >= 768 && containerWidth < 1024;
  
  let result;
  
  if (count <= 0) {
    result = { type: 'empty' };
  }
  // ✅ FIX 2: Logique mobile corrigée
  else if (isMobile) {
    if (count === 1) {
      result = { type: 'single' };
    } 
    else if (count === 2) {
      result = { type: 'symmetric', cols: 2, rows: 1 };
    }
    // ✅ CORRECTION CRITIQUE: 3-4 participants = 2×2 grid (pas de stack vertical)
    else if (count === 3 || count === 4) {
      result = { type: 'symmetric', cols: 2, rows: 2 };
    }
    else if (count <= 6) {
      result = { type: 'symmetric', cols: 2, rows: Math.ceil(count / 2) };
    }
    else {
      result = { type: 'symmetric', cols: 3, rows: Math.ceil(count / 3) };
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
  
  // Ajouter les métadonnées utiles pour le debug
  const finalResult = { 
    ...result, 
    count, 
    containerWidth,
    isMobile, 
    isTablet,
    cols: result.cols || (result.type === 'symmetric' ? result.cols : null),
    rows: result.rows || (result.type === 'symmetric' ? result.rows : null)
  };
  
  // Appeler le callback de log si fourni
  if (onLayoutCalculated) {
    onLayoutCalculated(finalResult);
  }
  
  return finalResult;
};

// ─── Composant principal AVEC RESIZE OBSERVER ─────────────────────────────────
const TikTokVideoGrid = ({
  participants = [],
  localParticipant = null,
  activeSpeaker = null,
  isFullscreen = false,
  renderParticipant,
  onLayoutCalculated = null,
}) => {
  injectStyles();

  // ✅ FIX 3: State réactif pour la taille du container
  const containerRef = useRef(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const [containerHeight, setContainerHeight] = useState(0);

  // ✅ FIX 4: ResizeObserver pour détecter la taille RÉELLE du container
  useEffect(() => {
    if (!containerRef.current) return;

    const updateSize = () => {
      if (containerRef.current) {
        setContainerWidth(containerRef.current.clientWidth);
        setContainerHeight(containerRef.current.clientHeight);
      }
    };

    // Mesure initiale
    updateSize();

    // Observer les changements de taille
    const observer = new ResizeObserver(updateSize);
    observer.observe(containerRef.current);

    return () => observer.disconnect();
  }, []);

  const allParticipants = useMemo(() => {
    const list = [];
    if (localParticipant) list.push(localParticipant);
    list.push(...participants);
    return list;
  }, [localParticipant, participants]);

  const count = allParticipants.length;

  // Layout avec callback pour logs (basé sur la taille RÉELLE du container)
  const layout = useMemo(
    () => computeTikTokLayout(count, containerWidth, onLayoutCalculated),
    [count, containerWidth, onLayoutCalculated]
  );

  // Log au montage et quand le layout change
  useEffect(() => {
    console.log('[TikTokGrid] Container size:', containerWidth, 'x', containerHeight);
    console.log('[TikTokGrid] Layout final:', layout);
  }, [containerWidth, containerHeight, layout]);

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

  // --- Fallback: mobile-stack (pour les cas restants) ---
  return (
    <div ref={containerRef} className="tktk-grid-root">
      <div
        className="tktk-mobile-stack"
        style={{
          gridTemplateColumns: `repeat(${containerWidth < 500 ? 1 : 2}, 1fr)`,
          gridTemplateRows: `repeat(${Math.ceil(allParticipants.length / (containerWidth < 500 ? 1 : 2))}, 1fr)`,
        }}
      >
        {allParticipants.map((p) => renderCell(p))}
      </div>
    </div>
  );
};

export default TikTokVideoGrid;