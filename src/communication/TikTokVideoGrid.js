// communication/TikTokVideoGrid.js
//
// ─── GRILLE VIDÉO STYLE TIKTOK LIVE ─────────────────────────────────────────
//
// CORRECTIONS v2 :
//
//  ✅ FIX 1 — container sans hauteur
//     position:absolute inset:0 nécessite que le parent ait une hauteur définie.
//     Le root passe maintenant en display:flex + width/height:100% pour s'adapter
//     proprement à n'importe quel parent flex ou bloc.
//
//  ✅ FIX 2 — isSpeaking ignoré dans featured-plus-stack (cas 3 participants)
//     La colonne de droite appelait renderParticipant() directement au lieu de
//     renderCell(), donc la bordure verte de l'orateur actif n'apparaissait jamais.
//     Corrigé : tous les chemins passent par renderCell().
//
//  ✅ FIX 3 — Resize sur window au lieu du container réel
//     Ajout d'un ResizeObserver optionnel via la prop containerRef pour un
//     calcul de breakpoints précis quand le container ≠ plein écran.
//
// ─── PROPS ───────────────────────────────────────────────────────────────────
//  participants      : Array<{ id, stream, name, isLocal, isVideoEnabled,
//                              isAudioEnabled, isScreenSharing,
//                              connectionQuality, isSpeaking, isHandRaised,
//                              videoRef? }>
//  localParticipant  : { id, stream, name, ... }  (injecté en pos 0)
//  activeSpeaker     : string | null  (peerId)
//  isFullscreen      : bool
//  containerRef      : React.RefObject  (optionnel — pour ResizeObserver précis)
//  renderParticipant : (participant, style) => ReactNode  — REQUIS
// ─────────────────────────────────────────────────────────────────────────────

import React, { useMemo, useEffect, useState, useCallback, useRef } from 'react';

// ─── Helpers breakpoints ──────────────────────────────────────────────────────
const getIsMobile  = (w) => w < 768;
const getIsTablet  = (w) => w >= 768 && w < 1024;

// ─── Calcul du layout TikTok ─────────────────────────────────────────────────
const computeTikTokLayout = (count, isMobile, isTablet) => {
  if (count <= 0) return { type: 'empty' };

  if (isMobile) {
    if (count === 1) return { type: 'single' };
    if (count <= 4)  return { type: 'mobile-stack', columns: 1 };
    return              { type: 'mobile-stack', columns: 2 };
  }

  if (isTablet) {
    if (count === 1) return { type: 'single' };
    if (count === 2) return { type: 'symmetric', cols: 2, rows: 1 };
    if (count <= 4)  return { type: 'symmetric', cols: 2, rows: 2 };
    return { type: 'symmetric', cols: 2, rows: Math.ceil(count / 2) };
  }

  switch (count) {
    case 1:  return { type: 'single' };
    case 2:  return { type: 'symmetric', cols: 2, rows: 1 };
    case 3:  return { type: 'featured-plus-stack', featuredIndex: 0, stackCount: 2 };
    case 4:  return { type: 'symmetric', cols: 2, rows: 2 };
    case 5:  return { type: 'featured-plus-grid', featuredIndex: 0, gridCols: 2, gridRows: 2 };
    case 6:  return { type: 'symmetric', cols: 3, rows: 2 };
    case 7:  return { type: 'grid-with-remainder', mainCols: 3, mainRows: 2, remainder: 1 };
    case 8:  return { type: 'grid-with-remainder', mainCols: 3, mainRows: 2, remainder: 2 };
    case 9:  return { type: 'symmetric', cols: 3, rows: 3 };
    default: return { type: 'symmetric', cols: 3, rows: Math.ceil(count / 3) };
  }
};

