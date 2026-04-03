// communication/CommunicationRoom.js
// ════════════════════════════════════════════════════════════════════════════
// VERSION COMPLÈTE AVEC ActiveSpeakerDetector INTÉGRÉ
// ════════════════════════════════════════════════════════════════════════════

import React, {
  useState, useEffect, useRef, useCallback, useMemo
} from 'react';
import axios from 'axios';
import { Room, RoomEvent, Track } from 'livekit-client';

import TikTokVideoGrid    from './TikTokVideoGrid';
import ParticipantVideo   from './ParticipantVideo';
import SessionControls    from './SessionControls';
import useCommunicationSync from './useCommunicationSync';
import ActiveSpeakerDetector from './ActiveSpeakerDetector';
import { API_BASE_URL, LIVEKIT_URL } from '../config';

// ─────────────────────────────────────────────────────────────────────────────
// OPTIONS ROOM LIVEKIT
// ─────────────────────────────────────────────────────────────────────────────
const ROOM_OPTIONS = {
  publishDefaults: {
    simulcast: true,
    videoCodec:    'vp9',
    videoEncoding: { maxBitrate: 2_500_000, maxFramerate: 30 },
    audioBitrate:  64_000,
    dtx:  true,
    red:  true,
  },
  dynacast:       true,
  adaptiveStream: true,
};

// ─────────────────────────────────────────────────────────────────────────────
// CONSTANTES DES LAYOUTS
// ─────────────────────────────────────────────────────────────────────────────
const LAYOUT_TYPES = {
  GRID: 'grid',
  SPOTLIGHT: 'spotlight',
  PRESENTER: 'presenter',
  CONSULTATION: 'consultation',
  SPEAKER_VIEW: 'speaker-view'
};

// ─────────────────────────────────────────────────────────────────────────────
// COMPOSANT VIDEO LIVEKIT
// ─────────────────────────────────────────────────────────────────────────────
const LiveKitVideo = ({ participant, style = {} }) => (
  <ParticipantVideo
    videoTrack={participant.videoTrack}
    audioTrack={participant.audioTrack}
    name={participant.name}
    isLocal={participant.isLocal}
    isVideoEnabled={participant.isVideoEnabled}
    isAudioEnabled={participant.isAudioEnabled}
    isScreenSharing={participant.isScreenSharing}
    isSpeaking={participant.isSpeaking}
    isHandRaised={participant.isHandRaised}
    connectionQuality={participant.connectionQuality}
    role={participant.role}
    style={style}
  />
);

