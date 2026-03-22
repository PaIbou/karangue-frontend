// communication/TikTokVideoGrid.js
//
// ─── GRILLE VIDÉO STYLE TIKTOK LIVE - VERSION PRODUCTION ─────────────────────
//
// Implémentation EXACTE du comportement TikTok Live :
//  - Layout dynamique
//  - Featured participant dynamique (active speaker → host → first)
//  - Transitions fluides
//  - Performance optimisée
//  - Ratio 9:16 respecté partout
//
// ─── ARCHITECTURE TIKTOK RÉELLE ─────────────────────────────────────────────
//  STAGE (plein écran + centrage)
//    ↓
//  VIEWPORT (ratio 9:16 contrôlé)
//    ↓
//  GRID (layout dynamique avec featured dynamique)
//    ↓
//  VIDEO (object-fit: cover + aspect-ratio)
// ─────────────────────────────────────────────────────────────────────────────

import React, { useMemo, useEffect, useState, useCallback, memo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

// ─── Détection responsive (SSR-safe) ─────────────────────────────────────────
const getIsMobile = () =>
  typeof window !== 'undefined' && window.innerWidth < 768;

const getIsTablet = () =>
  typeof window !== 'undefined' &&
  window.innerWidth >= 768 &&
  window.innerWidth < 1024;

const getIsLandscape = () =>
  typeof window !== 'undefined' && window.innerWidth > window.innerHeight;

// ─── Calcul du layout TikTok ─────────────────────────────────────────────────
const computeTikTokLayout = (count, isMobile, isTablet, isLandscape) => {
  if (count <= 0) return { type: 'empty' };

  // Mobile : comportement TikTok réel
  if (isMobile) {
    if (count === 1) return { type: 'single' };
    
    if (isLandscape) {
      if (count === 2) return { type: 'symmetric', cols: 2, rows: 1 };
      if (count <= 4) return { type: 'symmetric', cols: 2, rows: 2 };
      return { type: 'symmetric', cols: 2, rows: Math.ceil(count / 2) };
    }
    
    if (count === 2) return { type: 'symmetric', cols: 2, rows: 1 };
    if (count <= 4) return { type: 'symmetric', cols: 2, rows: 2 };
    if (count <= 6) return { type: 'symmetric', cols: 2, rows: 3 };
    if (count <= 8) return { type: 'symmetric', cols: 2, rows: 4 };
    
    return { type: 'mobile-scrollable', cols: 2, rows: Math.ceil(count / 2) };
  }

  // Tablet
  if (isTablet) {
    if (count === 1) return { type: 'single' };
    if (count === 2) return { type: 'symmetric', cols: 2, rows: 1 };
    
    const cols = isLandscape ? 3 : 2;
    return { type: 'symmetric', cols: cols, rows: Math.ceil(count / cols) };
  }

  // Desktop : logique TikTok exacte
  switch (count) {
    case 1: return { type: 'single' };
    case 2: return { type: 'symmetric', cols: 2, rows: 1 };
    case 3: return { type: 'featured-plus-stack', featuredIndex: 0, stackCount: 2 };
    case 4: return { type: 'symmetric', cols: 2, rows: 2 };
    case 5: return { type: 'featured-plus-grid', featuredIndex: 0, gridCols: 2, gridRows: 2 };
    case 6: return { type: 'symmetric', cols: 3, rows: 2 };
    case 7: return { type: 'grid-with-remainder', mainCols: 3, mainRows: 2, remainder: 1 };
    case 8: return { type: 'grid-with-remainder', mainCols: 3, mainRows: 2, remainder: 2 };
    case 9: return { type: 'symmetric', cols: 3, rows: 3 };
    default: return { type: 'symmetric', cols: 3, rows: Math.ceil(count / 3) };
  }
};

// ─── Featured participant selector (LOGIQUE TIKTOK EXACTE) ────────────────────
const getFeaturedParticipant = (participants, activeSpeaker, hostId = null) => {
  if (!participants.length) return null;
  
  // 1. Active speaker (priorité #1)
  const speaker = participants.find(p => p.id === activeSpeaker);
  if (speaker) return speaker;
  
  // 2. Host / creator (priorité #2)
  const host = participants.find(p => p.isHost || p.id === hostId);
  if (host) return host;
  
  // 3. Premier participant (fallback)
  return participants[0];
};

// ─── Réorganisation des participants (featured en premier) ───────────────────
const reorderParticipants = (participants, featuredId) => {
  const featured = participants.find(p => p.id === featuredId);
  const others = participants.filter(p => p.id !== featuredId);
  return [featured, ...others];
};

// ─── Styles CSS TikTok optimisés avec animations ─────────────────────────────
const GRID_STYLES = `
  /* === STAGE (plein écran sécurisé) === */
  .tktk-stage {
    position: fixed;
    inset: 0;
    height: 100dvh;
    width: 100vw;
    display: flex;
    justify-content: center;
    align-items: center;
    background: #000;
    overflow: hidden;
    z-index: var(--tktk-z-index, 1000);
  }

  /* === VIEWPORT (le secret TikTok) === */
  .tktk-viewport {
    height: 100%;
    aspect-ratio: 9 / 16;
    max-width: 100vw;
    max-height: 100dvh;
    display: flex;
    position: relative;
    
    /* Safe areas iPhone */
    padding-top: env(safe-area-inset-top);
    padding-bottom: env(safe-area-inset-bottom);
    padding-left: env(safe-area-inset-left);
    padding-right: env(safe-area-inset-right);
  }

  /* === GRID ROOT === */
  .tktk-grid-root {
    position: absolute;
    inset: 0;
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
    background: #000;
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

  /* === MOBILE SCROLLABLE === */
  .tktk-mobile-scrollable {
    display: grid;
    width: 100%;
    height: 100%;
    gap: 2px;
    overflow-y: auto;
    padding: 2px;
  }
  .tktk-mobile-scrollable::-webkit-scrollbar {
    width: 4px;
  }
  .tktk-mobile-scrollable::-webkit-scrollbar-track {
    background: #222;
  }
  .tktk-mobile-scrollable::-webkit-scrollbar-thumb {
    background: #666;
    border-radius: 2px;
  }

  /* === CELLULE GÉNÉRIQUE AVEC RATIO TIKTOK === */
  .tktk-cell {
    position: relative;
    overflow: hidden;
    background: #111;
    min-height: 0;
    min-width: 0;
    aspect-ratio: 9 / 16; /* CRITIQUE : ratio TikTok exact */
    transition: transform 0.25s cubic-bezier(0.2, 0.9, 0.4, 1.1),
                opacity 0.2s ease,
                outline 0.2s ease;
  }

  /* === CONTENU VIDÉO === */
  .tktk-cell video,
  .tktk-cell .tktk-video-element {
    width: 100%;
    height: 100%;
    object-fit: cover;
    background-color: #000;
  }

  /* === BORDURE ORATEUR ACTIF AVEC ANIMATION === */
  .tktk-cell.tktk-speaking {
    outline: 3px solid #22c55e;
    outline-offset: 2px;
    z-index: 10;
    box-shadow: 0 0 0 2px rgba(34, 197, 94, 0.3);
    transform: scale(1.01); /* Léger effet TikTok */
  }

  /* === GESTION PAYSAGE === */
  @media (orientation: landscape) {
    .tktk-viewport {
      aspect-ratio: 16 / 9;
      width: 100vw;
      height: auto;
    }
    
    .tktk-cell {
      aspect-ratio: 16 / 9; /* Adaptation paysage */
    }
  }

  /* === TABLETTE OPTIMISATIONS === */
  @media (min-width: 768px) and (max-width: 1024px) {
    .tktk-viewport {
      aspect-ratio: 9 / 16;
    }
    
    .tktk-cell {
      aspect-ratio: 9 / 16;
    }
  }

  /* === PERFORMANCE === */
  .tktk-cell video {
    will-change: transform;
    transform: translateZ(0);
  }
`;

// ─── Injection de styles ──────────────────────────────────────────────────────
let stylesInjected = false;
const injectStyles = () => {
  if (stylesInjected || typeof document === 'undefined') return;
  const tag = document.createElement('style');
  tag.setAttribute('data-tiktok-grid', '1');
  tag.textContent = GRID_STYLES;
  document.head.appendChild(tag);
  stylesInjected = true;
};

// ─── Cellule mémoïsée pour performance (CRITIQUE WebRTC) ─────────────────────
const MemoizedCell = memo(({ participant, isSpeaking, renderParticipant, style }) => {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ duration: 0.2 }}
      className={`tktk-cell${isSpeaking ? ' tktk-speaking' : ''}`}
      style={style}
    >
      {renderParticipant(participant, { width: '100%', height: '100%', className: 'tktk-video-element' })}
    </motion.div>
  );
});

