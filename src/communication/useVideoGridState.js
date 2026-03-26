// communication/useVideoGridState.js
import { useMemo, useState, useEffect, useCallback } from 'react'; // ✅ AJOUT de useCallback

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
}) => {
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1024,
    height: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));

  useEffect(() => {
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

  const localName = useMemo(() => {
    return (
      participantsInfo['local']?.userName ||
      `${user?.firstname || ''} ${user?.lastname || ''}`.trim() ||
      'Vous'
    );
  }, [participantsInfo, user]);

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
  }), [localStream, localName, localVideoRef, isVideoEnabled, isAudioEnabled, 
      isScreenSharing, participantsInfo, activeSpeaker, isRaiseHand]);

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

  const totalCount = participants.length + 1;

  // Styles dynamiques
  const videoContainerStyle = useMemo(() => ({
    flex: 1,
    minHeight: 0,
    position: 'relative',
    overflow: 'hidden',
    background: '#000',
    height: isMobile ? `calc(${viewport.height}px - 160px)` : '100%',
  }), [isMobile, viewport.height]);

  const roomWrapperStyle = useMemo(() => ({
    flex: 1,
    minHeight: 0,
    display: 'flex',
    overflow: 'hidden',
    background: '#1E293B',
    position: 'relative',
    flexDirection: isMobile ? 'column' : 'row',
  }), [isMobile]);

  // ✅ Correction: useCallback doit être importé et utilisé correctement
  const chatPanelStyle = useCallback((isChatOpen) => ({
    background: 'rgba(15, 23, 42, 0.95)',
    borderLeft: !isMobile ? '1px solid rgba(255,255,255,0.1)' : 'none',
    borderTop: isMobile ? '1px solid rgba(255,255,255,0.1)' : 'none',
    display: 'flex',
    flexDirection: 'column',
    backdropFilter: 'blur(10px)',
    transition: 'all 0.3s ease',
    width: isChatOpen ? (isMobile ? '100%' : isTablet ? '320px' : '380px') : '0',
    height: isMobile && isChatOpen ? '40vh' : 'auto',
    opacity: isChatOpen ? 1 : 0,
    position: isMobile && isChatOpen ? 'absolute' : 'relative',
    bottom: isMobile && isChatOpen ? '80px' : 'auto',
    right: 0,
    zIndex: 1000,
  }), [isMobile, isTablet]);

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
  };
};

export default useVideoGridState;