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
//
// Ce hook ne gère PAS : WebRTC, socket, media — il ne fait que transformer.
// ─────────────────────────────────────────────────────────────────────────────

import { useMemo, useState, useEffect, useRef, useCallback } from 'react';

// ─── Seuils breakpoints ───────────────────────────────────────────────────────
const MOBILE_BP = 768;
const TABLET_BP = 1024;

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
}) => {

  // ── Responsive state via ResizeObserver ──────────────────────────────────
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1024,
    height: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));

  useEffect(() => {
    // Si un containerRef est fourni, on observe le container
    // Sinon on observe window (fallback)
    if (containerRef?.current && typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(entries => {
        const entry = entries[0];
        if (entry) {
          setViewport({
            width: entry.contentRect.width,
            height: entry.contentRect.height,
          });
        }
      });
      ro.observe(containerRef.current);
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

  // ── Style du container vidéo ─────────────────────────────────────────────
  // Résout le bug mobile : flex:1 sans hauteur parente = 0px
  const videoContainerStyle = useMemo(() => ({
    flex: 1,
    minHeight: 0,
    position: 'relative',
    overflow: 'hidden',
    background: '#000',
    // Sur mobile : hauteur calculée = viewport - header (~80px) - controls (~100px)
    height: isMobile
      ? `calc(${viewport.height}px - 180px)`
      : '100%',
  }), [isMobile, viewport.height]);

  // ── Style du wrapper principal (flex column) ─────────────────────────────
  const roomWrapperStyle = useMemo(() => ({
    flex: 1,
    minHeight: 0,
    display: 'flex',
    overflow: 'hidden',
    background: '#1E293B',
    position: 'relative',
    flexDirection: isMobile ? 'column' : 'row',
  }), [isMobile]);

  // ── Style du chat panel ───────────────────────────────────────────────────
  const chatPanelStyle = useCallback((isChatOpen) => ({
    background: 'rgba(15, 23, 42, 0.95)',
    borderLeft: !isMobile ? '1px solid rgba(255,255,255,0.1)' : 'none',
    borderTop: isMobile ? '1px solid rgba(255,255,255,0.1)' : 'none',
    display: 'flex',
    flexDirection: 'column',
    backdropFilter: 'blur(10px)',
    transition: 'all 0.3s ease',
    width: isChatOpen
      ? (isMobile ? '100%' : isTablet ? '320px' : '380px')
      : '0',
    height: isMobile && isChatOpen ? '40vh' : 'auto',
    opacity: isChatOpen ? 1 : 0,
    position: isMobile && isChatOpen ? 'absolute' : 'relative',
    bottom: isMobile && isChatOpen ? '80px' : 'auto',
    zIndex: 1000,
  }), [isMobile, isTablet]);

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

    // Styles pré-calculés (remplacent les window.innerWidth inline)
    videoContainerStyle,
    roomWrapperStyle,
    chatPanelStyle,
  };
};

export default useVideoGridState;