MemoizedCell.displayName = 'MemoizedCell';

// ─── Composant principal ──────────────────────────────────────────────────────
const TikTokVideoGrid = ({
  participants = [],
  localParticipant = null,
  activeSpeaker = null,
  hostId = null,
  isFullscreen = false,
  renderParticipant,
  className = '',
  style = {},
  enableAnimations = true, // Option pour désactiver les animations si besoin
}) => {
  injectStyles();

  // État responsive
  const [isMobile, setIsMobile] = useState(getIsMobile);
  const [isTablet, setIsTablet] = useState(getIsTablet);
  const [isLandscape, setIsLandscape] = useState(getIsLandscape);

  useEffect(() => {
    const onResize = () => {
      setIsMobile(getIsMobile());
      setIsTablet(getIsTablet());
      setIsLandscape(getIsLandscape());
    };
    
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  // Construire la liste complète
  const allParticipants = useMemo(() => {
    const list = [];
    if (localParticipant) list.push(localParticipant);
    list.push(...participants);
    return list;
  }, [localParticipant, participants]);

  // Sélection du featured participant (logique TikTok)
  const featuredParticipant = useMemo(() => {
    return getFeaturedParticipant(allParticipants, activeSpeaker, hostId);
  }, [allParticipants, activeSpeaker, hostId]);

  // Réorganisation des participants (featured en premier)
  const orderedParticipants = useMemo(() => {
    if (!featuredParticipant) return allParticipants;
    return reorderParticipants(allParticipants, featuredParticipant.id);
  }, [allParticipants, featuredParticipant]);

  const count = orderedParticipants.length;

  // Layout calculé
  const layout = useMemo(
    () => computeTikTokLayout(count, isMobile, isTablet, isLandscape),
    [count, isMobile, isTablet, isLandscape]
  );

  // Render helper avec cellule mémoïsée
  const renderCell = useCallback(
    (participant, extraStyle = {}, key) => {
      if (!participant) return null;
      const isSpeaking = activeSpeaker === participant.id;

      return (
        <MemoizedCell
          key={key ?? participant.id}
          participant={participant}
          isSpeaking={isSpeaking}
          renderParticipant={renderParticipant}
          style={extraStyle}
        />
      );
    },
    [activeSpeaker, renderParticipant]
  );

  // Animation wrapper
  const AnimationWrapper = enableAnimations ? motion.div : 'div';
  const animationProps = enableAnimations ? {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    transition: { duration: 0.3 }
  } : {};

  // ── Rendu selon le layout ──────────────────────────────────────────────────

  if (layout.type === 'empty' || count === 0) {
    return (
      <div className="tktk-grid-root" style={{ 
        alignItems: 'center', 
        justifyContent: 'center',
        display: 'flex'
      }}>
        <span style={{ color: '#555', fontSize: 14 }}>
          En attente de participants…
        </span>
      </div>
    );
  }

  const content = (() => {
    // --- Single ---
    if (layout.type === 'single') {
      return (
        <div className="tktk-single">
          {renderCell(orderedParticipants[0], { width: '100%', height: '100%' })}
        </div>
      );
    }

    // --- Symmetric grid ---
    if (layout.type === 'symmetric') {
      const { cols, rows } = layout;
      const maxCells = cols * rows;
      
      return (
        <div
          className="tktk-symmetric"
          style={{
            gridTemplateColumns: `repeat(${cols}, 1fr)`,
            gridTemplateRows: `repeat(${rows}, 1fr)`,
          }}
        >
          {orderedParticipants.slice(0, maxCells).map((p) => renderCell(p))}
        </div>
      );
    }

    // --- Featured + stack (cas 3) ---
    if (layout.type === 'featured-plus-stack') {
      const featured = orderedParticipants[0];
      const stackItems = orderedParticipants.slice(1, 3);
      
      return (
        <div className="tktk-featured-stack">
          <div className="tktk-featured-cell">
            {renderCell(featured, { width: '100%', height: '100%' })}
          </div>
          <div className="tktk-stack-col">
            {stackItems.map((p) => renderCell(p, { flex: 1, minHeight: 0 }))}
          </div>
        </div>
      );
    }

    // --- Featured + grille 2×2 (cas 5) ---
    if (layout.type === 'featured-plus-grid') {
      const featured = orderedParticipants[0];
      const gridItems = orderedParticipants.slice(1, 5);
      
      return (
        <div className="tktk-featured-grid">
          <div className="tktk-featured-cell">
            {renderCell(featured, { width: '100%', height: '100%' })}
          </div>
          <div className="tktk-grid-right">
            {gridItems.map((p) => renderCell(p))}
          </div>
        </div>
      );
    }

    // --- Grille principale + reste en dessous (cas 7, 8) ---
    if (layout.type === 'grid-with-remainder') {
      const { mainCols, mainRows, remainder } = layout;
      const mainCount = mainCols * mainRows;
      const mainItems = orderedParticipants.slice(0, mainCount);
      const remainderItems = orderedParticipants.slice(mainCount, mainCount + remainder);

      const cellWidthPercent = 100 / mainCols;
      const remainderHeightFraction = 1 / (mainRows + 1);

      return (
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
            {remainderItems.map((p) => renderCell(p, {
              width: `${cellWidthPercent}%`,
              height: '100%',
            }))}
          </div>
        </div>
      );
    }

    // --- Mobile scrollable ---
    if (layout.type === 'mobile-scrollable') {
      const { cols } = layout;
      
      return (
        <div
          className="tktk-mobile-scrollable"
          style={{
            gridTemplateColumns: `repeat(${cols}, 1fr)`,
            gridAutoRows: 'minmax(200px, auto)',
          }}
        >
          {orderedParticipants.map((p) => renderCell(p))}
        </div>
      );
    }

    return null;
  })();

  return (
    <AnimationWrapper className={`tktk-grid-root ${className}`} style={style} {...animationProps}>
      {content}
    </AnimationWrapper>
  );
};

// ─── Composant wrapper STAGE + VIEWPORT ───────────────────────────────────────
export const TikTokStage = ({ children, className = '', style = {} }) => {
  injectStyles();
  
  return (
    <div className={`tktk-stage ${className}`} style={style}>
      <div className="tktk-viewport">
        {children}
      </div>
    </div>
  );
};

// ─── Hook utilitaire pour obtenir le ratio actuel ───────────────────────────
export const useTikTokAspectRatio = () => {
  const [isLandscape, setIsLandscape] = useState(getIsLandscape);
  const [aspectRatio, setAspectRatio] = useState('9/16');

  useEffect(() => {
    const updateRatio = () => {
      const landscape = getIsLandscape();
      setIsLandscape(landscape);
      setAspectRatio(landscape ? '16/9' : '9/16');
    };

    updateRatio();
    window.addEventListener('resize', updateRatio);
    window.addEventListener('orientationchange', updateRatio);

    return () => {
      window.removeEventListener('resize', updateRatio);
      window.removeEventListener('orientationchange', updateRatio);
    };
  }, []);

  return { isLandscape, aspectRatio };
};

export default TikTokVideoGrid;