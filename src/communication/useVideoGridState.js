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
//   4. Gérer les changements d'orientation avec debounce
//
// Ce hook ne gère PAS : WebRTC, socket, media — il ne fait que transformer.
// ─────────────────────────────────────────────────────────────────────────────

import { useMemo, useState, useEffect, useCallback, useRef } from 'react';

// ─── Seuils breakpoints ───────────────────────────────────────────────────────
const MOBILE_BP = 768;
const TABLET_BP = 1024;

// ─── Hook principal ───────────────────────────────────────────────────────────
const useVideoGridState = ({
  // Données brutes de CommunicationRoom
  peers = {},
  participantsInfo = {},
  localStream = null,
  localVideoRef = null,
  activeSpeaker = null,
  isVideoEnabled = true,
  isAudioEnabled = true,
  isScreenSharing = false,
  isRaiseHand = false,
  user = null,
  // Optionnel : ref du container pour ResizeObserver précis
  containerRef = null,
}) => {

  // ── Responsive state via ResizeObserver avec debounce ──────────────────────
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1024,
    height: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));
  
  const resizeTimeoutRef = useRef(null);

  useEffect(() => {
    // Fonction de mise à jour avec debounce pour éviter trop de recalcules
    const updateViewport = (width, height) => {
      if (resizeTimeoutRef.current) {
        clearTimeout(resizeTimeoutRef.current);
      }
      
      resizeTimeoutRef.current = setTimeout(() => {
        setViewport({ width, height });
      }, 100);
    };

    // Si un containerRef est fourni, on observe le container
    if (containerRef?.current && typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(entries => {
        const entry = entries[0];
        if (entry) {
          updateViewport(entry.contentRect.width, entry.contentRect.height);
        }
      });
      ro.observe(containerRef.current);
      return () => {
        ro.disconnect();
        if (resizeTimeoutRef.current) clearTimeout(resizeTimeoutRef.current);
      };
    }

    // Fallback window resize
    const onResize = () => {
      updateViewport(window.innerWidth, window.innerHeight);
    };
    
    window.addEventListener('resize', onResize, { passive: true });
    
    // Valeur initiale
    updateViewport(window.innerWidth, window.innerHeight);
    
    return () => {
      window.removeEventListener('resize', onResize);
      if (resizeTimeoutRef.current) clearTimeout(resizeTimeoutRef.current);
    };
  }, [containerRef]);

  // Calcul des flags responsive
  const isMobile = viewport.width < MOBILE_BP;
  const isTablet = viewport.width >= MOBILE_BP && viewport.width < TABLET_BP;
  const isDesktop = viewport.width >= TABLET_BP;

  // ── Nom local calculé avec fallbacks ───────────────────────────────────────
  const localName = useMemo(() => {
    const infoName = participantsInfo['local']?.userName;
    if (infoName && infoName.trim()) return infoName;
    
    const userFullName = `${user?.firstname || ''} ${user?.lastname || ''}`.trim();
    if (userFullName) return userFullName;
    
    return 'Vous';
  }, [participantsInfo, user]);

  // ── Qualité de connexion locale ────────────────────────────────────────────
  const localConnectionQuality = useMemo(() => {
    return participantsInfo['local']?.connectionQuality || 'good';
  }, [participantsInfo]);

  // ── Participant local (formaté pour TikTokVideoGrid) ───────────────────────
  const localParticipant = useMemo(() => ({
    id: 'local',
    stream: localStream,
    name: localName,
    isLocal: true,
    videoRef: localVideoRef,
    isVideoEnabled,
    isAudioEnabled,
    isScreenSharing,
    connectionQuality: localConnectionQuality,
    isSpeaking: activeSpeaker === 'local',
    isHandRaised: isRaiseHand,
    role: participantsInfo['local']?.role || 'participant',
  }), [
    localStream,
    localName,
    localVideoRef,
    isVideoEnabled,
    isAudioEnabled,
    isScreenSharing,
    localConnectionQuality,
    activeSpeaker,
    isRaiseHand,
    participantsInfo,
  ]);

  // ── Participants distants (formatés pour TikTokVideoGrid) ──────────────────
  const participants = useMemo(() => {
    // Vérifier que peers est un objet valide
    if (!peers || typeof peers !== 'object') return [];
    
    return Object.entries(peers)
      .filter(([peerId, peer]) => peer && (peer.stream || peer.connection))
      .map(([peerId, peer]) => {
        const info = participantsInfo[peerId] || {};
        return {
          id: peerId,
          stream: peer.stream || null,
          name: info.userName || `Participant ${peerId.substring(0, 6)}`,
          isLocal: false,
          isVideoEnabled: info.isVideoEnabled !== false,
          isAudioEnabled: info.isAudioEnabled !== false,
          isScreenSharing: info.isScreenSharing === true,
          connectionQuality: info.connectionQuality || 'good',
          isSpeaking: activeSpeaker === peerId,
          isHandRaised: info.isHandRaised === true,
          role: info.role || 'participant',
          connectionState: info.connectionState || 'connected',
        };
      });
  }, [peers, participantsInfo, activeSpeaker]);

  // ── Nombre total de participants (local inclus) ───────────────────────────
  const totalCount = participants.length + 1;

  // ── Calcul de la hauteur disponible pour la vidéo ──────────────────────────
  // Fonction utilitaire pour calculer la hauteur dynamique
  const getVideoContainerHeight = useCallback(() => {
    if (!isMobile) return '100%';
    
    // Sur mobile, on calcule la hauteur disponible
    // Valeurs par défaut : header ~80px, controls ~100px, padding divers ~20px
    const headerHeight = 80;
    const controlsHeight = 100;
    const paddingOffset = 20;
    const availableHeight = viewport.height - headerHeight - controlsHeight - paddingOffset;
    
    return `${Math.max(availableHeight, 200)}px`; // Minimum 200px
  }, [isMobile, viewport.height]);

  // ── Style du container vidéo (CORRIGE LE BUG MOBILE) ───────────────────────
  const videoContainerStyle = useMemo(() => ({
    flex: 1,
    minHeight: 0,
    position: 'relative',
    overflow: 'hidden',
    background: '#000',
    width: '100%',
    height: getVideoContainerHeight(),
  }), [getVideoContainerHeight]);

  // ── Style du wrapper principal (flex column sur mobile) ────────────────────
  const roomWrapperStyle = useMemo(() => ({
    flex: 1,
    minHeight: 0,
    display: 'flex',
    overflow: 'hidden',
    background: '#1E293B',
    position: 'relative',
    flexDirection: isMobile ? 'column' : 'row',
  }), [isMobile]);

  // ── Style du chat panel (responsive avec transition) ───────────────────────
  const chatPanelStyle = useCallback((isChatOpen) => {
    const baseStyle = {
      background: 'rgba(15, 23, 42, 0.95)',
      backdropFilter: 'blur(10px)',
      display: 'flex',
      flexDirection: 'column',
      transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
      overflow: 'hidden',
      zIndex: 1000,
    };
    
    if (isMobile) {
      return {
        ...baseStyle,
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        borderTop: '1px solid rgba(255,255,255,0.1)',
        width: '100%',
        height: isChatOpen ? '40vh' : '0',
        opacity: isChatOpen ? 1 : 0,
        pointerEvents: isChatOpen ? 'auto' : 'none',
      };
    }
    
    // Desktop / Tablette
    return {
      ...baseStyle,
      position: 'relative',
      borderLeft: '1px solid rgba(255,255,255,0.1)',
      width: isChatOpen ? (isTablet ? '320px' : '380px') : '0',
      opacity: isChatOpen ? 1 : 0,
      flexShrink: 0,
    };
  }, [isMobile, isTablet]);

  // ── Style pour l'en-tête responsive ────────────────────────────────────────
  const headerStyle = useMemo(() => ({
    flexShrink: 0,
    background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.95), rgba(37, 99, 235, 0.95))',
    padding: isMobile ? '0.75rem 1rem' : '1rem 1.5rem',
    borderBottom: '1px solid rgba(255,255,255,0.2)',
    backdropFilter: 'blur(10px)',
  }), [isMobile]);

  // ── Style pour les contrôles responsive ────────────────────────────────────
  const controlsStyle = useMemo(() => ({
    flexShrink: 0,
    background: 'linear-gradient(to bottom, rgba(17, 24, 39, 0.95), rgba(17, 24, 39, 1))',
    borderTop: '2px solid rgba(102, 126, 234, 0.2)',
    padding: isMobile ? '0.75rem' : '1rem',
  }), [isMobile]);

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
    headerStyle,
    controlsStyle,
    
    // Utilitaires
    getVideoContainerHeight,
  };
};

export default useVideoGridState;