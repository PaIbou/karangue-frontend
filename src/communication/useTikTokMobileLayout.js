// communication/useTikTokMobileLayout.js
// Hook de gestion du layout mobile style TikTok Live
// Version COMPLÈTE et PRÊTE À L'EMPLOI

import { useMemo, useEffect, useState, useCallback, useRef } from 'react';

const useTikTokMobileLayout = ({
  participantCount = 0,
  isScreenSharing = false,
  presenterId = null,
  activeSpeaker = null,
  isFullscreen = false,
  isChatOpen = false,
  containerRef = null
}) => {
  // État pour l'orientation et la taille de l'écran
  const [orientation, setOrientation] = useState(() => {
    if (typeof window === 'undefined') return 'portrait';
    return window.innerHeight > window.innerWidth ? 'portrait' : 'landscape';
  });
  
  const [viewportSize, setViewportSize] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 375,
    height: typeof window !== 'undefined' ? window.innerHeight : 667
  }));

  // Écouter les changements d'orientation et de redimensionnement
  useEffect(() => {
    const handleResize = () => {
      setViewportSize({
        width: window.innerWidth,
        height: window.innerHeight
      });
      setOrientation(
        window.innerHeight > window.innerWidth ? 'portrait' : 'landscape'
      );
    };
    
    const handleOrientationChange = () => {
      // Petit délai pour que l'orientation soit complètement changée
      setTimeout(handleResize, 50);
    };
    
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleOrientationChange);
    
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleOrientationChange);
    };
  }, []);

  // Observer la taille du container si fourni
  useEffect(() => {
    if (!containerRef?.current || typeof ResizeObserver === 'undefined') {
      return;
    }
    
    const resizeObserver = new ResizeObserver(entries => {
      const entry = entries[0];
      if (entry) {
        setViewportSize({
          width: entry.contentRect.width,
          height: entry.contentRect.height
        });
      }
    });
    
    resizeObserver.observe(containerRef.current);
    return () => resizeObserver.disconnect();
  }, [containerRef]);

  // Déterminer le mode d'affichage mobile TikTok-like
  const mobileLayout = useMemo(() => {
    const count = participantCount;
    
    // Mode plein écran si un seul participant ou partage d'écran
    if (count === 1 || isScreenSharing) {
      return {
        type: 'fullscreen',
        videoStyle: {
          width: '100%',
          height: '100%',
          objectFit: 'cover'
        },
        controlsOverlay: true,
        showChatButton: true,
        showLiveBadge: true,
        showParticipantCount: true
      };
    }
    
    // Mode split 50/50 en paysage avec 2 participants
    if (orientation === 'landscape' && count === 2) {
      return {
        type: 'split',
        direction: 'horizontal',
        videoStyle: {
          width: '50%',
          height: '100%',
          objectFit: 'cover'
        },
        controlsOverlay: true,
        showChatButton: true,
        showLiveBadge: true,
        showParticipantCount: true
      };
    }
    
    // Mode grille pour 2-4 participants
    if (count >= 2 && count <= 4 && !isScreenSharing) {
      const cols = count === 2 ? 2 : 2;
      const rows = Math.ceil(count / cols);
      return {
        type: 'grid',
        columns: cols,
        rows: rows,
        gap: 2,
        videoStyle: {
          width: '100%',
          height: '100%',
          objectFit: 'cover'
        },
        controlsOverlay: false,
        showChatButton: true,
        showLiveBadge: true,
        showParticipantCount: true
      };
    }
    
    // Mode carrousel pour plus de 4 participants
    if (count > 4) {
      return {
        type: 'carousel',
        visibleCount: 1,
        videoStyle: {
          width: '100%',
          height: '100%',
          objectFit: 'cover'
        },
        controlsOverlay: true,
        showChatButton: true,
        showLiveBadge: true,
        showParticipantCount: true,
        showPageIndicators: true,
        enableSwipe: true
      };
    }
    
    // Fallback: stack vertical
    return {
      type: 'stack',
      videoStyle: {
        width: '100%',
        height: `${100 / count}%`,
        objectFit: 'cover'
      },
      controlsOverlay: false,
      showChatButton: true,
      showLiveBadge: true,
      showParticipantCount: true
    };
  }, [participantCount, isScreenSharing, orientation]);
  
  // Styles dynamiques pour le container principal
  const containerStyle = useMemo(() => {
    const headerOffset = 80;
    const controlsOffset = isFullscreen ? 0 : 100;
    
    return {
      position: 'relative',
      width: '100%',
      height: isFullscreen 
        ? `${viewportSize.height}px` 
        : `calc(${viewportSize.height}px - ${headerOffset + controlsOffset}px)`,
      minHeight: isFullscreen ? '100vh' : 'auto',
      backgroundColor: '#000000',
      overflow: 'hidden'
    };
  }, [isFullscreen, viewportSize.height]);
  
  // Style pour le carrousel
  const carouselStyle = useMemo(() => ({
    position: 'relative',
    width: '100%',
    height: '100%',
    touchAction: 'pan-y pinch-zoom',
    overflow: 'hidden'
  }), []);
  
  // Style pour le bouton flottant du chat
  const floatingChatButtonStyle = useMemo(() => ({
    position: 'fixed',
    bottom: 80,
    right: 16,
    width: 52,
    height: 52,
    borderRadius: 26,
    background: 'linear-gradient(135deg, #3B82F6, #1D4ED8)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
    cursor: 'pointer',
    zIndex: 1000,
    border: 'none',
    color: 'white',
    transition: 'transform 0.2s ease, opacity 0.2s ease'
  }), []);
  
  // Style pour le panel chat slide-up
  const chatPanelStyle = useCallback((isOpen) => {
    const panelHeight = typeof window !== 'undefined' ? window.innerHeight * 0.6 : 500;
    return {
      position: 'fixed',
      bottom: isOpen ? 0 : -panelHeight,
      left: 0,
      right: 0,
      height: `${panelHeight}px`,
      background: 'rgba(15, 23, 42, 0.98)',
      backdropFilter: 'blur(20px)',
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      transition: 'bottom 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
      zIndex: 2000,
      display: 'flex',
      flexDirection: 'column',
      boxShadow: '0 -4px 20px rgba(0,0,0,0.3)',
      pointerEvents: isOpen ? 'auto' : 'none'
    };
  }, []);
  
  return {
    mobileLayout,
    containerStyle,
    carouselStyle,
    floatingChatButtonStyle,
    chatPanelStyle,
    orientation,
    isPortrait: orientation === 'portrait',
    isLandscape: orientation === 'landscape',
    viewportSize
  };
};

export default useTikTokMobileLayout;