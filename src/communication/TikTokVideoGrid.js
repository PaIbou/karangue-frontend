// communication/TikTokVideoGrid.js
//
// ─── CORRECTIONS V2 ──────────────────────────────────────────────────────────
//
//  ✅ FIX 1 : Tous les console.log sont centralisés derrière la prop `debug`
//             → plus de pollution en production, interrupteur global propre.
//
//  ✅ FIX 2 : Le container racine .tktk-grid-root a maintenant min-height:0
//             ET height:100% pour ne pas s'effondrer quand son parent
//             est flex:1 sans hauteur explicite.
//
//  ✅ FIX 3 : La détection isMobile s'appuie sur le ResizeObserver du
//             containerRef (plus fiable que window.innerWidth seul).
//
// ─────────────────────────────────────────────────────────────────────────────

import React, { useMemo, useEffect, useState, useCallback, useRef } from 'react';

// ─── Détection mobile (SSR-safe) ─────────────────────────────────────────────
const getIsMobile = () =>
  typeof window !== 'undefined' && window.innerWidth < 768;

const getIsTablet = () =>
  typeof window !== 'undefined' &&
  window.innerWidth >= 768 &&
  window.innerWidth < 1024;

// ─── Calcul du layout TikTok ──────────────────────────────────────────────────
const computeTikTokLayout = (count, isMobile, isTablet, onLayoutCalculated = null) => {
  let result;

  if (count <= 0) {
    result = { type: 'empty' };
  } else if (isMobile) {
    if (count === 1) {
      result = { type: 'single' };
    } else if (count === 2) {
      // ✅ 2 participants en mobile → 2 colonnes côte à côte
      result = { type: 'symmetric', cols: 2, rows: 1 };
    } else if (count <= 4) {
      result = { type: 'mobile-stack', columns: 1 };
    } else {
      result = { type: 'mobile-stack', columns: 2 };
    }
  } else if (isTablet) {
    if (count === 1) result = { type: 'single' };
    else if (count === 2) result = { type: 'symmetric', cols: 2, rows: 1 };
    else if (count <= 4) result = { type: 'symmetric', cols: 2, rows: 2 };
    else result = { type: 'symmetric', cols: 2, rows: Math.ceil(count / 2) };
  } else {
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

  if (onLayoutCalculated) {
    onLayoutCalculated({ ...result, count, isMobile, isTablet });
  }

  return result;
};

// ─── Styles CSS ──────────────────────────────────────────────────────────────
const GRID_STYLES = `
  .tktk-grid-root {
    position: absolute;
    inset: 0;
    /* ✅ FIX : s'assurer que le root remplit bien son parent */
    width: 100%;
    height: 100%;
    min-height: 0;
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
  .tktk-featured-stack .tktk-stack-col     { flex: 1; min-width: 0; height: 100%; display: flex; flex-direction: column; gap: 2px; }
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

// ─── Composant principal ──────────────────────────────────────────────────────
const TikTokVideoGrid = ({
  participants = [],
  localParticipant = null,
  activeSpeaker = null,
  isFullscreen = false,
  renderParticipant,
  onLayoutCalculated = null,
  debug = false,           // ✅ NOUVEAU : interrupteur logs centralisé
}) => {
  injectStyles();

  // Logger interne conditionnel
  const log = useCallback((...args) => {
    if (debug) console.log('[TikTokGrid]', ...args);
  }, [debug]);

  const [isMobile, setIsMobile] = useState(getIsMobile);
  const [isTablet, setIsTablet] = useState(getIsTablet);
  const containerRef = useRef(null);

  useEffect(() => {
    log('Composant monté - isMobile:', isMobile);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onResize = () => {
      const newIsMobile = getIsMobile();
      log('Resize - isMobile:', newIsMobile, '- width:', window.innerWidth);
      setIsMobile(newIsMobile);
      setIsTablet(getIsTablet());
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, [log]);

  // ✅ ResizeObserver sur le container pour détecter mobile plus précisément
  useEffect(() => {
    if (!containerRef.current || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(entries => {
      const w = entries[0]?.contentRect?.width;
      if (w !== undefined) {
        log('Container size:', w, 'x', entries[0].contentRect.height);
        setIsMobile(w < 768);
        setIsTablet(w >= 768 && w < 1024);
      }
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [log]);

  const allParticipants = useMemo(() => {
    const list = [];
    if (localParticipant) list.push(localParticipant);
    list.push(...participants);
    log('Participants count:', list.length);
    return list;
  }, [localParticipant, participants, log]);

  const count = allParticipants.length;

  const layout = useMemo(
    () => computeTikTokLayout(count, isMobile, isTablet, onLayoutCalculated),
    [count, isMobile, isTablet, onLayoutCalculated]
  );

  useEffect(() => {
    log('Layout final:', layout);
  }, [layout, log]);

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

  if (layout.type === 'single') {
    return (
      <div ref={containerRef} className="tktk-grid-root">
        <div className="tktk-single">
          {renderCell(allParticipants[0], { width: '100%', height: '100%' })}
        </div>
      </div>
    );
  }

  if (layout.type === 'symmetric') {
    const { cols, rows } = layout;
    log('Rendering symmetric grid:', cols, 'x', rows);
    return (
      <div ref={containerRef} className="tktk-grid-root">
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

  if (layout.type === 'featured-plus-stack') {
    const featured    = allParticipants[0];
    const stackItems  = allParticipants.slice(1, 3);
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

  if (layout.type === 'featured-plus-grid') {
    const featured  = allParticipants[0];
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

  if (layout.type === 'grid-with-remainder') {
    const { mainCols, mainRows, remainder } = layout;
    const mainCount        = mainCols * mainRows;
    const mainItems        = allParticipants.slice(0, mainCount);
    const remainderItems   = allParticipants.slice(mainCount, mainCount + remainder);
    const cellWidthPercent = 100 / mainCols;
    const remainderHeightFraction = 1 / (mainRows + 1);

    return (
      <div ref={containerRef} className="tktk-grid-root">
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