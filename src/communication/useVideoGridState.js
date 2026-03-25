// communication/useVideoGridState.js
//
// ─── CORRECTIONS V2 ──────────────────────────────────────────────────────────
//
//  ✅ FIX 1 : videoContainerStyle utilise height:'100%' + min-height:0
//             au lieu du calc(viewport.height - 180px) fragile.
//             Le vrai fix racine est 100dvh sur le wrapper (roomWrapperStyle).
//
//  ✅ FIX 2 : roomWrapperStyle utilise height:'100dvh' en mobile
//             (iOS Safari : 100vh ne tient PAS compte de la barre d'adresse)
//
//  ✅ FIX 3 : min-height:0 est présent sur CHAQUE maillon flex intermédiaire
//             (sans ça, un élément flex:1 peut toujours s'effondrer à 0px)
//
//  ✅ FIX 4 : Les console.log sont centralisés derrière le flag `debug`
//             — plus de pollution en production.
//
//  ✅ FIX 5 : Le ResizeObserver observe containerRef uniquement pour
//             isMobile/isTablet, plus pour le calcul de hauteur (supprimé).
//
// ─────────────────────────────────────────────────────────────────────────────

import { useMemo, useState, useEffect, useCallback } from 'react';

// ─── Seuils breakpoints ───────────────────────────────────────────────────────
const MOBILE_BP = 768;
const TABLET_BP = 1024;

// ─── Hook principal ───────────────────────────────────────────────────────────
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
  debug = false,
}) => {
  const log = useCallback((...args) => {
    if (debug) console.log('[useVideoGridState]', ...args);
  }, [debug]);

  // ── Responsive via ResizeObserver ou window ───────────────────────────────
  const [viewport, setViewport] = useState(() => ({
    width:  typeof window !== 'undefined' ? window.innerWidth  : 1024,
    height: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));

  useEffect(() => {
    if (containerRef?.current && typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(entries => {
        const entry = entries[0];
        if (entry) {
          setViewport({
            width:  entry.contentRect.width,
            height: entry.contentRect.height,
          });
          log('ResizeObserver:', entry.contentRect.width, 'x', entry.contentRect.height);
        }
      });
      ro.observe(containerRef.current);
      return () => ro.disconnect();
    }

    const onResize = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
      log('window resize:', window.innerWidth, 'x', window.innerHeight);
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, [containerRef, log]);

  const isMobile  = viewport.width < MOBILE_BP;
  const isTablet  = viewport.width >= MOBILE_BP && viewport.width < TABLET_BP;
  const isDesktop = viewport.width >= TABLET_BP;

  // ── Nom local ─────────────────────────────────────────────────────────────
  const localName = useMemo(() => (
    participantsInfo['local']?.userName ||
    `${user?.firstname || ''} ${user?.lastname || ''}`.trim() ||
    'Vous'
  ), [participantsInfo, user]);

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
    localStream, localName, localVideoRef,
    isVideoEnabled, isAudioEnabled, isScreenSharing,
    participantsInfo, activeSpeaker, isRaiseHand,
  ]);

  // ── Participants distants ─────────────────────────────────────────────────
  const participants = useMemo(() => (
    Object.entries(peers).map(([peerId, peer]) => {
      const info = participantsInfo[peerId] || {};
      return {
        id: peerId,
        stream: peer.stream || null,
        name: info.userName || `Participant ${peerId.substring(0, 6)}`,
        isLocal: false,
        isVideoEnabled:    info.isVideoEnabled   ?? true,
        isAudioEnabled:    info.isAudioEnabled   ?? true,
        isScreenSharing:   info.isScreenSharing  ?? false,
        connectionQuality: info.connectionQuality || 'good',
        isSpeaking:  activeSpeaker === peerId,
        isHandRaised: info.isHandRaised ?? false,
        role: info.role || 'participant',
      };
    })
  ), [peers, participantsInfo, activeSpeaker]);

  const totalCount = participants.length + 1;

  // ── Style du container vidéo ──────────────────────────────────────────────
  //
  // ✅ FIX PRINCIPAL :
  //   On n'utilise PLUS calc(viewport.height - 180px) qui était fragile.
  //   Le container est simplement flex:1 + min-height:0, ce qui le force
  //   à prendre l'espace disponible dans son parent flex — et c'est le
  //   parent (roomWrapperStyle) qui définit la hauteur totale via 100dvh.
  //
  const videoContainerStyle = useMemo(() => ({
    flex: 1,
    minHeight: 0,    // ← CRITIQUE : sans ça, flex:1 peut rester à 0px
    minWidth: 0,
    position: 'relative',
    overflow: 'hidden',
    background: '#000',
    // Pas de height explicite ici — le parent s'en charge via dvh
  }), []);

  // ── Style du wrapper principal ────────────────────────────────────────────
  //
  // ✅ FIX iOS SAFARI :
  //   100vh ne tient pas compte de la barre d'adresse rétractable.
  //   100dvh (dynamic viewport height) s'adapte en temps réel.
  //   Fallback sur 100vh pour les navigateurs ne supportant pas dvh.
  //
  const roomWrapperStyle = useMemo(() => ({
    // Hauteur dynamique : remplit exactement le viewport visible sur mobile
    height: isMobile ? '100dvh' : '100%',
    minHeight: isMobile ? '100dvh' : 0,
    display: 'flex',
    overflow: 'hidden',
    background: '#1E293B',
    position: 'relative',
    flexDirection: isMobile ? 'column' : 'row',
    // Assurer que le wrapper lui-même n'est pas écrasé par un parent
    flex: 1,
    minWidth: 0,
  }), [isMobile]);

  // ── Style du chat panel ───────────────────────────────────────────────────
  const chatPanelStyle = useCallback((isChatOpen) => ({
    background: 'rgba(15, 23, 42, 0.95)',
    borderLeft:  !isMobile ? '1px solid rgba(255,255,255,0.1)' : 'none',
    borderTop:    isMobile ? '1px solid rgba(255,255,255,0.1)' : 'none',
    display: 'flex',
    flexDirection: 'column',
    backdropFilter: 'blur(10px)',
    transition: 'all 0.3s ease',
    // Largeur adaptée par breakpoint
    width: isChatOpen
      ? (isMobile ? '100%' : isTablet ? '320px' : '380px')
      : '0',
    // Sur mobile, le chat flotte en bas (position absolute)
    height:   isMobile && isChatOpen ? '40vh'  : 'auto',
    opacity:  isChatOpen ? 1 : 0,
    position: isMobile && isChatOpen ? 'absolute' : 'relative',
    bottom:   isMobile && isChatOpen ? '80px'  : 'auto',
    zIndex: 1000,
    // Empêcher le chat de grignoter la hauteur vidéo
    flexShrink: 0,
    minHeight: 0,
  }), [isMobile, isTablet]);

  return {
    // Données pour TikTokVideoGrid
    participants,
    localParticipant,
    totalCount,

    // Flags responsive
    isMobile,
    isTablet,
    isDesktop,
    viewportWidth:  viewport.width,
    viewportHeight: viewport.height,

    // Styles pré-calculés
    videoContainerStyle,
    roomWrapperStyle,
    chatPanelStyle,
  };
};

export default useVideoGridState;