// communication/TikTokVideoGrid.js
// VERSION FINALE - CORRIGÉE ET SÉCURISÉE POUR MOBILE

import React, { useMemo, useEffect, useState, useCallback, useRef } from 'react';

// ─── Détection mobile (SSR-safe) ─────────────────────────────────────────────
const getIsMobile = () =>
  typeof window !== 'undefined' && window.innerWidth < 768;

const getIsTablet = () =>
  typeof window !== 'undefined' &&
  window.innerWidth >= 768 &&
  window.innerWidth < 1024;

// ─── Calcul du layout TikTok AVEC LOGS ET CORRECTION MOBILE ───────────────────
const computeTikTokLayout = (count, isMobile, isTablet, onLayoutCalculated = null) => {
  let result;
  
  if (count <= 0) {
    result = { type: 'empty' };
  }
  // ✅ CORRECTION MOBILE : 2 participants = 2 colonnes côte à côte
  else if (isMobile) {
    console.log(`[TikTokGrid] Mobile layout - count: ${count}`);
    if (count === 1) {
      result = { type: 'single' };
      console.log(`[TikTokGrid] → single (1 participant)`);
    } 
    else if (count === 2) {
      // ✅ FIX CRITIQUE: 2 participants en mobile → 2 colonnes (50/50)
      result = { type: 'symmetric', cols: 2, rows: 1 };
      console.log(`[TikTokGrid] ✅ FIX APPLIQUÉ: 2 participants → layout symétrique 2×1`);
    }
    else if (count <= 4) {
      result = { type: 'mobile-stack', columns: 1 };
      console.log(`[TikTokGrid] → mobile-stack 1 colonne (${count} participants)`);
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

// ─── Styles CSS avec FIX MOBILE ──────────────────────────────────────────────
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
  
  /* ✅ FIX MOBILE CRITIQUE - Force l'affichage 2 colonnes */
  @media (max-width: 768px) {
    .tktk-grid-root {
      width: 100% !important;
      height: 100% !important;
      min-height: 0 !important;
    }
    
    /* Forcer les vidéos à être côte à côte pour 2 participants */
    .tktk-symmetric[data-force-two-cols="true"] {
      display: grid !important;
      grid-template-columns: 1fr 1fr !important;
      gap: 4px !important;
    }
    
    .tktk-cell {
      min-width: 0 !important;
    }
    
    video {
      width: 100% !important;
      height: 100% !important;
      object-fit: cover !important;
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
  debugMode = false,  // ✅ NOUVEAU: Active le mode debug
}) => {
  injectStyles();

  const [isMobile, setIsMobile] = useState(getIsMobile);
  const [isTablet, setIsTablet] = useState(getIsTablet);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const [forceFix, setForceFix] = useState(false);
  const containerRef = useRef(null);

  // ✅ FALLBACK: Force le CSS pour 2 participants mobile
  const forceMobileTwoColumns = useCallback(() => {
    if (!containerRef.current) return;
    
    const isCurrentlyMobile = window.innerWidth < 768;
    const currentCount = (localParticipant ? 1 : 0) + participants.length;
    
    if (isCurrentlyMobile && currentCount === 2) {
      console.log('[TikTokGrid] 🔧 Fallback: forcing 2 columns layout');
      
      const gridElement = containerRef.current.querySelector('.tktk-symmetric');
      if (gridElement) {
        // Appliquer le style forcé
        gridElement.setAttribute('data-force-two-cols', 'true');
        gridElement.style.display = 'grid';
        gridElement.style.gridTemplateColumns = '1fr 1fr';
        gridElement.style.gap = '4px';
        
        // Forcer tous les enfants à être visibles
        const cells = gridElement.querySelectorAll('.tktk-cell');
        cells.forEach(cell => {
          cell.style.display = 'flex';
          cell.style.width = '100%';
          cell.style.height = '100%';
        });
        
        setForceFix(true);
        console.log('[TikTokGrid] ✅ CSS forcé: 2 colonnes');
      }
    } else if (forceFix) {
      // Réinitialiser si plus nécessaire
      const gridElement = containerRef.current.querySelector('.tktk-symmetric');
      if (gridElement) {
        gridElement.removeAttribute('data-force-two-cols');
        gridElement.style.gridTemplateColumns = '';
        setForceFix(false);
      }
    }
  }, [localParticipant, participants.length, forceFix]);

  // Log au montage
  useEffect(() => {
    if (debugMode) {
      console.log('[TikTokGrid] Composant monté - isMobile:', isMobile);
    }
  }, [isMobile, debugMode]);

  // Écouter les resize
  useEffect(() => {
    const onResize = () => {
      const newIsMobile = getIsMobile();
      if (debugMode) {
        console.log('[TikTokGrid] Resize - isMobile:', newIsMobile);
      }
      setIsMobile(newIsMobile);
      setIsTablet(getIsTablet());
      
      // Réappliquer le fallback après resize
      setTimeout(forceMobileTwoColumns, 50);
    };
    
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [forceMobileTwoColumns, debugMode]);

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
        if (debugMode) {
          console.log('[TikTokGrid] Container size:', newSize.width, 'x', newSize.height);
        }
      }
    };
    
    updateSize();
    
    const observer = new ResizeObserver(updateSize);
    observer.observe(containerRef.current);
    
    return () => observer.disconnect();
  }, [debugMode]);

  // ✅ Effet pour appliquer le fallback à chaque changement de participants
  useEffect(() => {
    forceMobileTwoColumns();
  }, [participants.length, localParticipant, isMobile, forceMobileTwoColumns]);

  const allParticipants = useMemo(() => {
    const list = [];
    if (localParticipant) list.push(localParticipant);
    list.push(...participants);
    if (debugMode) {
      console.log('[TikTokGrid] All participants count:', list.length);
    }
    return list;
  }, [localParticipant, participants, debugMode]);

  const count = allParticipants.length;

  // Layout avec callback pour logs
  const layout = useMemo(
    () => computeTikTokLayout(count, isMobile, isTablet, onLayoutCalculated),
    [count, isMobile, isTablet, onLayoutCalculated]
  );

  // Log supplémentaire pour le layout final
  useEffect(() => {
    if (debugMode) {
      console.log('[TikTokGrid] Layout final:', layout);
      
      // Vérification critique pour 2 participants mobile
      if (isMobile && count === 2) {
        const isValid = layout.type === 'symmetric' && layout.cols === 2;
        if (!isValid) {
          console.warn('[TikTokGrid] ⚠️ LAYOUT INCORRECT pour 2 participants mobile! Attendu: symmetric 2×1, Reçu:', layout.type);
        } else {
          console.log('[TikTokGrid] ✅ Layout correct pour 2 participants mobile');
        }
      }
    }
  }, [layout, isMobile, count, debugMode]);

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
    if (debugMode) {
      console.log('[TikTokGrid] Rendering symmetric grid:', cols, 'x', rows);
    }
    
    // ✅ Pour mobile 2 participants, on force cols=2
    const finalCols = (isMobile && count === 2) ? 2 : cols;
    const finalRows = (isMobile && count === 2) ? 1 : rows;
    
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div
          className="tktk-symmetric"
          style={{
            gridTemplateColumns: `repeat(${finalCols}, 1fr)`,
            gridTemplateRows: `repeat(${finalRows}, 1fr)`,
          }}
          data-force-two-cols={isMobile && count === 2 ? "true" : "false"}
        >
          {allParticipants.slice(0, finalCols * finalRows).map((p) => renderCell(p))}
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