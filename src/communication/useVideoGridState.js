// communication/useVideoGridState.js
//
// ─── HOOK DE CENTRALISATION DES DONNÉES POUR TikTokVideoGrid ────────────────
//
// Responsabilités :
//   1. Transformer peers + participantsInfo + localStream en tableaux
//      que TikTokVideoGrid attend (participants[] + localParticipant)
//   2. Exposer isMobile / isTablet via ResizeObserver (réactif au resize)
//   3. Exposer containerStyle pour que videoContainerRef ait toujours
//      une hauteur définie sur mobile (le bug racine qu'on a corrigé)
//   4. ✅ NOUVEAU : Prendre en compte l'ouverture/fermeture du chat
//   5. ✅ NOUVEAU : Fournir des styles dynamiques pour le wrapper et le chat
//
// Ce hook ne gère PAS : WebRTC, socket, media — il ne fait que transformer.
// ─────────────────────────────────────────────────────────────────────────────

import { useMemo, useState, useEffect, useRef, useCallback } from 'react';

// ─── Seuils breakpoints ───────────────────────────────────────────────────────
const MOBILE_BP = 768;
const TABLET_BP = 1024;

// ─── Dimensions fixes pour les calculs de hauteur ─────────────────────────────
const HEADER_HEIGHT = 80;      // Hauteur approximative de l'en-tête
const CONTROLS_HEIGHT = 90;    // Hauteur approximative des contrôles
const MOBILE_EXTRA_OFFSET = 20; // Marge supplémentaire sur mobile

