// communication/TikTokVideoGrid.js
//
// ─── GRILLE VIDÉO STYLE TIKTOK LIVE ─────────────────────────────────────────
//
// Implémente exactement la logique de grille observée sur TikTok Live :
//
//  1 participant  → plein écran
//  2 participants → 1×2 symétrique (50/50 vertical)
//  3 participants → 1 featured (gauche) + 2 empilés (droite) — asymétrique
//  4 participants → 2×2 symétrique
//  5 participants → 1 featured (gauche) + 2×2 (droite) — asymétrique
//  6 participants → 3×2 symétrique
//  7 participants → 3×2 (6 premiers) + 1 centré en dessous
//  8 participants → 3×2 + 2 centrés en dessous
//  9 participants → 3×3 symétrique
//
// Mobile : empile tout en colonnes (1 ou 2 selon le count)
//
// ─── PROPS ───────────────────────────────────────────────────────────────────
//  participants   : Array<{ id, stream, name, isLocal, isVideoEnabled,
//                           isAudioEnabled, isScreenSharing,
//                           connectionQuality, isSpeaking, isHandRaised,
//                           videoRef? }>
//  localParticipant : { id, stream, name, ... }  (injecté automatiquement en pos 0)
//  activeSpeaker  : string | null  (peerId)
//  isFullscreen   : bool
//  renderParticipant : (participant, style) => ReactNode  — callback de rendu
//  containerHeight : number (optional) - hauteur explicite pour les calculs
// ─────────────────────────────────────────────────────────────────────────────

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
    position: relative;
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    background: #000;
    overflow: hidden;
    box-sizing: border-box;
  }

  /* === SINGLE === */
  .tktk-single {
    width: 100%;
    height: 100%;
  }

  /* === SYMMETRIC GRID === */
  .tktk-symmetric {
    display: grid;
    width: 100%;
    height: 100%;
    gap: 2px;
  }

  /* === FEATURED + STACK (cas 3) === */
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

  /* === FEATURED + GRID 2×2 (cas 5) === */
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

  /* === GRID + REMAINDER (cas 7, 8) === */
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

  /* === MOBILE STACK === */
  .tktk-mobile-stack {
    display: grid;
    width: 100%;
    height: 100%;
    gap: 2px;
  }

  /* === CELLULE GÉNÉRIQUE === */
  .tktk-cell {
    position: relative;
    overflow: hidden;
    background: #111;
    min-height: 0;
    min-width: 0;
  }

  /* Bordure orateur actif */
  .tktk-cell.tktk-speaking {
    outline: 2px solid #22c55e;
    outline-offset: -2px;
    z-index: 1;
  }
`;

// ─── Injection de styles (une fois) ──────────────────────────────────────────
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
  containerHeight = null, // ✅ NOUVEAU : hauteur explicite optionnelle
}) => {
  injectStyles();

  // État responsive
  const [isMobile, setIsMobile] = useState(getIsMobile);
  const [isTablet, setIsTablet] = useState(getIsTablet);

  useEffect(() => {
    const onResize = () => {
      setIsMobile(getIsMobile());
      setIsTablet(getIsTablet());
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Construire la liste complète (local en premier)
  const allParticipants = useMemo(() => {
    const list = [];
    if (localParticipant) list.push(localParticipant);
    list.push(...participants);
    return list;
  }, [localParticipant, participants]);

  const count = allParticipants.length;

  // Layout calculé
  const layout = useMemo(
    () => computeTikTokLayout(count, isMobile, isTablet),
    [count, isMobile, isTablet]
  );

  // ✅ NOUVEAU : Calcul de la hauteur des cellules sur mobile
  const mobileCellHeight = useMemo(() => {
    if (!isMobile || layout.type !== 'mobile-stack') return null;
    
    const { columns } = layout;
    const rows = Math.ceil(count / columns);
    
    // Si une hauteur explicite est fournie, l'utiliser
    if (containerHeight && containerHeight > 0) {
      return (containerHeight - (rows - 1) * 2) / rows;
    }
    
    // Sinon, utiliser le viewport
    if (typeof window !== 'undefined') {
      const headerHeight = 80;
      const controlsHeight = 90;
      const availableHeight = window.innerHeight - headerHeight - controlsHeight - 20;
      return (availableHeight - (rows - 1) * 2) / rows;
    }
    
    return 200; // Valeur par défaut
  }, [isMobile, layout, count, containerHeight]);

  // Render helper : une cellule
  const renderCell = useCallback(
    (participant, extraStyle = {}, key) => {
      if (!participant) return null;
      const isSpeaking = activeSpeaker === participant.id;

      // ✅ Sur mobile, appliquer une hauteur explicite si disponible
      const cellStyle = {
        ...extraStyle,
        ...(isMobile && mobileCellHeight ? { height: `${mobileCellHeight}px` } : {}),
      };

      return (
        <div
          key={key ?? participant.id}
          className={`tktk-cell${isSpeaking ? ' tktk-speaking' : ''}`}
          style={cellStyle}
        >
          {renderParticipant(participant, { width: '100%', height: '100%' })}
        </div>
      );
    },
    [activeSpeaker, renderParticipant, isMobile, mobileCellHeight]
  );

  // ── Rendu selon le layout ──────────────────────────────────────────────────

  if (layout.type === 'empty' || count === 0) {
    return (
      <div className="tktk-grid-root" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ color: '#555', fontSize: 14 }}>En attente de participants…</span>
      </div>
    );
  }

  // --- Single ---
  if (layout.type === 'single') {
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

  // --- Mobile stack (amélioré) ---
  if (layout.type === 'mobile-stack') {
    const { columns } = layout;
    const rows = Math.ceil(count / columns);
    
    return (
      <div className="tktk-grid-root">
        <div
          className="tktk-mobile-stack"
          style={{
            gridTemplateColumns: `repeat(${columns}, 1fr)`,
            gridTemplateRows: `repeat(${rows}, ${mobileCellHeight ? `${mobileCellHeight}px` : '1fr'})`,
            gap: '2px',
          }}
        >
          {allParticipants.map((p) => renderCell(p))}
        </div>
      </div>
    );
  }

  // Fallback
  return null;
};

export default TikTokVideoGrid;