// ─────────────────────────────────────────────────────────────────────────────
// HOOK useLiveKitRoom (version améliorée avec exposé des streams)
// ─────────────────────────────────────────────────────────────────────────────
const useLiveKitRoom = ({ token, serverUrl, enabled, onDisconnected, showMessage, onRoomRef }) => {
  const roomRef          = useRef(null);
  const [participants,   setParticipants]   = useState([]);
  const [localParticipant, setLocalParticipant] = useState(null);
  const [activeSpeaker,  setActiveSpeaker]  = useState(null);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [connectionQuality, setConnectionQuality] = useState('good');
  const [localAudioStream, setLocalAudioStream] = useState(null);

  // Exposer roomRef au parent
  useEffect(() => {
    if (onRoomRef) {
      onRoomRef(roomRef);
    }
  }, [onRoomRef]);

  const buildRemoteParticipant = useCallback((p) => {
    let videoTrack = null;
    let audioTrack = null;
    let mediaStream = null;

    p.trackPublications.forEach(pub => {
      if (!pub.track) return;
      if (pub.source === Track.Source.Camera || pub.source === Track.Source.ScreenShare) {
        videoTrack = pub.track;
      }
      if (pub.source === Track.Source.Microphone) {
        audioTrack = pub.track;
        // Récupérer le MediaStream depuis le track si disponible
        if (pub.track.mediaStream) {
          mediaStream = pub.track.mediaStream;
        }
      }
    });

    return {
      id:               p.identity,
      name:             p.name || p.identity,
      isLocal:          false,
      videoTrack,
      audioTrack,
      stream:           mediaStream, // Exposé pour ActiveSpeakerDetector
      isVideoEnabled:   p.isCameraEnabled,
      isAudioEnabled:   p.isMicrophoneEnabled,
      isScreenSharing:  p.isScreenShareEnabled,
      connectionQuality: p.connectionQuality || 'good',
      isSpeaking:       false,
      isHandRaised:     false,
      role:             'participant',
      _livekitRef:      p,
    };
  }, []);

  const refreshParticipants = useCallback(() => {
    const room = roomRef.current;
    if (!room) return;
    const list = Array.from(room.remoteParticipants.values()).map(buildRemoteParticipant);
    setParticipants(list);
  }, [buildRemoteParticipant]);

  const refreshLocalParticipant = useCallback((room, overrides = {}) => {
    if (!room?.localParticipant) return;
    const lp = room.localParticipant;

    let videoTrack = null;
    let audioTrack = null;
    lp.trackPublications.forEach(pub => {
      if (!pub.track) return;
      if (pub.source === Track.Source.Camera || pub.source === Track.Source.ScreenShare) videoTrack = pub.track;
      if (pub.source === Track.Source.Microphone) audioTrack = pub.track;
    });

    setLocalParticipant({
      id:               lp.identity,
      name:             lp.name || lp.identity,
      isLocal:          true,
      videoTrack,
      audioTrack,
      isVideoEnabled:   overrides.isVideoEnabled ?? lp.isCameraEnabled,
      isAudioEnabled:   overrides.isAudioEnabled ?? lp.isMicrophoneEnabled,
      isScreenSharing:  overrides.isScreenSharing ?? lp.isScreenShareEnabled,
      connectionQuality: lp.connectionQuality || 'good',
      isSpeaking:       false,
      isHandRaised:     false,
      role:             'host',
    });
  }, []);

  // Capturer le stream audio local pour ActiveSpeakerDetector
  useEffect(() => {
    if (!enabled) return;

    const getLocalStream = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        setLocalAudioStream(stream);
        console.log('🎤 Stream audio local capturé pour détection');
      } catch (error) {
        console.warn('⚠️ Impossible de capturer le stream audio local:', error);
      }
    };

    getLocalStream();

    return () => {
      if (localAudioStream) {
        localAudioStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [enabled]);

  // Connexion à la room
  useEffect(() => {
    if (!enabled || !token || !serverUrl) return;

    const room = new Room(ROOM_OPTIONS);
    roomRef.current = room;

    const onParticipantConnected = () => refreshParticipants();
    const onParticipantDisconnected = () => refreshParticipants();

    const onTrackSubscribed = (track, _pub, participant) => {
      console.log(`📹 Track souscrit: ${track.kind} de ${participant.identity}`);
      refreshParticipants();
    };

    const onTrackUnsubscribed = () => refreshParticipants();

    const onTrackPublished = (pub, participant) => {
      console.log(`📡 Track publié: ${pub.source} par ${participant.identity}`);
      refreshParticipants();
    };

    // Garder l'activeSpeaker natif comme fallback
    const onActiveSpeakersChanged = (speakers) => {
      const top = speakers[0];
      const id  = top ? top.identity : null;
      setActiveSpeaker(id);
    };

    const onConnectionQualityChanged = (quality, participant) => {
      if (participant.identity === room.localParticipant?.identity) {
        setConnectionQuality(quality);
      }
      setParticipants(prev =>
        prev.map(p => p.id === participant.identity ? { ...p, connectionQuality: quality } : p)
      );
    };

    const onDisconnect = () => {
      console.log('📞 Room LiveKit déconnectée');
      onDisconnected?.();
    };

    const onLocalTrackPublished = () => refreshLocalParticipant(room);
    const onLocalTrackUnpublished = () => refreshLocalParticipant(room);

    room
      .on(RoomEvent.ParticipantConnected,    onParticipantConnected)
      .on(RoomEvent.ParticipantDisconnected, onParticipantDisconnected)
      .on(RoomEvent.TrackSubscribed,         onTrackSubscribed)
      .on(RoomEvent.TrackUnsubscribed,       onTrackUnsubscribed)
      .on(RoomEvent.TrackPublished,          onTrackPublished)
      .on(RoomEvent.ActiveSpeakersChanged,   onActiveSpeakersChanged)
      .on(RoomEvent.ConnectionQualityChanged, onConnectionQualityChanged)
      .on(RoomEvent.Disconnected,            onDisconnect)
      .on(RoomEvent.LocalTrackPublished,     onLocalTrackPublished)
      .on(RoomEvent.LocalTrackUnpublished,   onLocalTrackUnpublished);

    room.connect(serverUrl, token)
      .then(async () => {
        console.log('✅ Connecté à la room LiveKit:', room.name);
        await room.localParticipant.enableCameraAndMicrophone();
        refreshParticipants();
        refreshLocalParticipant(room);
        showMessage?.('Connecté à la session', 'success');
      })
      .catch(err => {
        console.error('❌ Erreur connexion LiveKit:', err);
        showMessage?.('Erreur de connexion au serveur vidéo', 'error');
      });

    return () => {
      room.disconnect();
      roomRef.current = null;
    };
  }, [enabled, token, serverUrl]);

  const toggleAudio = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return false;
    const next = !isAudioEnabled;
    console.log(`🎤 toggleAudio: ${isAudioEnabled} -> ${next}`);
    await room.localParticipant.setMicrophoneEnabled(next);
    setIsAudioEnabled(next);
    refreshLocalParticipant(room, { isAudioEnabled: next });
    return next;
  }, [isAudioEnabled, refreshLocalParticipant]);

  const toggleVideo = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;
    const next = !isVideoEnabled;
    await room.localParticipant.setCameraEnabled(next);
    setIsVideoEnabled(next);
    refreshLocalParticipant(room, { isVideoEnabled: next });
    return next;
  }, [isVideoEnabled, refreshLocalParticipant]);

  const toggleScreenShare = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;
    const next = !isScreenSharing;
    try {
      await room.localParticipant.setScreenShareEnabled(next);
      setIsScreenSharing(next);
      refreshLocalParticipant(room, { isScreenSharing: next });
      showMessage?.(next ? 'Partage d\'écran démarré' : 'Partage d\'écran arrêté', next ? 'success' : 'info');
      return next;
    } catch (e) {
      console.error('toggleScreenShare:', e);
      showMessage?.('Impossible de partager l\'écran', 'error');
      return isScreenSharing;
    }
  }, [isScreenSharing, refreshLocalParticipant, showMessage]);

  const sendData = useCallback((data) => {
    const room = roomRef.current;
    if (!room) return false;
    try {
      const enc = new TextEncoder();
      room.localParticipant.publishData(enc.encode(JSON.stringify(data)), { reliable: true });
      console.log('📤 Data envoyée:', data);
      return true;
    } catch (e) {
      console.warn('sendData error:', e);
      return false;
    }
  }, []);

  const onDataRef = useRef(null);
  useEffect(() => {
    const room = roomRef.current;
    if (!room) return;
    const handler = (payload) => {
      if (onDataRef.current) {
        try {
          const dec = new TextDecoder();
          const data = JSON.parse(dec.decode(payload));
          console.log('📨 Data reçue:', data);
          onDataRef.current(data);
        } catch (e) { 
          console.error('Erreur parsing data:', e);
        }
      }
    };
    room.on(RoomEvent.DataReceived, handler);
    return () => room.off(RoomEvent.DataReceived, handler);
  }, [enabled]);

  return {
    participants,
    localParticipant,
    activeSpeaker,
    localAudioStream,
    isAudioEnabled,
    isVideoEnabled,
    isScreenSharing,
    connectionQuality,
    toggleAudio,
    toggleVideo,
    toggleScreenShare,
    sendData,
    onDataRef,
    roomRef,
  };
};

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT PRINCIPAL
// ════════════════════════════════════════════════════════════════════════════
const CommunicationRoom = ({ user, onEnterRoom, onLeaveRoom }) => {

  // ── États principaux ──────────────────────────────────────────────────────
  const [sessions,        setSessions]        = useState([]);
  const [selectedSession, setSelectedSession] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isInRoom,        setIsInRoom]        = useState(false);
  const [message,         setMessage]         = useState('');
  const [livekitToken,    setLivekitToken]    = useState(null);
  const [isConnecting,    setIsConnecting]    = useState(false);

  // États création session
  const [newSessionTitle,       setNewSessionTitle]       = useState('');
  const [newSessionType,        setNewSessionType]        = useState('group');
  const [newSessionDescription, setNewSessionDescription] = useState('');
  const [isCreating,            setIsCreating]            = useState(false);
  const [newSessionAccessType,  setNewSessionAccessType]  = useState('public');

  // États modals accès par code
  const [createdJoinCode,    setCreatedJoinCode]    = useState(null);
  const [showCodeModal,      setShowCodeModal]      = useState(false);
  const [pendingLinkSession, setPendingLinkSession] = useState(null);
  const [enteredCode,        setEnteredCode]        = useState('');
  const [codeError,          setCodeError]          = useState('');
  const [isVerifyingCode,    setIsVerifyingCode]    = useState(false);

  // États UI salle
  const [isChatOpen,           setIsChatOpen]           = useState(typeof window !== 'undefined' ? window.innerWidth >= 768 : true);
  const [isFullscreen,         setIsFullscreen]         = useState(false);
  const [chatMessages,         setChatMessages]         = useState([]);
  const [newChatMessage,       setNewChatMessage]       = useState('');
  const [unreadMessagesCount,  setUnreadMessagesCount]  = useState(0);
  const [userRole,             setUserRole]             = useState('participant');
  const [waitingRoomUsers,     setWaitingRoomUsers]     = useState([]);
  const [showWaitingRoomModal, setShowWaitingRoomModal] = useState(false);
  const [isMutedAll,           setIsMutedAll]           = useState(false);
  const [isRaiseHand,          setIsRaiseHand]          = useState(false);
  
  // ✅ NOUVEAUX ÉTATS POUR LES LAYOUTS
  const [currentLayout, setCurrentLayout] = useState(LAYOUT_TYPES.GRID);
  const [previousLayout, setPreviousLayout] = useState(LAYOUT_TYPES.GRID);
  const [isPresenterMode, setIsPresenterMode] = useState(false);
  const [screenSharerId, setScreenSharerId] = useState(null);

  // ── État pour les informations des participants
  const [participantsInfo, setParticipantsInfo] = useState({});
  
  // ── État pour suivre les médecins présents
  const [doctorsInRoom, setDoctorsInRoom] = useState(new Set());

  // ── Référence à la room LiveKit
  const livekitRoomRef = useRef(null);

  // ── Référence et état pour ActiveSpeakerDetector
  const activeSpeakerDetectorRef = useRef(null);
  const [volumetricActiveSpeaker, setVolumetricActiveSpeaker] = useState(null);

  // ── États pour l'enregistrement
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const recordingTimerRef = useRef(null);

  // ── Suivi des participants
  const notifiedParticipantsRef = useRef(new Set());
  const previousParticipantsRef = useRef(new Set());

  // Références
  const fullscreenRef     = useRef(null);
  const chatContainerRef  = useRef(null);
  const currentSessionRef = useRef(null);

  // ── Détection mobile
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 768
  );
  
  // Debug flag
  const debug = process.env.NODE_ENV !== 'production';

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // ── Notifier le parent
  useEffect(() => {
    if (isInRoom) onEnterRoom?.();
    else          onLeaveRoom?.();
  }, [isInRoom, onEnterRoom, onLeaveRoom]);

  // ── Rôle utilisateur
  useEffect(() => {
    setUserRole(user?.userType === 'medecin' ? 'host' : 'participant');
  }, [user]);

  // ── Auto-clear message toast
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(''), 4000);
    return () => clearTimeout(t);
  }, [message]);

  // ── Scroll chat
  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [chatMessages]);

  // ── Fullscreen
  useEffect(() => {
    const fn = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', fn);
    return () => document.removeEventListener('fullscreenchange', fn);
  }, []);

  // ── Unread messages
  useEffect(() => {
    if (!isChatOpen) {
      setUnreadMessagesCount(chatMessages.filter(m => !m.isOwn && m.type !== 'system').length);
    } else {
      setUnreadMessagesCount(0);
    }
  }, [chatMessages, isChatOpen]);

  // ── Nettoyage enregistrement
  useEffect(() => {
    return () => {
      if (isRecording && mediaRecorderRef.current) {
        if (mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.stop();
        }
        if (recordingTimerRef.current) {
          clearInterval(recordingTimerRef.current);
        }
        setIsRecording(false);
        setRecordingDuration(0);
      }
    };
  }, [isRecording]);

  // ── showMessage helper
  const showMessage = useCallback((msg, type = 'info') => {
    const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
    setMessage(`${icons[type] || 'ℹ️'} ${msg}`);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) fullscreenRef.current?.requestFullscreen?.();
    else document.exitFullscreen?.();
  }, []);

  // ══════════════════════════════════════════════════════════════════════════
  // ACTIVE SPEAKER DETECTOR - INITIALISATION
  // ══════════════════════════════════════════════════════════════════════════
  
  useEffect(() => {
    if (!isInRoom) return;

    console.log('🎤 Initialisation ActiveSpeakerDetector...');

    activeSpeakerDetectorRef.current = new ActiveSpeakerDetector({
      volumeThreshold: 0.05,
      analysisInterval: 100,
      speakerChangeCooldown: 500,
      minSpeakingTime: 300,
      maxSilenceTime: 1000,
      debug: debug,
      
      onActiveSpeakerChange: (newSpeakerId, previousSpeakerId) => {
        if (debug) {
          console.log(`🎤 NOUVEL ORATEUR: ${newSpeakerId} (était: ${previousSpeakerId})`);
        }
        setVolumetricActiveSpeaker(newSpeakerId);
        
        // Mettre à jour les participants pour afficher qui parle
        setParticipantsInfo(prev => {
          const updated = { ...prev };
          if (previousSpeakerId) {
            updated[previousSpeakerId] = { ...updated[previousSpeakerId], isSpeaking: false };
          }
          if (newSpeakerId) {
            updated[newSpeakerId] = { ...updated[newSpeakerId], isSpeaking: true };
          }
          return updated;
        });
      },
      
      onSpeakingStatusChange: (peerId, isSpeaking, volume) => {
        if (debug && isSpeaking) {
          console.log(`🗣️ ${peerId} parle (volume: ${volume.toFixed(3)})`);
        }
        
        setParticipantsInfo(prev => ({
          ...prev,
          [peerId]: { ...prev[peerId], isSpeaking, speakingVolume: volume }
        }));
      }
    });

    return () => {
      if (activeSpeakerDetectorRef.current) {
        activeSpeakerDetectorRef.current.destroy();
        activeSpeakerDetectorRef.current = null;
      }
    };
  }, [isInRoom, debug]);

  // ══════════════════════════════════════════════════════════════════════════
  // ENREGISTREMENT DES PARTICIPANTS DANS ActiveSpeakerDetector
  // ══════════════════════════════════════════════════════════════════════════

  // Enregistrer les participants distants
  useEffect(() => {
    if (!activeSpeakerDetectorRef.current || !isInRoom) return;

    console.log(`📝 Enregistrement des ${livekit.participants.length} participants dans ActiveSpeakerDetector...`);

    livekit.participants.forEach(participant => {
      // Vérifier si déjà enregistré
      const existingPeers = activeSpeakerDetectorRef.current?.getAllPeers() || [];
      const alreadyRegistered = existingPeers.some(p => p.peerId === participant.id);
      
      if (!alreadyRegistered && participant.stream) {
        activeSpeakerDetectorRef.current?.registerPeer(
          participant.id,
          null,
          participant.stream
        );
        console.log(`✅ Participant ${participant.id} (${participant.name}) enregistré`);
      } else if (!alreadyRegistered && participant.audioTrack?.mediaStream) {
        activeSpeakerDetectorRef.current?.registerPeer(
          participant.id,
          null,
          participant.audioTrack.mediaStream
        );
        console.log(`✅ Participant ${participant.id} (${participant.name}) enregistré via audioTrack`);
      }
    });
  }, [livekit.participants, isInRoom]);

  // Enregistrer le participant local
  useEffect(() => {
    if (!activeSpeakerDetectorRef.current || !isInRoom) return;
    if (!livekit.localAudioStream) return;

    const existingPeers = activeSpeakerDetectorRef.current?.getAllPeers() || [];
    const alreadyRegistered = existingPeers.some(p => p.peerId === 'local');

    if (!alreadyRegistered) {
      activeSpeakerDetectorRef.current?.registerPeer('local', null, livekit.localAudioStream);
      console.log('✅ Participant local enregistré dans ActiveSpeakerDetector');
    }
  }, [livekit.localAudioStream, isInRoom]);

  // Désenregistrer les participants qui partent
  useEffect(() => {
    if (!activeSpeakerDetectorRef.current) return;

    const currentPeerIds = new Set(livekit.participants.map(p => p.id));
    currentPeerIds.add('local');

    const registeredPeers = activeSpeakerDetectorRef.current?.getAllPeers() || [];
    registeredPeers.forEach(peer => {
      if (!currentPeerIds.has(peer.peerId) && peer.peerId !== 'local') {
        activeSpeakerDetectorRef.current?.unregisterPeer(peer.peerId);
        console.log(`🗑️ Participant ${peer.peerId} désenregistré`);
      }
    });
  }, [livekit.participants]);

  // ══════════════════════════════════════════════════════════════════════════
  // LiveKit hook
  // ══════════════════════════════════════════════════════════════════════════
  
  const livekit = useLiveKitRoom({
    token:     livekitToken,
    serverUrl: LIVEKIT_URL,
    enabled:   isInRoom && !!livekitToken,
    showMessage,
    onRoomRef: (ref) => { livekitRoomRef.current = ref?.current; },
    onDisconnected: () => {
      setLivekitToken(null);
      setIsInRoom(false);
      setSelectedSession(null);
      currentSessionRef.current = null;
      setChatMessages([]);
      setParticipantsInfo({});
      setDoctorsInRoom(new Set());
      setVolumetricActiveSpeaker(null);
      showMessage('Déconnecté de la session', 'info');
    },
  });

  // ══════════════════════════════════════════════════════════════════════════
  // DÉTECTION AUTOMATIQUE DES LAYOUTS
  // ══════════════════════════════════════════════════════════════════════════

  useEffect(() => {
    if (!isInRoom) return;

    const checkScreenSharing = () => {
      const hasScreenShare = livekit.participants.some(p => p.isScreenSharing) || 
                             (livekit.localParticipant?.isScreenSharing || false);
      
      if (hasScreenShare && !isPresenterMode) {
        setPreviousLayout(currentLayout);
        setCurrentLayout(LAYOUT_TYPES.PRESENTER);
        setIsPresenterMode(true);
        
        const sharer = livekit.participants.find(p => p.isScreenSharing) || livekit.localParticipant;
        if (sharer) setScreenSharerId(sharer.id);
        
        const sharerName = sharer?.name || 'Quelqu\'un';
        sendSystemNotification(`📺 ${sharerName} partage son écran`, 'info');
      } 
      else if (!hasScreenShare && isPresenterMode) {
        setCurrentLayout(previousLayout);
        setIsPresenterMode(false);
        setScreenSharerId(null);
        sendSystemNotification(`📺 Partage d'écran arrêté`, 'info');
      }
    };
    
    const interval = setInterval(checkScreenSharing, 2000);
    return () => clearInterval(interval);
  }, [isInRoom, livekit.participants, livekit.localParticipant, isPresenterMode, currentLayout, previousLayout]);

  // ══════════════════════════════════════════════════════════════════════════
  // NOTIFICATIONS SYSTEME
  // ══════════════════════════════════════════════════════════════════════════

  const currentUserId = user?._id?.toString() || user?.id?.toString();
  const currentUserType = user?.userType;

  const sendSystemNotification = useCallback((message, type = 'info', metadata = {}) => {
    const systemMsg = {
      id: `system-${Date.now()}-${Math.random()}`,
      type: 'system',
      message: message,
      timestamp: new Date().toISOString(),
      notificationType: type,
      isPrivate: false,
      targetUserId: null,
      senderId: currentUserId,
      ...metadata
    };
    
    setChatMessages(prev => [...prev, systemMsg]);
    livekit.sendData(systemMsg);
  }, [livekit, currentUserId]);

  const notifyHandRaised = useCallback((userId, userName) => {
    const systemMsg = {
      id: `system-${Date.now()}-${Math.random()}`,
      type: 'system',
      message: `✋ ${userName} a levé la main`,
      timestamp: new Date().toISOString(),
      notificationType: 'hand_raised',
      targetUserId: userId,
      isPrivate: false,
      senderId: currentUserId,
      isHandRaised: true
    };
    
    setChatMessages(prev => [...prev, systemMsg]);
    livekit.sendData(systemMsg);
    
    setParticipantsInfo(prev => ({
      ...prev,
      [userId]: { ...prev[userId], isHandRaised: true }
    }));
    
    if (userRole === 'host') {
      try {
        const audio = new Audio('/sounds/hand-raise.mp3');
        audio.volume = 0.5;
        audio.play().catch(() => {});
      } catch(e) {}
    }
  }, [livekit, currentUserId, userRole]);

  const notifyHandLowered = useCallback((userId, userName) => {
    const systemMsg = {
      id: `system-${Date.now()}-${Math.random()}`,
      type: 'system',
      message: `✋ ${userName} a baissé la main`,
      timestamp: new Date().toISOString(),
      notificationType: 'hand_lowered',
      targetUserId: userId,
      isPrivate: false,
      senderId: currentUserId,
      isHandRaised: false
    };
    
    setChatMessages(prev => [...prev, systemMsg]);
    livekit.sendData(systemMsg);
    
    setParticipantsInfo(prev => ({
      ...prev,
      [userId]: { ...prev[userId], isHandRaised: false }
    }));
  }, [livekit, currentUserId]);

  const notifyMicrophoneToggled = useCallback((userId, userName, isEnabled) => {
    const message = isEnabled 
      ? `🎤 ${userName} a activé son micro` 
      : `🔇 ${userName} a désactivé son micro`;
    
    const systemMsg = {
      id: `system-${Date.now()}-${Math.random()}`,
      type: 'system',
      message: message,
      timestamp: new Date().toISOString(),
      notificationType: 'microphone_toggled',
      targetUserId: userId,
      isEnabled: isEnabled,
      isPrivate: false,
      senderId: currentUserId,
    };
    
    setChatMessages(prev => [...prev, systemMsg]);
    livekit.sendData(systemMsg);
    
    setParticipantsInfo(prev => ({
      ...prev,
      [userId]: { ...prev[userId], isAudioEnabled: isEnabled }
    }));
  }, [livekit, currentUserId]);

  const notifyRecordingStart = useCallback((userName) => {
    sendSystemNotification(`🔴 ${userName} a démarré un enregistrement de la session`, 'warning');
  }, [sendSystemNotification]);

  const notifyRecordingStop = useCallback((userName) => {
    sendSystemNotification(`⏹️ ${userName} a arrêté l'enregistrement de la session`, 'info');
  }, [sendSystemNotification]);

  const notifyParticipantJoined = useCallback((userId, userName, userTypeParticipant = 'patient') => {
    setParticipantsInfo(prev => ({
      ...prev,
      [userId]: { 
        userName: userName,
        isHandRaised: false,
        isAudioEnabled: true,
        isVideoEnabled: true,
        isScreenSharing: false,
        isSpeaking: false,
        connectionQuality: 'good',
        role: userTypeParticipant === 'medecin' ? 'host' : 'participant',
        userType: userTypeParticipant
      }
    }));
    
    sendSystemNotification(`👤 ${userName} a rejoint la session`, 'success');
  }, [sendSystemNotification]);

  const notifyParticipantLeft = useCallback((userId, userName) => {
    setParticipantsInfo(prev => {
      const newInfo = { ...prev };
      delete newInfo[userId];
      return newInfo;
    });
    
    sendSystemNotification(`👋 ${userName} a quitté la session`, 'info');
  }, [sendSystemNotification]);

  // ── Surveillance des arrivées/départs
  useEffect(() => {
    if (!isInRoom) return;
    
    const checkParticipants = () => {
      const currentIds = new Set(livekit.participants.map(p => p.id));
      
      livekit.participants.forEach(participant => {
        if (!notifiedParticipantsRef.current.has(participant.id) && !participant.isLocal) {
          notifiedParticipantsRef.current.add(participant.id);
          const userTypeDetected = participant.name?.toLowerCase().includes('medecin') || 
                                   participant.name?.toLowerCase().includes('doctor') ? 'medecin' : 'patient';
          notifyParticipantJoined(participant.id, participant.name, userTypeDetected);
          
          // Enregistrer dans ActiveSpeakerDetector
          if (activeSpeakerDetectorRef.current && participant.stream) {
            activeSpeakerDetectorRef.current.registerPeer(participant.id, null, participant.stream);
          }
        }
      });
      
      previousParticipantsRef.current.forEach(participantId => {
        const participant = livekit.participants.find(p => p.id === participantId);
        if (!currentIds.has(participantId) && participant && !participant.isLocal) {
          notifyParticipantLeft(participantId, participant.name);
          notifiedParticipantsRef.current.delete(participantId);
          
          // Désenregistrer de ActiveSpeakerDetector
          if (activeSpeakerDetectorRef.current) {
            activeSpeakerDetectorRef.current.unregisterPeer(participantId);
          }
        }
      });
      
      previousParticipantsRef.current.clear();
      livekit.participants.forEach(p => previousParticipantsRef.current.add(p.id));
    };
    
    const interval = setInterval(checkParticipants, 2000);
    return () => clearInterval(interval);
  }, [isInRoom, livekit.participants, notifyParticipantJoined, notifyParticipantLeft]);

  // ── Mise à jour médecins présents
  useEffect(() => {
    const doctors = new Set();
    Object.entries(participantsInfo).forEach(([id, info]) => {
      if (info.userType === 'medecin' || info.role === 'host') {
        doctors.add(id);
      }
    });
    setDoctorsInRoom(doctors);
  }, [participantsInfo]);

  // ══════════════════════════════════════════════════════════════════════════
  // GESTION DES COMMANDES DE MUTE
  // ══════════════════════════════════════════════════════════════════════════

  const handleMuteAll = useCallback(() => {
    console.log('🔇 handleMuteAll appelé');
    
    const sessionCreatorId = selectedSession?.creator?._id?.toString() || selectedSession?.creatorId;
    const currentUserIdStr = currentUserId;
    
    if (sessionCreatorId !== currentUserIdStr && currentUserType !== 'admin') {
      const doctorsArray = Array.from(doctorsInRoom);
      if (doctorsArray.length > 0 && doctorsArray[0] !== currentUserIdStr) {
        showMessage('Seul le médecin principal peut couper tous les micros', 'warning');
        return;
      }
    }
    
    const participantsToMute = livekit.participants.filter(p => {
      const participantInfo = participantsInfo[p.id];
      if (participantInfo?.userType === 'medecin' || participantInfo?.role === 'host') {
        return false;
      }
      return true;
    });
    
    if (participantsToMute.length === 0) {
      showMessage('Aucun participant à muter', 'info');
      return;
    }
    
    const senderName = `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Le médecin';
    
    participantsToMute.forEach(p => {
      const muteCommand = {
        type: 'mute_command',
        action: 'mute',
        targetUserId: p.id,
        senderId: currentUserId,
        senderName: senderName,
        timestamp: Date.now()
      };
      livekit.sendData(muteCommand);
      console.log(`📤 Commande mute envoyée à ${p.id} (${p.name})`);
    });
    
    setParticipantsInfo(prev => {
      const newInfo = { ...prev };
      participantsToMute.forEach(p => {
        newInfo[p.id] = { ...newInfo[p.id], isAudioEnabled: false };
      });
      return newInfo;
    });
    
    setIsMutedAll(true);
    sendSystemNotification(`🔇 ${senderName} a coupé tous les micros`, 'warning');
    showMessage(`Commande envoyée à ${participantsToMute.length} participant(s)`, 'success');
  }, [livekit.participants, participantsInfo, currentUserId, currentUserType, user, doctorsInRoom, selectedSession, sendSystemNotification, showMessage]);

  const handleUnmuteAll = useCallback(() => {
    console.log('🎤 handleUnmuteAll appelé');
    
    const sessionCreatorId = selectedSession?.creator?._id?.toString() || selectedSession?.creatorId;
    const currentUserIdStr = currentUserId;
    
    if (sessionCreatorId !== currentUserIdStr && currentUserType !== 'admin') {
      const doctorsArray = Array.from(doctorsInRoom);
      if (doctorsArray.length > 0 && doctorsArray[0] !== currentUserIdStr) {
        showMessage('Seul le médecin principal peut réactiver tous les micros', 'warning');
        return;
      }
    }
    
    const participantsToUnmute = livekit.participants.filter(p => {
      const participantInfo = participantsInfo[p.id];
      if (participantInfo?.isAudioEnabled === false && participantInfo?.userType !== 'medecin') {
        return true;
      }
      return false;
    });
    
    if (participantsToUnmute.length === 0) {
      showMessage('Aucun participant à démuter', 'info');
      return;
    }
    
    const senderName = `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Le médecin';
    
    participantsToUnmute.forEach(p => {
      const unmuteCommand = {
        type: 'mute_command',
        action: 'unmute',
        targetUserId: p.id,
        senderId: currentUserId,
        senderName: senderName,
        timestamp: Date.now()
      };
      livekit.sendData(unmuteCommand);
      console.log(`📤 Commande unmute envoyée à ${p.id} (${p.name})`);
    });
    
    setParticipantsInfo(prev => {
      const newInfo = { ...prev };
      participantsToUnmute.forEach(p => {
        newInfo[p.id] = { ...newInfo[p.id], isAudioEnabled: true };
      });
      return newInfo;
    });
    
    setIsMutedAll(false);
    sendSystemNotification(`🎤 ${senderName} a réactivé tous les micros`, 'info');
    showMessage(`Commande envoyée à ${participantsToUnmute.length} participant(s)`, 'success');
  }, [livekit.participants, participantsInfo, currentUserId, currentUserType, user, doctorsInRoom, selectedSession, sendSystemNotification, showMessage]);

  // ══════════════════════════════════════════════════════════════════════════
  // RÉCEPTION DES MESSAGES DATACHANNEL
  // ══════════════════════════════════════════════════════════════════════════
  useEffect(() => {
    livekit.onDataRef.current = (data) => {
      console.log('📨 Message reçu dans CommunicationRoom:', data);
      
      if (data.type === 'mute_command') {
        console.log(`🔇 Commande mute reçue: action=${data.action}, target=${data.targetUserId}, current=${currentUserId}`);
        
        if (data.targetUserId === currentUserId) {
          if (currentUserType === 'medecin') {
            console.log('👨‍⚕️ Médecin, commande mute ignorée');
            return;
          }
          
          setTimeout(async () => {
            try {
              if (data.action === 'mute') {
                if (livekit.isAudioEnabled) {
                  console.log('🔇 Exécution: coupure du micro');
                  await livekit.toggleAudio();
                  showMessage(`${data.senderName} a coupé votre micro`, 'warning');
                }
              } else if (data.action === 'unmute') {
                if (!livekit.isAudioEnabled) {
                  console.log('🎤 Exécution: réactivation du micro');
                  await livekit.toggleAudio();
                  showMessage(`${data.senderName} a réactivé votre micro`, 'info');
                }
              }
            } catch (error) {
              console.error('❌ Erreur lors de l\'exécution de la commande mute:', error);
            }
          }, 100);
        }
        return;
      }
      
      if (data.type === 'chat') {
        setChatMessages(prev => {
          if (prev.some(m => m.id === data.id)) return prev;
          return [...prev, { ...data, isOwn: false }];
        });
        return;
      }
      
      if (data.type === 'system') {
        setChatMessages(prev => {
          if (prev.some(m => m.id === data.id)) return prev;
          if (data.senderId === currentUserId) return prev;
          return [...prev, data];
        });
        
        if (data.notificationType === 'hand_raised' && data.targetUserId) {
          setParticipantsInfo(prev => ({
            ...prev,
            [data.targetUserId]: { ...prev[data.targetUserId], isHandRaised: true }
          }));
        }
        
        if (data.notificationType === 'hand_lowered' && data.targetUserId) {
          setParticipantsInfo(prev => ({
            ...prev,
            [data.targetUserId]: { ...prev[data.targetUserId], isHandRaised: false }
          }));
        }
        
        if (data.notificationType === 'microphone_toggled' && data.targetUserId) {
          setParticipantsInfo(prev => ({
            ...prev,
            [data.targetUserId]: { ...prev[data.targetUserId], isAudioEnabled: data.isEnabled }
          }));
        }
      }
    };
  }, [livekit.onDataRef, currentUserId, currentUserType, livekit.isAudioEnabled, livekit.toggleAudio, showMessage]);

  // ── Sync temps-réel sessions
  useCommunicationSync({
    autoConnect: !isInRoom,
    debug: false,
    onSessionCreated: (session) => {
      setSessions(prev => {
        if (prev.some(s => s.sessionId === session.sessionId || s.id === session.id)) return prev;
        if (session.accessType === 'private') return prev;
        return [session, ...prev];
      });
    },
    onSessionUpdated: (session) => {
      if (session.status === 'ended') {
        setSessions(prev => prev.filter(s => s.sessionId !== session.sessionId && s.id !== session.id));
      } else {
        setSessions(prev => prev.map(s =>
          (s.sessionId === session.sessionId || s.id === session.id) ? { ...s, ...session } : s
        ));
      }
    },
    onSessionDeleted: (sessionId) => {
      setSessions(prev => prev.filter(s => s.sessionId !== sessionId && s.id !== sessionId));
    },
    onParticipantCountChanged: (sessionId, currentParticipants) => {
      setSessions(prev => prev.map(s =>
        (s.sessionId === sessionId || s.id === sessionId) ? { ...s, currentParticipants } : s
      ));
    },
  });

  // ── Chargement sessions
  const fetchSessions = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${API_BASE_URL}/communications/sessions/available`, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 10000,
      });
      setSessions(res.data.data.sessions || []);
    } catch (e) {
      console.error('Erreur chargement sessions:', e);
      showMessage('Erreur de chargement des sessions', 'error');
    }
  }, [showMessage]);

  useEffect(() => { if (!isInRoom) fetchSessions(); }, [isInRoom, fetchSessions]);

  // ── Rejoindre une session
  const joinRoom = useCallback(async (session) => {
    setIsConnecting(true);
    try {
      const authToken = localStorage.getItem('token');

      await axios.post(
        `${API_BASE_URL}/communications/sessions/${session.id || session._id}/join`,
        { userRole },
        { headers: { Authorization: `Bearer ${authToken}` }, timeout: 10000 }
      ).catch(err => {
        if (err.response?.status !== 401) throw err;
        showMessage('En attente d\'autorisation du médecin...', 'warning');
      });

      const roomName = session.sessionId || session.id || session._id;
      if (!roomName) throw new Error('sessionId introuvable');

      const userId = user?._id?.toString() || user?.id?.toString();
      if (!userId) throw new Error('userId introuvable');

      const displayName = `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Participant';

      const res = await axios.post(
        `${API_BASE_URL}/livekit/token`,
        { roomName, participantId: userId, participantName: displayName },
        { headers: { Authorization: `Bearer ${authToken}` } }
      );

      if (!res.data.success) throw new Error(res.data.message || 'Token invalide');

      currentSessionRef.current = session;
      setSelectedSession(session);
      setChatMessages([]);
      setParticipantsInfo({});
      setVolumetricActiveSpeaker(null);
      setLivekitToken(res.data.token);
      setIsInRoom(true);
      
      notifiedParticipantsRef.current.clear();
      previousParticipantsRef.current.clear();
      
    } catch (error) {
      console.error('Erreur joinRoom:', error);
      const msg = error.response?.data?.message || error.message || '';
      if (error.response?.status === 403) showMessage('Session pleine ou accès refusé', 'error');
      else showMessage(`Impossible de rejoindre. ${msg}`, 'error');
    } finally {
      setIsConnecting(false);
    }
  }, [user, userRole, showMessage]);

  // ── Quitter la salle
  const leaveRoom = useCallback(async () => {
    if (isRecording && mediaRecorderRef.current) {
      if (mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
      }
      setIsRecording(false);
      setRecordingDuration(0);
    }

    // Nettoyer ActiveSpeakerDetector
    if (activeSpeakerDetectorRef.current) {
      activeSpeakerDetectorRef.current.destroy();
      activeSpeakerDetectorRef.current = null;
    }

    try {
      const authToken = localStorage.getItem('token');
      const session = currentSessionRef.current;
      if (session) {
        await axios.post(
          `${API_BASE_URL}/communications/sessions/${session.id || session._id}/leave`,
          {},
          { headers: { Authorization: `Bearer ${authToken}` } }
        ).catch(() => {});
      }
    } finally {
      setLivekitToken(null);
      setIsInRoom(false);
      setSelectedSession(null);
      currentSessionRef.current = null;
      setChatMessages([]);
      setParticipantsInfo({});
      setDoctorsInRoom(new Set());
      setVolumetricActiveSpeaker(null);
    }
  }, [isRecording]);

  // ── Créer une session
  const createSession = useCallback(async () => {
    if (!newSessionTitle.trim()) return;
    setIsCreating(true);
    try {
      const authToken = localStorage.getItem('token');
      const res = await axios.post(
        `${API_BASE_URL}/communications/sessions`,
        {
          title:       newSessionTitle.trim(),
          sessionType: newSessionType,
          description: newSessionDescription.trim(),
          accessType:  newSessionAccessType,
        },
        { headers: { Authorization: `Bearer ${authToken}` } }
      );

      const created = res.data.data?.session || res.data.session;
      setShowCreateModal(false);
      setNewSessionTitle('');
      setNewSessionDescription('');

      if (newSessionAccessType === 'link_only' && created?.joinCode) {
        currentSessionRef.current = created;
        setCreatedJoinCode(created.joinCode);
        return;
      }
      showMessage('Session créée avec succès', 'success');
      await fetchSessions();
    } catch (e) {
      console.error('Erreur création session:', e);
      showMessage('Erreur lors de la création', 'error');
    } finally {
      setIsCreating(false);
    }
  }, [newSessionTitle, newSessionType, newSessionDescription, newSessionAccessType, fetchSessions, showMessage]);

  // ── Chat
  const sendChatMessage = useCallback(() => {
    if (!newChatMessage.trim()) return;
    const msg = {
      id:        `${Date.now()}-local`,
      type:      'chat',
      userId:    user?._id || user?.id || 'local',
      userName:  `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Vous',
      message:   newChatMessage.trim(),
      timestamp: new Date().toISOString(),
      isOwn:     true,
    };
    livekit.sendData(msg);
    setChatMessages(prev => [...prev, msg]);
    setNewChatMessage('');
  }, [newChatMessage, user, livekit]);

  // ══════════════════════════════════════════════════════════════════════════
  // ENREGISTREMENT
  // ══════════════════════════════════════════════════════════════════════════
  
  const formatDuration = useCallback((seconds) => {
    if (!seconds && seconds !== 0) return '00:00';
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hours > 0) {
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }, []);

  const toggleRecording = useCallback(async () => {
    const userName = `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Un participant';
    
    if (isRecording) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
      setIsRecording(false);
      setRecordingDuration(0);
      showMessage('✅ Enregistrement arrêté', 'info');
      notifyRecordingStop(userName);
      return;
    }
    
    try {
      const userConfirmed = window.confirm(
        "🔴 ATTENTION : Vous allez démarrer un enregistrement de cette session.\n\n" +
        "Conformément aux obligations légales en télémédecine :\n\n" +
        "✓ Tous les participants seront notifiés\n" +
        "✓ L'enregistrement inclut la vidéo, l'audio et le chat\n" +
        "✓ Les participants peuvent demander l'arrêt à tout moment\n" +
        "✓ La vidéo sera conservée conformément au RGPD\n\n" +
        "Souhaitez-vous continuer ?"
      );
      
      if (!userConfirmed) {
        showMessage('Enregistrement annulé', 'info');
        return;
      }
      
      showMessage('🎥 Préparation de l\'enregistrement...', 'info');
      
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: 'browser', logicalSurface: true, cursor: 'always' },
        audio: { echoCancellation: false, noiseSuppression: false, sampleRate: 48000, channelCount: 2 },
        preferCurrentTab: true
      });
      
      if (stream.getTracks().length === 0) throw new Error('Aucun flux capturé');
      
      const getSupportedMimeType = () => {
        const types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
        for (const type of types) if (MediaRecorder.isTypeSupported(type)) return type;
        return 'video/webm';
      };
      
      const mimeType = getSupportedMimeType();
      const recorder = new MediaRecorder(stream, { mimeType });
      recordedChunksRef.current = [];
      
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) recordedChunksRef.current.push(event.data);
      };
      
      recorder.onstop = () => {
        if (recordedChunksRef.current.length === 0) {
          showMessage('Aucune donnée enregistrée', 'warning');
          return;
        }
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const sessionTitle = selectedSession?.title || 'session';
        const sanitizedTitle = sessionTitle.replace(/[^a-z0-9]/gi, '_').toLowerCase();
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        a.download = `telemed-${sanitizedTitle}-${timestamp}.webm`;
        a.href = url;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        stream.getTracks().forEach(track => track.stop());
        showMessage('📁 Enregistrement sauvegardé', 'success');
      };
      
      recorder.onerror = (event) => {
        console.error('❌ Erreur MediaRecorder:', event.error);
        showMessage(`Erreur d'enregistrement: ${event.error?.message || 'inconnue'}`, 'error');
        setIsRecording(false);
        setRecordingDuration(0);
        if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      };
      
      recorder.start(1000);
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      
      let seconds = 0;
      recordingTimerRef.current = setInterval(() => {
        seconds++;
        setRecordingDuration(seconds);
      }, 1000);
      
      notifyRecordingStart(userName);
      showMessage('📹 Enregistrement démarré - sélectionnez "Cet onglet"', 'success');
      
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (isRecording) toggleRecording();
      });
      
    } catch (error) {
      console.error('❌ Erreur toggleRecording:', error);
      if (error.name === 'NotAllowedError') {
        showMessage('Permission refusée. Impossible d\'enregistrer.', 'warning');
      } else if (error.name === 'NotFoundError') {
        showMessage('Aucune source d\'enregistrement trouvée', 'error');
      } else {
        showMessage(`Erreur: ${error.message}`, 'error');
      }
      setIsRecording(false);
      setRecordingDuration(0);
    }
  }, [isRecording, selectedSession, user, notifyRecordingStart, notifyRecordingStop, showMessage]);

  // ══════════════════════════════════════════════════════════════════════════
  // WRAPPERS DES CONTROLES
  // ══════════════════════════════════════════════════════════════════════════

  const handleToggleAudio = useCallback(async () => {
    const newState = await livekit.toggleAudio();
    const userId = user?._id?.toString() || user?.id?.toString();
    const userName = `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Un participant';
    notifyMicrophoneToggled(userId, userName, newState);
  }, [livekit.toggleAudio, user, notifyMicrophoneToggled]);

  const handleToggleVideo = useCallback(async () => {
    await livekit.toggleVideo();
  }, [livekit.toggleVideo]);

  const handleToggleRaiseHand = useCallback(() => {
    const newState = !isRaiseHand;
    setIsRaiseHand(newState);
    const userId = user?._id?.toString() || user?.id?.toString();
    const userName = `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Un participant';
    if (newState) {
      notifyHandRaised(userId, userName);
    } else {
      notifyHandLowered(userId, userName);
    }
  }, [isRaiseHand, user, notifyHandRaised, notifyHandLowered]);

  // ── renderParticipant avec rôle pour les layouts
  const renderParticipant = useCallback((participant, style = {}) => {
    const syncedInfo = participantsInfo[participant.id] || {};
    
    const enrichedParticipant = {
      ...participant,
      isHandRaised: syncedInfo.isHandRaised ?? participant.isHandRaised ?? false,
      isAudioEnabled: syncedInfo.isAudioEnabled ?? participant.isAudioEnabled ?? true,
      isSpeaking: syncedInfo.isSpeaking ?? participant.isSpeaking ?? false,
      role: syncedInfo.role === 'host' || participant.role === 'host' 
        ? 'host' 
        : (user?.userType === 'medecin' && participant.isLocal ? 'host' : 'participant'),
    };
    
    return (
      <LiveKitVideo
        key={enrichedParticipant.id}
        participant={enrichedParticipant}
        style={style}
      />
    );
  }, [participantsInfo, user]);

  // ── Participants avec activeSpeaker synchronisé (utilise volumetricActiveSpeaker)
  const participantsWithSpeaker = useMemo(() =>
    livekit.participants.map(p => ({
      ...p,
      isSpeaking: p.id === (volumetricActiveSpeaker || livekit.activeSpeaker),
      isHandRaised: participantsInfo[p.id]?.isHandRaised ?? p.isHandRaised ?? false,
      isAudioEnabled: participantsInfo[p.id]?.isAudioEnabled ?? p.isAudioEnabled ?? true,
      role: participantsInfo[p.id]?.role === 'host' 
        ? 'host' 
        : (p.role === 'host' ? 'host' : 'participant'),
    }))
  , [livekit.participants, volumetricActiveSpeaker, livekit.activeSpeaker, participantsInfo]);

  const localParticipantWithSpeaker = useMemo(() => {
    if (!livekit.localParticipant) return null;
    return {
      ...livekit.localParticipant,
      isHandRaised: isRaiseHand,
      isSpeaking: (volumetricActiveSpeaker || livekit.activeSpeaker) === livekit.localParticipant?.id,
      isAudioEnabled: livekit.isAudioEnabled,
      role: user?.userType === 'medecin' ? 'host' : 'participant',
    };
  }, [livekit.localParticipant, volumetricActiveSpeaker, livekit.activeSpeaker, isRaiseHand, livekit.isAudioEnabled, user]);

  const participantCount = participantsWithSpeaker.length + (localParticipantWithSpeaker ? 1 : 0);

  // ══════════════════════════════════════════════════════════════════════════
  // CSS GLOBAL
  // ══════════════════════════════════════════════════════════════════════════
  const globalStyles = `
    @keyframes fadeIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
    @keyframes pulse  { 0%,100%{opacity:1} 50%{opacity:.6} }
    @keyframes spin   { to{transform:rotate(360deg)} }

    .btn-tertiary {
      background:rgba(255,255,255,.1);color:white;
      border:1px solid rgba(255,255,255,.2);border-radius:8px;
      padding:8px 14px;font-weight:500;cursor:pointer;
      transition:all .2s;display:inline-flex;align-items:center;gap:4px;font-size:.85rem;
    }
    .btn-tertiary:hover{background:rgba(255,255,255,.2)}
    .btn-danger{
      background:linear-gradient(135deg,#EF4444,#DC2626);color:white;
      border:none;border-radius:8px;padding:8px 14px;
      font-weight:600;cursor:pointer;transition:all .2s;
      display:inline-flex;align-items:center;gap:4px;font-size:.85rem;
    }
    .btn-danger:hover{opacity:.9;transform:translateY(-1px)}
    .btn-warning{
      background:linear-gradient(135deg,#F59E0B,#D97706);color:white;
      border:none;border-radius:8px;padding:8px 14px;
      font-weight:600;cursor:pointer;font-size:.85rem;
      display:inline-flex;align-items:center;gap:4px;
    }
    .fullscreen-mode{position:fixed!important;top:0;left:0;width:100vw;height:100vh;z-index:99999}

    .comm-container{max-width:1100px;margin:0 auto;padding:1.5rem}
    .comm-header{display:flex;justify-content:space-between;align-items:center;margin-bottom:2rem;flex-wrap:wrap;gap:1rem}
    .comm-title{font-size:1.6rem;font-weight:800;color:#1F2937;margin:0}
    .comm-subtitle{color:#6B7280;font-size:.9rem;margin:.25rem 0 0}
    .comm-btn-create{
      background:linear-gradient(135deg,#3B82F6,#1D4ED8);color:white;
      border:none;border-radius:12px;padding:.75rem 1.5rem;
      font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:.5rem;
      font-size:.95rem;transition:all .2s;box-shadow:0 4px 14px rgba(59,130,246,.35);
    }
    .comm-btn-create:hover{transform:translateY(-2px);box-shadow:0 8px 20px rgba(59,130,246,.45)}
    .comm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:1.25rem}
    .comm-card{
      background:white;border-radius:16px;padding:1.5rem;
      border:1px solid #E5E7EB;transition:all .3s;animation:fadeIn .4s ease-out;
      box-shadow:0 2px 8px rgba(0,0,0,.06);
    }
    .comm-card:hover{transform:translateY(-4px);box-shadow:0 12px 32px rgba(0,0,0,.12)}
    .comm-empty{text-align:center;padding:4rem 2rem;color:#9CA3AF}
    .comm-field{margin-bottom:1rem}
    .comm-label{display:block;font-size:.875rem;font-weight:600;color:#374151;margin-bottom:.5rem}
    .comm-input{
      width:100%;padding:.75rem 1rem;border:1.5px solid #E5E7EB;
      border-radius:10px;font-size:.9rem;outline:none;transition:border .2s;
      box-sizing:border-box;font-family:inherit;
    }
    .comm-input:focus{border-color:#3B82F6}
    .comm-modal-overlay{
      position:fixed;inset:0;background:rgba(0,0,0,.5);
      display:flex;align-items:flex-end;justify-content:center;z-index:9999;padding:1rem;
    }
    @media(min-width:640px){.comm-modal-overlay{align-items:center}}
    .comm-modal{
      background:white;border-radius:20px 20px 0 0;padding:2rem;
      width:100%;max-width:480px;max-height:90vh;overflow-y:auto;
    }
    @media(min-width:640px){.comm-modal{border-radius:20px}}
    .comm-modal-handle{width:40px;height:4px;background:#E5E7EB;border-radius:2px;margin:0 auto 1.5rem}
    .comm-modal-actions{display:flex;gap:.75rem;margin-top:1.5rem}
    .comm-modal-cancel{
      flex:1;padding:.75rem;border:1.5px solid #E5E7EB;border-radius:10px;
      background:white;cursor:pointer;font-weight:600;color:#6B7280;
    }
    .comm-modal-submit{
      flex:2;padding:.75rem;background:linear-gradient(135deg,#3B82F6,#1D4ED8);
      color:white;border:none;border-radius:10px;cursor:pointer;font-weight:700;
      display:inline-flex;align-items:center;justify-content:center;gap:.5rem;
    }
    .comm-modal-submit:disabled{opacity:.6;cursor:not-allowed}
    .comm-access-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:.75rem}
    .comm-access-opt{
      border:1.5px solid #E5E7EB;border-radius:10px;padding:.75rem;
      cursor:pointer;text-align:center;transition:all .2s;
    }
    .comm-access-opt.selected{border-color:#3B82F6;background:rgba(59,130,246,.05)}
    .comm-access-opt-label{font-size:.8rem;font-weight:600;margin-top:.25rem;color:#374151}
    .comm-access-opt-desc {font-size:.7rem;color:#9CA3AF;margin-top:.1rem}
    .comm-info-box{display:flex;gap:.5rem;padding:.75rem;border-radius:8px;font-size:.8rem;margin-top:.5rem}
    .comm-info-link   {background:rgba(59,130,246,.08);color:#1D4ED8}
    .comm-info-private{background:rgba(239,68,68,.08);color:#DC2626}
    
    .comm-system-notification {
      background: rgba(59, 130, 246, 0.15);
      border-left: 3px solid #3B82F6;
      padding: 0.5rem 0.75rem;
      border-radius: 8px;
      font-size: 0.75rem;
      color: #94A3B8;
      text-align: center;
      width: 100%;
    }
    .comm-system-notification-warning {
      background: rgba(245, 158, 11, 0.15);
      border-left-color: #F59E0B;
      color: #FCD34D;
    }
    .comm-system-notification-error {
      background: rgba(239, 68, 68, 0.15);
      border-left-color: #EF4444;
      color: #FCA5A5;
    }
    .comm-system-notification-success {
      background: rgba(16, 185, 129, 0.15);
      border-left-color: #10B981;
      color: #6EE7B7;
    }
    
    @media(max-width:768px){
      .comm-container{padding:1rem}
      .comm-grid{grid-template-columns:1fr}
    }
  `;

  // ══════════════════════════════════════════════════════════════════════════
  // RENDU MODE SALLE
  // ══════════════════════════════════════════════════════════════════════════
  if (isInRoom && selectedSession) {
    return (
      <div
        ref={fullscreenRef}
        className={isFullscreen ? 'fullscreen-mode' : ''}
        style={{
          height: '100vh', maxHeight: '100vh',
          backgroundColor: '#0F172A',
          overflow: 'hidden', display: 'flex', flexDirection: 'column',
          position: 'relative', width: '100%',
        }}
      >
        <style>{globalStyles}</style>

        {/* ── EN-TÊTE ── */}
        <div style={{
          background: 'linear-gradient(135deg,rgba(59,130,246,.9),rgba(37,99,235,.9))',
          padding: isFullscreen ? '.75rem 1.25rem' : '1rem 1.5rem',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          borderBottom: '1px solid rgba(255,255,255,.2)',
          backdropFilter: 'blur(10px)', flexShrink: 0, gap: '.75rem',
        }}>
          <div style={{ display:'flex',alignItems:'center',gap:'.75rem',overflow:'hidden',flex:1 }}>
            <div style={{
              width:40,height:40,borderRadius:10,
              background:'rgba(255,255,255,.2)',
              display:'flex',alignItems:'center',justifyContent:'center',
              fontSize:'1.25rem',color:'white',flexShrink:0,
            }}>
              <i className="fas fa-video"></i>
            </div>
            <div style={{ overflow:'hidden' }}>
              <h2 style={{
                color:'white',fontSize:isFullscreen?'1rem':'1.25rem',
                fontWeight:'800',margin:0,
                whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis',
              }}>
                {selectedSession?.title || 'Session en cours'}
              </h2>
              <div style={{ display:'flex',gap:'1rem',marginTop:2,color:'rgba(255,255,255,.85)',fontSize:'.8rem',flexWrap:'wrap' }}>
                <span><i className="fas fa-users" style={{ marginRight:4 }}></i>{participantCount} participant(s)</span>
                <span style={{ background:'#10B981',borderRadius:10,padding:'0 8px',fontSize:'.7rem',fontWeight:700 }}>
                  🔴 EN DIRECT
                </span>
                {doctorsInRoom.size > 1 && (
                  <span style={{ background:'#8B5CF6',borderRadius:10,padding:'0 8px',fontSize:'.7rem',fontWeight:700 }}>
                    👨‍⚕️ {doctorsInRoom.size} médecins présents
                  </span>
                )}
                {isRecording && (
                  <span style={{ color:'#FECACA' }}>
                    <i className="fas fa-circle" style={{ animation:'pulse 1s infinite',marginRight:4 }}></i>
                    Enregistrement {formatDuration(recordingDuration)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Boutons de changement de layout */}
          <div style={{ display: 'flex', gap: '.5rem', marginRight: '0.5rem' }}>
            <button 
              onClick={() => setCurrentLayout(LAYOUT_TYPES.GRID)} 
              className="btn-tertiary"
              style={{ 
                background: currentLayout === LAYOUT_TYPES.GRID ? 'rgba(59,130,246,.4)' : 'rgba(255,255,255,.1)',
                padding: '.5rem .75rem',
                fontSize: '.75rem',
                display: isMobile && currentLayout !== LAYOUT_TYPES.GRID ? 'none' : 'flex'
              }}
              title="Vue grille"
            >
              <i className="fas fa-th"></i>
              {!isMobile && <span style={{ marginLeft: 4 }}>Grille</span>}
            </button>
            <button 
              onClick={() => setCurrentLayout(LAYOUT_TYPES.SPOTLIGHT)} 
              className="btn-tertiary"
              style={{ 
                background: currentLayout === LAYOUT_TYPES.SPOTLIGHT ? 'rgba(59,130,246,.4)' : 'rgba(255,255,255,.1)',
                padding: '.5rem .75rem',
                fontSize: '.75rem',
                display: isMobile && currentLayout !== LAYOUT_TYPES.SPOTLIGHT ? 'none' : 'flex'
              }}
              title="Vue spotlight (orateur mis en avant)"
            >
              <i className="fas fa-star-of-life"></i>
              {!isMobile && <span style={{ marginLeft: 4 }}>Spotlight</span>}
            </button>
            <button 
              onClick={() => setCurrentLayout(LAYOUT_TYPES.SPEAKER_VIEW)} 
              className="btn-tertiary"
              style={{ 
                background: currentLayout === LAYOUT_TYPES.SPEAKER_VIEW ? 'rgba(59,130,246,.4)' : 'rgba(255,255,255,.1)',
                padding: '.5rem .75rem',
                fontSize: '.75rem',
                display: isMobile && currentLayout !== LAYOUT_TYPES.SPEAKER_VIEW ? 'none' : 'flex'
              }}
              title="Vue présentateur (orateur principal)"
            >
              <i className="fas fa-user-circle"></i>
              {!isMobile && <span style={{ marginLeft: 4 }}>Speaker</span>}
            </button>
          </div>

          <div style={{ display: 'flex', gap: '.5rem', flexShrink: 0 }}>
            {userRole === 'host' && waitingRoomUsers.length > 0 && (
              <button onClick={() => setShowWaitingRoomModal(true)} className="btn-warning"
                style={{ padding: '.5rem .75rem', fontSize: '.75rem', animation: 'pulse 1s infinite' }}>
                <i className="fas fa-user-clock"></i>
                {!isMobile && ` (${waitingRoomUsers.length})`}
              </button>
            )}

            <button onClick={toggleFullscreen} className="btn-tertiary"
              style={{ padding: '.5rem .75rem', fontSize: '.75rem' }}>
              <i className={`fas fa-${isFullscreen ? 'compress' : 'expand'}`}></i>
            </button>

            <button onClick={() => setIsChatOpen(v => !v)} className="btn-tertiary"
              style={{ padding: '.5rem .75rem', fontSize: '.75rem', position: 'relative' }}>
              <i className={`fas fa-${isChatOpen ? 'comments' : 'comment-alt'}`}></i>
              {!isChatOpen && unreadMessagesCount > 0 && (
                <span style={{
                  position:'absolute',top:-6,right:-6,
                  background:'#EF4444',color:'white',borderRadius:10,
                  padding:'0 5px',fontSize:'9px',fontWeight:'bold',
                }}>{unreadMessagesCount}</span>
              )}
            </button>

            <button onClick={leaveRoom} className="btn-danger"
              style={{ padding: '.5rem 1rem', fontSize: '.8rem' }}>
              <i className="fas fa-phone-slash"></i>
              {!isMobile && <span style={{ marginLeft: 4 }}>Quitter</span>}
            </button>
          </div>
        </div>

        {/* ── ZONE PRINCIPALE : vidéos + chat ── */}
        <div style={{
          flex: 1, minHeight: 0, display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          overflow: 'hidden', background: '#1E293B',
        }}>
          {/* Zone vidéo */}
          <div style={{
            flex: 1,
            minHeight: 0,
            position: 'relative',
            overflow: 'hidden',
            background: '#000',
          }}>
            <TikTokVideoGrid
              participants={participantsWithSpeaker}
              localParticipant={localParticipantWithSpeaker}
              activeSpeaker={volumetricActiveSpeaker || livekit.activeSpeaker}
              isFullscreen={isFullscreen}
              renderParticipant={renderParticipant}
              showDebug={process.env.NODE_ENV !== 'production'}
              currentLayout={currentLayout}
              onLayoutChange={(newLayout) => {
                setCurrentLayout(newLayout);
                if (debug) console.log(`🎨 Layout changé manuellement: ${newLayout}`);
              }}
              userRole={userRole}
            />
          </div>

          {isChatOpen && (
            <div style={{
              background:'rgba(15,23,42,.95)',
              borderLeft: !isMobile?'1px solid rgba(255,255,255,.1)':'none',
              borderTop:   isMobile?'1px solid rgba(255,255,255,.1)':'none',
              display:'flex',flexDirection:'column',
              backdropFilter:'blur(10px)',
              width: isMobile?'100%':'340px',
              height: isMobile?'40vh':'auto',
              position: isMobile?'absolute':'relative',
              bottom: isMobile?'80px':'auto',
              zIndex:1000,
            }}>
              <div style={{
                padding:'1rem 1.25rem',borderBottom:'1px solid rgba(255,255,255,.1)',
                display:'flex',justifyContent:'space-between',alignItems:'center',
              }}>
                <h3 style={{ color:'white',margin:0,fontSize:'.95rem',fontWeight:'700' }}>
                  <i className="fas fa-comments" style={{ marginRight:8,color:'#60A5FA' }}></i>
                  Chat de session
                </h3>
                <button onClick={() => setIsChatOpen(false)}
                  style={{ background:'none',border:'none',color:'#9CA3AF',cursor:'pointer',fontSize:'1.1rem' }}>
                  <i className="fas fa-times"></i>
                </button>
              </div>

              <div ref={chatContainerRef}
                style={{ flex:1,overflowY:'auto',padding:'1rem',display:'flex',flexDirection:'column',gap:'.75rem' }}>
                {chatMessages.length === 0 ? (
                  <div style={{ textAlign:'center',color:'#4B5563',padding:'2rem 1rem' }}>
                    <i className="fas fa-comment-slash" style={{ fontSize:'2rem',marginBottom:'.5rem',display:'block' }}></i>
                    <p style={{ margin:0,fontSize:'.85rem' }}>Aucun message pour l'instant</p>
                  </div>
                ) : chatMessages.map((msg, i) => {
                  const isSystem = msg.type === 'system';
                  const notificationClass = isSystem ? `comm-system-notification comm-system-notification-${msg.notificationType || 'info'}` : '';
                  
                  return (
                    <div key={msg.id || i} style={{ display:'flex',flexDirection:'column',alignItems:msg.isOwn?'flex-end':'flex-start', width:'100%' }}>
                      {isSystem ? (
                        <div className={notificationClass} style={{ width:'100%' }}>
                          {msg.message}
                        </div>
                      ) : (
                        <>
                          {!msg.isOwn && (
                            <span style={{ color:'#60A5FA',fontSize:'.75rem',marginBottom:'.25rem',fontWeight:600 }}>
                              {msg.userName}
                            </span>
                          )}
                          <div style={{
                            background: msg.isOwn?'linear-gradient(135deg,#3B82F6,#1D4ED8)':'rgba(255,255,255,.08)',
                            color:'white',
                            borderRadius: msg.isOwn?'16px 16px 4px 16px':'16px 16px 16px 4px',
                            padding:'.6rem .9rem',maxWidth:'85%',fontSize:'.875rem',lineHeight:1.4,
                          }}>
                            {msg.message}
                          </div>
                          <span style={{ color:'#4B5563',fontSize:'.65rem',marginTop:2 }}>
                            {new Date(msg.timestamp).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})}
                          </span>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>

              <div style={{ padding:'.75rem',borderTop:'1px solid rgba(255,255,255,.1)',display:'flex',gap:'.5rem' }}>
                <input
                  type="text" value={newChatMessage}
                  onChange={e => setNewChatMessage(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendChatMessage()}
                  placeholder="Votre message..."
                  style={{
                    flex:1,background:'rgba(255,255,255,.08)',border:'1px solid rgba(255,255,255,.15)',
                    borderRadius:10,padding:'.6rem .9rem',color:'white',fontSize:'.875rem',outline:'none',
                  }}
                />
                <button onClick={sendChatMessage} disabled={!newChatMessage.trim()}
                  style={{
                    background: newChatMessage.trim()?'linear-gradient(135deg,#3B82F6,#1D4ED8)':'rgba(255,255,255,.1)',
                    border:'none',borderRadius:10,padding:'.6rem 1rem',
                    color:'white',cursor:newChatMessage.trim()?'pointer':'not-allowed',fontSize:'.875rem',
                  }}>
                  <i className="fas fa-paper-plane"></i>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ── CONTRÔLES BAS DE PAGE ── */}
        <SessionControls
          isAudioEnabled={livekit.isAudioEnabled}
          isVideoEnabled={livekit.isVideoEnabled}
          isScreenSharing={livekit.isScreenSharing}
          isRecording={isRecording}
          recordingDuration={recordingDuration}
          formatDuration={formatDuration}
          isMutedAll={isMutedAll}
          isFullscreen={isFullscreen}
          isRaiseHand={isRaiseHand}
          onToggleAudio={handleToggleAudio}
          onToggleVideo={handleToggleVideo}
          onToggleScreenShare={livekit.toggleScreenShare}
          onToggleRecording={toggleRecording}
          onToggleFullscreen={toggleFullscreen}
          onToggleRaiseHand={handleToggleRaiseHand}
          onMuteAll={handleMuteAll}
          onUnmuteAll={handleUnmuteAll}
          onLeave={leaveRoom}
          connectionQuality={livekit.connectionQuality}
          participantCount={participantCount}
          userRole={userRole}
          waitingRoomCount={waitingRoomUsers.length}
          onOpenWaitingRoom={() => setShowWaitingRoomModal(true)}
          isInRoom={true}
        />
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // RENDU LOBBY
  // ══════════════════════════════════════════════════════════════════════════

  const CreatorCodeModal = () => {
    if (!createdJoinCode) return null;
    const session = currentSessionRef.current;
    return (
      <div style={{ position:'fixed',inset:0,background:'rgba(0,0,0,.8)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:9999 }}>
        <div style={{ background:'#1F2937',borderRadius:20,padding:'2.5rem',maxWidth:420,width:'92%',textAlign:'center',border:'1px solid rgba(102,126,234,.4)',boxShadow:'0 30px 70px rgba(0,0,0,.6)' }}>
          <div style={{ fontSize:'3.5rem',marginBottom:'.75rem' }}>🔑</div>
          <h3 style={{ color:'white',fontSize:'1.3rem',margin:'0 0 .5rem' }}>Code d'accès généré</h3>
          <p style={{ color:'#9CA3AF',fontSize:'.85rem',marginBottom:'1.5rem' }}>Partagez ce code aux participants.</p>
          <div style={{ background:'#111827',borderRadius:14,padding:'1.5rem',marginBottom:'1.5rem',border:'2px dashed rgba(102,126,234,.5)' }}>
            <div style={{ fontSize:'3rem',fontWeight:900,letterSpacing:'.6em',color:'#667eea',fontFamily:'monospace',textIndent:'.6em' }}>
              {createdJoinCode}
            </div>
          </div>
          <div style={{ display:'flex',gap:'.75rem',justifyContent:'center',flexWrap:'wrap' }}>
            <button onClick={() => navigator.clipboard.writeText(createdJoinCode).then(()=>showMessage('Code copié !','success')).catch(()=>{})}
              style={{ background:'rgba(102,126,234,.15)',color:'#667eea',border:'1px solid #667eea',borderRadius:10,padding:'.65rem 1.2rem',cursor:'pointer',fontSize:'.875rem',fontWeight:600 }}>
              📋 Copier
            </button>
            <button onClick={() => { setCreatedJoinCode(null); if(session) joinRoom(session); }}
              style={{ background:'linear-gradient(135deg,#667eea,#764ba2)',color:'white',border:'none',borderRadius:10,padding:'.65rem 1.4rem',cursor:'pointer',fontSize:'.875rem',fontWeight:600 }}>
              Entrer dans la salle
            </button>
          </div>
        </div>
      </div>
    );
  };

  const JoinCodeModal = () => {
    if (!showCodeModal || !pendingLinkSession) return null;
    const handleVerify = async () => {
      if (!/^\d{6}$/.test(enteredCode.trim())) { setCodeError('6 chiffres requis.'); return; }
      setIsVerifyingCode(true); setCodeError('');
      try {
        const authToken = localStorage.getItem('token');
        const res = await axios.post(
          `${API_BASE_URL}/communications/sessions/verify-join-code/${pendingLinkSession.sessionId}`,
          { code: enteredCode.trim() },
          { headers: { Authorization: `Bearer ${authToken}` } }
        );
        if (res.data.verified) {
          setShowCodeModal(false); setEnteredCode('');
          joinRoom(pendingLinkSession); setPendingLinkSession(null);
        }
      } catch (err) {
        const c = err.response?.data?.code;
        setCodeError(c === 'WRONG_CODE' ? 'Code incorrect. Réessayez.' : c === 'SESSION_LOCKED' ? 'Salle verrouillée.' : 'Erreur serveur.');
      } finally { setIsVerifyingCode(false); }
    };
    return (
      <div style={{ position:'fixed',inset:0,background:'rgba(0,0,0,.85)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:9999 }}>
        <div style={{ background:'#1F2937',borderRadius:20,padding:'2.5rem',maxWidth:380,width:'92%',textAlign:'center',border:'1px solid rgba(102,126,234,.4)',boxShadow:'0 30px 70px rgba(0,0,0,.6)' }}>
          <div style={{ fontSize:'3.5rem',marginBottom:'.75rem' }}>🔐</div>
          <h3 style={{ color:'white',fontSize:'1.3rem',margin:'0 0 .5rem' }}>Code d'accès requis</h3>
          <p style={{ color:'#9CA3AF',fontSize:'.85rem',marginBottom:'1.5rem' }}>Demandez le code 6 chiffres à l'organisateur.</p>
          <input type="text" maxLength={6} placeholder="000000"
            value={enteredCode}
            onChange={e => { setEnteredCode(e.target.value.replace(/\D/g,'')); setCodeError(''); }}
            onKeyDown={e => e.key === 'Enter' && enteredCode.length === 6 && handleVerify()}
            autoFocus
            style={{ width:'100%',textAlign:'center',fontSize:'2.2rem',fontWeight:900,letterSpacing:'.6em',fontFamily:'monospace',padding:'.9rem .5rem',background:'#111827',color:'#667eea',border:'2px solid rgba(102,126,234,.5)',borderRadius:12,outline:'none',marginBottom:'.75rem',boxSizing:'border-box' }}
          />
          {codeError && <p style={{ color:'#EF4444',fontSize:'.8rem',marginBottom:'.75rem' }}>{codeError}</p>}
          <div style={{ display:'flex',gap:'.75rem',justifyContent:'center' }}>
            <button onClick={() => { setShowCodeModal(false); setEnteredCode(''); setCodeError(''); setPendingLinkSession(null); }}
              style={{ background:'rgba(156,163,175,.1)',color:'#9CA3AF',border:'1px solid rgba(156,163,175,.3)',borderRadius:10,padding:'.65rem 1.2rem',cursor:'pointer',fontSize:'.875rem' }}>
              Annuler
            </button>
            <button onClick={handleVerify} disabled={enteredCode.length !== 6 || isVerifyingCode}
              style={{ background:enteredCode.length === 6 ? 'linear-gradient(135deg,#667eea,#764ba2)' : '#374151',color:'white',border:'none',borderRadius:10,padding:'.65rem 1.4rem',cursor:enteredCode.length === 6 ? 'pointer' : 'not-allowed',fontSize:'.875rem',fontWeight:600 }}>
              {isVerifyingCode ? 'Vérification...' : 'Rejoindre'}
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div style={{ minHeight:'100vh',background:'#F8FAFC' }}>
      <style>{globalStyles}</style>

      {message && (
        <div style={{
          position:'fixed',top:'1.5rem',right:'1.5rem',zIndex:9999,
          background:'white',color:'#1F2937',borderRadius:12,
          padding:'.875rem 1.25rem',boxShadow:'0 8px 32px rgba(0,0,0,.15)',
          animation:'fadeIn .3s ease',border:'1px solid #E5E7EB',
          fontSize:'.9rem',fontWeight:500,maxWidth:360,
        }}>
          {message}
        </div>
      )}

      <div className="comm-container">
        <div className="comm-header">
          <div>
            <h1 className="comm-title">
              {userRole === 'host' ? '🩺 Mes consultations' : '📹 Sessions disponibles'}
            </h1>
            <p className="comm-subtitle">
              {userRole === 'host'
                ? 'Gérez vos sessions de télémédecine avec LiveKit'
                : 'Rejoignez une session en temps réel'}
            </p>
          </div>
          <div style={{ display:'flex',gap:'.75rem',flexWrap:'wrap' }}>
            <button onClick={fetchSessions}
              style={{ background:'white',border:'1.5px solid #E5E7EB',borderRadius:10,padding:'.65rem 1rem',cursor:'pointer',fontWeight:600,fontSize:'.875rem',color:'#374151' }}>
              <i className="fas fa-sync-alt"></i> Actualiser
            </button>
            <button className="comm-btn-create" onClick={() => setShowCreateModal(true)}>
              <i className="fas fa-plus-circle"></i>
              {userRole === 'host' ? 'Nouvelle consultation' : 'Créer une session'}
            </button>
          </div>
        </div>

        {sessions.length > 0 ? (
          <div className="comm-grid">
            {sessions.map(session => {
              const isFull  = session.currentParticipants >= session.maxParticipants;
              const isEnded = session.status === 'ended';
              const canJoin = !isFull && !isEnded;
              const t       = session.sessionType || 'group';
              const typeIcon  = { 'one-to-one':'fa-user-md',  group:'fa-users', conference:'fa-chalkboard-teacher' };
              const typeLabel = { 'one-to-one':'1 à 1',       group:'Groupe',   conference:'Conférence' };
              const typeColor = { 'one-to-one':'#8B5CF6',     group:'#3B82F6',  conference:'#10B981' };

              return (
                <div key={session.id || session._id || session.sessionId} className="comm-card">
                  <div style={{ display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:'1rem' }}>
                    <div style={{ display:'flex',alignItems:'center',gap:'.75rem' }}>
                      <div style={{ width:44,height:44,borderRadius:12,background:`linear-gradient(135deg,${typeColor[t]}22,${typeColor[t]}44)`,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0 }}>
                        <i className={`fas ${typeIcon[t] || 'fa-video'}`} style={{ color:typeColor[t],fontSize:'1.1rem' }}></i>
                      </div>
                      <div>
                        <h3 style={{ margin:0,fontSize:'1rem',fontWeight:700,color:'#1F2937' }}>{session.title}</h3>
                        <span style={{ fontSize:'.75rem',color:typeColor[t],fontWeight:600 }}>{typeLabel[t] || t}</span>
                      </div>
                    </div>
                    <span style={{
                      padding:'.25rem .65rem',borderRadius:20,fontSize:'.7rem',fontWeight:700,
                      background:isEnded?'#F3F4F6':session.status==='active'?'#D1FAE5':'#FEF3C7',
                      color:isEnded?'#9CA3AF':session.status==='active'?'#065F46':'#92400E',
                    }}>
                      {isEnded?'Terminée':session.status==='active'?'🟢 En cours':'⏳ En attente'}
                    </span>
                  </div>

                  {session.description && (
                    <p style={{ color:'#6B7280',fontSize:'.85rem',margin:'0 0 1rem',lineHeight:1.5 }}>
                      {session.description}
                    </p>
                  )}

                  <div style={{ display:'flex',gap:'1rem',color:'#9CA3AF',fontSize:'.8rem',marginBottom:'1rem',flexWrap:'wrap' }}>
                    <span><i className="fas fa-users" style={{ marginRight:4 }}></i>{session.currentParticipants || 0}/{session.maxParticipants}</span>
                    <span>
                      <i className={`fas fa-${session.accessType === 'public' ? 'globe' : session.accessType === 'link_only' ? 'link' : 'lock'}`} style={{ marginRight:4 }}></i>
                      {session.accessType === 'public' ? 'Publique' : session.accessType === 'link_only' ? 'Par lien' : 'Privée'}
                    </span>
                  </div>

                  <button
                    style={{
                      width:'100%',padding:'.75rem',
                      background:canJoin ? `linear-gradient(135deg,${typeColor[t]},${typeColor[t]}cc)` : '#F3F4F6',
                      color:canJoin ? 'white' : '#9CA3AF',
                      border:'none',borderRadius:10,fontWeight:700,
                      cursor:canJoin ? 'pointer' : 'not-allowed',
                      fontSize:'.9rem',display:'flex',alignItems:'center',justifyContent:'center',gap:'.5rem',
                      transition:'all .2s',
                    }}
                    onClick={() => {
                      setSelectedSession(session);
                      currentSessionRef.current = session;
                      if (session.accessType === 'link_only') {
                        const myId      = user?._id?.toString() || user?.id?.toString();
                        const creatorId = session.creator?._id?.toString() || session.creator?.id?.toString();
                        if (myId !== creatorId) {
                          setPendingLinkSession(session);
                          setEnteredCode(''); setCodeError('');
                          setShowCodeModal(true);
                          return;
                        }
                      }
                      joinRoom(session);
                    }}
                    disabled={!canJoin || isConnecting}
                  >
                    {isConnecting && selectedSession?.id === (session.id || session._id) ? (
                      <><i className="fas fa-spinner fa-spin"></i> Connexion...</>
                    ) : !canJoin ? (
                      <><i className={`fas fa-${isFull ? 'user-times' : 'ban'}`}></i> {isFull ? 'Complet' : 'Indisponible'}</>
                    ) : (
                      <><i className="fas fa-sign-in-alt"></i> {userRole === 'host' ? 'Démarrer' : 'Rejoindre'}</>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="comm-empty">
            <div style={{ fontSize:'3rem',marginBottom:'1rem',opacity:.3 }}>
              <i className={`fas ${userRole === 'host' ? 'fa-stethoscope' : 'fa-video'}`}></i>
            </div>
            <h3 style={{ fontSize:'1.1rem',fontWeight:700,color:'#1F2937',margin:'0 0 .5rem' }}>
              {userRole === 'host' ? 'Aucune consultation' : 'Aucune session disponible'}
            </h3>
            <p style={{ color:'#6B7280',fontSize:'.9rem',marginBottom:'1.5rem' }}>
              {userRole === 'host'
                ? 'Créez votre première consultation pour commencer'
                : 'Les sessions publiées apparaîtront ici automatiquement'}
            </p>
            <button className="comm-btn-create" onClick={() => setShowCreateModal(true)} style={{ margin:'0 auto' }}>
              <i className="fas fa-plus-circle"></i>
              {userRole === 'host' ? 'Créer ma première consultation' : 'Créer une session'}
            </button>
          </div>
        )}
      </div>

      <CreatorCodeModal />
      <JoinCodeModal />

      {showCreateModal && (
        <div className="comm-modal-overlay"
          onClick={e => { if(e.target === e.currentTarget){setShowCreateModal(false);setNewSessionTitle('');setNewSessionDescription('');} }}>
          <div className="comm-modal">
            <div className="comm-modal-handle"></div>
            <div style={{ display:'flex',alignItems:'center',gap:'1rem',marginBottom:'1.5rem' }}>
              <div style={{ width:42,height:42,borderRadius:12,background:'linear-gradient(135deg,#3B82F6,#1D4ED8)',display:'flex',alignItems:'center',justifyContent:'center' }}>
                <i className="fas fa-plus" style={{ color:'white',fontSize:'1.1rem' }}></i>
              </div>
              <div>
                <h3 style={{ margin:0,fontSize:'1.1rem',fontWeight:800,color:'#1F2937' }}>
                  {userRole === 'host' ? 'Nouvelle consultation' : 'Nouvelle session'}
                </h3>
                <p style={{ margin:0,fontSize:'.8rem',color:'#6B7280' }}>Propulsée par LiveKit SFU</p>
              </div>
            </div>

            <form onSubmit={e => { e.preventDefault(); createSession(); }}>
              <div className="comm-field">
                <label className="comm-label">Titre *</label>
                <input type="text" className="comm-input"
                  value={newSessionTitle} onChange={e => setNewSessionTitle(e.target.value)}
                  placeholder={userRole === 'host' ? 'Ex: Consultation suivi, Urgence...' : 'Ex: Réunion équipe, Briefing...'}
                  autoFocus />
              </div>
              <div className="comm-field">
                <label className="comm-label">Description <span style={{ fontWeight:400,color:'#9CA3AF' }}>(optionnel)</span></label>
                <textarea className="comm-input"
                  value={newSessionDescription} onChange={e => setNewSessionDescription(e.target.value)}
                  placeholder="Décrivez l'objet de cette session..."
                  rows={2} style={{ resize:'vertical' }} />
              </div>
              <div className="comm-field">
                <label className="comm-label">Type de session</label>
                <select className="comm-input" value={newSessionType}
                  onChange={e => setNewSessionType(e.target.value)} style={{ cursor:'pointer' }}>
                  <option value="one-to-one">1 à 1 — Consultation individuelle</option>
                  <option value="group">Groupe — Jusqu'à {user?.userType === 'admin' ? 1000 : user?.userType === 'medecin' ? 50 : 10} participants</option>
                  <option value="conference">Conférence — Présentation</option>
                </select>
              </div>
              <div className="comm-field">
                <label className="comm-label">Confidentialité</label>
                <div className="comm-access-grid">
                  {[
                    {value:'public',    icon:'fa-globe', label:'Publique',  desc:'Visible par tous'},
                    {value:'link_only', icon:'fa-link',  label:'Par lien',  desc:'Via lien uniquement'},
                    {value:'private',   icon:'fa-lock',  label:'Privée',    desc:'Salle d\'attente'},
                  ].map(opt => (
                    <div key={opt.value}
                      className={`comm-access-opt${newSessionAccessType === opt.value ? ' selected' : ''}`}
                      onClick={() => setNewSessionAccessType(opt.value)}>
                      <i className={`fas ${opt.icon}`}></i>
                      <div className="comm-access-opt-label">{opt.label}</div>
                      <div className="comm-access-opt-desc">{opt.desc}</div>
                    </div>
                  ))}
                </div>
                {newSessionAccessType === 'link_only' && (
                  <div className="comm-info-box comm-info-link">
                    <i className="fas fa-info-circle" style={{ marginTop:'.1rem',flexShrink:0 }}></i>
                    Un lien de partage sera généré. Seules les personnes avec ce lien pourront rejoindre.
                  </div>
                )}
                {newSessionAccessType === 'private' && (
                  <div className="comm-info-box comm-info-private">
                    <i className="fas fa-info-circle" style={{ marginTop:'.1rem',flexShrink:0 }}></i>
                    Les participants devront attendre votre autorisation en salle d'attente.
                  </div>
                )}
              </div>
              <div className="comm-modal-actions">
                <button type="button" className="comm-modal-cancel"
                  onClick={() => { setShowCreateModal(false); setNewSessionTitle(''); setNewSessionDescription(''); }}>
                  Annuler
                </button>
                <button type="submit" className="comm-modal-submit"
                  disabled={isCreating || !newSessionTitle.trim()}>
                  {isCreating
                    ? <><i className="fas fa-spinner fa-spin"></i> Création...</>
                    : <><i className="fas fa-check"></i> {userRole === 'host' ? 'Créer la consultation' : 'Créer la session'}</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CommunicationRoom;