// ─── Hook principal ───────────────────────────────────────────────────────────
const useVideoGridState = ({
  // Données brutes de CommunicationRoom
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
  // Optionnel : ref du container pour ResizeObserver précis
  containerRef = null,
  // ✅ NOUVEAU : état du chat pour adapter les dimensions
  isChatOpen = false,
}) => {

  // ── Responsive state via ResizeObserver ──────────────────────────────────
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1024,
    height: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));

  // Référence pour le container observé
  const observedElementRef = useRef(null);

  useEffect(() => {
    // Si un containerRef est fourni, on observe le container
    // Sinon on observe window (fallback)
    const elementToObserve = containerRef?.current || null;
    
    if (elementToObserve && typeof ResizeObserver !== 'undefined') {
      observedElementRef.current = elementToObserve;
      const ro = new ResizeObserver(entries => {
        const entry = entries[0];
        if (entry) {
          setViewport({
            width: entry.contentRect.width,
            height: entry.contentRect.height,
          });
        }
      });
      ro.observe(elementToObserve);
      return () => ro.disconnect();
    }

    // Fallback window resize
    const onResize = () => {
      setViewport({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, [containerRef]);

  // Calcul des flags responsive
  const isMobile = viewport.width < MOBILE_BP;
  const isTablet = viewport.width >= MOBILE_BP && viewport.width < TABLET_BP;
  const isDesktop = viewport.width >= TABLET_BP;

  // ── Nom local calculé une seule fois ─────────────────────────────────────
  const localName = useMemo(() => {
    return (
      participantsInfo['local']?.userName ||
      `${user?.firstname || ''} ${user?.lastname || ''}`.trim() ||
      'Vous'
    );
  }, [participantsInfo, user]);

  // ── Participant local ─────────────────────────────────────────────────────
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

  // ── Participants distants ─────────────────────────────────────────────────
  const participants = useMemo(() => {
    return Object.entries(peers).map(([peerId, peer]) => {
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
  }, [peers, participantsInfo, activeSpeaker]);

  // ── Nombre total de participants (local inclus) ───────────────────────────
  const totalCount = participants.length + 1; // +1 pour le local

  // ── ✅ STYLE DU CONTAINER VIDÉO (CORRIGÉ) ─────────────────────────────────
  // Résout le bug mobile : hauteur calculée dynamiquement
  const videoContainerStyle = useMemo(() => {
    if (typeof window === 'undefined') {
      return { flex: 1, minHeight: 0, position: 'relative', overflow: 'hidden', background: '#000' };
    }

    // Calcul de la largeur disponible
    let availableWidth = viewport.width;
    
    // Sur desktop, si le chat est ouvert, on réduit la largeur
    if (!isMobile && isChatOpen) {
      const chatWidth = isTablet ? 320 : 380;
      availableWidth = Math.max(viewport.width - chatWidth, 320);
    }

    // Calcul de la hauteur disponible
    let availableHeight;
    
    if (isMobile) {
      // Sur mobile : viewport - header - controls - marge
      availableHeight = viewport.height - HEADER_HEIGHT - CONTROLS_HEIGHT - MOBILE_EXTRA_OFFSET;
      // S'assurer que la hauteur n'est pas négative
      availableHeight = Math.max(availableHeight, 200);
    } else {
      // Sur desktop : 100% du parent
      availableHeight = '100%';
    }

    return {
      flex: 1,
      minHeight: 0,
      position: 'relative',
      overflow: 'hidden',
      background: '#000',
      width: isMobile ? '100%' : `${availableWidth}px`,
      height: isMobile ? `${availableHeight}px` : '100%',
      // ✅ Transition douce quand le chat s'ouvre/ferme
      transition: 'width 0.3s cubic-bezier(0.4, 0, 0.2, 1), height 0.3s ease',
    };
  }, [isMobile, isTablet, viewport, isChatOpen]);

  // ── ✅ STYLE DU WRAPPER PRINCIPAL (flex row/column) ───────────────────────
  const roomWrapperStyle = useMemo(() => ({
    flex: 1,
    minHeight: 0,
    display: 'flex',
    overflow: 'hidden',
    background: '#1E293B',
    position: 'relative',
    flexDirection: isMobile ? 'column' : 'row',
    transition: 'flex-direction 0.3s ease',
  }), [isMobile]);

  // ── ✅ STYLE DU PANEL CHAT (avec calcul de hauteur sur mobile) ────────────
  const chatPanelStyle = useCallback((isOpen) => {
    if (!isOpen) {
      return {
        width: 0,
        opacity: 0,
        overflow: 'hidden',
        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
      };
    }

    // Base style
    const baseStyle = {
      background: 'rgba(15, 23, 42, 0.95)',
      backdropFilter: 'blur(10px)',
      display: 'flex',
      flexDirection: 'column',
      transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
      borderLeft: !isMobile ? '1px solid rgba(255,255,255,0.1)' : 'none',
      borderTop: isMobile ? '1px solid rgba(255,255,255,0.1)' : 'none',
      zIndex: 1000,
    };

    if (isMobile) {
      // Sur mobile : le chat occupe toute la largeur et une hauteur fixe
      return {
        ...baseStyle,
        width: '100%',
        height: '40vh',
        position: 'absolute',
        bottom: '80px',
        left: 0,
        right: 0,
        opacity: 1,
      };
    } else {
      // Sur desktop : largeur fixe, position relative
      const width = isTablet ? 320 : 380;
      return {
        ...baseStyle,
        width: `${width}px`,
        height: 'auto',
        position: 'relative',
        opacity: 1,
        flexShrink: 0,
      };
    }
  }, [isMobile, isTablet]);

  // ── ✅ STYLE POUR LE CONTAINER DE LA GRILLE (fallback) ────────────────────
  const gridContainerStyle = useMemo(() => ({
    width: '100%',
    height: '100%',
    position: 'relative',
    overflow: 'hidden',
  }), []);

  // ── ✅ HAUTEUR DISPONIBLE POUR TikTokVideoGrid (en pixels) ────────────────
  const availableHeightPx = useMemo(() => {
    if (typeof window === 'undefined') return 400;
    
    if (isMobile) {
      return viewport.height - HEADER_HEIGHT - CONTROLS_HEIGHT - MOBILE_EXTRA_OFFSET;
    }
    return viewport.height;
  }, [isMobile, viewport]);

  return {
    // Données transformées pour TikTokVideoGrid
    participants,
    localParticipant,
    totalCount,

    // Responsive flags
    isMobile,
    isTablet,
    isDesktop,
    viewportWidth: viewport.width,
    viewportHeight: viewport.height,
    availableHeightPx,

    // Styles pré-calculés (remplacent les window.innerWidth inline)
    videoContainerStyle,
    roomWrapperStyle,
    chatPanelStyle,
    gridContainerStyle,
  };
};

export default useVideoGridState;