// communication/TikTokVideoGrid.js
//
// ─── GRILLE VIDÉO STYLE TIKTOK LIVE ─────────────────────────────────────────
// Implémente exactement la logique de grille observée sur TikTok Live
// Version avec logs de debug pour mobile

import React, { useMemo, useEffect, useState, useCallback } from 'react';

// ─── Détection mobile (SSR-safe) ─────────────────────────────────────────────
const getIsMobile = () =>
  typeof window !== 'undefined' && window.innerWidth < 768;

const getIsTablet = () =>
  typeof window !== 'undefined' &&
  window.innerWidth >= 768 &&
  window.innerWidth < 1024;

// ─── Calcul du layout TikTok ─────────────────────────────────────────────────
const computeTikTokLayout = (count, isMobile, isTablet) => {
  if (count <= 0) return { type: 'empty' };

  // Mobile : 1 colonne jusqu'à 4, puis 2 colonnes
  if (isMobile) {
    if (count === 1) return { type: 'single' };
    if (count <= 4) return { type: 'mobile-stack', columns: 1 };
    return { type: 'mobile-stack', columns: 2 };
  }

  // Tablet : 2 colonnes max, comportement simplifié
  if (isTablet) {
    if (count === 1) return { type: 'single' };
    if (count === 2) return { type: 'symmetric', cols: 2, rows: 1 };
    if (count <= 4) return { type: 'symmetric', cols: 2, rows: 2 };
    return { type: 'symmetric', cols: 2, rows: Math.ceil(count / 2) };
  }

  // Desktop : logique TikTok exacte
  switch (count) {
    case 1:
      return { type: 'single' };
    case 2:
      return { type: 'symmetric', cols: 2, rows: 1 };
    case 3:
      return { type: 'featured-plus-stack', featuredIndex: 0, stackCount: 2 };
    case 4:
      return { type: 'symmetric', cols: 2, rows: 2 };
    case 5:
      return { type: 'featured-plus-grid', featuredIndex: 0, gridCols: 2, gridRows: 2 };
    case 6:
      return { type: 'symmetric', cols: 3, rows: 2 };
    case 7:
      return { type: 'grid-with-remainder', mainCols: 3, mainRows: 2, remainder: 1 };
    case 8:
      return { type: 'grid-with-remainder', mainCols: 3, mainRows: 2, remainder: 2 };
    case 9:
      return { type: 'symmetric', cols: 3, rows: 3 };
    default:
      return {
        type: 'symmetric',
        cols: 3,
        rows: Math.ceil(count / 3)
      };
  }
};

// ─── Styles CSS injectés une seule fois ──────────────────────────────────────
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

