// communication/CommunicationRoom.js
// ════════════════════════════════════════════════════════════════════════════
// VERSION 3.3.0 - COMPATIBLE BACKEND AVEC EXPIRATION INTELLIGENTE
// ════════════════════════════════════════════════════════════════════════════
// CORRECTIONS APPLIQUÉES :
// ✅ Écouteurs d'événements backend ajoutés (session:paused, session:resumed, session:code-regenerated)
// ✅ Salle d'attente complète (join-waiting-room, accept-waiting-user, reject-waiting-user)
// ✅ Gestion des sessions link_only expirées
// ✅ Transfert auto des droits d'admin au premier médecin
// ✅ ActiveSpeakerDetector → LiveKit natif (RoomEvent.ActiveSpeakersChanged)
// ✅ Détection de rôle via participant.metadata
// ✅ Mode plein écran corrigé
// ✅ Bouton "Couper tous" avec politique de droits et logs intégrés
// ════════════════════════════════════════════════════════════════════════════

import React, {
  useState, useEffect, useRef, useCallback, useMemo
} from 'react';
import axios from 'axios';
import { Room, RoomEvent, Track } from 'livekit-client';
import io from 'socket.io-client';

import TikTokVideoGrid    from './TikTokVideoGrid';
import ParticipantVideo   from './ParticipantVideo';
import SessionControls    from './SessionControls';
import useCommunicationSync from './useCommunicationSync';
import { API_BASE_URL, LIVEKIT_URL, SOCKET_URL } from '../config';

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
  GRID:         'grid',
  SPOTLIGHT:    'spotlight',
  PRESENTER:    'presenter',
  CONSULTATION: 'consultation',
  SPEAKER_VIEW: 'speaker-view'
};

// ─────────────────────────────────────────────────────────────────────────────
// POLITIQUE DE MUTE PAR DÉFAUT
// ─────────────────────────────────────────────────────────────────────────────
const DEFAULT_MUTE_POLICY = {
  MUTE_PATIENTS: true,           
  MUTE_SECONDARY_DOCTORS: false,  
  MUTE_ADMINS: false,             
  KEEP_CREATOR_UNMUTED: true,     
  KEEP_SELF_UNMUTED: true,        
};

