// communication/useCommunicationManagers.js - Version avec gestion améliorée du chat
import { useRef, useEffect, useCallback } from 'react';
import WebRTCReconnectionManager from './WebRTCReconnectionManager';
import ActiveSpeakerDetector from './ActiveSpeakerDetector';
import VideoLayoutManager from './VideoLayoutManager';

const useCommunicationManagers = ({
  onConnectionStateChange,
  onQualityChange,
  onActiveSpeakerChange,
  onSpeakingStatusChange,
  onLayoutChange,
  onChatMessage, // NOUVEAU: Callback pour les messages
  setParticipantsInfo,
  setActiveSpeaker,
  setConnectionQuality,
  setChatMessages, // NOUVEAU: Pour mettre à jour les messages
  videoContainerRef,
  showMessage,
  debug = false
}) => {
  const reconnectionManagerRef = useRef(null);
  const activeSpeakerDetectorRef = useRef(null);
  const videoLayoutManagerRef = useRef(null);
  const messageQueueRef = useRef([]); // File d'attente pour éviter les doublons

  // ✅ NOUVEAU: Fonction pour ajouter un message sans doublon
  const addMessage = useCallback((message) => {
    if (!message || !message.id) return false;
    
    // Vérifier si le message existe déjà
    const exists = messageQueueRef.current.some(m => m.id === message.id);
    
    if (!exists) {
      messageQueueRef.current.push(message);
      
      // Limiter la taille de la file
      if (messageQueueRef.current.length > 100) {
        messageQueueRef.current = messageQueueRef.current.slice(-100);
      }
      
      if (setChatMessages) {
        setChatMessages(prev => [...prev, message]);
      }
      
      if (onChatMessage) {
        onChatMessage(message);
      }
      
      return true;
    }
    
    return false;
  }, [setChatMessages, onChatMessage]);

  // Initialisation des managers (inchangée)
  useEffect(() => {
    reconnectionManagerRef.current = new WebRTCReconnectionManager({
      maxReconnectAttempts: 5,
      reconnectInterval: 2000,
      enableStats: true,
      debug,
      
      onConnectionStateChange: (peerId, state) => {
        if (debug) console.log(`📡 [${peerId}] État: ${state}`);
        if (setParticipantsInfo) {
          setParticipantsInfo(prev => ({
            ...prev,
            [peerId]: { ...prev[peerId], connectionState: state }
          }));
        }
        if (onConnectionStateChange) onConnectionStateChange(peerId, state);
      },
      
      onQualityChange: (peerId, quality, stats) => {
        if (debug) console.log(`📊 [${peerId}] Qualité: ${quality}`, stats);
        if (setParticipantsInfo) {
          setParticipantsInfo(prev => ({
            ...prev,
            [peerId]: { ...prev[peerId], connectionQuality: quality }
          }));
        }
        if (setConnectionQuality) {
          setConnectionQuality(prev => {
            const newQualities = { ...prev, [peerId]: quality };
            const worstQuality = Object.values(newQualities).includes('poor') ? 'poor' :
                                 Object.values(newQualities).includes('fair') ? 'fair' : 'good';
            return worstQuality;
          });
        }
        if (onQualityChange) onQualityChange(peerId, quality, stats);
      },
      
      onReconnecting: (peerId, attempt) => {
        if (showMessage) {
          showMessage(`Reconnexion en cours... (${attempt}/5)`, 'warning');
        }
      },
      
      onReconnected: (peerId) => {
        if (showMessage) {
          showMessage('Connexion rétablie !', 'success');
        }
      },
      
      onReconnectFailed: (peerId) => {
        if (showMessage) {
          showMessage('Impossible de reconnecter', 'error');
        }
      }
    });

    activeSpeakerDetectorRef.current = new ActiveSpeakerDetector({
      volumeThreshold: 0.05,
      analysisInterval: 100,
      speakerChangeCooldown: 500,
      debug,
      
      onActiveSpeakerChange: (newSpeakerId, previousSpeakerId) => {
        if (debug) console.log(`🎤 Orateur actif: ${newSpeakerId}`);
        if (setActiveSpeaker) setActiveSpeaker(newSpeakerId);
        if (videoLayoutManagerRef.current) {
          videoLayoutManagerRef.current.setActiveSpeaker(newSpeakerId);
        }
        if (onActiveSpeakerChange) onActiveSpeakerChange(newSpeakerId, previousSpeakerId);
      },
      
      onSpeakingStatusChange: (peerId, isSpeaking, level) => {
        if (setParticipantsInfo) {
          setParticipantsInfo(prev => ({
            ...prev,
            [peerId]: { ...prev[peerId], isSpeaking }
          }));
        }
        if (onSpeakingStatusChange) onSpeakingStatusChange(peerId, isSpeaking, level);
      }
    });

    return () => {
      if (reconnectionManagerRef.current) {
        reconnectionManagerRef.current.destroy();
      }
      if (activeSpeakerDetectorRef.current) {
        activeSpeakerDetectorRef.current.destroy();
      }
      if (videoLayoutManagerRef.current) {
        videoLayoutManagerRef.current.destroy();
        videoLayoutManagerRef.current = null;
      }
    };
  }, []);

  // ✅ FIX: Initialiser le VideoLayoutManager dès que le container est disponible
  // useEffect avec deps vides ne garantit pas que videoContainerRef.current est monté
  // On utilise un effet séparé qui surveille la ref
  useEffect(() => {
    if (!videoContainerRef?.current || videoLayoutManagerRef.current) return;

    videoLayoutManagerRef.current = new VideoLayoutManager({
      containerElement: videoContainerRef.current,
      defaultLayout: 'grid',
      maxGridVideos: 25,
      gap: 8,
      padding: 16,
      debug,
      
      onLayoutChange: (newLayout, previousLayout) => {
        if (debug) console.log(`🎨 Layout: ${previousLayout} → ${newLayout}`);
        if (onLayoutChange) onLayoutChange(newLayout, previousLayout);
      }
    });
  }); // ✅ Pas de deps: s'exécute après chaque render jusqu'à ce que la ref soit disponible

  const registerPeer = useCallback((peerId, peerConnection, stream = null) => {
    if (reconnectionManagerRef.current) {
      reconnectionManagerRef.current.registerPeer(peerId, peerConnection, stream);
    }
    if (activeSpeakerDetectorRef.current) {
      activeSpeakerDetectorRef.current.registerPeer(peerId, peerConnection, stream);
    }
  }, []);

  const unregisterPeer = useCallback((peerId) => {
    if (reconnectionManagerRef.current) {
      reconnectionManagerRef.current.unregisterPeer(peerId);
    }
    if (activeSpeakerDetectorRef.current) {
      activeSpeakerDetectorRef.current.unregisterPeer(peerId);
    }
  }, []);

  const addParticipantToLayout = useCallback((participantId, videoElement, metadata = {}) => {
    if (videoLayoutManagerRef.current) {
      videoLayoutManagerRef.current.addParticipant(participantId, videoElement, metadata);
    }
  }, []);

  const removeParticipantFromLayout = useCallback((participantId) => {
    if (videoLayoutManagerRef.current) {
      videoLayoutManagerRef.current.removeParticipant(participantId);
    }
  }, []);

  const setScreenSharer = useCallback((participantId) => {
    if (videoLayoutManagerRef.current) {
      videoLayoutManagerRef.current.setScreenSharer(participantId);
    }
  }, []);

  const setLayout = useCallback((layout) => {
    if (videoLayoutManagerRef.current) {
      videoLayoutManagerRef.current.setLayout(layout);
    }
  }, []);

  return {
    reconnectionManager: reconnectionManagerRef.current,
    activeSpeakerDetector: activeSpeakerDetectorRef.current,
    videoLayoutManager: videoLayoutManagerRef.current,
    
    // Fonctions
    registerPeer,
    unregisterPeer,
    addParticipantToLayout,
    removeParticipantFromLayout,
    setScreenSharer,
    setLayout,
    addMessage, // NOUVEAU: Fonction pour ajouter un message
    
    // Utilitaires
    getPeerStats: (peerId) => reconnectionManagerRef.current?.getPeerStats(peerId),
    getPeerQuality: (peerId) => reconnectionManagerRef.current?.getPeerQuality(peerId),
    isSpeaking: (peerId) => activeSpeakerDetectorRef.current?.isSpeaking(peerId),
    getActiveSpeaker: () => activeSpeakerDetectorRef.current?.getActiveSpeaker(),
    getCurrentLayout: () => videoLayoutManagerRef.current?.getCurrentLayout()
  };
};

export default useCommunicationManagers;