// ─── Composant principal ──────────────────────────────────────────────────────
const TikTokVideoGrid = ({
  participants = [],
  localParticipant = null,
  activeSpeaker = null,
  isFullscreen = false,
  renderParticipant,
  debugLog = null, // ✅ NOUVEAU: prop pour les logs
}) => {
  injectStyles();

  // ✅ NOUVEAU: Fonction de log
  const log = useCallback((message, type = 'info', data = null) => {
    if (debugLog && typeof debugLog === 'function') {
      try {
        debugLog(message, type, data);
      } catch (e) {
        console.warn('Erreur lors du log TikTokVideoGrid:', e);
      }
    }
    if (process.env.NODE_ENV !== 'production') {
      const consoleMethod = type === 'error' ? console.error :
                            type === 'warning' ? console.warn :
                            type === 'success' ? console.log :
                            console.log;
      consoleMethod(`[TikTokGrid] ${message}`, data || '');
    }
  }, [debugLog]);

  // État responsive
  const [isMobile, setIsMobile] = useState(getIsMobile);
  const [isTablet, setIsTablet] = useState(getIsTablet);

  // ✅ NOUVEAU: Log de l'état initial
  useEffect(() => {
    log('TikTokVideoGrid initialisé', 'info', {
      participantsCount: participants.length,
      hasLocal: !!localParticipant,
      activeSpeaker,
      isFullscreen,
      isMobile,
      isTablet,
      screenSize: `${window.innerWidth}x${window.innerHeight}`
    });
  }, [log, participants.length, localParticipant, activeSpeaker, isFullscreen, isMobile, isTablet]);

  useEffect(() => {
    const onResize = () => {
      const newIsMobile = getIsMobile();
      const newIsTablet = getIsTablet();
      log('Redimensionnement détecté', 'info', {
        wasMobile: isMobile,
        wasTablet: isTablet,
        isMobile: newIsMobile,
        isTablet: newIsTablet,
        width: window.innerWidth,
        height: window.innerHeight
      });
      setIsMobile(newIsMobile);
      setIsTablet(newIsTablet);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [isMobile, isTablet, log]);

  // Construire la liste complète (local en premier)
  const allParticipants = useMemo(() => {
    const list = [];
    if (localParticipant) list.push(localParticipant);
    list.push(...participants);
    
    // ✅ NOUVEAU: Log de la liste des participants
    log('Liste des participants construite', 'info', {
      total: list.length,
      local: localParticipant ? localParticipant.name : null,
      remote: participants.map(p => p.name)
    });
    
    return list;
  }, [localParticipant, participants, log]);

  const count = allParticipants.length;

  // Layout calculé
  const layout = useMemo(() => {
    const result = computeTikTokLayout(count, isMobile, isTablet);
    
    // ✅ NOUVEAU: Log du layout calculé
    log('Layout calculé', 'info', {
      type: result.type,
      count,
      isMobile,
      isTablet,
      layout: result
    });
    
    return result;
  }, [count, isMobile, isTablet, log]);

  // Render helper : une cellule
  const renderCell = useCallback(
    (participant, extraStyle = {}, key) => {
      if (!participant) {
        log('Participant null ignoré', 'warning');
        return null;
      }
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
    [activeSpeaker, renderParticipant, log]
  );

  // ✅ NOUVEAU: Log du rendu
  useEffect(() => {
    log('Rendu TikTokVideoGrid', 'info', {
      layoutType: layout.type,
      participantCount: count,
      isMobile,
      isTablet,
      activeSpeaker
    });
  }, [layout.type, count, isMobile, isTablet, activeSpeaker, log]);

  // ── Rendu selon le layout ──────────────────────────────────────────────────

  if (layout.type === 'empty' || count === 0) {
    log('Aucun participant, affichage du message d\'attente', 'info');
    return (
      <div className="tktk-grid-root" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ color: '#555', fontSize: 14 }}>En attente de participants…</span>
      </div>
    );
  }

  // --- Single ---
  if (layout.type === 'single') {
    log('Mode SINGLE (1 participant)', 'info', { participant: allParticipants[0]?.name });
    return (
      <div className="tktk-grid-root">
        <div className="tktk-single">
          {renderCell(allParticipants[0], { width: '100%', height: '100%' })}
        </div>
      </div>
    );
  }

  // --- Symmetric grid ---
  if (layout.type === 'symmetric') {
    const { cols, rows } = layout;
    log('Mode SYMMETRIC GRID', 'info', { cols, rows, participants: Math.min(count, cols * rows) });
    return (
      <div className="tktk-grid-root">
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

  // --- Featured + stack (cas 3) ---
  if (layout.type === 'featured-plus-stack') {
    const featured = allParticipants[0];
    const stackItems = allParticipants.slice(1, 3);
    log('Mode FEATURED + STACK (3 participants)', 'info', {
      featured: featured?.name,
      stack: stackItems.map(p => p.name)
    });
    return (
      <div className="tktk-grid-root">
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

  // --- Featured + grille 2×2 (cas 5) ---
  if (layout.type === 'featured-plus-grid') {
    const featured = allParticipants[0];
    const gridItems = allParticipants.slice(1, 5);
    log('Mode FEATURED + GRID 2x2 (5 participants)', 'info', {
      featured: featured?.name,
      grid: gridItems.map(p => p.name)
    });
    return (
      <div className="tktk-grid-root">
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

  // --- Grille principale + reste en dessous (cas 7, 8) ---
  if (layout.type === 'grid-with-remainder') {
    const { mainCols, mainRows, remainder } = layout;
    const mainCount = mainCols * mainRows;
    const mainItems = allParticipants.slice(0, mainCount);
    const remainderItems = allParticipants.slice(mainCount, mainCount + remainder);
    
    const cellWidthPercent = 100 / mainCols;
    const mainHeightFraction = mainRows / (mainRows + 1);
    const remainderHeightFraction = 1 / (mainRows + 1);
    
    log('Mode GRID + REMAINDER', 'info', {
      mainCols,
      mainRows,
      remainder,
      mainItems: mainItems.length,
      remainderItems: remainderItems.length
    });
    
    return (
      <div className="tktk-grid-root">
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
    const cellHeightPercent = Math.floor(100 / allParticipants.length);
    
    log('Mode MOBILE STACK', 'info', {
      columns,
      participants: allParticipants.length,
      cellHeightPercent
    });
    
    return (
      <div className="tktk-grid-root">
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

  // Fallback
  log('Layout non reconnu, fallback vide', 'warning', { layoutType: layout.type });
  return null;
};

export default TikTokVideoGrid;