// ─── Styles CSS injectés une seule fois ──────────────────────────────────────
const GRID_STYLES = `
  .tktk-grid-root {
    /* ✅ FIX 1 — width + height 100% au lieu de position:absolute inset:0
       Fonctionne que le parent soit flex, grid ou bloc.
       Le parent doit avoir une hauteur définie (via useVideoGridState). */
    width: 100%;
    height: 100%;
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
  participants     = [],
  localParticipant = null,
  activeSpeaker    = null,
  isFullscreen     = false,
  containerRef     = null,   // ✅ FIX 3 — prop optionnelle pour ResizeObserver
  renderParticipant,
}) => {
  injectStyles();

  // ── Dimensions réactives ──────────────────────────────────────────────────
  // ✅ FIX 3 — on observe le container réel si fourni, sinon fallback window
  const [dims, setDims] = useState(() => ({
    width:  typeof window !== 'undefined' ? window.innerWidth  : 1024,
    height: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));

  useEffect(() => {
    // Priorité au ResizeObserver sur le container
    if (containerRef?.current && typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry) {
          setDims({
            width:  entry.contentRect.width,
            height: entry.contentRect.height,
          });
        }
      });
      ro.observe(containerRef.current);
      return () => ro.disconnect();
    }

    // Fallback window
    const onResize = () => setDims({
      width:  window.innerWidth,
      height: window.innerHeight,
    });
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, [containerRef]);

  const isMobile = getIsMobile(dims.width);
  const isTablet = getIsTablet(dims.width);

  // ── Liste complète (local en premier) ────────────────────────────────────
  const allParticipants = useMemo(() => {
    const list = [];
    if (localParticipant) list.push(localParticipant);
    list.push(...participants);
    return list;
  }, [localParticipant, participants]);

  const count  = allParticipants.length;
  const layout = useMemo(
    () => computeTikTokLayout(count, isMobile, isTablet),
    [count, isMobile, isTablet]
  );

  // ── Render helper : UNE cellule ───────────────────────────────────────────
  // ✅ FIX 2 — renderCell est la seule fonction à appeler pour une cellule.
  //    Elle applique la classe tktk-speaking sur le wrapper, garantissant que
  //    la bordure verte s'affiche dans TOUS les cas de layout.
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

  // ── Rendu selon le layout ─────────────────────────────────────────────────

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
            gridTemplateRows:    `repeat(${rows}, 1fr)`,
          }}
        >
          {allParticipants.slice(0, cols * rows).map((p) => renderCell(p))}
        </div>
      </div>
    );
  }

  // --- Featured + stack (cas 3) ---
  // ✅ FIX 2 — la stack-col utilise maintenant renderCell() au lieu de
  //    renderParticipant() pour que tktk-speaking soit bien appliqué.
  if (layout.type === 'featured-plus-stack') {
    const featured    = allParticipants[0];
    const stackItems  = allParticipants.slice(1, 3);
    return (
      <div className="tktk-grid-root">
        <div className="tktk-featured-stack">
          <div className="tktk-featured-cell">
            {renderCell(featured, { width: '100%', height: '100%' })}
          </div>
          <div className="tktk-stack-col">
            {stackItems.map((p) =>
              renderCell(p, { flex: 1, minHeight: 0 }, p.id)
            )}
          </div>
        </div>
      </div>
    );
  }

  // --- Featured + grille 2×2 (cas 5) ---
  if (layout.type === 'featured-plus-grid') {
    const featured  = allParticipants[0];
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
    const mainCount      = mainCols * mainRows;
    const mainItems      = allParticipants.slice(0, mainCount);
    const remainderItems = allParticipants.slice(mainCount, mainCount + remainder);
    const cellWidthPercent = 100 / mainCols;

    return (
      <div className="tktk-grid-root">
        <div className="tktk-grid-remainder">
          <div
            className="tktk-main-grid"
            style={{
              gridTemplateColumns: `repeat(${mainCols}, 1fr)`,
              gridTemplateRows:    `repeat(${mainRows}, 1fr)`,
              flex: mainRows,
            }}
          >
            {mainItems.map((p) => renderCell(p))}
          </div>
          <div
            className="tktk-remainder-row"
            style={{ height: `calc(100% / ${mainRows + 1})` }}
          >
            {remainderItems.map((p) =>
              renderCell(
                p,
                {
                  width:    `${cellWidthPercent}%`,
                  height:   '100%',
                  position: 'relative',
                  overflow: 'hidden',
                  background: '#111',
                },
                p.id
              )
            )}
          </div>
        </div>
      </div>
    );
  }

  // --- Mobile stack ---
  if (layout.type === 'mobile-stack') {
    const { columns } = layout;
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

  return null;
};

export default TikTokVideoGrid;