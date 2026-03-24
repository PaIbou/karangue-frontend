// communication/useVideoGridState.js
// Version avec logs de debug pour mobile

import { useMemo, useState, useEffect, useRef, useCallback } from 'react';

const MOBILE_BP = 768;
const TABLET_BP = 1024;

const useVideoGridState = ({
  peers,
  participantsInfo,
  localStream,
  localVideoRef,
  activeSpeaker,
  isVideoEnabled,
  isAudioEnabled,
  isScreenSharing,
  isRaiseHand,
  user,
  containerRef = null,
  debugLog = null // Fonction de log pour debug
}) => {
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1024,
    height: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));

  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });

  // Fonction de log sécurisée
  const log = useCallback((message, type = 'info', data = null) => {
    if (debugLog && typeof debugLog === 'function') {
      try {
        debugLog(message, type, data);
      } catch (e) {
        console.warn('Erreur lors du log:', e);
      }
    }
    // Toujours logguer dans la console en développement
    if (process.env.NODE_ENV !== 'production') {
      const consoleMethod = type === 'error' ? console.error :
                            type === 'warning' ? console.warn :
                            type === 'success' ? console.log :
                            console.log;
      consoleMethod(`[VideoGrid] ${message}`, data || '');
    }
  }, [debugLog]);

  // Observer le container ou window
  useEffect(() => {
    log('useVideoGridState initialisé', 'info', {
      containerExists: !!containerRef?.current,
      hasResizeObserver: typeof ResizeObserver !== 'undefined',
      initialViewport: viewport
    });

    // Si un container ref est fourni et existe
    if (containerRef?.current && typeof ResizeObserver !== 'undefined') {
      const currentContainer = containerRef.current;
      const initialSize = {
        width: currentContainer.offsetWidth,
        height: currentContainer.offsetHeight
      };
      setContainerSize(initialSize);
      
      log('Container observé', 'success', {
        initialWidth: initialSize.width,
        initialHeight: initialSize.height,
        element: currentContainer.tagName,
        className: currentContainer.className
      });
      
      const ro = new ResizeObserver(entries => {
        const entry = entries[0];
        if (entry) {
          const newSize = {
            width: Math.round(entry.contentRect.width),
            height: Math.round(entry.contentRect.height),
          };
          setContainerSize(newSize);
          log('Container redimensionné', 'info', newSize);
        }
      });
      
      ro.observe(currentContainer);
      return () => {
        log('Arrêt de l\'observation du container', 'info');
        ro.disconnect();
      };
    }
    
    // Fallback window resize
    log('Utilisation du fallback window resize (pas de container ou ResizeObserver)', 'warning');
    
    const onResize = () => {
      const newSize = {
        width: window.innerWidth,
        height: window.innerHeight,
      };
      setViewport(newSize);
      log('Fenêtre redimensionnée', 'info', newSize);
    };
    
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, [containerRef, log, viewport]);

  // Mettre à jour viewport quand containerSize change (si on utilise container)
  useEffect(() => {
    if (containerSize.width > 0) {
      setViewport(prev => ({
        width: containerSize.width,
        height: prev.height
      }));
    }
  }, [containerSize]);

  const isMobile = viewport.width < MOBILE_BP;
  const isTablet = viewport.width >= MOBILE_BP && viewport.width < TABLET_BP;
  const isDesktop = viewport.width >= TABLET_BP;

  // Log des breakpoints
  useEffect(() => {
    log(`Breakpoint détecté`, 'success', {
      type: isMobile ? 'MOBILE' : isTablet ? 'TABLET' : 'DESKTOP',
      width: viewport.width,
      height: viewport.height,
      thresholds: {
        mobile: `< ${MOBILE_BP}px`,
        tablet: `${MOBILE_BP}-${TABLET_BP}px`,
        desktop: `≥ ${TABLET_BP}px`
      }
    });
  }, [isMobile, isTablet, isDesktop, viewport.width, viewport.height, log]);

  const localName = useMemo(() => {
    const name = participantsInfo['local']?.userName ||
      `${user?.firstname || ''} ${user?.lastname || ''}`.trim() ||
      'Vous';
    log(`Participant local: "${name}"`, 'info');
    return name;
  }, [participantsInfo, user, log]);

  const localParticipant = useMemo(() => ({
    id: 'local',
    stream: localStream,
    name: localName,
    isLocal: true,
    videoRef: localVideoRef,
    isVideoEnabled,
    isAudioEnabled,
    isScreenSharing,
    connectionQuality: participantsInfo['local']?.connectionQuality || 'good',
    isSpeaking: activeSpeaker === 'local',
    isHandRaised: isRaiseHand,
  }), [
    localStream,
    localName,
    localVideoRef,
    isVideoEnabled,
    isAudioEnabled,
    isScreenSharing,
    participantsInfo,
    activeSpeaker,
    isRaiseHand,
  ]);

  const participants = useMemo(() => {
    const list = Object.entries(peers).map(([peerId, peer]) => {
      const info = participantsInfo[peerId] || {};
      return {
        id: peerId,
        stream: peer.stream || null,
        name: info.userName || `Participant ${peerId.substring(0, 6)}`,
        isLocal: false,
        isVideoEnabled: info.isVideoEnabled ?? true,
        isAudioEnabled: info.isAudioEnabled ?? true,
        isScreenSharing: info.isScreenSharing ?? false,
        connectionQuality: info.connectionQuality || 'good',
        isSpeaking: activeSpeaker === peerId,
        isHandRaised: info.isHandRaised ?? false,
        role: info.role || 'participant',
      };
    });
    
    log(`Participants distants: ${list.length}`, 'info', { 
      count: list.length,
      names: list.map(p => p.name),
      ids: list.map(p => p.id)
    });
    
    return list;
  }, [peers, participantsInfo, activeSpeaker, log]);

  const totalCount = participants.length + 1;
  
  // Log de la structure
  useEffect(() => {
    log(`Statistiques vidéo`, 'info', {
      totalParticipants: totalCount,
      remoteParticipants: participants.length,
      hasLocalStream: !!localStream,
      activeSpeaker: activeSpeaker || 'aucun',
      isScreenSharing,
      isVideoEnabled,
      isAudioEnabled
    });
  }, [totalCount, participants.length, localStream, activeSpeaker, isScreenSharing, isVideoEnabled, isAudioEnabled, log]);

  // Calcul de la hauteur du container vidéo
  const videoContainerStyle = useMemo(() => {
    let height = '100%';
    let debugInfo = {};
    
    if (isMobile) {
      // Calculer la hauteur disponible
      const headerHeight = 80;  // Hauteur approximative du header
      const controlsHeight = 100; // Hauteur approximative des contrôles
      const chatHeight = 0; // Le chat est géré séparément
      
      const availableHeight = viewport.height - headerHeight - controlsHeight - chatHeight;
      height = `${Math.max(availableHeight, 200)}px`;
      
      debugInfo = {
        viewportHeight: viewport.height,
        headerHeight,
        controlsHeight,
        chatHeight,
        availableHeight,
        finalHeight: height,
        isMobile: true
      };
      
      log(`Hauteur vidéo calculée (mobile)`, 'info', debugInfo);
    } else {
      log(`Hauteur vidéo (desktop): 100%`, 'info');
    }
    
    return {
      flex: 1,
      minHeight: 0,
      position: 'relative',
      overflow: 'hidden',
      background: '#000',
      height: height,
      width: '100%'
    };
  }, [isMobile, viewport.height, log]);

  const roomWrapperStyle = useMemo(() => {
    const style = {
      flex: 1,
      minHeight: 0,
      display: 'flex',
      overflow: 'hidden',
      background: '#1E293B',
      position: 'relative',
      flexDirection: isMobile ? 'column' : 'row',
    };
    
    log(`Room wrapper style: flexDirection=${style.flexDirection}`, 'info', {
      isMobile,
      flexDirection: style.flexDirection
    });
    
    return style;
  }, [isMobile, log]);

  const chatPanelStyle = useCallback((isChatOpen) => {
    let width = '0';
    let height = 'auto';
    let position = 'relative';
    let bottom = 'auto';
    
    if (isChatOpen) {
      if (isMobile) {
        width = '100%';
        height = '40vh';
        position = 'absolute';
        bottom = '80px';
      } else if (isTablet) {
        width = '320px';
      } else {
        width = '380px';
      }
    }
    
    const style = {
      background: 'rgba(15, 23, 42, 0.95)',
      borderLeft: !isMobile ? '1px solid rgba(255,255,255,0.1)' : 'none',
      borderTop: isMobile ? '1px solid rgba(255,255,255,0.1)' : 'none',
      display: 'flex',
      flexDirection: 'column',
      backdropFilter: 'blur(10px)',
      transition: 'all 0.3s ease',
      width,
      height,
      opacity: isChatOpen ? 1 : 0,
      position,
      bottom,
      zIndex: 1000,
    };
    
    log(`Chat panel style: ${isChatOpen ? 'ouvert' : 'fermé'}`, 'info', {
      isMobile,
      isTablet,
      width,
      height,
      position,
      bottom
    });
    
    return style;
  }, [isMobile, isTablet, log]);

  // Retourner également les logs pour usage externe
  return {
    participants,
    localParticipant,
    totalCount,
    isMobile,
    isTablet,
    isDesktop,
    viewportWidth: viewport.width,
    viewportHeight: viewport.height,
    videoContainerStyle,
    roomWrapperStyle,
    chatPanelStyle,
    // Utilitaires de debug
    log,
    // Données brutes pour debug
    debugInfo: {
      viewport,
      containerSize,
      isMobile,
      isTablet,
      totalCount
    }
  };
};

export default useVideoGridState;