// ─────────────────────────────────────────────────────────────────────────────
// HELPER : lire le userType depuis les métadonnées LiveKit
// ─────────────────────────────────────────────────────────────────────────────
const getUserTypeFromMetadata = (participant) => {
  try {
    if (participant?.metadata) {
      const meta = JSON.parse(participant.metadata);
      return meta?.userType || 'patient';
    }
  } catch (e) {}
  return 'patient';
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
// HOOK useLiveKitRoom (simplifié)
// ─────────────────────────────────────────────────────────────────────────────
const useLiveKitRoom = ({
  token,
  serverUrl,
  enabled,
  onDisconnected,
  showMessage,
  onRoomRef,
  onParticipantJoined,
  onParticipantLeft,
  onScreenShareStarted,
  onScreenShareStopped,
}) => {
  const roomRef             = useRef(null);
  const [participants,      setParticipants]      = useState([]);
  const [localParticipant,  setLocalParticipant]  = useState(null);
  const [activeSpeaker,     setActiveSpeaker]     = useState(null);
  const [isAudioEnabled,    setIsAudioEnabled]    = useState(true);
  const [isVideoEnabled,    setIsVideoEnabled]    = useState(true);
  const [isScreenSharing,   setIsScreenSharing]   = useState(false);
  const [connectionQuality, setConnectionQuality] = useState('good');

  useEffect(() => {
    if (onRoomRef) onRoomRef(roomRef);
  }, [onRoomRef]);

  const buildRemoteParticipant = useCallback((p) => {
    let videoTrack = null;
    let audioTrack = null;

    p.trackPublications.forEach(pub => {
      if (!pub.track) return;
      if (pub.source === Track.Source.Camera || pub.source === Track.Source.ScreenShare) {
        videoTrack = pub.track;
      }
      if (pub.source === Track.Source.Microphone) {
        audioTrack = pub.track;
      }
    });

    const userType = getUserTypeFromMetadata(p);

    return {
      id:               p.identity,
      name:             p.name || p.identity,
      isLocal:          false,
      videoTrack,
      audioTrack,
      isVideoEnabled:   p.isCameraEnabled,
      isAudioEnabled:   p.isMicrophoneEnabled,
      isScreenSharing:  p.isScreenShareEnabled,
      connectionQuality: p.connectionQuality || 'good',
      isSpeaking:       false,
      isHandRaised:     false,
      role:             userType === 'medecin' ? 'host' : 'participant',
      userType,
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

  useEffect(() => {
    if (!enabled || !token || !serverUrl) return;

    const room = new Room(ROOM_OPTIONS);
    roomRef.current = room;

    const onParticipantConnected = (participant) => {
      refreshParticipants();
      const userType = getUserTypeFromMetadata(participant);
      onParticipantJoined?.(
        participant.identity,
        participant.name || participant.identity,
        userType
      );
    };

    const onParticipantDisconnected = (participant) => {
      refreshParticipants();
      onParticipantLeft?.(
        participant.identity,
        participant.name || participant.identity
      );
    };

    const onTrackSubscribed = () => refreshParticipants();
    const onTrackUnsubscribed = () => refreshParticipants();

    const onTrackPublished = (publication, participant) => {
      refreshParticipants();
      if (publication.source === Track.Source.ScreenShare) {
        onScreenShareStarted?.({
          participantId:   participant.identity,
          participantName: participant.name || participant.identity,
        });
      }
    };

    const onTrackUnpublished = (publication, participant) => {
      refreshParticipants();
      if (publication.source === Track.Source.ScreenShare) {
        onScreenShareStopped?.({
          participantId: participant.identity,
        });
      }
    };

    const onActiveSpeakersChanged = (speakers) => {
      const top = speakers[0];
      const id  = top ? top.identity : null;
      setActiveSpeaker(id);
      setParticipants(prev =>
        prev.map(p => ({ ...p, isSpeaking: p.id === id }))
      );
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

    const onLocalTrackPublished   = () => refreshLocalParticipant(room);
    const onLocalTrackUnpublished = () => refreshLocalParticipant(room);

    room
      .on(RoomEvent.ParticipantConnected,    onParticipantConnected)
      .on(RoomEvent.ParticipantDisconnected, onParticipantDisconnected)
      .on(RoomEvent.TrackSubscribed,         onTrackSubscribed)
      .on(RoomEvent.TrackUnsubscribed,       onTrackUnsubscribed)
      .on(RoomEvent.TrackPublished,          onTrackPublished)
      .on(RoomEvent.TrackUnpublished,        onTrackUnpublished)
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
          const dec  = new TextDecoder();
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
// CSS GLOBAL
// ════════════════════════════════════════════════════════════════════════════
const globalStyles = `
  @keyframes fadeIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
  @keyframes pulse  { 0%,100%{opacity:1} 50%{opacity:.6} }
  @keyframes spin   { to{transform:rotate(360deg)} }
  @keyframes pulse-slow { 0%,100%{opacity:1} 50%{opacity:.5} }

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
  
  .fullscreen-mode {
    position: fixed !important;
    top: 0 !important;
    left: 0 !important;
    right: 0 !important;
    bottom: 0 !important;
    width: 100vw !important;
    height: 100vh !important;
    max-width: 100vw !important;
    max-height: 100vh !important;
    z-index: 99999 !important;
    margin: 0 !important;
    padding: 0 !important;
    overflow: hidden !important;
  }
  
  body:has(.fullscreen-mode) {
    overflow: hidden !important;
    margin: 0 !important;
    padding: 0 !important;
  }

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
  const [userRole,             setUserRole]             = useState(() => 
    user?.userType === 'medecin' ? 'host' : 'participant'
  );
  const [waitingRoomUsers,     setWaitingRoomUsers]     = useState([]);
  const [showWaitingRoomModal, setShowWaitingRoomModal] = useState(false);
  const [isMutedAll,           setIsMutedAll]           = useState(false);
  const [isRaiseHand,          setIsRaiseHand]          = useState(false);
  
  // Politique de mute (configurable)
  const [mutePolicy, setMutePolicy] = useState(DEFAULT_MUTE_POLICY);
  const [showMuteConfig, setShowMuteConfig] = useState(false);
  
  // 🔥 LOGS POUR DEBUG DU MUTE
  const [muteLogs, setMuteLogs] = useState([]);
  const [showMuteLogs, setShowMuteLogs] = useState(false);

  // 🔥 ÉTATS POUR LE TRANSFERT DE DROITS D'ADMIN
  const [sessionCreatorId, setSessionCreatorId] = useState(null);
  const [rightsTransferred, setRightsTransferred] = useState(false);

  // États layouts
  const [currentLayout,   setCurrentLayout]   = useState(LAYOUT_TYPES.GRID);
  const [previousLayout,  setPreviousLayout]  = useState(LAYOUT_TYPES.GRID);
  const [isPresenterMode, setIsPresenterMode] = useState(false);
  const [screenSharerId,  setScreenSharerId]  = useState(null);

  // États participants
  const [participantsInfo, setParticipantsInfo] = useState({});
  const [doctorsInRoom,    setDoctorsInRoom]    = useState(new Set());

  // États enregistrement
  const [isRecording,       setIsRecording]       = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const mediaRecorderRef   = useRef(null);
  const recordedChunksRef  = useRef([]);
  const recordingTimerRef  = useRef(null);

  // Références
  const livekitRoomRef    = useRef(null);
  const fullscreenRef     = useRef(null);
  const chatContainerRef  = useRef(null);
  const currentSessionRef = useRef(null);
  
  // Ref pour éviter les appels multiples
  const rightsTransferProcessedRef = useRef(false);
  
  // 🔥 Socket pour le namespace /communications
  const [commSocket, setCommSocket] = useState(null);

  // Détection mobile
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 768
  );

  const debug = process.env.NODE_ENV !== 'production';
  
  // IDs utilisateur
  const currentUserId   = user?._id?.toString() || user?.id?.toString();
  const currentUserType = user?.userType;

  // ──────────────────────────────────────────────────────────────────────────
  // 🔥 INITIALISATION DU SOCKET /communications
  // ──────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    const socket = io(SOCKET_URL || 'http://localhost:5000', {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 10,
    });
    
    // Se connecter au namespace /communications
    const namespaceSocket = io(`${SOCKET_URL || 'http://localhost:5000'}/communications`, {
      transports: ['websocket', 'polling'],
      reconnection: true,
    });
    
    setCommSocket(namespaceSocket);
    
    return () => {
      namespaceSocket.disconnect();
      socket.disconnect();
    };
  }, []);

  // ──────────────────────────────────────────────────────────────────────────
  // 🔥 ÉCOUTEURS D'ÉVÉNEMENTS SOCKET (BACKEND V3.3.0)
  // ──────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!commSocket) return;

    // Salle d'attente - demande en attente
    commSocket.on('patient-waiting', ({ userId, userName, socketId, joinedAt }) => {
      console.log(`⏳ Nouveau patient en attente: ${userName}`);
      setWaitingRoomUsers(prev => {
        if (prev.some(u => u.socketId === socketId)) return prev;
        return [...prev, { userId, userName, socketId, joinedAt }];
      });
      
      if (userRole === 'host') {
        // Son de notification
        try {
          const audio = new Audio('/sounds/waiting.mp3');
          audio.volume = 0.3;
          audio.play().catch(() => {});
        } catch(e) {}
        
        sendSystemNotification(`👤 ${userName} demande à rejoindre la session`, 'warning');
      }
    });

    // Acceptation par l'hôte
    commSocket.on('accepted-to-session', ({ sessionId, message }) => {
      console.log(`✅ Accepté dans la session: ${sessionId}`);
      showMessage(message || 'Vous avez été accepté dans la session !', 'success');
      // Rejoindre la session automatiquement
      if (currentSessionRef.current) {
        joinRoom(currentSessionRef.current);
      }
    });

    // Refus par l'hôte
    commSocket.on('rejected-from-session', ({ sessionId, reason }) => {
      console.log(`❌ Refusé de la session: ${sessionId}`);
      showMessage(reason || 'Accès refusé à la session', 'warning');
      setSelectedSession(null);
      setPendingLinkSession(null);
    });

    // Session mise en pause (backend v3.1+)
    commSocket.on('session:paused', ({ sessionId, title, message, canResume, expiresIn }) => {
      console.log(`⏸️ Session en pause: ${title}`);
      sendSystemNotification(`⏸️ ${message || 'Session mise en pause'}`, 'warning');
      // Mettre à jour le statut local
      setSelectedSession(prev => 
        prev?.sessionId === sessionId ? { ...prev, status: 'paused' } : prev
      );
      setSessions(prev => 
        prev.map(s => s.sessionId === sessionId ? { ...s, status: 'paused' } : s)
      );
    });

    // Session réactivée
    commSocket.on('session:resumed', ({ sessionId, title, message }) => {
      console.log(`▶️ Session réactivée: ${title}`);
      sendSystemNotification(`▶️ ${message || 'Session réactivée'}`, 'success');
      setSelectedSession(prev => 
        prev?.sessionId === sessionId ? { ...prev, status: 'active' } : prev
      );
      setSessions(prev => 
        prev.map(s => s.sessionId === sessionId ? { ...s, status: 'active' } : s)
      );
    });

    // Code d'accès régénéré
    commSocket.on('session:code-regenerated', ({ sessionId, title }) => {
      console.log(`🔄 Code régénéré pour: ${title}`);
      if (selectedSession?.sessionId === sessionId) {
        showMessage(`Le code d'accès a été régénéré par le créateur`, 'info');
      }
    });

    // Code link_only expiré
    commSocket.on('session:link-code-expired', ({ sessionId, title, message }) => {
      console.log(`⌛ Code expiré: ${title}`);
      if (selectedSession?.sessionId === sessionId) {
        showMessage(message || 'Le code d\'accès a expiré', 'error');
        leaveRoom();
      }
    });

    // Session terminée
    commSocket.on('session:ended', ({ sessionId, title, reason }) => {
      console.log(`🏁 Session terminée: ${title} (${reason})`);
      if (selectedSession?.sessionId === sessionId) {
        sendSystemNotification(`🏁 La session "${title}" a été terminée`, 'error');
        leaveRoom();
      }
    });

    return () => {
      commSocket.off('patient-waiting');
      commSocket.off('accepted-to-session');
      commSocket.off('rejected-from-session');
      commSocket.off('session:paused');
      commSocket.off('session:resumed');
      commSocket.off('session:code-regenerated');
      commSocket.off('session:link-code-expired');
      commSocket.off('session:ended');
    };
  }, [commSocket, userRole, selectedSession, sendSystemNotification, showMessage]);

  // ──────────────────────────────────────────────────────────────────────────
  // 🔥 FONCTION POUR ENVOYER UNE DEMANDE EN SALLE D'ATTENTE
  // ──────────────────────────────────────────────────────────────────────────
  const requestJoinWaitingRoom = useCallback(async (session) => {
    if (!commSocket) {
      console.error('❌ Socket non disponible');
      showMessage('Erreur de connexion', 'error');
      return false;
    }
    
    commSocket.emit('join-waiting-room', {
      sessionId: session.sessionId,
      userId: currentUserId,
      userName: `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Participant',
      userRole: currentUserType
    });
    
    showMessage('Demande envoyée. En attente d\'acceptation...', 'info');
    return true;
  }, [commSocket, currentUserId, currentUserType, user, showMessage]);

  // ──────────────────────────────────────────────────────────────────────────
  // 🔥 FONCTION POUR ACCEPTER UN UTILISATEUR EN ATTENTE
  // ──────────────────────────────────────────────────────────────────────────
  const acceptWaitingUser = useCallback((waitingUser) => {
    if (!commSocket) return;
    
    commSocket.emit('accept-waiting-user', {
      sessionId: selectedSession?.sessionId,
      targetSocketId: waitingUser.socketId,
      targetUserId: waitingUser.userId,
      targetUserName: waitingUser.userName
    });
    
    setWaitingRoomUsers(prev => prev.filter(u => u.socketId !== waitingUser.socketId));
    sendSystemNotification(`✅ ${waitingUser.userName} a été admis dans la session`, 'success');
  }, [commSocket, selectedSession, sendSystemNotification]);

  // ──────────────────────────────────────────────────────────────────────────
  // 🔥 FONCTION POUR REFUSER UN UTILISATEUR EN ATTENTE
  // ──────────────────────────────────────────────────────────────────────────
  const rejectWaitingUser = useCallback((waitingUser) => {
    if (!commSocket) return;
    
    commSocket.emit('reject-waiting-user', {
      sessionId: selectedSession?.sessionId,
      targetSocketId: waitingUser.socketId,
      targetUserId: waitingUser.userId,
      reason: 'Non accepté par l\'hôte'
    });
    
    setWaitingRoomUsers(prev => prev.filter(u => u.socketId !== waitingUser.socketId));
    sendSystemNotification(`❌ ${waitingUser.userName} a été refusé`, 'warning');
  }, [commSocket, selectedSession, sendSystemNotification]);

  // ──────────────────────────────────────────────────────────────────────────
  // 🔥 FONCTION POUR AJOUTER UN LOG DE DÉBOGAGE
  // ──────────────────────────────────────────────────────────────────────────
  const addMuteLog = useCallback((level, message, data = null) => {
    setMuteLogs(prev => {
      const newLogs = [{
        id: Date.now(),
        time: new Date().toLocaleTimeString(),
        level,
        message,
        data
      }, ...prev].slice(0, 100);
      return newLogs;
    });
    
    const prefix = `[MUTE-DEBUG] ${new Date().toLocaleTimeString()} [${level.toUpperCase()}]`;
    if (data) {
      console.log(prefix, message, data);
    } else {
      console.log(prefix, message);
    }
  }, []);

  // ──────────────────────────────────────────────────────────────────────────
  // HOOKS DE BASE
  // ──────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (isInRoom) onEnterRoom?.();
    else          onLeaveRoom?.();
  }, [isInRoom, onEnterRoom, onLeaveRoom]);

  useEffect(() => {
    setUserRole(user?.userType === 'medecin' ? 'host' : 'participant');
  }, [user]);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(''), 4000);
    return () => clearTimeout(t);
  }, [message]);

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [chatMessages]);

  useEffect(() => {
    const fn = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', fn);
    return () => document.removeEventListener('fullscreenchange', fn);
  }, []);

  useEffect(() => {
    if (!isChatOpen) {
      setUnreadMessagesCount(chatMessages.filter(m => !m.isOwn && m.type !== 'system').length);
    } else {
      setUnreadMessagesCount(0);
    }
  }, [chatMessages, isChatOpen]);

  useEffect(() => {
    return () => {
      if (isRecording && mediaRecorderRef.current) {
        if (mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.stop();
        }
        if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
        setIsRecording(false);
        setRecordingDuration(0);
      }
    };
  }, [isRecording]);

  const showMessage = useCallback((msg, type = 'info') => {
    const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
    setMessage(`${icons[type] || 'ℹ️'} ${msg}`);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) fullscreenRef.current?.requestFullscreen?.();
    else document.exitFullscreen?.();
  }, []);

  // ── LiveKit hook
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
      setRightsTransferred(false);
      setSessionCreatorId(null);
      rightsTransferProcessedRef.current = false;
      showMessage('Déconnecté de la session', 'info');
    },

    onParticipantJoined: useCallback((participantId, participantName, userType) => {
      setParticipantsInfo(prev => ({
        ...prev,
        [participantId]: {
          userName:         participantName,
          isHandRaised:     false,
          isAudioEnabled:   true,
          isVideoEnabled:   true,
          isScreenSharing:  false,
          connectionQuality:'good',
          role:             userType === 'medecin' ? 'host' : 'participant',
          userType,
        }
      }));
      sendSystemNotificationRef.current?.(`👤 ${participantName} a rejoint la session`, 'success');
    }, []),

    onParticipantLeft: useCallback((participantId, participantName) => {
      setParticipantsInfo(prev => {
        const newInfo = { ...prev };
        delete newInfo[participantId];
        return newInfo;
      });
      sendSystemNotificationRef.current?.(`👋 ${participantName} a quitté la session`, 'info');
    }, []),

    onScreenShareStarted: useCallback(({ participantId, participantName }) => {
      setPreviousLayout(currentLayout);
      setCurrentLayout(LAYOUT_TYPES.PRESENTER);
      setIsPresenterMode(true);
      setScreenSharerId(participantId);
      sendSystemNotificationRef.current?.(`📺 ${participantName} partage son écran`, 'info');
    }, [currentLayout]),

    onScreenShareStopped: useCallback(() => {
      setCurrentLayout(previousLayout === LAYOUT_TYPES.PRESENTER ? LAYOUT_TYPES.GRID : previousLayout);
      setIsPresenterMode(false);
      setScreenSharerId(null);
      sendSystemNotificationRef.current?.(`📺 Partage d'écran arrêté`, 'info');
    }, [previousLayout]),
  });

  const sendSystemNotificationRef = useRef(null);

  const sendSystemNotification = useCallback((msg, type = 'info', metadata = {}) => {
    const systemMsg = {
      id:               `system-${Date.now()}-${Math.random()}`,
      type:             'system',
      message:          msg,
      timestamp:        new Date().toISOString(),
      notificationType: type,
      isPrivate:        false,
      targetUserId:     null,
      senderId:         currentUserId,
      ...metadata
    };
    setChatMessages(prev => [...prev, systemMsg]);
    livekit.sendData(systemMsg);
  }, [livekit, currentUserId]);

  useEffect(() => {
    sendSystemNotificationRef.current = sendSystemNotification;
  }, [sendSystemNotification]);

  // ══════════════════════════════════════════════════════════════════════════
  // 🔥 MISE À JOUR DES MÉDECINS DANS LA SALLE
  // ══════════════════════════════════════════════════════════════════════════
  const lastDoctorsRef = useRef(new Set());
  
  useEffect(() => {
    const doctors = new Set();
    
    Object.entries(participantsInfo).forEach(([id, info]) => {
      if (info.userType === 'medecin' || info.role === 'host') {
        doctors.add(id);
      }
    });
    
    if (currentUserType === 'medecin' && currentUserId) {
      doctors.add(currentUserId);
    }
    
    const hasChanged = doctors.size !== lastDoctorsRef.current.size ||
      !Array.from(doctors).every(id => lastDoctorsRef.current.has(id));
    
    if (hasChanged) {
      lastDoctorsRef.current = new Set(doctors);
      setDoctorsInRoom(doctors);
      
      addMuteLog('debug', '👨‍⚕️ Mise à jour médecins dans la salle', {
        doctorsInRoom: Array.from(doctors),
        currentUserId,
        currentUserType,
        participantsCount: Object.keys(participantsInfo).length
      });
    }
  }, [participantsInfo, currentUserType, currentUserId, addMuteLog]);

  // ══════════════════════════════════════════════════════════════════════════
  // 🔥 TRANSFERT AUTO DES DROITS D'ADMIN
  // ══════════════════════════════════════════════════════════════════════════
  useEffect(() => {
    if (!selectedSession || !isInRoom || rightsTransferProcessedRef.current) return;
    
    const creatorType = selectedSession?.creator?.userType || selectedSession?.creatorType;
    const isCreatorPatient = creatorType === 'patient' || selectedSession?.createdByPatient === true;
    const hasDoctorInRoom = doctorsInRoom.size > 0;
    
    addMuteLog('debug', '🔍 Vérification transfert droits', {
      isCreatorPatient,
      hasDoctorInRoom,
      doctorsInRoom: Array.from(doctorsInRoom),
      rightsTransferred,
      currentUserId,
      currentUserType,
    });
    
    if (isCreatorPatient && hasDoctorInRoom && !rightsTransferred) {
      rightsTransferProcessedRef.current = true;
      
      const firstDoctorId = Array.from(doctorsInRoom)[0];
      const firstDoctorName = participantsInfo[firstDoctorId]?.userName || 
                              (firstDoctorId === currentUserId ? `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Médecin' : 'Le médecin');
      
      addMuteLog('info', `🔄 Transfert des droits d'admin au médecin: ${firstDoctorName}`, {
        creatorType: 'patient',
        doctorId: firstDoctorId,
        doctorName: firstDoctorName,
        isCurrentUser: firstDoctorId === currentUserId
      });
      
      sendSystemNotification(`🔄 Les droits d'administration ont été transférés à ${firstDoctorName}`, 'warning');
      
      setSessionCreatorId(firstDoctorId);
      setRightsTransferred(true);
      
      if (firstDoctorId === currentUserId) {
        setUserRole('host');
        sendSystemNotification(`👑 Vous êtes maintenant l'administrateur de cette session. Vous pouvez couper les micros des participants.`, 'success');
      }
      
      setSelectedSession(prev => ({
        ...prev,
        effectiveCreatorId: firstDoctorId,
        rightsTransferredTo: firstDoctorId,
        rightsTransferredAt: new Date().toISOString()
      }));
    }
  }, [selectedSession, isInRoom, doctorsInRoom, participantsInfo, rightsTransferred, 
      sendSystemNotification, addMuteLog, currentUserId, currentUserType, user]);

  // ══════════════════════════════════════════════════════════════════════════
  // GESTION DES COMMANDES DE MUTE
  // ══════════════════════════════════════════════════════════════════════════

  const canMuteAll = useCallback((userId, originalCreatorId, doctorsInRoomList, userType) => {
    if (userType === 'admin') return true;
    if (userId === originalCreatorId) return true;
    
    const effectiveCreator = sessionCreatorId || originalCreatorId;
    if (userId === effectiveCreator) return true;
    
    if (userType === 'medecin') {
      const doctorsArray = Array.from(doctorsInRoomList);
      const mainDoctorId = sessionCreatorId || (doctorsArray.length > 0 ? doctorsArray[0] : null);
      if (mainDoctorId && userId === mainDoctorId) return true;
    }
    
    return false;
  }, [sessionCreatorId]);

  const handleMuteAll = useCallback(() => {
    addMuteLog('info', '🚀 Début - Couper tous les micros');
    
    const originalCreatorId = selectedSession?.creator?._id?.toString() 
      || selectedSession?.creatorId
      || selectedSession?.creator?.id?.toString();
    
    const effectiveCreatorId = sessionCreatorId || originalCreatorId;
    const doctorsArray = Array.from(doctorsInRoom);
    const mainDoctorId = sessionCreatorId || (doctorsArray.length > 0 ? doctorsArray[0] : null);
    
    const isAdmin = currentUserType === 'admin';
    const isOriginalCreator = currentUserId === originalCreatorId;
    const isEffectiveCreator = currentUserId === effectiveCreatorId;
    const isMainDoctor = currentUserId === mainDoctorId;
    
    const hasRight = isAdmin || isOriginalCreator || isEffectiveCreator || isMainDoctor;
    
    if (!hasRight) {
      let errorMsg = '❌ Vous n\'avez pas les droits pour couper tous les micros';
      
      if (currentUserType === 'medecin') {
        if (doctorsArray.length === 0) {
          errorMsg = '❌ Aucun médecin n\'a encore reçu les droits d\'administration';
        } else if (mainDoctorId && currentUserId !== mainDoctorId) {
          const mainDoctorName = participantsInfo[mainDoctorId]?.userName || 'un autre médecin';
          errorMsg = `❌ Seul ${mainDoctorName} (médecin principal) peut couper tous les micros`;
        } else {
          errorMsg = '❌ Les droits d\'administration n\'ont pas encore été attribués';
        }
      } else if (currentUserType === 'patient') {
        errorMsg = '❌ Seul un médecin peut couper les micros. Attendez qu\'un médecin rejoigne la session.';
      }
      
      addMuteLog('error', errorMsg);
      showMessage(errorMsg, 'warning');
      return;
    }
    
    addMuteLog('success', '✅ Droits OK - Suite de l\'exécution...');
    
    const senderName = `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Le médecin';
    let successCount = 0;
    
    livekit.participants.forEach(p => {
      const info = participantsInfo[p.id] || {};
      const participantUserType = info.userType || 'patient';
      let shouldMute = true;
      
      if (mutePolicy.KEEP_SELF_UNMUTED && p.id === currentUserId) shouldMute = false;
      else if (mutePolicy.KEEP_CREATOR_UNMUTED && p.id === effectiveCreatorId) shouldMute = false;
      else if (!mutePolicy.MUTE_ADMINS && participantUserType === 'admin') shouldMute = false;
      else if (!mutePolicy.MUTE_SECONDARY_DOCTORS && participantUserType === 'medecin') shouldMute = false;
      else if (!mutePolicy.MUTE_PATIENTS && participantUserType === 'patient') shouldMute = false;
      
      if (shouldMute) {
        try {
          livekit.sendData({
            type: 'mute_command',
            action: 'mute',
            targetUserId: p.id,
            senderId: currentUserId,
            senderName,
            timestamp: Date.now(),
            force: true,
          });
          successCount++;
          addMuteLog('success', `✅ Mute envoyé à ${p.name}`);
          
          setParticipantsInfo(prev => ({
            ...prev,
            [p.id]: { ...prev[p.id], isAudioEnabled: false }
          }));
        } catch (err) {
          addMuteLog('error', `❌ Exception pour ${p.name}: ${err.message}`);
        }
      }
    });
    
    addMuteLog('info', `📊 RÉSUMÉ: ${successCount} micro(s) coupé(s)`);
    setIsMutedAll(true);
    sendSystemNotification(`🔇 ${senderName} a coupé les micros`, 'warning');
    showMessage(`🔇 ${successCount} micro(s) coupé(s)`, 'success');
    
  }, [livekit, participantsInfo, currentUserId, currentUserType, user, doctorsInRoom, 
      selectedSession, sessionCreatorId, rightsTransferred, sendSystemNotification, 
      showMessage, mutePolicy, addMuteLog]);

  const handleUnmuteAll = useCallback(() => {
    addMuteLog('info', '🚀 Début - Réactiver tous les micros');
    
    const originalCreatorId = selectedSession?.creator?._id?.toString() 
      || selectedSession?.creatorId
      || selectedSession?.creator?.id?.toString();
    
    const effectiveCreatorId = sessionCreatorId || originalCreatorId;
    const doctorsArray = Array.from(doctorsInRoom);
    const mainDoctorId = sessionCreatorId || (doctorsArray.length > 0 ? doctorsArray[0] : null);
    
    const isAdmin = currentUserType === 'admin';
    const isOriginalCreator = currentUserId === originalCreatorId;
    const isEffectiveCreator = currentUserId === effectiveCreatorId;
    const isMainDoctor = currentUserId === mainDoctorId;
    const hasRight = isAdmin || isOriginalCreator || isEffectiveCreator || isMainDoctor;
    
    if (!hasRight) {
      addMuteLog('error', '❌ Vous n\'avez pas les droits pour réactiver tous les micros');
      showMessage('❌ Vous n\'avez pas les droits pour réactiver tous les micros', 'warning');
      return;
    }
    
    const participantsToUnmute = livekit.participants.filter(p => {
      const info = participantsInfo[p.id];
      return info?.isAudioEnabled === false && info?.userType !== 'admin';
    });
    
    if (participantsToUnmute.length === 0) {
      addMuteLog('warning', 'Aucun participant à démuter');
      showMessage('Aucun participant à démuter', 'info');
      return;
    }
    
    const senderName = `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Le médecin';
    let successCount = 0;
    
    participantsToUnmute.forEach(p => {
      try {
        livekit.sendData({
          type: 'mute_command',
          action: 'unmute',
          targetUserId: p.id,
          senderId: currentUserId,
          senderName,
          timestamp: Date.now(),
        });
        successCount++;
        addMuteLog('success', `✅ Unmute envoyé à ${p.name}`);
        
        setParticipantsInfo(prev => ({
          ...prev,
          [p.id]: { ...prev[p.id], isAudioEnabled: true }
        }));
      } catch (err) {
        addMuteLog('error', `❌ Exception unmute pour ${p.name}: ${err.message}`);
      }
    });
    
    addMuteLog('info', `📊 RÉSUMÉ UNMUTE: ${successCount} micro(s) réactivé(s)`);
    setIsMutedAll(false);
    sendSystemNotification(`🎤 ${senderName} a réactivé tous les micros`, 'info');
    showMessage(`✅ ${successCount} micro(s) réactivé(s)`, 'success');
    
  }, [livekit, participantsInfo, currentUserId, currentUserType, user, doctorsInRoom, 
      selectedSession, sessionCreatorId, sendSystemNotification, showMessage, addMuteLog]);

  // ══════════════════════════════════════════════════════════════════════════
  // RÉCEPTION DES MESSAGES DATACHANNEL
  // ══════════════════════════════════════════════════════════════════════════
  useEffect(() => {
    livekit.onDataRef.current = (data) => {
      if (data.type === 'mute_command') {
        addMuteLog('debug', `📨 Commande mute reçue`, { action: data.action, from: data.senderName });
        
        if (data.targetUserId === currentUserId) {
          if (currentUserType === 'medecin' && !data.force) {
            addMuteLog('debug', '⏭️ Commande ignorée (médecin protégé)');
            return;
          }
          setTimeout(async () => {
            try {
              if (data.action === 'mute' && livekit.isAudioEnabled) {
                await livekit.toggleAudio();
                addMuteLog('info', `🔇 Micro coupé par ${data.senderName}`);
                showMessage(`${data.senderName} a coupé votre micro`, 'warning');
              } else if (data.action === 'unmute' && !livekit.isAudioEnabled) {
                await livekit.toggleAudio();
                addMuteLog('info', `🎤 Micro réactivé par ${data.senderName}`);
                showMessage(`${data.senderName} a réactivé votre micro`, 'info');
              }
            } catch (error) {
              addMuteLog('error', `❌ Erreur commande mute: ${error.message}`);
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
  }, [livekit.onDataRef, currentUserId, currentUserType, livekit.isAudioEnabled, livekit.toggleAudio, showMessage, addMuteLog]);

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
      const res   = await axios.get(`${API_BASE_URL}/communications/sessions/available`, {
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

      // Vérifier si la session nécessite une salle d'attente
      if (session.accessType === 'private' && userRole !== 'host') {
        await requestJoinWaitingRoom(session);
        setIsConnecting(false);
        return;
      }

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
      setLivekitToken(res.data.token);
      setIsInRoom(true);
      
      setRightsTransferred(false);
      setSessionCreatorId(null);
      rightsTransferProcessedRef.current = false;

    } catch (error) {
      console.error('Erreur joinRoom:', error);
      const msg = error.response?.data?.message || error.message || '';
      if (error.response?.status === 403) showMessage('Session pleine ou accès refusé', 'error');
      else if (error.response?.status === 410) showMessage('Session expirée ou code invalide', 'error');
      else showMessage(`Impossible de rejoindre. ${msg}`, 'error');
    } finally {
      setIsConnecting(false);
    }
  }, [user, userRole, showMessage, requestJoinWaitingRoom]);

  // ── Quitter la salle
  const leaveRoom = useCallback(async () => {
    if (isRecording && mediaRecorderRef.current) {
      if (mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      setIsRecording(false);
      setRecordingDuration(0);
    }

    try {
      const authToken = localStorage.getItem('token');
      const session   = currentSessionRef.current;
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
      setRightsTransferred(false);
      setSessionCreatorId(null);
      rightsTransferProcessedRef.current = false;
      setWaitingRoomUsers([]);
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
    const hours   = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs    = seconds % 60;
    if (hours > 0) {
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }, []);

  const toggleRecording = useCallback(async () => {
    const userName = `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Un participant';

    if (isRecording) {
      if (mediaRecorderRef.current?.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
      setIsRecording(false);
      setRecordingDuration(0);
      showMessage('✅ Enregistrement arrêté', 'info');
      sendSystemNotification(`⏹️ ${userName} a arrêté l'enregistrement de la session`, 'info');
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
        if (event.data?.size > 0) recordedChunksRef.current.push(event.data);
      };

      recorder.onstop = () => {
        if (recordedChunksRef.current.length === 0) {
          showMessage('Aucune donnée enregistrée', 'warning');
          return;
        }
        const blob          = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const url           = URL.createObjectURL(blob);
        const a             = document.createElement('a');
        const sessionTitle  = selectedSession?.title || 'session';
        const sanitized     = sessionTitle.replace(/[^a-z0-9]/gi, '_').toLowerCase();
        const timestamp     = new Date().toISOString().replace(/[:.]/g, '-');
        a.download          = `telemed-${sanitized}-${timestamp}.webm`;
        a.href              = url;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        stream.getTracks().forEach(t => t.stop());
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

      sendSystemNotification(`🔴 ${userName} a démarré un enregistrement de la session`, 'warning');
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
  }, [isRecording, selectedSession, user, sendSystemNotification, showMessage]);

  // ══════════════════════════════════════════════════════════════════════════
  // WRAPPERS CONTRÔLES
  // ══════════════════════════════════════════════════════════════════════════

  const handleToggleAudio = useCallback(async () => {
    const newState = await livekit.toggleAudio();
    const userId   = user?._id?.toString() || user?.id?.toString();
    const userName = `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Un participant';
    const msg = newState
      ? `🎤 ${userName} a activé son micro`
      : `🔇 ${userName} a désactivé son micro`;
    const systemMsg = {
      id:               `system-${Date.now()}-${Math.random()}`,
      type:             'system',
      message:          msg,
      timestamp:        new Date().toISOString(),
      notificationType: 'microphone_toggled',
      targetUserId:     userId,
      isEnabled:        newState,
      isPrivate:        false,
      senderId:         currentUserId,
    };
    setChatMessages(prev => [...prev, systemMsg]);
    livekit.sendData(systemMsg);
    setParticipantsInfo(prev => ({
      ...prev,
      [userId]: { ...prev[userId], isAudioEnabled: newState }
    }));
  }, [livekit.toggleAudio, user, currentUserId, livekit]);

  const handleToggleVideo = useCallback(async () => {
    await livekit.toggleVideo();
  }, [livekit.toggleVideo]);

  const handleToggleRaiseHand = useCallback(() => {
    const newState = !isRaiseHand;
    setIsRaiseHand(newState);
    const userId   = user?._id?.toString() || user?.id?.toString();
    const userName = `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Un participant';
    const systemMsg = {
      id:               `system-${Date.now()}-${Math.random()}`,
      type:             'system',
      message:          newState ? `✋ ${userName} a levé la main` : `✋ ${userName} a baissé la main`,
      timestamp:        new Date().toISOString(),
      notificationType: newState ? 'hand_raised' : 'hand_lowered',
      targetUserId:     userId,
      isPrivate:        false,
      senderId:         currentUserId,
      isHandRaised:     newState
    };
    setChatMessages(prev => [...prev, systemMsg]);
    livekit.sendData(systemMsg);
    setParticipantsInfo(prev => ({
      ...prev,
      [userId]: { ...prev[userId], isHandRaised: newState }
    }));
    if (newState && userRole === 'host') {
      try {
        const audio = new Audio('/sounds/hand-raise.mp3');
        audio.volume = 0.5;
        audio.play().catch(() => {});
      } catch(e) {}
    }
  }, [isRaiseHand, user, currentUserId, userRole, livekit]);

  // renderParticipant
  const renderParticipant = useCallback((participant, style = {}) => {
    const syncedInfo = participantsInfo[participant.id] || {};
    const enriched   = {
      ...participant,
      isHandRaised:   syncedInfo.isHandRaised   ?? participant.isHandRaised   ?? false,
      isAudioEnabled: syncedInfo.isAudioEnabled ?? participant.isAudioEnabled ?? true,
      role: syncedInfo.role === 'host' || participant.role === 'host'
        ? 'host'
        : (user?.userType === 'medecin' && participant.isLocal ? 'host' : 'participant'),
      isScreenSharing: participant.isScreenSharing || false,
    };
    return (
      <LiveKitVideo
        key={enriched.id}
        participant={enriched}
        style={style}
      />
    );
  }, [participantsInfo, user]);

  // Participants enrichis
  const participantsWithSpeaker = useMemo(() =>
    livekit.participants.map(p => ({
      ...p,
      isHandRaised:   participantsInfo[p.id]?.isHandRaised   ?? p.isHandRaised   ?? false,
      isAudioEnabled: participantsInfo[p.id]?.isAudioEnabled ?? p.isAudioEnabled ?? true,
      role: participantsInfo[p.id]?.role === 'host' ? 'host' : (p.role === 'host' ? 'host' : 'participant'),
      isScreenSharing: participantsInfo[p.id]?.isScreenSharing ?? p.isScreenSharing ?? false,
    }))
  , [livekit.participants, participantsInfo]);

  const localParticipantWithSpeaker = useMemo(() => {
    if (!livekit.localParticipant) return null;
    return {
      ...livekit.localParticipant,
      isHandRaised:   isRaiseHand,
      isAudioEnabled: livekit.isAudioEnabled,
      role:           user?.userType === 'medecin' ? 'host' : 'participant',
      isScreenSharing: livekit.isScreenSharing,
    };
  }, [livekit.localParticipant, isRaiseHand, livekit.isAudioEnabled, livekit.isScreenSharing, user]);

  const participantCount = participantsWithSpeaker.length + (localParticipantWithSpeaker ? 1 : 0);
  
  const effectiveAdminId = sessionCreatorId || selectedSession?.creator?._id?.toString() || selectedSession?.creatorId;
  const isCreatorPatient = selectedSession?.creator?.userType === 'patient' || selectedSession?.createdByPatient === true;

  // ══════════════════════════════════════════════════════════════════════════
  // RENDU MODE SALLE
  // ══════════════════════════════════════════════════════════════════════════
  if (isInRoom && selectedSession) {
    return (
      <div
        ref={fullscreenRef}
        className={isFullscreen ? 'fullscreen-mode' : ''}
        style={{
          height: '100%',
          width: '100%',
          backgroundColor: '#0F172A',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
        }}
      >
        <style>{globalStyles}</style>

        {/* EN-TÊTE */}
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
                {(() => {
                  const showTransferInfo = isCreatorPatient && rightsTransferred;
                  if (showTransferInfo && effectiveAdminId === currentUserId) {
                    return (
                      <span style={{ background: '#F59E0B', borderRadius: 10, padding: '0 8px', fontSize: '.7rem', fontWeight: 700 }}>
                        👑 Admin (vous)
                      </span>
                    );
                  } else if (showTransferInfo) {
                    const adminName = participantsInfo[effectiveAdminId]?.userName || 'Médecin principal';
                    return (
                      <span style={{ background: '#8B5CF6', borderRadius: 10, padding: '0 8px', fontSize: '.7rem', fontWeight: 700 }}>
                        👨‍⚕️ Admin: {adminName}
                      </span>
                    );
                  } else if (isCreatorPatient && !rightsTransferred && doctorsInRoom.size === 0) {
                    return (
                      <span style={{ background: '#F59E0B', borderRadius: 10, padding: '0 8px', fontSize: '.7rem', fontWeight: 700, animation: 'pulse-slow 1s infinite' }}>
                        ⏳ En attente d'un médecin...
                      </span>
                    );
                  }
                  return null;
                })()}
              </div>
            </div>
          </div>

          {/* Boutons de layout */}
          <div style={{ display: 'flex', gap: '.5rem', marginRight: '0.5rem' }}>
            {[
              { key: LAYOUT_TYPES.GRID,         icon: 'fa-th',          label: 'Grille',   title: 'Vue grille' },
              { key: LAYOUT_TYPES.SPOTLIGHT,     icon: 'fa-star-of-life',label: 'Spotlight',title: 'Vue spotlight' },
              { key: LAYOUT_TYPES.PRESENTER,     icon: 'fa-chalkboard-teacher', label: 'Présentateur', title: 'Mode présentateur' },
              { key: LAYOUT_TYPES.SPEAKER_VIEW,  icon: 'fa-user-circle', label: 'Speaker',  title: 'Vue présentateur' },
            ].map(({ key, icon, label, title }) => (
              <button
                key={key}
                onClick={() => setCurrentLayout(key)}
                className="btn-tertiary"
                style={{
                  background: currentLayout === key ? 'rgba(59,130,246,.4)' : 'rgba(255,255,255,.1)',
                  padding: '.5rem .75rem', fontSize: '.75rem',
                  display: isMobile && currentLayout !== key ? 'none' : 'flex'
                }}
                title={title}
              >
                <i className={`fas ${icon}`}></i>
                {!isMobile && <span style={{ marginLeft: 4 }}>{label}</span>}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '.5rem', flexShrink: 0 }}>
            {(userRole === 'host' || currentUserType === 'admin' || (rightsTransferred && effectiveAdminId === currentUserId)) && (
              <button 
                onClick={() => setShowMuteConfig(!showMuteConfig)} 
                className="btn-tertiary"
                style={{ padding: '.5rem .75rem', fontSize: '.75rem', position: 'relative' }}
                title="Configurer la politique de coupure des micros"
              >
                <i className="fas fa-sliders-h"></i>
                {!isMobile && <span style={{ marginLeft: 4 }}>Config mute</span>}
              </button>
            )}

            {debug && (
              <button 
                onClick={() => setShowMuteLogs(!showMuteLogs)} 
                className="btn-tertiary"
                style={{ 
                  padding: '.5rem .75rem', 
                  fontSize: '.75rem',
                  background: showMuteLogs ? 'rgba(59,130,246,.4)' : 'rgba(255,255,255,.1)',
                  position: 'relative'
                }}
                title="Logs de débogage - Couper tous"
              >
                <i className="fas fa-list-alt"></i>
                {!isMobile && <span style={{ marginLeft: 4 }}>Logs Mute</span>}
                {muteLogs.length > 0 && (
                  <span style={{
                    position: 'absolute',
                    top: '-5px',
                    right: '-5px',
                    background: '#EF4444',
                    borderRadius: '10px',
                    padding: '0 4px',
                    fontSize: '9px',
                    fontWeight: 'bold'
                  }}>
                    {muteLogs.length}
                  </span>
                )}
              </button>
            )}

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

        {/* Modal de configuration mute */}
        {showMuteConfig && (userRole === 'host' || currentUserType === 'admin' || (rightsTransferred && effectiveAdminId === currentUserId)) && (
          <div style={{
            position: 'fixed', top: '80px', right: '20px', zIndex: 10000,
            background: '#1E293B', borderRadius: '12px', padding: '1rem',
            border: '1px solid rgba(59,130,246,0.3)', minWidth: '250px',
            boxShadow: '0 10px 40px rgba(0,0,0,0.3)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h4 style={{ color: 'white', margin: 0, fontSize: '0.9rem' }}>
                <i className="fas fa-microphone-slash" style={{ marginRight: '8px' }} />
                Politique de coupure
              </h4>
              <button onClick={() => setShowMuteConfig(false)} style={{ background: 'none', border: 'none', color: '#9CA3AF', cursor: 'pointer' }}>
                <i className="fas fa-times"></i>
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#E5E7EB', fontSize: '0.8rem' }}>
                <input type="checkbox" checked={mutePolicy.MUTE_PATIENTS} onChange={e => setMutePolicy(prev => ({ ...prev, MUTE_PATIENTS: e.target.checked }))} />
                Couper les patients
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#E5E7EB', fontSize: '0.8rem' }}>
                <input type="checkbox" checked={mutePolicy.MUTE_SECONDARY_DOCTORS} onChange={e => setMutePolicy(prev => ({ ...prev, MUTE_SECONDARY_DOCTORS: e.target.checked }))} />
                Couper les autres médecins
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#E5E7EB', fontSize: '0.8rem' }}>
                <input type="checkbox" checked={mutePolicy.KEEP_CREATOR_UNMUTED} onChange={e => setMutePolicy(prev => ({ ...prev, KEEP_CREATOR_UNMUTED: e.target.checked }))} />
                Protéger le créateur
              </label>
            </div>
          </div>
        )}

        {/* Panneau de logs Mute */}
        {showMuteLogs && (
          <div style={{
            position: 'fixed',
            bottom: '100px',
            right: '20px',
            width: '450px',
            maxWidth: 'calc(100vw - 40px)',
            maxHeight: '350px',
            background: '#1E293B',
            borderRadius: '12px',
            border: '1px solid #3B82F6',
            zIndex: 10000,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 10px 40px rgba(0,0,0,0.5)'
          }}>
            <div style={{
              padding: '10px 12px',
              background: '#0F172A',
              borderBottom: '1px solid #334155',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <i className="fas fa-microphone-slash" style={{ color: '#F59E0B', fontSize: '12px' }} />
                <span style={{ color: 'white', fontWeight: 'bold', fontSize: '13px' }}>Logs - Couper tous</span>
                <span style={{ color: '#64748B', fontSize: '10px' }}>{muteLogs.length} logs</span>
              </div>
              <button onClick={() => setShowMuteLogs(false)} style={{ background: 'none', border: 'none', color: '#94A3B8', cursor: 'pointer' }}>
                <i className="fas fa-times" />
              </button>
            </div>
            
            <div style={{ flex: 1, overflowY: 'auto', padding: '8px', fontSize: '11px', fontFamily: 'monospace' }}>
              {muteLogs.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#64748B', padding: '20px' }}>
                  Cliquez sur "Couper tous" pour voir les logs
                </div>
              ) : (
                muteLogs.map(log => {
                  const levelColors = {
                    info: '#3B82F6',
                    warning: '#F59E0B',
                    error: '#EF4444',
                    success: '#10B981',
                    debug: '#8B5CF6'
                  };
                  return (
                    <div key={log.id} style={{
                      marginBottom: '6px',
                      padding: '6px 8px',
                      background: '#0F172A',
                      borderRadius: '6px',
                      borderLeft: `3px solid ${levelColors[log.level] || '#64748B'}`
                    }}>
                      <div style={{ display: 'flex', gap: '8px', marginBottom: '4px' }}>
                        <span style={{ color: '#64748B', fontSize: '9px' }}>{log.time}</span>
                        <span style={{ color: levelColors[log.level], fontWeight: 'bold', fontSize: '9px' }}>{log.level.toUpperCase()}</span>
                      </div>
                      <div style={{ color: '#E2E8F0', fontSize: '10px', wordBreak: 'break-word' }}>{log.message}</div>
                      {log.data && (
                        <pre style={{
                          margin: '4px 0 0 0',
                          padding: '4px',
                          background: '#000',
                          borderRadius: '4px',
                          color: '#A78BFA',
                          fontSize: '8px',
                          overflow: 'auto',
                          maxHeight: '80px'
                        }}>
                          {JSON.stringify(log.data, null, 2)}
                        </pre>
                      )}
                    </div>
                  );
                })
              )}
            </div>
            
            <div style={{ padding: '8px', borderTop: '1px solid #334155', display: 'flex', gap: '8px' }}>
              <button 
                onClick={() => {
                  const logsText = muteLogs.map(l => `[${l.time}] [${l.level.toUpperCase()}] ${l.message}`).join('\n');
                  navigator.clipboard.writeText(logsText);
                  showMessage('Logs copiés !', 'success');
                }}
                style={{ flex: 1, background: '#3B82F6', border: 'none', borderRadius: '6px', padding: '6px', color: 'white', cursor: 'pointer', fontSize: '11px' }}
              >
                <i className="fas fa-copy" /> Copier
              </button>
              <button 
                onClick={() => setMuteLogs([])}
                style={{ flex: 1, background: '#334155', border: 'none', borderRadius: '6px', padding: '6px', color: 'white', cursor: 'pointer', fontSize: '11px' }}
              >
                <i className="fas fa-trash" /> Effacer
              </button>
            </div>
          </div>
        )}

        {/* MODAL SALLE D'ATTENTE */}
        {showWaitingRoomModal && waitingRoomUsers.length > 0 && (
          <div style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(0,0,0,0.7)', zIndex: 10001,
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            <div style={{
              background: '#1E293B', borderRadius: '20px', width: '90%', maxWidth: '500px',
              maxHeight: '80vh', overflow: 'auto', padding: '1.5rem'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                <h3 style={{ color: 'white', margin: 0 }}>
                  <i className="fas fa-user-clock" style={{ marginRight: '8px' }} />
                  Salle d'attente ({waitingRoomUsers.length})
                </h3>
                <button onClick={() => setShowWaitingRoomModal(false)} style={{ background: 'none', border: 'none', color: '#9CA3AF', cursor: 'pointer' }}>
                  <i className="fas fa-times" />
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {waitingRoomUsers.map(user => (
                  <div key={user.socketId} style={{
                    background: '#0F172A', borderRadius: '12px', padding: '1rem',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                  }}>
                    <div>
                      <div style={{ color: 'white', fontWeight: 600 }}>{user.userName}</div>
                      <div style={{ color: '#64748B', fontSize: '0.75rem' }}>
                        En attente depuis {new Date(user.joinedAt).toLocaleTimeString()}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button
                        onClick={() => acceptWaitingUser(user)}
                        style={{ background: '#10B981', border: 'none', borderRadius: '8px', padding: '0.5rem 1rem', color: 'white', cursor: 'pointer' }}
                      >
                        <i className="fas fa-check" /> Accepter
                      </button>
                      <button
                        onClick={() => rejectWaitingUser(user)}
                        style={{ background: '#EF4444', border: 'none', borderRadius: '8px', padding: '0.5rem 1rem', color: 'white', cursor: 'pointer' }}
                      >
                        <i className="fas fa-times" /> Refuser
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ZONE PRINCIPALE : vidéos + chat */}
        <div style={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          overflow: 'hidden',
          background: '#1E293B',
          width: '100%',
        }}>
          <div style={{ 
            flex: 1,
            minHeight: 0,
            position: 'relative',
            overflow: 'hidden',
            background: '#000',
            width: '100%',
          }}>
            <TikTokVideoGrid
              participants={participantsWithSpeaker}
              localParticipant={localParticipantWithSpeaker}
              isFullscreen={isFullscreen}
              renderParticipant={renderParticipant}
              showDebug={process.env.NODE_ENV !== 'production'}
              currentLayout={currentLayout}
              onLayoutChange={(newLayout) => {
                setCurrentLayout(newLayout);
                if (debug) console.log(`🎨 Layout changé: ${newLayout}`);
              }}
              userRole={userRole}
              activeSpeaker={livekit.activeSpeaker}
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
                  const notifClass = isSystem
                    ? `comm-system-notification comm-system-notification-${msg.notificationType || 'info'}`
                    : '';
                  return (
                    <div key={msg.id || i} style={{ display:'flex',flexDirection:'column',alignItems:msg.isOwn?'flex-end':'flex-start',width:'100%' }}>
                      {isSystem ? (
                        <div className={notifClass} style={{ width:'100%' }}>{msg.message}</div>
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

        {/* CONTRÔLES BAS DE PAGE */}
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
              const typeIcon  = { 'one-to-one':'fa-user-md', group:'fa-users', conference:'fa-chalkboard-teacher' };
              const typeLabel = { 'one-to-one':'1 à 1',      group:'Groupe',  conference:'Conférence' };
              const typeColor = { 'one-to-one':'#8B5CF6',    group:'#3B82F6', conference:'#10B981' };
              
              const isPatientCreator = session.creator?.userType === 'patient' || session.createdByPatient === true;
              const patientCreatorMessage = isPatientCreator ? "⏳ En attente d'un médecin - Droits auto-transférés" : null;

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
                        {isPatientCreator && (
                          <div style={{ fontSize:'.65rem',color:'#F59E0B',marginTop:'2px' }}>
                            <i className="fas fa-user-clock"></i> Patient créateur
                          </div>
                        )}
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

                  {patientCreatorMessage && (
                    <div style={{
                      background:'rgba(245,158,11,.1)',
                      borderLeft:'3px solid #F59E0B',
                      padding:'0.5rem',
                      borderRadius:'8px',
                      fontSize:'.7rem',
                      color:'#F59E0B',
                      marginBottom:'1rem'
                    }}>
                      <i className="fas fa-info-circle"></i> {patientCreatorMessage}
                    </div>
                  )}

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