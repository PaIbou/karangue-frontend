// communication/TikTokVideoGrid.js
// Grille vidéo style TikTok Live avec carrousel swipe
// Version COMPLÈTE et PRÊTE À L'EMPLOI

import React, { useMemo, useEffect, useState, useCallback, useRef } from 'react';

// Détection mobile
const getIsMobile = () => {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768;
};

const getIsTablet = () => {
  if (typeof window === 'undefined') return false;
  return window.innerWidth >= 768 && window.innerWidth < 1024;
};

// Styles CSS injectés une seule fois
const GRID_STYLES = `
  .tktk-root {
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

  .tktk-split-horizontal {
    display: flex;
    flex-direction: row;
    width: 100%;
    height: 100%;
    gap: 2px;
  }
  .tktk-split-horizontal .tktk-split-cell {
    flex: 1;
    min-width: 0;
    position: relative;
    overflow: hidden;
    background: #111;
  }

  .tktk-grid {
    display: grid;
    width: 100%;
    height: 100%;
    gap: 2px;
  }

  .tktk-stack {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    gap: 2px;
  }
  .tktk-stack .tktk-stack-cell {
    flex: 1;
    min-height: 0;
    position: relative;
    overflow: hidden;
    background: #111;
  }

  .tktk-carousel-container {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    touch-action: pan-y pinch-zoom;
  }
  .tktk-carousel-track {
    display: flex;
    height: 100%;
    transition: transform 0.3s cubic-bezier(0.2, 0.9, 0.4, 1.1);
    will-change: transform;
  }
  .tktk-carousel-slide {
    flex-shrink: 0;
    width: 100%;
    height: 100%;
    position: relative;
  }

  .tktk-cell {
    position: relative;
    overflow: hidden;
    background: #111;
    min-height: 0;
    min-width: 0;
  }

  .tktk-speaking {
    outline: 2px solid #22c55e;
    outline-offset: -2px;
    z-index: 2;
  }

  .tktk-page-indicators {
    position: absolute;
    bottom: 80px;
    left: 0;
    right: 0;
    display: flex;
    justify-content: center;
    gap: 8px;
    z-index: 20;
  }
  .tktk-page-dot {
    width: 6px;
    height: 6px;
    border-radius: 3px;
    background: rgba(255,255,255,0.5);
    transition: all 0.2s ease;
    cursor: pointer;
  }
  .tktk-page-dot.active {
    width: 20px;
    background: #3B82F6;
  }

  .tktk-live-badge {
    position: absolute;
    top: 12px;
    left: 12px;
    background: linear-gradient(135deg, #EF4444, #DC2626);
    color: white;
    padding: 4px 12px;
    border-radius: 20px;
    font-size: 12px;
    font-weight: bold;
    z-index: 20;
    display: flex;
    align-items: center;
    gap: 6px;
    animation: pulse-live 1.5s infinite;
  }
  @keyframes pulse-live {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.7; }
  }

  .tktk-counter {
    position: absolute;
    top: 12px;
    right: 12px;
    background: rgba(0,0,0,0.6);
    backdrop-filter: blur(8px);
    border-radius: 20px;
    padding: 4px 12px;
    font-size: 12px;
    color: white;
    z-index: 20;
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .tktk-creator-name {
    position: absolute;
    bottom: 100px;
    left: 16px;
    color: white;
    font-size: 14px;
    font-weight: 600;
    text-shadow: 0 1px 2px rgba(0,0,0,0.5);
    z-index: 20;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  @media (max-width: 768px) {
    .tktk-live-badge { top: 8px; left: 8px; font-size: 10px; padding: 3px 10px; }
    .tktk-counter { top: 8px; right: 8px; font-size: 10px; padding: 3px 10px; }
    .tktk-creator-name { bottom: 80px; font-size: 12px; }
    .tktk-page-indicators { bottom: 70px; }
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

const TikTokVideoGrid = ({
  participants = [],
  localParticipant = null,
  activeSpeaker = null,
  isFullscreen = false,
  renderParticipant,
  onParticipantClick = null,
  mobileLayout = null,
  showLiveBadge = true,
  showCounter = true,
  creatorName = null
}) => {
  injectStyles();

  const [isMobile, setIsMobile] = useState(getIsMobile);
  const [isTablet, setIsTablet] = useState(getIsTablet);
  const [currentIndex, setCurrentIndex] = useState(0);
  
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const isSwiping = useRef(false);

  useEffect(() => {
    const onResize = () => {
      setIsMobile(getIsMobile());
      setIsTablet(getIsTablet());
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Construction de la liste complète des participants (local en premier)
  const allParticipants = useMemo(() => {
    const list = [];
    if (localParticipant) list.push(localParticipant);
    list.push(...participants);
    return list;
  }, [localParticipant, participants]);

  const count = allParticipants.length;

  // Layout: utiliser mobileLayout si fourni, sinon fallback
  const effectiveLayout = useMemo(() => {
    if (mobileLayout && isMobile) return mobileLayout;
    
    // Fallback pour desktop/tablet
    if (count === 1) return { type: 'fullscreen' };
    if (count === 2 && !isMobile) return { type: 'split', direction: 'horizontal' };
    if (count <= 4) return { type: 'grid', columns: Math.min(2, count), rows: Math.ceil(count / 2) };
    return { type: 'carousel' };
  }, [mobileLayout, isMobile, count]);

  // Rendu d'une cellule vidéo
  const renderCell = useCallback(
    (participant, extraStyle = {}, key) => {
      if (!participant) return null;
      const isSpeaking = activeSpeaker === participant.id;

      return (
        <div
          key={key ?? participant.id}
          className={`tktk-cell${isSpeaking ? ' tktk-speaking' : ''}`}
          style={extraStyle}
          onClick={() => {
            if (onParticipantClick) {
              onParticipantClick(participant.id);
            }
          }}
        >
          {renderParticipant(participant, { width: '100%', height: '100%' })}
        </div>
      );
    },
    [activeSpeaker, renderParticipant, onParticipantClick]
  );

  // Gestion du swipe pour le carrousel
  const handleTouchStart = useCallback((e) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    isSwiping.current = true;
  }, []);

  const handleTouchMove = useCallback((e) => {
    if (!isSwiping.current) return;
    const deltaX = e.touches[0].clientX - touchStartX.current;
    const deltaY = e.touches[0].clientY - touchStartY.current;
    // Empêcher le scroll vertical si le swipe est horizontal
    if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 10) {
      e.preventDefault();
    }
  }, []);

  const handleTouchEnd = useCallback((e) => {
    if (!isSwiping.current) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(deltaX) > 50) {
      if (deltaX > 0 && currentIndex > 0) {
        setCurrentIndex(currentIndex - 1);
      } else if (deltaX < 0 && currentIndex < count - 1) {
        setCurrentIndex(currentIndex + 1);
      }
    }
    isSwiping.current = false;
  }, [currentIndex, count]);

  // Réinitialiser l'index quand le nombre de participants change
  useEffect(() => {
    setCurrentIndex(0);
  }, [count]);

  // État vide
  if (count === 0) {
    return (
      <div className="tktk-root" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ color: '#555', fontSize: 14 }}>En attente de participants…</span>
      </div>
    );
  }

  // ============================================================
  // MODE FULLSCREEN
  // ============================================================
  if (effectiveLayout.type === 'fullscreen') {
    return (
      <div className="tktk-root">
        <div className="tktk-single">
          {renderCell(allParticipants[0], { width: '100%', height: '100%' })}
        </div>
        
        {showLiveBadge && (
          <div className="tktk-live-badge">
            <span>🔴</span> LIVE
          </div>
        )}
        
        {showCounter && (
          <div className="tktk-counter">
            <i className="fas fa-users" style={{ fontSize: 10 }}></i>
            {count}
          </div>
        )}
        
        {creatorName && (
          <div className="tktk-creator-name">
            <i className="fas fa-user-circle"></i>
            {creatorName}
          </div>
        )}
      </div>
    );
  }

  // ============================================================
  // MODE SPLIT (50/50)
  // ============================================================
  if (effectiveLayout.type === 'split') {
    const participant1 = allParticipants[0];
    const participant2 = allParticipants[1];
    return (
      <div className="tktk-root">
        <div className="tktk-split-horizontal">
          <div className="tktk-split-cell">
            {renderCell(participant1, { width: '100%', height: '100%' })}
          </div>
          <div className="tktk-split-cell">
            {renderCell(participant2, { width: '100%', height: '100%' })}
          </div>
        </div>
        
        {showLiveBadge && (
          <div className="tktk-live-badge">
            <span>🔴</span> LIVE
          </div>
        )}
        
        {showCounter && (
          <div className="tktk-counter">
            <i className="fas fa-users"></i> {count}
          </div>
        )}
        
        {creatorName && (
          <div className="tktk-creator-name">
            <i className="fas fa-user-circle"></i>
            {creatorName}
          </div>
        )}
      </div>
    );
  }

  // ============================================================
  // MODE GRID
  // ============================================================
  if (effectiveLayout.type === 'grid') {
    const { columns = 2, rows = Math.ceil(count / 2), gap = 2 } = effectiveLayout;
    
    return (
      <div className="tktk-root">
        <div
          className="tktk-grid"
          style={{
            gridTemplateColumns: `repeat(${columns}, 1fr)`,
            gridTemplateRows: `repeat(${rows}, 1fr)`,
            gap: `${gap}px`
          }}
        >
          {allParticipants.slice(0, columns * rows).map((p) => renderCell(p))}
        </div>
        
        {showLiveBadge && (
          <div className="tktk-live-badge">
            <span>🔴</span> LIVE
          </div>
        )}
        
        {showCounter && (
          <div className="tktk-counter">
            <i className="fas fa-users"></i> {count}
          </div>
        )}
        
        {creatorName && (
          <div className="tktk-creator-name">
            <i className="fas fa-user-circle"></i>
            {creatorName}
          </div>
        )}
      </div>
    );
  }

  // ============================================================
  // MODE STACK (vertical)
  // ============================================================
  if (effectiveLayout.type === 'stack') {
    return (
      <div className="tktk-root">
        <div className="tktk-stack">
          {allParticipants.map((p, idx) => (
            <div key={p.id} className="tktk-stack-cell">
              {renderCell(p, { width: '100%', height: '100%' })}
            </div>
          ))}
        </div>
        
        {showLiveBadge && (
          <div className="tktk-live-badge">
            <span>🔴</span> LIVE
          </div>
        )}
        
        {showCounter && (
          <div className="tktk-counter">
            <i className="fas fa-users"></i> {count}
          </div>
        )}
        
        {creatorName && (
          <div className="tktk-creator-name">
            <i className="fas fa-user-circle"></i>
            {creatorName}
          </div>
        )}
      </div>
    );
  }

  // ============================================================
  // MODE CARROUSEL (swipe horizontal) - Style TikTok Live
  // ============================================================
  if (effectiveLayout.type === 'carousel') {
    return (
      <div className="tktk-root">
        <div
          className="tktk-carousel-container"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <div
            className="tktk-carousel-track"
            style={{
              transform: `translateX(-${currentIndex * 100}%)`,
              width: `${count * 100}%`
            }}
          >
            {allParticipants.map((p, idx) => (
              <div key={p.id} className="tktk-carousel-slide">
                {renderCell(p, { width: '100%', height: '100%' })}
              </div>
            ))}
          </div>
        </div>

        {showLiveBadge && (
          <div className="tktk-live-badge">
            <span>🔴</span> LIVE
          </div>
        )}

        {showCounter && (
          <div className="tktk-counter">
            <i className="fas fa-users"></i> {currentIndex + 1}/{count}
          </div>
        )}

        {effectiveLayout.showPageIndicators && count > 1 && (
          <div className="tktk-page-indicators">
            {allParticipants.map((_, idx) => (
              <div
                key={idx}
                className={`tktk-page-dot ${idx === currentIndex ? 'active' : ''}`}
                onClick={() => setCurrentIndex(idx)}
              />
            ))}
          </div>
        )}

        {creatorName && (
          <div className="tktk-creator-name">
            <i className="fas fa-user-circle"></i>
            {creatorName}
          </div>
        )}
      </div>
    );
  }

  // Fallback
  return null;
};

export default TikTokVideoGrid;