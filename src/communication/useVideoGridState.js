// communication/useVideoGridState.js
//
// ─── HOOK DE CENTRALISATION DES DONNÉES POUR TikTokVideoGrid ────────────────
//
// CORRECTIONS v2 :
//
//  ✅ FIX 1 — videoContainerStyle passe maintenant height en px absolus
//     (calc(100vh - headerH - controlsH)) et non flex:1 qui s'effondre à 0.
//     Deux variantes : patient (header ~64px, controls ~80px)
//                      médecin (header ~72px + bandeau tab ~48px, controls ~80px)
//
//  ✅ FIX 2 — Le hook expose containerRef à passer directement au div parent
//     ET à TikTokVideoGrid en tant que prop containerRef, pour que le
//     ResizeObserver du grid soit précis.
//
//  ✅ FIX 3 — isMobile calculé via ResizeObserver sur le container, pas window
// ─────────────────────────────────────────────────────────────────────────────

import { useMemo, useState, useEffect, useRef, useCallback } from 'react';

const MOBILE_BP = 768;
const TABLET_BP = 1024;

// ─── Hauteurs des chrome UI par type d'utilisateur ───────────────────────────
// Ces valeurs doivent correspondre à ce qui est rendu au-dessus et en-dessous
// de la zone vidéo dans chaque dashboard.
const UI_HEIGHTS = {
  patient: {
    header:   64,   // .dashboard-header dans PatientDashboard
    tabs:     52,   // .tab-navigation
    controls: 80,   // SessionControls (barre du bas dans CommunicationRoom)
  },
  medecin: {
    header:   72,   // header DoctorDashboard
    tabs:     56,   // onglets + bandeau conférence
    controls: 80,
  },
};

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
  // ✅ FIX 1 — type utilisateur pour les hauteurs de chrome
  userType = 'patient',   // 'patient' | 'medecin'
}) => {

  // ── Ref du container vidéo ────────────────────────────────────────────────
  // ✅ FIX 2 — On crée le containerRef ICI et on le passe à la fois au div
  //    parent (ref={videoContainerRef}) et à TikTokVideoGrid (containerRef=).
  const videoContainerRef = useRef(null);

  // ── Dimensions réactives via ResizeObserver ───────────────────────────────
  const [viewport, setViewport] = useState(() => ({
    width:  typeof window !== 'undefined' ? window.innerWidth  : 1024,
    height: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));

  useEffect(() => {
    if (videoContainerRef.current && typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry) {
          setViewport({
            width:  entry.contentRect.width,
            height: entry.contentRect.height,
          });
        }
      });
      ro.observe(videoContainerRef.current);
      return () => ro.disconnect();
    }

    const onResize = () => setViewport({
      width:  window.innerWidth,
      height: window.innerHeight,
    });
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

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
    isSpeaking:  activeSpeaker === 'local',
    isHandRaised: isRaiseHand,
  }), [
    localStream, localName, localVideoRef, isVideoEnabled,
    isAudioEnabled, isScreenSharing, participantsInfo, activeSpeaker, isRaiseHand,
  ]);

  // ── Participants distants ─────────────────────────────────────────────────
  const participants = useMemo(() => (
    Object.entries(peers).map(([peerId, peer]) => {
      const info = participantsInfo[peerId] || {};
      return {
        id:               peerId,
        stream:           peer.stream || null,
        name:             info.userName || `Participant ${peerId.substring(0, 6)}`,
        isLocal:          false,
        isVideoEnabled:   info.isVideoEnabled  ?? true,
        isAudioEnabled:   info.isAudioEnabled  ?? true,
        isScreenSharing:  info.isScreenSharing ?? false,
        connectionQuality: info.connectionQuality || 'good',
        isSpeaking:       activeSpeaker === peerId,
        isHandRaised:     info.isHandRaised ?? false,
        role:             info.role || 'participant',
      };
    })
  ), [peers, participantsInfo, activeSpeaker]);

  const totalCount = participants.length + 1;

  // ── Styles du container vidéo ─────────────────────────────────────────────
  // ✅ FIX 1 — height en px absolus pour éviter l'effondrement flex à 0px.
  //    Sur desktop on reste en flex:1 (le layout parent le contrôle bien).
  //    Sur mobile on calcule une hauteur fixe en soustrayant les éléments UI.
  const chrome = UI_HEIGHTS[userType] || UI_HEIGHTS.patient;
  const mobileVideoHeight = `calc(100vh - ${chrome.header + chrome.tabs + chrome.controls}px)`;

  const videoContainerStyle = useMemo(() => ({
    position:   'relative',
    overflow:   'hidden',
    background: '#000',
    // Mobile : hauteur calculée explicitement
    // Desktop/Tablet : flex:1 + minHeight:0 (parent contrôlé)
    ...(isMobile
      ? { height: mobileVideoHeight, flexShrink: 0 }
      : { flex: 1, minHeight: 0 }
    ),
  }), [isMobile, mobileVideoHeight]);

  // ── Style du wrapper principal ────────────────────────────────────────────
  const roomWrapperStyle = useMemo(() => ({
    flex:         1,
    minHeight:    0,
    display:      'flex',
    overflow:     'hidden',
    background:   '#1E293B',
    position:     'relative',
    flexDirection: isMobile ? 'column' : 'row',
  }), [isMobile]);

  // ── Style du chat panel ───────────────────────────────────────────────────
  const chatPanelStyle = useCallback((isChatOpen) => ({
    background:   'rgba(15, 23, 42, 0.95)',
    borderLeft:   !isMobile ? '1px solid rgba(255,255,255,0.1)' : 'none',
    borderTop:    isMobile  ? '1px solid rgba(255,255,255,0.1)' : 'none',
    display:      'flex',
    flexDirection: 'column',
    backdropFilter: 'blur(10px)',
    transition:   'all 0.3s ease',
    width: isChatOpen
      ? (isMobile ? '100%' : isTablet ? '320px' : '380px')
      : '0',
    height:   isMobile && isChatOpen ? '40vh' : 'auto',
    opacity:  isChatOpen ? 1 : 0,
    position: isMobile && isChatOpen ? 'absolute' : 'relative',
    bottom:   isMobile && isChatOpen ? '80px' : 'auto',
    zIndex:   1000,
  }), [isMobile, isTablet]);

  return {
    // ✅ FIX 2 — Le ref à passer au div parent ET à TikTokVideoGrid
    videoContainerRef,

    // Données transformées pour TikTokVideoGrid
    participants,
    localParticipant,
    totalCount,

    // Responsive flags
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