// communication/CommunicationRoom.js - VERSION PROFESSIONNELLE COMPLÈTE AVEC MANAGERS INTÉGRÉS
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import axios from 'axios';
import io from 'socket.io-client';
import ParticipantVideo from './ParticipantVideo';
import SessionControls from './SessionControls';
import WebRTCReconnectionManager from './WebRTCReconnectionManager';
import ActiveSpeakerDetector from './ActiveSpeakerDetector';
import VideoLayoutManager from './VideoLayoutManager';
import useCommunicationSync from './useCommunicationSync'; // ✅ Hook de sync temps réel
import MeetingRoom from './MeetingRoom';                   // ✅ LiveKit — conférences multi-participants
import { API_BASE_URL, SOCKET_URL } from '../config';

const CommunicationRoom = ({ user }) => {
  // États principaux
  const [sessions, setSessions] = useState([]);
  const [selectedSession, setSelectedSession] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isInRoom, setIsInRoom] = useState(false);
  const [message, setMessage] = useState('');
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [connectionQuality, setConnectionQuality] = useState('good');
  
  // États création session
  const [newSessionTitle, setNewSessionTitle] = useState('');
  const [newSessionType, setNewSessionType] = useState('group');
  const [newSessionDescription, setNewSessionDescription] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [newSessionAccessType, setNewSessionAccessType] = useState('public'); // ✅ public | link_only | private
  const [createdJoinCode, setCreatedJoinCode]       = useState(null);
  const [showCodeModal, setShowCodeModal]           = useState(false);
  const [pendingLinkSession, setPendingLinkSession] = useState(null);
  const [enteredCode, setEnteredCode]               = useState('');
  const [codeError, setCodeError]                   = useState('');
  const [isVerifyingCode, setIsVerifyingCode]       = useState(false);
  
  // États média
  const [localStream, setLocalStream] = useState(null);
  const [screenStream, setScreenStream] = useState(null);
  const [peers, setPeers] = useState({});
  const [participantsInfo, setParticipantsInfo] = useState({});
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isMutedAll, setIsMutedAll] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [newChatMessage, setNewChatMessage] = useState('');
  
  // NOUVEAUX ÉTATS PROFESSIONNELS
  const [isChatOpen, setIsChatOpen] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  // ✅ MOBILE — détection écran + clavier virtuel (même logique que PatientCalling)
  const [isMobileView, setIsMobileView] = useState(window.innerWidth < 768);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [presenterId, setPresenterId] = useState(null);
  const [activeSpeaker, setActiveSpeaker] = useState(null);
  const [videoQuality, setVideoQuality] = useState('high');
  const [showParticipantsList, setShowParticipantsList] = useState(true);
  const [isRaiseHand, setIsRaiseHand] = useState(false);
  const [currentLayout, setCurrentLayout] = useState('grid'); // NOUVEAU: Suivi du layout actuel
  
  // ÉTATS POUR LA SALLE D'ATTENTE
  const [waitingRoomUsers, setWaitingRoomUsers] = useState([]);
  const [showWaitingRoomModal, setShowWaitingRoomModal] = useState(false);
  const [userRole, setUserRole] = useState('participant'); // 'host', 'co-host', 'participant', 'guest'
  
  // Références
  const localVideoRef = useRef(null);
  const socketRef = useRef(null);
  const peersRef = useRef({});
  const currentSessionRef = useRef(null);
  const reconnectAttemptsRef = useRef(0);
  const connectionMonitorRef = useRef(null);
  const chatContainerRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const audioAnalysersRef = useRef({});
  const fullscreenRef = useRef(null);
  const animationFrameRef = useRef(null);
  const videoContainerRef = useRef(null); // NOUVEAU: Container pour VideoLayoutManager

  // ✅ NOUVEAU: Références aux managers professionnels
  const reconnectionManagerRef = useRef(null);
  const activeSpeakerDetectorRef = useRef(null);
  const videoLayoutManagerRef = useRef(null);

  // Configuration ICE optimisée
  const iceServers = useMemo(() => ({
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun3.l.google.com:19302' },
      { urls: 'stun:stun4.l.google.com:19302' },
      {
        urls: 'turn:turn.example.com:3478',
        username: 'user',
        credential: 'password'
      }
    ],
    iceCandidatePoolSize: 10,
    bundlePolicy: 'max-bundle',
    rtcpMuxPolicy: 'require',
    iceTransportPolicy: 'all',
    sdpSemantics: 'unified-plan'
  }), []);

  // Configuration vidéo adaptative
  const videoConstraints = useMemo(() => {
    const qualitySettings = {
      high: {
        width: { ideal: 1280, min: 640, max: 1920 },
        height: { ideal: 720, min: 480, max: 1080 },
        frameRate: { ideal: 30, min: 15, max: 60 },
        aspectRatio: 16/9
      },
      medium: {
        width: { ideal: 854, min: 426, max: 1280 },
        height: { ideal: 480, min: 240, max: 720 },
        frameRate: { ideal: 24, min: 15, max: 30 },
        aspectRatio: 16/9
      },
      low: {
        width: { ideal: 640, min: 320, max: 854 },
        height: { ideal: 360, min: 180, max: 480 },
        frameRate: { ideal: 15, min: 10, max: 20 },
        aspectRatio: 16/9
      }
    };
    return qualitySettings[videoQuality] || qualitySettings.high;
  }, [videoQuality]);

  // Configuration audio professionnelle
  const audioConstraints = useMemo(() => ({
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
    sampleRate: 48000,
    channelCount: 2,
    sampleSize: 16,
    volume: 1.0
  }), []);

  // ✅ NOUVEAU: Initialisation des managers professionnels
  useEffect(() => {
    // Initialiser WebRTCReconnectionManager
    reconnectionManagerRef.current = new WebRTCReconnectionManager({
      maxReconnectAttempts: 5,
      reconnectInterval: 2000,
      backoffMultiplier: 1.5,
      enableStats: true,
      statsInterval: 5000,
      qualityThresholds: {
        excellent: { rtt: 100, packetLoss: 1 },
        good: { rtt: 200, packetLoss: 3 },
        fair: { rtt: 400, packetLoss: 5 },
        poor: { rtt: 600, packetLoss: 10 }
      },
      
      onConnectionStateChange: (peerId, state) => {
        console.log(`📡 [${peerId}] État de connexion: ${state}`);
        setParticipantsInfo(prev => ({
          ...prev,
          [peerId]: {
            ...prev[peerId],
            connectionState: state
          }
        }));
      },
      
      onQualityChange: (peerId, quality, stats) => {
        // Mapper les valeurs WebRTCReconnectionManager -> ParticipantVideo
        // excellent/good -> 'good' | fair -> 'medium' | poor -> 'poor'
        const mappedQuality = (quality === 'excellent' || quality === 'good') ? 'good'
                            : quality === 'fair' ? 'medium'
                            : 'poor';
        console.log(`📊 [${peerId}] Qualité: ${quality} -> ${mappedQuality}`, stats);
        setParticipantsInfo(prev => ({
          ...prev,
          [peerId]: {
            ...prev[peerId],
            connectionQuality: mappedQuality
          }
        }));
        // Mettre a jour aussi le participant local si c'est lui
        if (peerId === 'local') setConnectionQuality(mappedQuality);
        // Adapter la qualite video globale
        if (mappedQuality === 'poor' && videoQuality !== 'low') {
          setVideoQuality('low');
          showMessage('Qualité vidéo réduite pour améliorer la connexion', 'warning');
        } else if (mappedQuality === 'good' && videoQuality !== 'high') {
          setVideoQuality('high');
        }
      },
      
      onReconnecting: (peerId, attempt, delay) => {
        console.log(`🔄 Reconnexion [${peerId}] tentative ${attempt} dans ${delay}ms`);
        setIsReconnecting(true);
        showMessage(`Reconnexion en cours... (${attempt}/5)`, 'warning');
      },
      
      onReconnected: (peerId) => {
        console.log(`✅ Reconnexion réussie pour [${peerId}]`);
        setIsReconnecting(false);
        showMessage('Connexion rétablie !', 'success');
      },
      
      onReconnectFailed: (peerId, reason) => {
        console.error(`❌ Échec reconnexion [${peerId}]: ${reason}`);
        setIsReconnecting(false);
        showMessage('Impossible de reconnecter. Rafraîchissez la page.', 'error');
      },
      
      onStatsUpdate: (peerId, stats) => {
        // Mettre à jour les statistiques dans participantsInfo si nécessaire
        if (process.env.NODE_ENV === 'development') {
          console.log(`📈 Stats [${peerId}]: RTT=${stats.rtt}ms, Perte=${stats.packetsLost}`);
        }
      }
    });

    // Initialiser ActiveSpeakerDetector
    activeSpeakerDetectorRef.current = new ActiveSpeakerDetector({
      volumeThreshold: 0.05,
      analysisInterval: 100,
      speakerChangeCooldown: 500,
      minSpeakingTime: 300,
      maxSilenceTime: 1000,
      useAudioContext: true,
      fallbackToGetStats: true,
      debug: process.env.NODE_ENV === 'development',
      
      onActiveSpeakerChange: (newSpeakerId, previousSpeakerId) => {
        console.log(`🎤 Orateur actif: ${newSpeakerId || 'personne'}`);
        setActiveSpeaker(newSpeakerId);
        
        // Notifier le layout manager du changement d'orateur
        if (videoLayoutManagerRef.current) {
          videoLayoutManagerRef.current.setActiveSpeaker(newSpeakerId);
        }
      },
      
      onSpeakingStatusChange: (peerId, isSpeaking, level) => {
        // Mettre à jour le statut de parole dans participantsInfo
        setParticipantsInfo(prev => ({
          ...prev,
          [peerId]: {
            ...prev[peerId],
            isSpeaking
          }
        }));
      }
    });

    // Initialiser VideoLayoutManager (après que le container soit monté)
    if (videoContainerRef.current && !videoLayoutManagerRef.current) {
      videoLayoutManagerRef.current = new VideoLayoutManager({
        containerElement: videoContainerRef.current,
        defaultLayout: 'grid',
        maxGridVideos: 25,
        gap: 8,
        padding: 16,
        minVideoWidth: 160,
        minVideoHeight: 90,
        aspectRatio: 16/9,
        spotlightSize: 0.7,
        sidebarWidth: 280,
        sidebarPosition: 'right',
        animationDuration: 300,
        debug: process.env.NODE_ENV === 'development',
        
        onLayoutChange: (newLayout, previousLayout) => {
          console.log(`🎨 Layout changé: ${previousLayout} → ${newLayout}`);
          setCurrentLayout(newLayout);
        },
        
        onVideoClick: (participantId) => {
          console.log(`🖱️ Vidéo cliquée: ${participantId}`);
          // Optionnel: mettre en plein écran ou spotlight
          if (videoLayoutManagerRef.current) {
            videoLayoutManagerRef.current.setFullscreen(participantId);
          }
        }
      });

      // Ajouter la vidéo locale au layout manager
      if (localVideoRef.current && localStream) {
        const localVideoElement = localVideoRef.current.cloneNode(true);
        localVideoElement.srcObject = localStream;
        localVideoElement.autoplay = true;
        localVideoElement.playsInline = true;
        localVideoElement.muted = true;
        
        videoLayoutManagerRef.current.addParticipant('local', localVideoElement, {
          name: participantsInfo['local']?.userName || `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Vous',
          stream: localStream,
          isLocal: true,
          muted: true
        });
      }
    }

    // Nettoyage au démontage du composant
    return () => {
      if (reconnectionManagerRef.current) {
        reconnectionManagerRef.current.destroy();
      }
      if (activeSpeakerDetectorRef.current) {
        activeSpeakerDetectorRef.current.destroy();
      }
      if (videoLayoutManagerRef.current) {
        videoLayoutManagerRef.current.destroy();
      }
    };
  }, []); // Dépendances vides car les managers sont créés une seule fois

  // Déterminer le rôle utilisateur
  useEffect(() => {
    // Pour une plateforme médicale, le médecin est généralement l'hôte
    // ✅ FIX : le champ s'appelle userType, pas role (objet User retourné par /auth/me)
    const isDoctor = user?.userType === 'medecin';
    const isPatient = user?.userType === 'patient';
    
    if (isDoctor) {
      setUserRole('host');
    } else if (isPatient) {
      setUserRole('participant');
    }
  }, [user]);

  // ✅ SYNC TEMPS RÉEL — Hook useCommunicationSync branché
  const syncUserId = localStorage.getItem('userId');
  useCommunicationSync({
    autoConnect: !isInRoom, // Actif seulement hors salle (le socket WebRTC prend le relais dedans)
    debug: false,
    onSessionCreated: (session) => {
      setSessions(prev => {
        const exists = prev.some(s => s.sessionId === session.sessionId || s.id === session.id);
        if (exists) return prev;
        // Rejeter uniquement les sessions private (non diffusees par le backend)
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
    }
  });

  // Effets principaux
  useEffect(() => {
    if (!isInRoom) {
      fetchSessions();
      startConnectionMonitor();
    } else {
      stopConnectionMonitor();
      startConnectionMonitor();
    }
    
    return () => {
      stopConnectionMonitor();
      if (isInRoom) cleanup();
    };
  }, [isInRoom]);

  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setMessage(''), 4000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [chatMessages]);

  // Écoute des changements fullscreen
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('msfullscreenchange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('msfullscreenchange', handleFullscreenChange);
    };
  }, []);

  // ✅ MOBILE — Détection taille d'écran + orientation
  useEffect(() => {
    const onResize = () => setIsMobileView(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  // ✅ MOBILE — Fix clavier iOS/Android via visualViewport (identique PatientCalling)
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv || !isMobileView) return;
    const onVVResize = () => {
      setKeyboardHeight(Math.max(0, window.innerHeight - vv.height));
    };
    vv.addEventListener('resize', onVVResize);
    vv.addEventListener('scroll', onVVResize);
    return () => {
      vv.removeEventListener('resize', onVVResize);
      vv.removeEventListener('scroll', onVVResize);
    };
  }, [isMobileView]);

  // ✅ MOBILE — Bloquer scroll du body quand tiroir chat ouvert (iOS anti-scroll)
  useEffect(() => {
    if (!isMobileView) return;
    if (isChatOpen && isInRoom) {
      document.body.style.overflow = 'hidden';
      document.body.style.position = 'fixed';
      document.body.style.width = '100%';
    } else {
      document.body.style.overflow = '';
      document.body.style.position = '';
      document.body.style.width = '';
    }
    return () => {
      document.body.style.overflow = '';
      document.body.style.position = '';
      document.body.style.width = '';
    };
  }, [isChatOpen, isMobileView, isInRoom]);

  // NOUVEAU: Analyse audio pour détecter qui parle (déléguée au ActiveSpeakerDetector)
  const startAudioAnalysis = useCallback(() => {
    if (activeSpeakerDetectorRef.current) {
      activeSpeakerDetectorRef.current.start();
    } else {
      // Fallback sur l'ancienne méthode
      if (animationFrameRef.current) return;
      
      const analyseAudio = () => {
        let maxVolume = -Infinity;
        let activeSpeakerId = null;
        
        Object.entries(audioAnalysersRef.current).forEach(([peerId, analyser]) => {
          if (!analyser) return;
          
          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          analyser.getByteFrequencyData(dataArray);
          
          const average = dataArray.reduce((a, b) => a + b) / dataArray.length;
          const volume = Math.round(average);
          
          if (volume > 30 && volume > maxVolume) {
            maxVolume = volume;
            activeSpeakerId = peerId === 'local' ? 'local' : peerId;
          }
        });
        
        setActiveSpeaker(activeSpeakerId);
        animationFrameRef.current = requestAnimationFrame(analyseAudio);
      };
      
      animationFrameRef.current = requestAnimationFrame(analyseAudio);
    }
  }, []);

  const stopAudioAnalysis = useCallback(() => {
    if (activeSpeakerDetectorRef.current) {
      activeSpeakerDetectorRef.current.stop();
    } else {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    }
  }, []);

  // Fonctions utilitaires
  const showMessage = useCallback((msg, type = 'info') => {
    const iconMap = {
      success: '✅',
      error: '❌',
      warning: '⚠️',
      info: 'ℹ️'
    };
    setMessage(`${iconMap[type] || 'ℹ️'} ${msg}`);
  }, []);

  // NOUVEAU: Fonctions pour la salle d'attente
  const handleAcceptUser = useCallback(async (waitingUserId) => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${API_BASE_URL}/communications/sessions/${currentSessionRef.current?.id}/accept-waiting-user`,
        { waitingUserId },
        { 
          headers: { Authorization: `Bearer ${token}` },
          timeout: 5000
        }
      );
      
      // Mettre à jour la liste d'attente locale
      setWaitingRoomUsers(prev => prev.filter(user => user.userId !== waitingUserId));
      
      showMessage('Utilisateur accepté dans la session', 'success');
    } catch (error) {
      console.error('Erreur acceptation utilisateur:', error);
      showMessage('Erreur lors de l\'acceptation', 'error');
    }
  }, [showMessage]);

  const handleRejectUser = useCallback(async (waitingUserId) => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${API_BASE_URL}/communications/sessions/${currentSessionRef.current?.id}/reject-waiting-user`,
        { waitingUserId },
        { 
          headers: { Authorization: `Bearer ${token}` },
          timeout: 5000
        }
      );
      
      // Mettre à jour la liste d'attente locale
      setWaitingRoomUsers(prev => prev.filter(user => user.userId !== waitingUserId));
      
      showMessage('Utilisateur refusé', 'info');
    } catch (error) {
      console.error('Erreur refus utilisateur:', error);
      showMessage('Erreur lors du refus', 'error');
    }
  }, [showMessage]);

  const startConnectionMonitor = useCallback(() => {
    if (connectionMonitorRef.current) return;
    
    connectionMonitorRef.current = setInterval(() => {
      if (socketRef.current) {
        const isConnected = socketRef.current.connected;
        const peerCount = Object.keys(peersRef.current).length;
        
        if (!isConnected) {
          setConnectionQuality('poor');
          if (videoQuality !== 'low') {
            setVideoQuality('low');
            showMessage('Qualité vidéo réduite pour améliorer la connexion', 'warning');
          }
        } else if (peerCount > 5 && connectionQuality !== 'fair') {
          setConnectionQuality('fair');
          if (videoQuality === 'high') {
            setVideoQuality('medium');
          }
        } else if (peerCount <= 5 && connectionQuality !== 'good') {
          setConnectionQuality('good');
        }
        
        // Surveillance des statistiques RTC via le reconnection manager
        if (reconnectionManagerRef.current) {
          Object.entries(peersRef.current).forEach(([peerId, peer]) => {
            if (peer.connection) {
              const quality = reconnectionManagerRef.current.getPeerQuality(peerId);
              if (quality) {
                setParticipantsInfo(prev => ({
                  ...prev,
                  [peerId]: {
                    ...prev[peerId],
                    connectionQuality: quality
                  }
                }));
              }
            }
          });
        }
      }
    }, 5000);
  }, [videoQuality, connectionQuality, showMessage]);

  const stopConnectionMonitor = useCallback(() => {
    if (connectionMonitorRef.current) {
      clearInterval(connectionMonitorRef.current);
      connectionMonitorRef.current = null;
    }
  }, []);

  // NOUVEAU: Gestion mode plein écran améliorée
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      if (fullscreenRef.current?.requestFullscreen) {
        fullscreenRef.current.requestFullscreen();
      } else if (fullscreenRef.current?.webkitRequestFullscreen) {
        fullscreenRef.current.webkitRequestFullscreen();
      } else if (fullscreenRef.current?.msRequestFullscreen) {
        fullscreenRef.current.msRequestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      } else if (document.msExitFullscreen) {
        document.msExitFullscreen();
      }
    }
  }, []);

  // NOUVEAU: Gestion main levée COMPLÈTE
  const toggleRaiseHand = useCallback(() => {
    const newState = !isRaiseHand;
    setIsRaiseHand(newState);
    
    if (socketRef.current) {
      socketRef.current.emit('raise-hand', {
        sessionId: currentSessionRef.current?.sessionId,
        isRaised: newState,
        userId: user?._id || localStorage.getItem('userId'),
        userName: `${user?.firstname || ''} ${user?.lastname || ''}`.trim()
      });
    }
    
    if (newState) {
      showMessage('Main levée', 'info');
    }
  }, [isRaiseHand, user, showMessage]);

  // Fonctions API
  const fetchSessions = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${API_BASE_URL}/communications/sessions/available`, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 10000
      });
      setSessions(res.data.data.sessions || []);
    } catch (error) {
      console.error('Erreur chargement sessions:', error);
      if (error.code === 'ECONNABORTED') {
        showMessage('Temps de réponse dépassé', 'warning');
      } else {
        showMessage('Erreur de chargement des sessions', 'error');
      }
    }
  }, [showMessage]);

  // ✅ CORRIGÉ: createSession avec toutes les dépendances
  const joinRoom = useCallback(async (session) => {
    setIsConnecting(true);
    try {
      const token = localStorage.getItem('token');
      
      // Si c'est un patient et la session est privée, aller en salle d'attente
      if (userRole === 'participant' || userRole === 'guest') {
        await axios.post(
          `${API_BASE_URL}/communications/sessions/${session.id}/join`,
          { userRole },
          { 
            headers: { Authorization: `Bearer ${token}` },
            timeout: 10000
          }
        );
      } else {
        await axios.post(
          `${API_BASE_URL}/communications/sessions/${session.id}/join`,
          {},
          { 
            headers: { Authorization: `Bearer ${token}` },
            timeout: 10000
          }
        );
      }

      // Gestion des permissions caméra
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: audioConstraints
        });
      } catch (err) {
        console.warn('Erreur caméra/micro:', err);
        
        if (err.name === 'NotAllowedError') {
          showMessage('Permission caméra/micro refusée. La session continuera sans média', 'warning');
          stream = new MediaStream();
        } else if (err.name === 'NotFoundError') {
          showMessage('Aucun périphérique média trouvé', 'warning');
          stream = new MediaStream();
        } else {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: true
          }).catch(() => new MediaStream());
        }
      }
      
      setLocalStream(stream);
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      // ✅ NOUVEAU: Enregistrer le stream local dans ActiveSpeakerDetector
      if (activeSpeakerDetectorRef.current && stream.getAudioTracks().length > 0) {
        activeSpeakerDetectorRef.current.registerPeer('local', null, stream);
      }

      // Créer l'analyseur audio pour le stream local (fallback)
      if (stream.getAudioTracks().length > 0 && !activeSpeakerDetectorRef.current) {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const source = audioContext.createMediaStreamSource(stream);
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        audioAnalysersRef.current['local'] = analyser;
      }

      currentSessionRef.current = session;
      connectSocket(session.sessionId, stream);
      setIsInRoom(true);
      reconnectAttemptsRef.current = 0;
      // Initialiser la qualite du participant local
      setParticipantsInfo(prev => ({
        ...prev,
        local: { ...prev.local, connectionQuality: 'good' }
      }));
      // Mesurer la qualite reseau locale via navigator.connection
      const updateLocalQuality = () => {
        const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
        if (conn) {
          const rtt = conn.rtt || 0;
          const downlink = conn.downlink || 10;
          const q = rtt < 100 && downlink > 2 ? 'good'
                  : rtt < 300 && downlink > 0.5 ? 'medium'
                  : 'poor';
          setParticipantsInfo(prev => ({
            ...prev,
            local: { ...prev.local, connectionQuality: q }
          }));
        }
      };
      updateLocalQuality();
      const localQualityInterval = setInterval(updateLocalQuality, 5000);
      setTimeout(() => clearInterval(localQualityInterval), 3600000); // 1h max
      showMessage('Vous avez rejoint la conférence', 'success');
    } catch (error) {
      console.error('Erreur rejoindre:', error);
      if (error.response?.status === 403) {
        showMessage('Session pleine ou accès refusé', 'error');
      } else if (error.response?.status === 401) {
        // Redirection vers la salle d'attente
        showMessage('En attente d\'autorisation du médecin...', 'warning');
        // Le socket gérera la connexion à la salle d'attente
        connectSocket(session.sessionId, null, true); // true = mode attente
      } else if (error.code === 'ECONNABORTED') {
        showMessage('Temps de connexion dépassé', 'error');
      } else {
        showMessage('Impossible de rejoindre', 'error');
      }
    } finally {
      setIsConnecting(false);
    }
  }, [videoConstraints, audioConstraints, userRole, showMessage]);

  // ✅ Gestion Socket.io améliorée et SYNCHRONISÉE avec salle d'attente - VERSION CORRIGÉE
  const connectSocket = useCallback((sessionId, stream, isWaitingRoom = false) => {
    const socket = io(`${SOCKET_URL}/communications`, {
      auth: { token: localStorage.getItem('token') },
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
      transports: ['polling', 'websocket'],
      upgrade: true,
      forceNew: true,
      query: {
        clientType: 'web',
        version: '1.0.0',
        userRole: userRole,
        capabilities: JSON.stringify({
          screenShare: true,
          recording: true,
          chat: true,
          raiseHand: true
        })
      }
    });
    
    socketRef.current = socket;

    const userId = user?._id || localStorage.getItem('userId');
    const userName = `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Utilisateur';

    // Événements Socket
    const setupSocketEvents = () => {
      if (isWaitingRoom) {
        // Connexion à la salle d'attente
        socket.emit('join-waiting-room', { 
          sessionId, 
          userId, 
          userName,
          userRole,
          userAgent: navigator.userAgent
        });
        
        showMessage('Vous êtes en salle d\'attente. Le médecin vous admettra sous peu.', 'info');
      } else {
        // Connexion normale à la session
        socket.emit('join-session', { 
          sessionId, 
          userId, 
          userName,
          userRole,
          userAgent: navigator.userAgent,
          capabilities: {
            screenShare: true,
            recording: true,
            chat: true,
            raiseHand: true
          },
          mediaState: {
            audio: isAudioEnabled,
            video: isVideoEnabled,
            screenShare: false
          }
        });

        // Informations locales
        setParticipantsInfo(prev => ({
          ...prev,
          'local': {
            userId,
            userName,
            isAudioEnabled: true,
            isVideoEnabled: true,
            isScreenSharing: false,
            connectionQuality: 'good',
            role: userRole,
            isHandRaised: false,
            isSpeaking: false
          }
        }));
      }

      // NOUVEAU: Événements pour la salle d'attente
      if (userRole === 'host') {
        // Notification quand un patient arrive en salle d'attente
        socket.on('patient-waiting', (waitingUser) => {
          setWaitingRoomUsers(prev => {
            if (!prev.some(u => u.userId === waitingUser.userId)) {
              return [...prev, waitingUser];
            }
            return prev;
          });
          
          // Afficher une notification pour le médecin
          showMessage(`${waitingUser.userName} est en salle d'attente`, 'info');
          
          // Si le modal n'est pas ouvert, afficher une notification
          if (!showWaitingRoomModal) {
            setShowWaitingRoomModal(true);
          }
        });

        // Notification quand un patient quitte la salle d'attente
        socket.on('patient-left-waiting', (userId) => {
          setWaitingRoomUsers(prev => prev.filter(u => u.userId !== userId));
        });
      }

      // Pour les patients en attente: notification d'acceptation
      socket.on('accepted-to-session', () => {
        showMessage('Vous avez été accepté dans la session !', 'success');
        setIsInRoom(true);
        // Rejoindre la session principale
        if (selectedSession && !stream) {
          // Si pas encore de stream, obtenir les permissions
          navigator.mediaDevices.getUserMedia({
            video: videoConstraints,
            audio: audioConstraints
          }).then(userStream => {
            setLocalStream(userStream);
            if (localVideoRef.current) {
              localVideoRef.current.srcObject = userStream;
            }
            socket.emit('join-session', {
              sessionId,
              userId,
              userName,
              userRole,
              mediaState: {
                audio: true,
                video: true,
                screenShare: false
              }
            });
          }).catch(err => {
            console.error('Erreur permissions après acceptation:', err);
            // Rejoindre sans média
            socket.emit('join-session', {
              sessionId,
              userId,
              userName,
              userRole,
              mediaState: {
                audio: false,
                video: false,
                screenShare: false
              }
            });
          });
        }
      });

      // Pour les patients en attente: notification de refus
      socket.on('rejected-from-session', (reason) => {
        showMessage(`Le médecin a refusé votre accès: ${reason}`, 'error');
        setIsInRoom(false);
        leaveRoom();
      });

      // ✅ CORRIGÉ: Participants existants - Important pour la synchronisation
      socket.on('existing-participants', ({ participants, sessionInfo }) => {
        console.log(`📋 Participants existants reçus: ${participants.length}`, participants);
        
        participants.forEach(p => {
          setParticipantsInfo(prev => ({
            ...prev,
            [p.peerId]: {
              userId: p.userId,
              userName: p.userName,
              isAudioEnabled: p.mediaState?.audio ?? true,
              isVideoEnabled: p.mediaState?.video ?? true,
              isScreenSharing: p.mediaState?.screenShare ?? false,
              connectionQuality: p.connectionQuality || 'good',
              role: p.role || 'participant',
              isHandRaised: p.isHandRaised || false,
              isSpeaking: false
            }
          }));
          createPeerConnection(p.peerId, stream, true, sessionId);
        });
        
        if (sessionInfo) {
          setSelectedSession(prev => ({ ...prev, ...sessionInfo }));
        }
      });

      // ✅ CORRIGÉ: Nouveau participant
      socket.on('user-joined', ({ peerId, userId, userName, userRole, mediaState }) => {
        console.log(`👤 ${userName} a rejoint`);
        setParticipantsInfo(prev => ({
          ...prev,
          [peerId]: {
            userId,
            userName,
            isAudioEnabled: mediaState?.audio ?? true,
            isVideoEnabled: mediaState?.video ?? true,
            isScreenSharing: mediaState?.screenShare ?? false,
            connectionQuality: 'good',
            role: userRole || 'participant',
            isHandRaised: false,
            isSpeaking: false
          }
        }));
        createPeerConnection(peerId, stream, false, sessionId);
        
        // Notification dans le chat
        setChatMessages(prev => [...prev, {
          type: 'system',
          user: 'System',
          message: `${userName} a rejoint la session`,
          timestamp: new Date().toISOString()
        }]);
      });

      // Offres WebRTC
      socket.on('offer', async ({ peerId, offer }) => {
        const pc = createPeerConnection(peerId, stream, false, sessionId);
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(offer));
          const answer = await pc.createAnswer({
            offerToReceiveAudio: true,
            offerToReceiveVideo: true
          });
          await pc.setLocalDescription(answer);
          socket.emit('answer', { sessionId, peerId, answer });
        } catch (error) {
          console.error('Erreur traitement offer:', error);
        }
      });

      // Réponses WebRTC
      socket.on('answer', async ({ peerId, answer }) => {
        const pc = peersRef.current[peerId]?.connection;
        if (pc) {
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(answer));
          } catch (error) {
            console.error('Erreur traitement answer:', error);
          }
        }
      });

      // Candidats ICE
      socket.on('ice-candidate', async ({ peerId, candidate }) => {
        const pc = peersRef.current[peerId]?.connection;
        if (pc && candidate) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          } catch (error) {
            console.error('Erreur ajout ICE candidate:', error);
          }
        }
      });

      // ✅ CORRIGÉ: Synchronisation des états média des participants
      socket.on('participant-media-updated', ({ peerId, mediaState, userId, userName }) => {
        setParticipantsInfo(prev => ({
          ...prev,
          [peerId]: {
            ...prev[peerId],
            isAudioEnabled: mediaState.audio,
            isVideoEnabled: mediaState.video,
            isScreenSharing: mediaState.screenShare || false
          }
        }));
        
        // Notification visuelle
        if (peerId !== 'local') {
          const action = mediaState.screenShare ? 
            (mediaState.screenShare ? 'commencé à partager son écran' : 'arrêté le partage d\'écran') :
            mediaState.video === false ? 'a désactivé sa caméra' :
            mediaState.video === true ? 'a activé sa caméra' :
            mediaState.audio === false ? 'a coupé son micro' :
            mediaState.audio === true ? 'a activé son micro' : '';
          
          if (action) {
            setChatMessages(prev => [...prev, {
              type: 'system',
              user: 'System',
              message: `${userName} ${action}`,
              timestamp: new Date().toISOString()
            }]);
          }
          
          // Gestion du présentateur
          if (mediaState.screenShare) {
            setPresenterId(peerId);
            if (videoLayoutManagerRef.current) {
              videoLayoutManagerRef.current.setScreenSharer(peerId);
              videoLayoutManagerRef.current.setLayout('presenter');
            }
            showMessage(`${userName} partage son écran`, 'info');
          } else if (presenterId === peerId && !mediaState.screenShare) {
            setPresenterId(null);
            if (videoLayoutManagerRef.current) {
              videoLayoutManagerRef.current.setScreenSharer(null);
              videoLayoutManagerRef.current.setLayout('grid');
            }
          }
        }
      });

      // ✅ CORRIGÉ: Gestion main levée synchronisée
      socket.on('raise-hand-updated', ({ peerId, isRaised, userName }) => {
        setParticipantsInfo(prev => ({
          ...prev,
          [peerId]: {
            ...prev[peerId],
            isHandRaised: isRaised
          }
        }));
        
        if (isRaised && peerId !== 'local') {
          showMessage(`${userName} a levé la main`, 'info');
        }
      });

      // ✅ CORRIGÉ: Chat message reçu - VERSION CORRIGÉE SANS DOUBLONS
      socket.on('chat-message', (messageObj) => {
        // messageObj contient: id, userId, userName, message, timestamp, type
        
        const isOwn = messageObj.userId === (user?._id || localStorage.getItem('userId'));
        
        // ✅ Vérification anti-doublon basée sur l'ID unique
        const messageExists = chatMessages.some(m => m.id === messageObj.id);
        
        if (!messageExists) {
          console.log(`💬 Message reçu de ${messageObj.userName}: ${messageObj.message.substring(0, 30)}...`);
          
          setChatMessages(prev => [...prev, {
            ...messageObj,
            type: 'user',
            isOwn
          }]);
        } else {
          console.log('⚠️ Message en double ignoré:', messageObj.id);
        }
      });

      // ✅ CORRIGÉ: Participant quitte
      socket.on('user-left', ({ peerId, userName }) => {
        if (peersRef.current[peerId]) {
          peersRef.current[peerId].connection.close();
          delete peersRef.current[peerId];
          setPeers({ ...peersRef.current });
        }
        
        // Désenregistrer des managers
        if (reconnectionManagerRef.current) {
          reconnectionManagerRef.current.unregisterPeer(peerId);
        }
        if (activeSpeakerDetectorRef.current) {
          activeSpeakerDetectorRef.current.unregisterPeer(peerId);
        }
        if (videoLayoutManagerRef.current) {
          videoLayoutManagerRef.current.removeParticipant(peerId);
        }
        
        // Nettoyer l'analyseur audio
        delete audioAnalysersRef.current[peerId];
        
        setParticipantsInfo(prev => {
          const newInfo = { ...prev };
          delete newInfo[peerId];
          return newInfo;
        });
        
        // Si le présentateur quitte
        if (presenterId === peerId) {
          setPresenterId(null);
          if (videoLayoutManagerRef.current) {
            videoLayoutManagerRef.current.setScreenSharer(null);
          }
        }
        
        // Notification dans le chat
        if (userName) {
          setChatMessages(prev => [...prev, {
            type: 'system',
            user: 'System',
            message: `${userName} a quitté la session`,
            timestamp: new Date().toISOString()
          }]);
        }
      });

      // Mise à jour session
      socket.on('session-updated', (sessionData) => {
        setSelectedSession(prev => ({ ...prev, ...sessionData }));
      });

      // Gestion connexion
      socket.on('connect', () => {
        console.log('✅ Socket connecté');
        setConnectionQuality('good');
        
        if (isReconnecting) {
          const currentSessionId = currentSessionRef.current?.sessionId;
          if (currentSessionId && localStream) {
            socket.emit('rejoin-session', { 
              sessionId: currentSessionId, 
              userId, 
              userName 
            });
            setIsReconnecting(false);
            reconnectAttemptsRef.current = 0;
            showMessage('Reconnecté à la conférence !', 'success');
          }
        }
      });

      socket.on('connect_error', (error) => {
        console.error('❌ Erreur de connexion socket:', error);
        setConnectionQuality('poor');
      });

      socket.on('disconnect', (reason) => {
        console.log('🔌 Socket déconnecté. Raison:', reason);
        
        if (reason === 'io server disconnect' || reason === 'transport close') {
          setIsInRoom(false);
          showMessage('Vous avez été déconnecté de la session', 'error');
        } else if (isInRoom) {
          setIsReconnecting(true);
          reconnectAttemptsRef.current += 1;
          
          if (reconnectAttemptsRef.current <= 5) {
            showMessage(`Reconnexion en cours... (${reconnectAttemptsRef.current}/5)`, 'warning');
          } else {
            showMessage('Problème de connexion persistant. Vérifiez votre réseau', 'error');
            setIsInRoom(false);
          }
        }
      });

      // Événements de reconnexion
      socket.on('reconnect', (attemptNumber) => {
        console.log(`🔄 Reconnexion réussie après ${attemptNumber} tentatives`);
        showMessage('Connexion rétablie', 'success');
      });

      socket.on('reconnect_attempt', (attemptNumber) => {
        console.log(`🔄 Tentative de reconnexion ${attemptNumber}`);
      });

      socket.on('reconnect_error', (error) => {
        console.error('❌ Erreur lors de la reconnexion:', error);
      });

      socket.on('reconnect_failed', () => {
        console.error('❌ Échec de la reconnexion');
        setIsReconnecting(false);
        setIsInRoom(false);
        showMessage('Impossible de se reconnecter. Veuillez rejoindre à nouveau la session', 'error');
      });

      // Statistiques
      socket.on('connection-stats', (stats) => {
        console.log('📊 Statistiques:', stats);
      });
    };

    setupSocketEvents();
  }, [user, localStream, isReconnecting, isAudioEnabled, isVideoEnabled, presenterId, userRole, selectedSession, videoConstraints, audioConstraints, showMessage]);

  // Gestion WebRTC améliorée avec analyse audio
  const createPeerConnection = useCallback((peerId, stream, createOffer, sessionId) => {
    if (peersRef.current[peerId]) return peersRef.current[peerId].connection;

    const pc = new RTCPeerConnection(iceServers);
    
    // ✅ NOUVEAU: Enregistrer le peer dans le reconnection manager
    if (reconnectionManagerRef.current) {
      reconnectionManagerRef.current.registerPeer(peerId, pc, stream);
    }
    
    // Ajout des tracks
    if (stream) {
      stream.getTracks().forEach(track => {
        pc.addTrack(track, stream);
      });
    }


    // Gestion des tracks entrants avec analyse audio
    pc.ontrack = (event) => {
      if (!peersRef.current[peerId]?.stream) {
        const remoteStream = event.streams[0];
        peersRef.current[peerId] = {
          ...peersRef.current[peerId],
          stream: remoteStream
        };
        setPeers({ ...peersRef.current });
        
        // ✅ NOUVEAU: Enregistrer dans ActiveSpeakerDetector
        if (activeSpeakerDetectorRef.current) {
          activeSpeakerDetectorRef.current.registerPeer(peerId, pc, remoteStream);
        }
        
        // ✅ NOUVEAU: Ajouter au layout manager
        if (videoLayoutManagerRef.current && videoContainerRef.current) {
          const videoElement = document.createElement('video');
          videoElement.srcObject = remoteStream;
          videoElement.autoplay = true;
          videoElement.playsInline = true;
          videoElement.muted = false;
          
          // Ajouter des écouteurs pour les interactions
          videoElement.onclick = () => {
            if (videoLayoutManagerRef.current) {
              videoLayoutManagerRef.current.setFullscreen(peerId);
            }
          };
          
          videoLayoutManagerRef.current.addParticipant(peerId, videoElement, {
            name: participantsInfo[peerId]?.userName || `Participant ${peerId.substring(0, 6)}`,
            stream: remoteStream,
            isLocal: false
          });
        }
        
        // Créer un analyseur audio pour le stream distant (fallback)
        if (remoteStream.getAudioTracks().length > 0 && !activeSpeakerDetectorRef.current) {
          try {
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const source = audioContext.createMediaStreamSource(remoteStream);
            const analyser = audioContext.createAnalyser();
            analyser.fftSize = 256;
            source.connect(analyser);
            audioAnalysersRef.current[peerId] = analyser;
          } catch (error) {
            console.error('Erreur création analyseur audio:', error);
          }
        }
      }
    };

    // Candidats ICE
    pc.onicecandidate = (event) => {
      if (event.candidate && socketRef.current?.connected) {
        const currentSessionId = currentSessionRef.current?.sessionId || sessionId;
        if (currentSessionId) {
          socketRef.current.emit('ice-candidate', {
            sessionId: currentSessionId,
            peerId,
            candidate: event.candidate
          });
        }
      }
    };

    // Événements de connexion
    pc.onconnectionstatechange = () => {
      console.log(`📡 Connexion WebRTC ${peerId}: ${pc.connectionState}`);
      
      setParticipantsInfo(prev => ({
        ...prev,
        [peerId]: {
          ...prev[peerId],
          connectionQuality: pc.connectionState === 'connected' ? 'good' : 
                           pc.connectionState === 'connecting' ? 'medium' : 'poor'
        }
      }));

      if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        if (socketRef.current?.connected) {
          console.log(`Tentative de rétablir la connexion WebRTC avec ${peerId}`);
          // Tentative de re-négociation via le reconnection manager
          if (reconnectionManagerRef.current) {
            reconnectionManagerRef.current.forceReconnect(peerId);
          } else {
            setTimeout(() => {
              if (pc.connectionState !== 'connected' && pc.connectionState !== 'connecting') {
                pc.restartIce();
              }
            }, 2000);
          }
        }
      }
    };

    pc.onsignalingstatechange = () => {
      console.log(`📡 État signal ${peerId}: ${pc.signalingState}`);
    };

    // ✅ FIX BITRATE — appliqué APRÈS connexion ICE établie
    // setParameters() échoue silencieusement si appelé avant la négociation SDP
    pc.oniceconnectionstatechange = async () => {
      console.log(`📡 État ICE ${peerId}: ${pc.iceConnectionState}`);
      if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        const bitrate = videoQuality === 'high'   ? 2_500_000
                      : videoQuality === 'medium' ? 1_000_000
                      :                              500_000;
        for (const sender of pc.getSenders()) {
          if (sender.track?.kind !== 'video') continue;
          try {
            const params = sender.getParameters();
            if (!params.encodings?.length) params.encodings = [{}];
            params.encodings[0].maxBitrate      = bitrate;
            params.encodings[0].maxFramerate    = videoQuality === 'high' ? 30
                                                : videoQuality === 'medium' ? 24 : 15;
            params.encodings[0].networkPriority = 'high';
            await sender.setParameters(params); // ✅ await obligatoire
            console.log('✅ Bitrate enforced: ' + (bitrate/1000) + 'kbps — qualité: ' + videoQuality);
          } catch (err) {
            console.warn('⚠️ setParameters échoué (normal sur Firefox):', err.message);
          }
        }
      }
    };

    peersRef.current[peerId] = { connection: pc, stream: null };

    // Création d'offre si nécessaire
    if (createOffer && stream) {
      pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
        voiceActivityDetection: true
      })
      .then(offer => pc.setLocalDescription(offer))
      .then(() => {
        const currentSessionId = currentSessionRef.current?.sessionId || sessionId;
        if (socketRef.current && currentSessionId) {
          socketRef.current.emit('offer', {
            sessionId: currentSessionId,
            peerId,
            offer: pc.localDescription
          });
        }
      })
      .catch(error => {
        console.error('Erreur création offre:', error);
      });
    }

    return pc;
  }, [iceServers, videoQuality, participantsInfo]);

  // Contrôles média améliorés - SYNCHRONISÉS
  const toggleAudio = useCallback(() => {
    if (localStream) {
      const audioTrack = localStream.getAudioTracks()[0];
      if (audioTrack) {
        const newState = !audioTrack.enabled;
        audioTrack.enabled = newState;
        setIsAudioEnabled(newState);
        
        // SYNCHRONISATION: Envoyer l'état au serveur pour tous les participants
        if (socketRef.current) {
          socketRef.current.emit('media-state-changed', {
            sessionId: currentSessionRef.current?.sessionId,
            peerId: 'local',
            mediaState: {
              audio: newState,
              video: isVideoEnabled,
              screenShare: isScreenSharing
            },
            userId: user?._id || localStorage.getItem('userId'),
            userName: `${user?.firstname || ''} ${user?.lastname || ''}`.trim()
          });
        }

        setParticipantsInfo(prev => ({
          ...prev,
          'local': { ...prev['local'], isAudioEnabled: newState }
        }));
        
        showMessage(newState ? 'Micro activé' : 'Micro désactivé', 'info');
      }
    }
  }, [localStream, isVideoEnabled, isScreenSharing, user, showMessage]);

  const toggleVideo = useCallback(() => {
    if (localStream) {
      const videoTrack = localStream.getVideoTracks()[0];
      if (videoTrack) {
        const newState = !videoTrack.enabled;
        videoTrack.enabled = newState;
        setIsVideoEnabled(newState);

        // SYNCHRONISATION: Envoyer l'état au serveur pour tous les participants
        if (socketRef.current) {
          socketRef.current.emit('media-state-changed', {
            sessionId: currentSessionRef.current?.sessionId,
            peerId: 'local',
            mediaState: {
              audio: isAudioEnabled,
              video: newState,
              screenShare: isScreenSharing
            },
            userId: user?._id || localStorage.getItem('userId'),
            userName: `${user?.firstname || ''} ${user?.lastname || ''}`.trim()
          });
        }

        setParticipantsInfo(prev => ({
          ...prev,
          'local': { ...prev['local'], isVideoEnabled: newState }
        }));
        
        showMessage(newState ? 'Caméra activée' : 'Caméra désactivée', 'info');
      }
    }
  }, [localStream, isAudioEnabled, isScreenSharing, user, showMessage]);

  const toggleScreenShare = useCallback(async () => {
    if (!isScreenSharing) {
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: {
            cursor: 'always',
            displaySurface: 'monitor',
            logicalSurface: true,
            width: { max: 1920 },
            height: { max: 1080 },
            frameRate: { max: 30 }
          },
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            sampleRate: 44100
          },
          systemAudio: 'include',
          surfaceSwitching: 'include',
          selfBrowserSurface: 'exclude'
        }).catch(err => {
          return navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: true
          });
        });

        setScreenStream(stream);
        
        const screenTrack = stream.getVideoTracks()[0];
        const audioTrack = stream.getAudioTracks()[0];
        
        // Remplacer les tracks dans toutes les connexions
        Object.values(peersRef.current).forEach(({ connection }) => {
          // Remplacer la vidéo
          const videoSender = connection.getSenders().find(s => 
            s.track?.kind === 'video' || s.track?.label === 'screen-share'
          );
          if (videoSender) {
            videoSender.replaceTrack(screenTrack);
          }
          
          // Remplacer l'audio si disponible
          if (audioTrack) {
            const audioSender = connection.getSenders().find(s => 
              s.track?.kind === 'audio'
            );
            if (audioSender) {
              audioSender.replaceTrack(audioTrack);
            }
          }
        });

        // Gestion fin du partage
        screenTrack.onended = () => {
          stopScreenShare();
        };

        setIsScreenSharing(true);
        showMessage('Partage d\'écran activé', 'success');

        // SYNCHRONISATION: Envoyer l'état au serveur
        if (socketRef.current) {
          socketRef.current.emit('media-state-changed', {
            sessionId: currentSessionRef.current?.sessionId,
            peerId: 'local',
            mediaState: {
              audio: isAudioEnabled,
              video: isVideoEnabled,
              screenShare: true
            },
            userId: user?._id || localStorage.getItem('userId'),
            userName: `${user?.firstname || ''} ${user?.lastname || ''}`.trim()
          });
        }

        setParticipantsInfo(prev => ({
          ...prev,
          'local': { ...prev['local'], isScreenSharing: true }
        }));
        
        // Définir comme présentateur
        setPresenterId('local');
        
        // ✅ NOUVEAU: Notifier le layout manager
        if (videoLayoutManagerRef.current) {
          videoLayoutManagerRef.current.setScreenSharer('local');
          videoLayoutManagerRef.current.setLayout('presenter');
        }
      } catch (error) {
        console.error('Erreur partage écran:', error);
        if (error.name !== 'NotAllowedError') {
          showMessage('Erreur lors du partage d\'écran', 'error');
        }
      }
    } else {
      stopScreenShare();
    }
  }, [isScreenSharing, isAudioEnabled, isVideoEnabled, user, showMessage]);

  const stopScreenShare = useCallback(() => {
    if (screenStream) {
      screenStream.getTracks().forEach(track => track.stop());
    }

    if (localStream) {
      const videoTrack = localStream.getVideoTracks()[0];
      const audioTrack = localStream.getAudioTracks()[0];
      
      Object.values(peersRef.current).forEach(({ connection }) => {
        // Restaurer la vidéo
        const videoSender = connection.getSenders().find(s => 
          s.track?.kind === 'video' || s.track?.label === 'screen-share'
        );
        if (videoSender && videoTrack) {
          videoSender.replaceTrack(videoTrack);
        }
        
        // Restaurer l'audio
        if (audioTrack) {
          const audioSender = connection.getSenders().find(s => 
            s.track?.kind === 'audio'
          );
          if (audioSender) {
            audioSender.replaceTrack(audioTrack);
          }
        }
      });
    }

    setScreenStream(null);
    setIsScreenSharing(false);
    showMessage('Partage d\'écran arrêté', 'info');

    // SYNCHRONISATION: Envoyer l'état au serveur
    if (socketRef.current) {
      socketRef.current.emit('media-state-changed', {
        sessionId: currentSessionRef.current?.sessionId,
        peerId: 'local',
        mediaState: {
          audio: isAudioEnabled,
          video: isVideoEnabled,
          screenShare: false
        },
        userId: user?._id || localStorage.getItem('userId'),
        userName: `${user?.firstname || ''} ${user?.lastname || ''}`.trim()
      });
    }

    setParticipantsInfo(prev => ({
      ...prev,
      'local': { ...prev['local'], isScreenSharing: false }
    }));
    
    // Retirer le présentateur
    setPresenterId(null);
    
    // ✅ NOUVEAU: Notifier le layout manager
    if (videoLayoutManagerRef.current) {
      videoLayoutManagerRef.current.setScreenSharer(null);
      videoLayoutManagerRef.current.setLayout('grid');
    }
  }, [screenStream, localStream, isAudioEnabled, isVideoEnabled, user, showMessage]);

  // Enregistrement
  const toggleRecording = useCallback(async () => {
    if (!isRecording) {
      try {
        const combinedStream = new MediaStream();
        
        // Ajouter le stream local
        if (localStream) {
          localStream.getTracks().forEach(track => {
            combinedStream.addTrack(track.clone());
          });
        }
        
        // Ajouter les streams des pairs
        Object.values(peersRef.current).forEach(peer => {
          if (peer.stream) {
            peer.stream.getTracks().forEach(track => {
              combinedStream.addTrack(track.clone());
            });
          }
        });

        mediaRecorderRef.current = new MediaRecorder(combinedStream, {
          mimeType: 'video/webm;codecs=vp9,opus',
          videoBitsPerSecond: 2500000
        });

        recordedChunksRef.current = [];

        mediaRecorderRef.current.ondataavailable = (event) => {
          if (event.data.size > 0) {
            recordedChunksRef.current.push(event.data);
          }
        };

        mediaRecorderRef.current.onstop = () => {
          const blob = new Blob(recordedChunksRef.current, { 
            type: 'video/webm' 
          });
          
          // Créer un lien de téléchargement
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `recording-${new Date().toISOString()}.webm`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          
          showMessage('Enregistrement téléchargé', 'success');
        };

        mediaRecorderRef.current.start(1000);
        setIsRecording(true);
        showMessage('Enregistrement démarré', 'success');
      } catch (error) {
        console.error('Erreur démarrage enregistrement:', error);
        showMessage('Erreur démarrage enregistrement', 'error');
      }
    } else {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
        setIsRecording(false);
        showMessage('Enregistrement arrêté', 'info');
      }
    }
  }, [isRecording, localStream, showMessage]);

  // ✅ Chat amélioré - SYNCHRONISÉ - VERSION CORRIGÉE
  const sendChatMessage = useCallback(() => {
    if (!newChatMessage.trim() || !socketRef.current?.connected) return;

    // Générer un ID unique pour éviter les doublons
    const messageId = `${user?._id || localStorage.getItem('userId')}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const messageData = {
      id: messageId,
      userId: user?._id || localStorage.getItem('userId'),
      userName: `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Utilisateur',
      message: newChatMessage.trim(),
      timestamp: new Date().toISOString(),
      type: 'text'
    };

    console.log(`📤 Envoi du message: ${messageData.message.substring(0, 30)}...`);

    // ✅ IMPORTANT: Émettre l'événement avec sessionId
    socketRef.current.emit('chat-message', {
      sessionId: currentSessionRef.current?.sessionId,
      ...messageData
    });

    // ✅ NE PAS AJOUTER LOCALEMENT - Le serveur va rebroadcaster
    // Le message sera reçu via l'événement 'chat-message' du serveur
    // Cela garantit que tous les participants voient le message dans le même ordre

    setNewChatMessage('');
  }, [newChatMessage, user]);

  const muteAll = useCallback(() => {
    if (localStream) {
      const audioTrack = localStream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = false;
        setIsAudioEnabled(false);
        setIsMutedAll(true);
        
        // SYNCHRONISATION: Envoyer l'état au serveur
        if (socketRef.current) {
          socketRef.current.emit('media-state-changed', {
            sessionId: currentSessionRef.current?.sessionId,
            peerId: 'local',
            mediaState: {
              audio: false,
              video: isVideoEnabled,
              screenShare: isScreenSharing
            },
            userId: user?._id || localStorage.getItem('userId'),
            userName: `${user?.firstname || ''} ${user?.lastname || ''}`.trim()
          });
        }
        
        showMessage('Microphone désactivé', 'info');
      }
    }
  }, [localStream, isVideoEnabled, isScreenSharing, user, showMessage]);

  const unmuteAll = useCallback(() => {
    if (localStream) {
      const audioTrack = localStream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = true;
        setIsAudioEnabled(true);
        setIsMutedAll(false);
        
        // SYNCHRONISATION: Envoyer l'état au serveur
        if (socketRef.current) {
          socketRef.current.emit('media-state-changed', {
            sessionId: currentSessionRef.current?.sessionId,
            peerId: 'local',
            mediaState: {
              audio: true,
              video: isVideoEnabled,
              screenShare: isScreenSharing
            },
            userId: user?._id || localStorage.getItem('userId'),
            userName: `${user?.firstname || ''} ${user?.lastname || ''}`.trim()
          });
        }
        
        showMessage('Microphone activé', 'info');
      }
    }
  }, [localStream, isVideoEnabled, isScreenSharing, user, showMessage]);

  // Gestion sortie

  const createSession = useCallback(async () => {
    if (!newSessionTitle.trim()) {
      showMessage('Veuillez entrer un titre', 'warning');
      return;
    }

    setIsCreating(true);
    try {
      const token = localStorage.getItem('token');
      const res = await axios.post(
        `${API_BASE_URL}/communications/sessions`,
        {
          title: newSessionTitle,
          description: newSessionDescription,
          sessionType: newSessionType,
          mediaType: 'mixed',
          // ✅ FIX : respecter les limites selon le userType du serveur
          // patient → 10 max, medecin → 50 max, admin → 1000 max
          maxParticipants: newSessionType === 'one-to-one' ? 2 : 
                          user?.userType === 'admin' ? 1000 :
                          user?.userType === 'medecin' ? 50 : 10,
          accessType: newSessionAccessType, // ✅ Choix de l'utilisateur
          category: 'medical',
          settings: {
            allowScreenSharing: true,
            allowRecording: true,
            allowChat: true,
            requireAuth: true,
            allowRaiseHand: true,
            autoMuteOnJoin: false,
            waitingRoom: userRole === 'host' // Salle d'attente activée pour les médecins
          }
        },
        { 
          headers: { Authorization: `Bearer ${token}` },
          timeout: 15000
        }
      );

      const createdSession = res.data.data.session;
      setSelectedSession(createdSession);
      currentSessionRef.current = createdSession;
      setShowCreateModal(false);
      setNewSessionTitle('');
      setNewSessionDescription('');
      showMessage('Conférence créée avec succès', 'success');
      if (newSessionAccessType === 'link_only' && createdSession.joinCode) {
        setCreatedJoinCode(createdSession.joinCode);
        // Ne pas joindre tout de suite - attendre que le createur ferme le modal du code
      } else {
        joinRoom(createdSession);
      }
    } catch (error) {
      console.error('Erreur création session:', error);
      showMessage('Erreur lors de la création', 'error');
    } finally {
      setIsCreating(false);
    }
  }, [
    newSessionTitle, 
    newSessionDescription, 
    newSessionType, 
    newSessionAccessType, // ✅ Ajouté
    userRole, 
    user?.userType,      // ✅ Ajouté
    showMessage, 
    joinRoom
  ]);

  const leaveRoom = useCallback(async () => {
    cleanup();
    setIsInRoom(false);
    setIsReconnecting(false);
    
    const sessionToLeave = currentSessionRef.current || selectedSession;
    
    try {
      if (sessionToLeave) {
        const token = localStorage.getItem('token');
        await axios.post(
          `${API_BASE_URL}/communications/sessions/${sessionToLeave.id}/leave`,
          {},
          { 
            headers: { Authorization: `Bearer ${token}` },
            timeout: 5000
          }
        );
      }
      showMessage('Vous avez quitté la conférence', 'info');
    } catch (error) {
      console.error('Erreur quitter:', error);
    }
    
    setSelectedSession(null);
    currentSessionRef.current = null;
    setParticipantsInfo({});
    setChatMessages([]);
    fetchSessions();
  }, [selectedSession, fetchSessions, showMessage]);

  const cleanup = useCallback(() => {
    // Arrêter tous les streams
    if (localStream) {
      localStream.getTracks().forEach(track => {
        track.stop();
        track.enabled = false;
      });
      setLocalStream(null);
    }
    
    if (screenStream) {
      screenStream.getTracks().forEach(track => {
        track.stop();
        track.enabled = false;
      });
      setScreenStream(null);
    }
    
    // Arrêter l'enregistrement
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
    
    // ✅ NOUVEAU: Les managers ont déjà leurs propres destructeurs dans useEffect
    // Mais on peut les nettoyer explicitement si nécessaire
    if (reconnectionManagerRef.current) {
      // Le destroy sera appelé dans le useEffect de nettoyage
    }
    
    // Fermer toutes les connexions WebRTC
    Object.values(peersRef.current).forEach(peer => {
      if (peer.connection) {
        peer.connection.close();
        peer.connection.onicecandidate = null;
        peer.connection.ontrack = null;
        peer.connection.onconnectionstatechange = null;
      }
    });
    peersRef.current = {};
    setPeers({});
    
    // Nettoyer les analyseurs audio
    audioAnalysersRef.current = {};
    stopAudioAnalysis();
    
    // Déconnexion socket
    if (socketRef.current) {
      const sessionId = currentSessionRef.current?.sessionId || selectedSession?.sessionId;
      if (sessionId) {
        socketRef.current.emit('leave-session', { sessionId });
      }
      socketRef.current.removeAllListeners();
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    
    // Nettoyer les références
    reconnectAttemptsRef.current = 0;
    recordedChunksRef.current = [];
    setPresenterId(null);
    setActiveSpeaker(null);
    stopConnectionMonitor();
  }, [localStream, screenStream, selectedSession, stopConnectionMonitor, stopAudioAnalysis]);

  // Calcul grille vidéo avec mode présentateur OPTIMISÉ et RESPONSIVE
  const participantCount = useMemo(() => {
    return Object.keys(participantsInfo).length;
  }, [participantsInfo]);

  const gridConfig = useMemo(() => {
    // ✅ NOUVEAU: Utiliser le layout manager si disponible
    if (videoLayoutManagerRef.current) {
      return {
        mode: videoLayoutManagerRef.current.getCurrentLayout(),
        containerWidth: videoLayoutManagerRef.current.containerSize?.width || 0,
        containerHeight: videoLayoutManagerRef.current.containerSize?.height || 0
      };
    }
    
    // Fallback sur l'ancienne logique
    // Mode présentateur (Stage Mode) - OPTIMISÉ
    if (presenterId) {
      const totalParticipants = participantCount;
      
      // Configuration responsive
      const isMobile = window.innerWidth < 768;
      const isTablet = window.innerWidth < 1024;
      
      if (isMobile) {
        return { 
          mode: 'presenter',
          presenterArea: { width: '100%', height: '60%' },
          galleryArea: { width: '100%', height: '40%', direction: 'horizontal' },
          galleryRows: 1,
          galleryCols: Math.min(4, totalParticipants - 1),
          isCompactGallery: true
        };
      } else if (isTablet) {
        return { 
          mode: 'presenter',
          presenterArea: { width: '70%', height: '100%' },
          galleryArea: { width: '30%', height: '100%', direction: 'vertical' },
          galleryRows: Math.min(4, totalParticipants - 1),
          galleryCols: 1,
          isCompactGallery: false
        };
      } else if (totalParticipants <= 2) {
        return { 
          mode: 'presenter',
          presenterArea: { width: '100%', height: '100%' },
          galleryArea: { visible: false },
          isCompactGallery: false
        };
      } else if (totalParticipants <= 4) {
        return { 
          mode: 'presenter',
          presenterArea: { width: '70%', height: '100%' },
          galleryArea: { width: '30%', height: '100%', direction: 'vertical' },
          galleryRows: 3,
          galleryCols: 1,
          isCompactGallery: false
        };
      } else if (totalParticipants <= 7) {
        return { 
          mode: 'presenter',
          presenterArea: { width: '70%', height: '100%' },
          galleryArea: { width: '30%', height: '100%', direction: 'vertical' },
          galleryRows: 4,
          galleryCols: 1,
          isCompactGallery: true
        };
      } else {
        return { 
          mode: 'presenter',
          presenterArea: { width: '100%', height: '70%' },
          galleryArea: { width: '100%', height: '30%', direction: 'horizontal' },
          galleryRows: 1,
          galleryCols: 8,
          isCompactGallery: true
        };
      }
    }
    
    // Mode grille normale avec responsive
    const isMobile = window.innerWidth < 768;
    const isTablet = window.innerWidth < 1024;
    
    if (isMobile) {
      // Mobile: 1 colonne
      return { mode: 'grid', columns: 1, rows: participantCount, isCompact: false, isMobile: true };
    } else if (isTablet) {
      // Tablet: 2 colonnes max
      if (participantCount <= 2) return { mode: 'grid', columns: 2, rows: 1, isCompact: false };
      if (participantCount <= 4) return { mode: 'grid', columns: 2, rows: 2, isCompact: false };
      return { mode: 'grid', columns: 2, rows: Math.ceil(participantCount / 2), isCompact: true };
    } else {
      // Desktop: grille adaptative
      if (participantCount === 1) return { mode: 'grid', columns: 1, rows: 1, isCompact: false };
      if (participantCount === 2) return { mode: 'grid', columns: 2, rows: 1, isCompact: false };
      if (participantCount <= 4) return { mode: 'grid', columns: 2, rows: 2, isCompact: false };
      if (participantCount <= 6) return { mode: 'grid', columns: 3, rows: 2, isCompact: false };
      if (participantCount <= 9) return { mode: 'grid', columns: 3, rows: 3, isCompact: true };
      if (participantCount <= 12) return { mode: 'grid', columns: 4, rows: 3, isCompact: true };
      return { mode: 'grid', columns: 5, rows: Math.ceil(participantCount / 5), isCompact: true };
    }
  }, [participantCount, presenterId]);

  // Styles CSS globaux améliorés avec responsive
  const globalStyles = `
    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }
    
    @keyframes slideIn {
      from { transform: translateX(-20px); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
    
    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.7; }
    }
    
    @keyframes speaking {
      0% { box-shadow: 0 0 0 0 rgba(59, 130, 246, 0.7); }
      70% { box-shadow: 0 0 0 10px rgba(59, 130, 246, 0); }
      100% { box-shadow: 0 0 0 0 rgba(59, 130, 246, 0); }
    }
    
    @keyframes raiseHand {
      0% { transform: translateY(0); }
      50% { transform: translateY(-10px); }
      100% { transform: translateY(0); }
    }
    
    .video-grid {
      display: grid;
      gap: 1rem;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      will-change: grid-template-columns;
    }
    
    .session-card {
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      animation: fadeIn 0.5s ease-out;
      backface-visibility: hidden;
    }
    
    .session-card:hover {
      transform: translateY(-6px) scale(1.01);
      box-shadow: 0 20px 40px rgba(0,0,0,0.15);
    }
    
    .btn-primary {
      background: linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%);
      color: white;
      border: none;
      border-radius: 12px;
      padding: 14px 28px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      position: relative;
      overflow: hidden;
      font-size: 1rem;
    }
    
    .btn-primary::before {
      content: '';
      position: absolute;
      top: 0;
      left: -100%;
      width: 100%;
      height: 100%;
      background: linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent);
      transition: left 0.5s ease;
    }
    
    .btn-primary:hover::before {
      left: 100%;
    }
    
    .btn-primary:hover {
      transform: translateY(-3px);
      box-shadow: 0 12px 24px rgba(59, 130, 246, 0.4);
    }
    
    .btn-primary:active {
      transform: translateY(-1px);
    }
    
    .btn-primary:disabled {
      background: linear-gradient(135deg, #9CA3AF 0%, #6B7280 100%);
      cursor: not-allowed;
      transform: none;
      box-shadow: none;
    }
    
    .btn-primary:disabled::before {
      display: none;
    }
    
    .btn-secondary {
      background: white;
      color: #3B82F6;
      border: 2px solid #3B82F6;
      border-radius: 12px;
      padding: 12px 24px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.3s ease;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }
    
    .btn-secondary:hover {
      background: linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%);
      color: white;
      border-color: transparent;
      transform: translateY(-2px);
      box-shadow: 0 8px 16px rgba(59, 130, 246, 0.2);
    }
    
    .btn-tertiary {
      background: rgba(255, 255, 255, 0.1);
      color: white;
      border: 1px solid rgba(255, 255, 255, 0.2);
      border-radius: 10px;
      padding: 10px 20px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.3s ease;
      backdrop-filter: blur(10px);
      font-size: 0.875rem;
    }
    
    .btn-tertiary:hover {
      background: rgba(255, 255, 255, 0.2);
      transform: translateY(-1px);
    }
    
    .btn-danger {
      background: linear-gradient(135deg, #EF4444 0%, #DC2626 100%);
      color: white;
      border: none;
      border-radius: 10px;
      padding: 10px 20px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.3s ease;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      font-size: 0.875rem;
    }
    
    .btn-danger:hover {
      transform: translateY(-2px);
      box-shadow: 0 8px 16px rgba(239, 68, 68, 0.3);
    }
    
    .btn-warning {
      background: linear-gradient(135deg, #F59E0B 0%, #D97706 100%);
      color: white;
      border: none;
      border-radius: 10px;
      padding: 10px 20px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.3s ease;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      font-size: 0.875rem;
    }
    
    .btn-warning:hover {
      transform: translateY(-2px);
      box-shadow: 0 8px 16px rgba(245, 158, 11, 0.3);
    }
    
    .modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0,0,0,0.8);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 9999;
      backdrop-filter: blur(10px);
      animation: fadeIn 0.3s ease-out;
    }
    
    .modal-content {
      background: white;
      border-radius: 20px;
      padding: 2.5rem;
      width: 90%;
      max-width: 550px;
      animation: fadeIn 0.3s ease-out;
      box-shadow: 0 30px 80px rgba(0,0,0,0.4);
      position: relative;
      overflow: hidden;
    }
    
    .modal-content::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 4px;
      background: linear-gradient(90deg, #3B82F6, #1D4ED8);
    }
    
    .message-alert {
      animation: slideIn 0.3s ease-out;
      border-radius: 12px;
      padding: 1rem 1.5rem;
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 1.5rem;
      backdrop-filter: blur(10px);
      border: 1px solid rgba(255,255,255,0.1);
      font-size: 0.875rem;
      min-height: 44px;
    }
    
    .empty-state {
      text-align: center;
      padding: 4rem 2rem;
      background: white;
      border-radius: 20px;
      animation: fadeIn 0.5s ease-out;
      border: 2px dashed rgba(0,0,0,0.1);
    }
    
    .reconnecting-badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: linear-gradient(135deg, rgba(251, 191, 36, 0.2), rgba(245, 158, 11, 0.2));
      color: #92400E;
      padding: 8px 16px;
      border-radius: 20px;
      font-size: 0.875rem;
      font-weight: 600;
      animation: pulse 1.5s infinite;
      backdrop-filter: blur(10px);
      border: 1px solid rgba(251, 191, 36, 0.3);
    }
    
    .connection-quality-good {
      background: linear-gradient(135deg, rgba(34, 197, 94, 0.2), rgba(21, 128, 61, 0.2));
      color: #166534;
      border-color: rgba(34, 197, 94, 0.3);
    }
    
    .connection-quality-fair {
      background: linear-gradient(135deg, rgba(234, 179, 8, 0.2), rgba(202, 138, 4, 0.2));
      color: #854D0E;
      border-color: rgba(234, 179, 8, 0.3);
    }
    
    .connection-quality-poor {
      background: linear-gradient(135deg, rgba(239, 68, 68, 0.2), rgba(220, 38, 38, 0.2));
      color: #991B1B;
      border-color: rgba(239, 68, 68, 0.3);
    }
    
    .chat-message {
      animation: slideIn 0.3s ease-out;
      transition: all 0.3s ease;
      font-size: 0.875rem;
    }
    
    .chat-message:hover {
      background: rgba(255,255,255,0.05);
    }
    
    .video-container {
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      border-radius: 12px;
      overflow: hidden;
      position: relative;
      background: #000;
    }
    
    .video-container:hover {
      transform: scale(1.02);
      box-shadow: 0 8px 24px rgba(0,0,0,0.3);
    }
    
    .participant-name {
      background: linear-gradient(transparent, rgba(0,0,0,0.8));
      padding: 0.75rem;
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
      color: white;
      font-weight: 600;
      transition: all 0.3s ease;
      font-size: 0.875rem;
      min-height: 44px;
      display: flex;
      align-items: center;
    }
    
    .controls-container {
      backdrop-filter: blur(20px);
      background: rgba(15, 23, 42, 0.9);
      border: 1px solid rgba(255,255,255,0.1);
      transition: all 0.3s ease;
    }
    
    .participant-grid {
      display: grid;
      gap: 1.5rem;
      padding: 1.5rem;
      transition: grid-template-columns 0.3s ease;
    }
    
    .speaking-border {
      animation: speaking 2s infinite;
      border: 3px solid #3B82F6 !important;
    }
    
    .raise-hand-animation {
      animation: raiseHand 1s infinite;
    }
    
    .presenter-main {
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      position: relative;
      background: #000;
      border-radius: 16px;
      overflow: hidden;
    }
    
    .presenter-main-large {
      flex: 3;
      min-height: 400px;
    }
    
    .presenter-sidebar {
      display: grid;
      gap: 1rem;
      overflow-y: auto;
      padding: 0.5rem;
    }
    
    .presenter-sidebar-vertical {
      flex: 1;
      max-height: 100vh;
      overflow-y: auto;
    }
    
    .presenter-sidebar-horizontal {
      display: flex;
      gap: 0.75rem;
      overflow-x: auto;
      padding: 0.5rem;
      height: 100%;
      align-items: center;
    }
    
    .presenter-video-item {
      aspect-ratio: 16/9;
      border-radius: 8px;
      overflow: hidden;
      background: #000;
      position: relative;
      transition: all 0.3s ease;
    }
    
    .presenter-video-item:hover {
      transform: scale(1.05);
      box-shadow: 0 8px 20px rgba(0,0,0,0.4);
    }
    
    .presenter-video-item-compact {
      width: 160px;
      height: 90px;
      flex-shrink: 0;
    }
    
    .chat-panel {
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      width: 380px;
      flex-shrink: 0;
    }
    
    .chat-panel-collapsed {
      width: 0;
      overflow: hidden;
      opacity: 0;
    }
    
    .video-area-expanded {
      flex: 3;
      transition: flex 0.3s ease;
    }
    
    .video-area-full {
      flex: 1;
    }
    
    .fullscreen-mode {
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      z-index: 9998;
      background: #0F172A;
      border-radius: 0;
    }
    
    .participant-video-speaking {
      box-shadow: 0 0 0 3px #3B82F6, 0 0 20px rgba(59, 130, 246, 0.5);
    }
    
    .participant-video-muted {
      filter: grayscale(1) brightness(0.7);
    }
    
    .participant-avatar {
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 2rem;
      font-weight: bold;
      color: white;
      background: linear-gradient(135deg, #667EEA, #764BA2);
      border-radius: 50%;
      width: 80px;
      height: 80px;
    }
    
    .participant-badge {
      position: absolute;
      top: 0.5rem;
      left: 0.5rem;
      background: rgba(0,0,0,0.7);
      color: white;
      padding: 0.25rem 0.5rem;
      border-radius: 4px;
      font-size: 0.75rem;
      display: flex;
      align-items: center;
      gap: 0.25rem;
      z-index: 10;
    }
    
    .participant-badge-presenter {
      background: linear-gradient(135deg, #F59E0B, #D97706);
    }
    
    .participant-badge-speaker {
      background: linear-gradient(135deg, #3B82F6, #1D4ED8);
    }
    
    .participant-badge-raised {
      background: linear-gradient(135deg, #8B5CF6, #7C3AED);
      animation: raiseHand 1s infinite;
    }
    
    .status-indicator {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      margin-right: 0.5rem;
    }
    
    .status-indicator-online {
      background: #10B981;
      box-shadow: 0 0 10px #10B981;
    }
    
    .status-indicator-offline {
      background: #6B7280;
    }
    
    .status-indicator-poor {
      background: #EF4444;
      animation: pulse 1s infinite;
    }
    
    .compact-video {
      aspect-ratio: 16/9;
      border-radius: 8px;
      overflow: hidden;
      position: relative;
    }
    
    .grid-video {
      border-radius: 12px;
      overflow: hidden;
      position: relative;
      background: #000;
    }
    
    .waiting-user-card {
      background: white;
      border-radius: 12px;
      padding: 1.5rem;
      margin-bottom: 1rem;
      box-shadow: 0 4px 12px rgba(0,0,0,0.1);
      border: 1px solid #E5E7EB;
      transition: all 0.3s ease;
    }
    
    .waiting-user-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 8px 20px rgba(0,0,0,0.15);
    }
    
    /* Responsive Design - Correction des problèmes */
    @media (max-width: 768px) {
      /* ✅ Salle pleine largeur sur mobile */
      .fullscreen-mode,
      [ref="fullscreenRef"] {
        border-radius: 0 !important;
        min-height: 100dvh !important;
      }

      .video-grid {
        grid-template-columns: 1fr !important;
        gap: 0.5rem;
      }

      /* ✅ Grille vidéo : chaque cellule occupe toute la largeur */
      .grid-video, .compact-video {
        width: 100% !important;
        min-height: 200px;
      }

      .modal-content {
        padding: 1.5rem;
        margin: 1rem;
      }
      
      .btn-primary, .btn-secondary {
        padding: 12px 20px;
        font-size: 0.875rem;
      }

      /* ✅ Chat panel : retiré du CSS (géré en inline JS maintenant) */
      .chat-panel {
        /* styles inline JS seulement — ne pas overrider ici */
      }
      
      .presenter-main {
        width: 100% !important;
        height: 45dvh !important;
      }
      
      .presenter-sidebar-vertical,
      .presenter-sidebar-horizontal {
        width: 100% !important;
        height: 25dvh !important;
      }
      
      .video-area-expanded {
        flex-direction: column;
      }

      /* ✅ Header : empêcher overflow, réduire padding */
      .room-header {
        padding: 0.75rem 1rem !important;
        flex-wrap: wrap;
        gap: 0.5rem;
      }

      /* ✅ Boutons header : scroll horizontal si besoin */
      .room-header-actions {
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
        scrollbar-width: none;
        flex-wrap: nowrap !important;
        padding-bottom: 2px;
      }
      .room-header-actions::-webkit-scrollbar { display: none; }

      /* Masquer certains éléments sur mobile */
      .mobile-hidden {
        display: none !important;
      }
      
      /* Agrandir les boutons pour le tactile */
      .btn-tertiary, .btn-danger, .btn-warning {
        padding: 10px 14px;
        font-size: 0.8rem;
        min-width: 44px;
        min-height: 44px;
      }

      /* ✅ Indicateurs de qualité : masquer le texte sur mobile */
      .reconnecting-badge span,
      .connection-quality-good span,
      .connection-quality-fair span,
      .connection-quality-poor span {
        display: none;
      }
    }
    
    @media (max-width: 480px) {
      .session-card {
        margin: 0.5rem;
        padding: 1.5rem;
      }
      
      .controls-container {
        flex-direction: column;
        gap: 0.5rem;
      }
      
      .participant-name {
        font-size: 0.75rem;
        padding: 0.5rem;
      }
      
      .btn-tertiary, .btn-danger, .btn-warning {
        padding: 8px 12px;
        font-size: 0.75rem;
      }
      
      .presenter-video-item-compact {
        width: 120px;
        height: 68px;
      }
      
      .video-area-expanded {
        padding: 0.25rem;
      }

      /* ✅ Grille vidéo : 1 colonne, hauteur auto */
      .grid-video {
        min-height: 180px;
      }
    }
    
    @media (min-width: 769px) and (max-width: 1024px) {
      .video-grid {
        grid-template-columns: repeat(2, 1fr) !important;
        gap: 1rem;
      }
      
      .chat-panel {
        width: 320px;
      }
      
      .presenter-video-item-compact {
        width: 140px;
        height: 79px;
      }
    }
  `;

  // NOUVEAU: Modal pour la salle d'attente (pour le médecin)
  const WaitingRoomModal = () => (
    <div className="modal-overlay" onClick={(e) => {
      if (e.target.className?.includes?.('modal-overlay')) {
        setShowWaitingRoomModal(false);
      }
    }}>
      <div className="modal-content" style={{ maxWidth: '600px', maxHeight: '80vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
          <div style={{
            width: '56px',
            height: '56px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, #F59E0B, #D97706)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1.5rem',
            color: 'white'
          }}>
            <i className="fas fa-user-clock"></i>
          </div>
          <div>
            <h3 style={{ fontSize: '1.75rem', fontWeight: '800', margin: 0, color: '#1F2937' }}>
              Salle d'attente
            </h3>
            <p style={{ color: '#6B7280', margin: '0.5rem 0 0 0' }}>
              {waitingRoomUsers.length} patient(s) en attente
            </p>
          </div>
        </div>
        
        {waitingRoomUsers.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 2rem' }}>
            <div style={{
              width: '120px',
              height: '120px',
              borderRadius: '50%',
              background: '#F3F4F6',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 2rem'
            }}>
              <i className="fas fa-check-circle" style={{ fontSize: '3rem', color: '#10B981' }}></i>
            </div>
            <h4 style={{ fontSize: '1.5rem', fontWeight: '700', marginBottom: '0.5rem', color: '#1F2937' }}>
              Aucun patient en attente
            </h4>
            <p style={{ color: '#6B7280', fontSize: '1rem' }}>
              Tous les patients ont été admis ou aucun n'est en attente.
            </p>
          </div>
        ) : (
          <div>
            {waitingRoomUsers.map((waitingUser, index) => (
              <div key={waitingUser.userId} className="waiting-user-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
                  <div style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, #667EEA, #764BA2)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    fontWeight: '600',
                    fontSize: '1.25rem'
                  }}>
                    {waitingUser.userName?.charAt(0) || 'P'}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '1.125rem', fontWeight: '600', color: '#1F2937' }}>
                      {waitingUser.userName}
                    </div>
                    <div style={{ fontSize: '0.875rem', color: '#6B7280', marginTop: '0.25rem' }}>
                      Patient • En attente depuis {Math.floor((Date.now() - new Date(waitingUser.joinedAt).getTime()) / 60000)} min
                    </div>
                  </div>
                  <div style={{
                    padding: '0.25rem 0.75rem',
                    background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.1), rgba(217, 119, 6, 0.1))',
                    color: '#D97706',
                    borderRadius: '20px',
                    fontSize: '0.75rem',
                    fontWeight: '600'
                  }}>
                    En attente
                  </div>
                </div>
                
                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                  <button
                    onClick={() => handleRejectUser(waitingUser.userId)}
                    className="btn-secondary"
                    style={{ 
                      padding: '0.75rem 1.5rem',
                      background: 'white',
                      color: '#EF4444',
                      borderColor: '#EF4444'
                    }}
                  >
                    <i className="fas fa-times"></i>
                    Refuser
                  </button>
                  <button
                    onClick={() => handleAcceptUser(waitingUser.userId)}
                    className="btn-primary"
                    style={{ padding: '0.75rem 1.5rem' }}
                  >
                    <i className="fas fa-check"></i>
                    Accepter
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        
        <div style={{ marginTop: '2rem', display: 'flex', justifyContent: 'flex-end' }}>
          <button
            onClick={() => setShowWaitingRoomModal(false)}
            className="btn-secondary"
            style={{ padding: '0.75rem 1.5rem' }}
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );

  // =====================================================
  // ✅ PONT ARCHITECTURAL — Pattern Strategy
  // Routing vers le bon moteur selon le type de session :
  //   'conference' → LiveKit SFU  (multi-participants, scalable)
  //   'one-to-one' → WebRTC P2P   (téléconsultation, E2E chiffré, faible latence)
  //   'group'      → WebRTC P2P   (petit groupe, <4 participants)
  // =====================================================
  if (isInRoom && selectedSession && selectedSession.sessionType === 'conference') {
    return (
      <MeetingRoom
        session={selectedSession}
        user={user}
        onLeave={leaveRoom}
      />
    );
  }

  // Rendu mode salle avec interface Zoom/Meet (WebRTC P2P — one-to-one & group)
  if (isInRoom && selectedSession) {
    const otherParticipants = Object.entries(participantsInfo).filter(([id]) => id !== presenterId);
    const presenterInfo = presenterId ? participantsInfo[presenterId] : null;
    
    return (
      <div 
        ref={fullscreenRef}
        className={isFullscreen ? 'fullscreen-mode' : ''}
        style={{ 
          backgroundColor: '#0F172A',
          borderRadius: (isFullscreen || isMobileView) ? '0' : '20px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: (isFullscreen || isMobileView) ? 'none' : '0 25px 70px rgba(0,0,0,0.5)',
          border: (isFullscreen || isMobileView) ? 'none' : '1px solid rgba(255,255,255,0.1)',
          // ✅ MOBILE : position fixed plein écran
          // ✅ DESKTOP : hauteur définie pour que flex:1 fonctionne sur les vidéos
          position: isMobileView ? 'fixed' : 'relative',
          inset: isMobileView ? 0 : 'auto',
          width: '100%',
          height: isMobileView ? '100dvh' : isFullscreen ? '100vh' : '82vh',
          minHeight: isMobileView ? 'unset' : '500px',
          zIndex: isMobileView ? 9999 : 'auto',
        }}
      >
        <style>{globalStyles}</style>
        
        {/* Indicateur de qualité de connexion */}
        <div style={{
          position: 'absolute',
          top: '1rem',
          right: '1rem',
          zIndex: 100,
          display: 'flex',
          gap: '0.5rem',
          alignItems: 'center'
        }}>
          <div className={`reconnecting-badge ${connectionQuality === 'good' ? 'connection-quality-good' : 
                         connectionQuality === 'fair' ? 'connection-quality-fair' : 'connection-quality-poor'}`}>
            <i className={`fas ${connectionQuality === 'good' ? 'fa-wifi' : 
                          connectionQuality === 'fair' ? 'fa-signal' : 'fa-exclamation-triangle'}`}></i>
            {connectionQuality === 'good' ? 'Bonne connexion' : 
             connectionQuality === 'fair' ? 'Connexion moyenne' : 'Connexion faible'}
          </div>
          
          {isRecording && (
            <div style={{
              background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.2), rgba(220, 38, 38, 0.2))',
              color: '#DC2626',
              padding: '8px 16px',
              borderRadius: '20px',
              fontSize: '0.875rem',
              fontWeight: '600',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              border: '1px solid rgba(239, 68, 68, 0.3)'
            }}>
              <i className="fas fa-circle" style={{ animation: 'pulse 1s infinite' }}></i>
              Enregistrement
            </div>
          )}
          
          {isRaiseHand && (
            <div className="raise-hand-animation" style={{
              background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.2), rgba(217, 119, 6, 0.2))',
              color: '#D97706',
              padding: '8px 16px',
              borderRadius: '20px',
              fontSize: '0.875rem',
              fontWeight: '600',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              border: '1px solid rgba(245, 158, 11, 0.3)'
            }}>
              <i className="fas fa-hand-paper"></i>
              Main levée
            </div>
          )}
          
          {/* NOUVEAU: Badge pour les utilisateurs en salle d'attente (patients) */}
          {userRole === 'participant' && !isInRoom && (
            <div style={{
              background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.2), rgba(217, 119, 6, 0.2))',
              color: '#D97706',
              padding: '8px 16px',
              borderRadius: '20px',
              fontSize: '0.875rem',
              fontWeight: '600',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              animation: 'pulse 2s infinite'
            }}>
              <i className="fas fa-user-clock"></i>
              En attente du médecin...
            </div>
          )}
        </div>
        
        {/* En-tête — COMPACT sur mobile, complet sur desktop */}
        <div style={{
          background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.9), rgba(37, 99, 235, 0.9))',
          padding: isMobileView ? '0.5rem 0.75rem' : isFullscreen ? '1rem 1.5rem' : '1.5rem 2rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '1px solid rgba(255,255,255,0.2)',
          backdropFilter: 'blur(10px)',
          position: 'relative',
          overflow: 'hidden',
          flexShrink: 0,
          // ✅ Mobile : hauteur fixe compacte
          minHeight: isMobileView ? 0 : 'auto',
        }}>
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.1 }}></div>

          {/* ── MOBILE : header ultra-compact 1 ligne ── */}
          {isMobileView ? (
            <>
              {/* Icône + titre */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1, minWidth: 0 }}>
                <div style={{
                  width: 32, height: 32, borderRadius: 8,
                  background: 'rgba(255,255,255,0.2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  flexShrink: 0, fontSize: '1rem', color: 'white'
                }}>
                  <i className="fas fa-video" />
                </div>
                <span style={{
                  color: 'white', fontWeight: 700, fontSize: '0.95rem',
                  whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
                }}>
                  {selectedSession.title}
                </span>
                <span style={{
                  color: 'rgba(255,255,255,0.7)', fontSize: '0.75rem',
                  whiteSpace: 'nowrap', flexShrink: 0
                }}>
                  · {participantCount}
                </span>
              </div>

              {/* Bouton Chat + indicateur connexion */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
                <div style={{
                  background: connectionQuality === 'good' ? 'rgba(16,185,129,0.2)' : 'rgba(245,158,11,0.2)',
                  border: `1px solid ${connectionQuality === 'good' ? 'rgba(16,185,129,0.4)' : 'rgba(245,158,11,0.4)'}`,
                  borderRadius: 20, padding: '3px 8px', display: 'flex', alignItems: 'center', gap: 4
                }}>
                  <i className={`fas ${connectionQuality === 'good' ? 'fa-wifi' : 'fa-signal'}`}
                    style={{ fontSize: '0.6rem', color: connectionQuality === 'good' ? '#10B981' : '#F59E0B' }} />
                  <span style={{ fontSize: '0.65rem', color: connectionQuality === 'good' ? '#10B981' : '#F59E0B', fontWeight: 600 }}>
                    {connectionQuality === 'good' ? 'Bonne' : 'Moyenne'}
                  </span>
                </div>
                <button
                  onClick={() => setIsChatOpen(!isChatOpen)}
                  style={{
                    width: 36, height: 36, borderRadius: 8,
                    background: isChatOpen ? 'rgba(59,130,246,0.4)' : 'rgba(255,255,255,0.15)',
                    border: '1px solid rgba(255,255,255,0.2)',
                    color: 'white', cursor: 'pointer', display: 'flex',
                    alignItems: 'center', justifyContent: 'center', fontSize: '1rem'
                  }}
                >
                  <i className={`fas fa-${isChatOpen ? 'comments' : 'comment-alt'}`} />
                </button>
              </div>
            </>
          ) : (
            /* ── DESKTOP : header complet ── */
            <>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.5rem', position: 'relative', zIndex: 1 }}>
              <div style={{
                width: isFullscreen ? '40px' : '52px',
                height: isFullscreen ? '40px' : '52px',
                borderRadius: isFullscreen ? '10px' : '14px',
                background: 'rgba(255,255,255,0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: isFullscreen ? '1.25rem' : '1.75rem',
                color: 'white',
                backdropFilter: 'blur(10px)',
                border: '1px solid rgba(255,255,255,0.3)',
                flexShrink: 0
              }}>
                <i className="fas fa-video"></i>
              </div>
              <div style={{ overflow: 'hidden' }}>
                <h2 style={{ 
                  color: 'white', 
                  fontSize: isFullscreen ? '1.5rem' : '1.875rem', 
                  fontWeight: '800', 
                  margin: 0,
                  textShadow: '0 2px 8px rgba(0,0,0,0.3)',
                  letterSpacing: '-0.5px',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}>
                  {selectedSession.title}
                </h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: '0.5rem',
                    color: 'rgba(255,255,255,0.95)',
                    fontSize: isFullscreen ? '0.85rem' : '0.95rem', fontWeight: '500'
                  }}>
                    <div style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      width: isFullscreen ? '24px' : '32px', height: isFullscreen ? '24px' : '32px',
                      borderRadius: '6px', background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(10px)'
                    }}>
                      <i className="fas fa-users"></i>
                    </div>
                    <span>{participantCount} participant(s)</span>
                  </div>
                  
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: '0.5rem',
                    color: 'rgba(255,255,255,0.95)',
                    fontSize: isFullscreen ? '0.85rem' : '0.95rem', fontWeight: '500'
                  }}>
                    <div style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      width: isFullscreen ? '24px' : '32px', height: isFullscreen ? '24px' : '32px',
                      borderRadius: '6px', background: 'rgba(59, 130, 246, 0.3)', backdropFilter: 'blur(10px)'
                    }}>
                      <i className={`fas fa-${currentLayout === 'grid' ? 'th' : currentLayout === 'spotlight' ? 'user' : 'columns'}`}></i>
                    </div>
                    <span>Layout: {currentLayout}</span>
                  </div>
                  
                  {presenterId && (
                    <div style={{
                      display: 'flex', alignItems: 'center', gap: '0.5rem',
                      color: 'rgba(255,255,255,0.95)',
                      fontSize: isFullscreen ? '0.85rem' : '0.95rem', fontWeight: '500'
                    }}>
                      <div style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        width: isFullscreen ? '24px' : '32px', height: isFullscreen ? '24px' : '32px',
                        borderRadius: '6px', background: 'rgba(245, 158, 11, 0.3)', backdropFilter: 'blur(10px)'
                      }}>
                        <i className="fas fa-desktop"></i>
                      </div>
                      <span>Présentation active</span>
                    </div>
                  )}
                  
                  {userRole === 'host' && waitingRoomUsers.length > 0 && (
                    <div style={{
                      display: 'flex', alignItems: 'center', gap: '0.5rem',
                      color: 'rgba(255,255,255,0.95)',
                      fontSize: isFullscreen ? '0.85rem' : '0.95rem', fontWeight: '500',
                      cursor: 'pointer', onClick: () => setShowWaitingRoomModal(true)
                    }}>
                      <div style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        width: isFullscreen ? '24px' : '32px', height: isFullscreen ? '24px' : '32px',
                        borderRadius: '6px', background: 'rgba(245, 158, 11, 0.3)',
                        backdropFilter: 'blur(10px)', animation: 'pulse 1s infinite'
                      }}>
                        <i className="fas fa-user-clock"></i>
                      </div>
                      <span>{waitingRoomUsers.length} en attente</span>
                    </div>
                  )}
                  
                  {isReconnecting && (
                    <div className="reconnecting-badge" style={{ fontSize: isFullscreen ? '0.75rem' : '0.875rem' }}>
                      <i className="fas fa-sync-alt fa-spin"></i>
                      Reconnexion...
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
          
          <div
            className="room-header-actions"
            style={{
              display: 'flex',
              gap: '0.75rem',
              position: 'relative',
              zIndex: 1,
              flexShrink: 0,
            }}
          >
            {/* ✅ NOUVEAU: Boutons de contrôle du layout */}
            <button
              onClick={() => videoLayoutManagerRef.current?.setLayout('grid')}
              className="btn-tertiary"
              style={{
                padding: isFullscreen ? '0.5rem 1rem' : '0.75rem 1.5rem',
                fontSize: isFullscreen ? '0.75rem' : '0.875rem',
                background: currentLayout === 'grid' ? 'rgba(59, 130, 246, 0.3)' : 'rgba(255,255,255,0.1)'
              }}
              title="Vue en grille"
            >
              <i className="fas fa-th"></i>
              {!isFullscreen && 'Grille'}
            </button>
            
            <button
              onClick={() => videoLayoutManagerRef.current?.setLayout('spotlight')}
              className="btn-tertiary"
              style={{
                padding: isFullscreen ? '0.5rem 1rem' : '0.75rem 1.5rem',
                fontSize: isFullscreen ? '0.75rem' : '0.875rem',
                background: currentLayout === 'spotlight' ? 'rgba(59, 130, 246, 0.3)' : 'rgba(255,255,255,0.1)'
              }}
              title="Vue orateur"
            >
              <i className="fas fa-user"></i>
              {!isFullscreen && 'Orateur'}
            </button>
            
            <button
              onClick={() => videoLayoutManagerRef.current?.setLayout('sidebar')}
              className="btn-tertiary"
              style={{
                padding: isFullscreen ? '0.5rem 1rem' : '0.75rem 1.5rem',
                fontSize: isFullscreen ? '0.75rem' : '0.875rem',
                background: currentLayout === 'sidebar' ? 'rgba(59, 130, 246, 0.3)' : 'rgba(255,255,255,0.1)'
              }}
              title="Vue avec barre latérale"
            >
              <i className="fas fa-columns"></i>
              {!isFullscreen && 'Sidebar'}
            </button>
            
            {/* NOUVEAU: Bouton pour la salle d'attente (médecin seulement) */}
            {userRole === 'host' && waitingRoomUsers.length > 0 && (
              <button
                onClick={() => setShowWaitingRoomModal(true)}
                className="btn-warning"
                style={{
                  padding: isFullscreen ? '0.5rem 1rem' : '0.75rem 1.5rem',
                  fontSize: isFullscreen ? '0.75rem' : '0.875rem',
                  animation: 'pulse 1s infinite'
                }}
                title={`${waitingRoomUsers.length} patient(s) en attente`}
              >
                <i className="fas fa-user-clock"></i>
                {!isFullscreen && `(${waitingRoomUsers.length})`}
              </button>
            )}
            
            <button
              onClick={toggleRecording}
              className="btn-tertiary"
              style={{
                background: isRecording ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255, 255, 255, 0.1)',
                color: isRecording ? '#FECACA' : 'white',
                borderColor: isRecording ? 'rgba(239, 68, 68, 0.3)' : 'rgba(255, 255, 255, 0.2)',
                padding: isFullscreen ? '0.5rem 1rem' : '0.75rem 1.5rem',
                fontSize: isFullscreen ? '0.75rem' : '0.875rem',
                display: isMobileView ? 'none' : undefined
              }}
              title={isRecording ? 'Arrêter l\'enregistrement' : 'Démarrer l\'enregistrement'}
            >
              <i className={`fas ${isRecording ? 'fa-stop-circle' : 'fa-circle'}`}></i>
              {!isFullscreen && (isRecording ? 'Arrêter' : 'Enregistrer')}
            </button>
            
            <button
              onClick={toggleFullscreen}
              className="btn-tertiary"
              style={{
                padding: isFullscreen ? '0.5rem 1rem' : '0.75rem 1.5rem',
                fontSize: isFullscreen ? '0.75rem' : '0.875rem',
                display: isMobileView ? 'none' : undefined
              }}
              title={isFullscreen ? 'Quitter le plein écran' : 'Plein écran'}
            >
              <i className={`fas fa-${isFullscreen ? 'compress' : 'expand'}`}></i>
              {!isFullscreen && 'Plein écran'}
            </button>
            
            <button
              onClick={() => setIsChatOpen(!isChatOpen)}
              className="btn-tertiary"
              style={{
                padding: isFullscreen ? '0.5rem 1rem' : '0.75rem 1.5rem',
                fontSize: isFullscreen ? '0.75rem' : '0.875rem',
                background: isChatOpen ? 'rgba(59,130,246,0.3)' : 'rgba(255,255,255,0.1)'
              }}
              title={isChatOpen ? 'Masquer le chat' : 'Afficher le chat'}
            >
              <i className={`fas fa-${isChatOpen ? 'comments' : 'comment-alt'}`}></i>
              {(!isFullscreen && !isMobileView) && ' Chat'}
            </button>
            
            <button
              onClick={leaveRoom}
              className="btn-danger"
              style={{
                padding: isFullscreen ? '0.5rem 1rem' : '0.75rem 1.5rem',
                fontSize: isFullscreen ? '0.75rem' : '0.875rem',
                display: isMobileView ? 'none' : undefined
              }}
              title="Quitter la conférence"
            >
              <i className="fas fa-sign-out-alt"></i>
              {!isFullscreen && 'Quitter'}
            </button>
          </div>
            </>
          )}
        </div>

        {/* Contenu principal avec vidéos et chat - STRUCTURE RESPONSIVE */}
        <div style={{ 
          flex: 1, 
          display: 'flex',
          overflow: 'hidden',
          background: '#1E293B',
          position: 'relative',
          flexDirection: isMobileView ? 'column' : 'row'
        }}>
          {/* ✅ NOUVEAU: Container pour VideoLayoutManager */}
          <div 
            ref={videoContainerRef}
            className={`${isChatOpen ? 'video-area-expanded' : 'video-area-full'}`}
            style={{ 
              flex: 1,
              position: 'relative',
              overflow: 'hidden',
              background: '#1E293B'
            }}
          >
            {/* Fallback: Utiliser l'ancien système si le layout manager n'est pas encore prêt */}
            {(!videoLayoutManagerRef.current || Object.keys(peers).length === 0) && (
              <>
                {gridConfig.mode === 'presenter' ? (
                  // MODE PRÉSENTATEUR (Stage Mode) OPTIMISÉ - Fallback
                  <>
                    {/* Zone du présentateur */}
                    <div className="presenter-main" style={{
                      width: gridConfig.presenterArea?.width || '100%',
                      height: gridConfig.presenterArea?.height || '70%',
                      marginRight: gridConfig.galleryArea?.direction === 'vertical' ? '0.5rem' : 0,
                      marginBottom: gridConfig.galleryArea?.direction === 'horizontal' ? '0.5rem' : 0,
                      position: 'relative',
                      flexShrink: 0
                    }}>
                      {presenterInfo && (() => {
                        const isLocalPresenter = presenterId === 'local';
                        const stream = isLocalPresenter ? localStream : peers[presenterId]?.stream;
                        
                        return (
                          <>
                            <ParticipantVideo
                              stream={stream}
                              name={presenterInfo.userName}
                              isLocal={isLocalPresenter}
                              videoRef={isLocalPresenter ? localVideoRef : null}
                              isVideoEnabled={presenterInfo.isVideoEnabled ?? true}
                              isAudioEnabled={presenterInfo.isAudioEnabled ?? true}
                              isScreenSharing={presenterInfo.isScreenSharing ?? false}
                              connectionQuality={presenterInfo.connectionQuality}
                              role={presenterInfo.role}
                              isPresenter={true}
                              isSpeaking={activeSpeaker === presenterId}
                              style={{ 
                                width: '100%', 
                                height: '100%',
                                borderRadius: '12px'
                              }}
                            />
                            
                            {/* Badge Présentateur */}
                            <div style={{
                              position: 'absolute',
                              top: '1rem',
                              left: '1rem',
                              background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.9), rgba(217, 119, 6, 0.9))',
                              color: 'white',
                              padding: '0.5rem 1rem',
                              borderRadius: '20px',
                              fontSize: '0.875rem',
                              fontWeight: '600',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.5rem',
                              backdropFilter: 'blur(10px)',
                              border: '1px solid rgba(255,255,255,0.2)',
                              zIndex: 10
                            }}>
                              <i className="fas fa-desktop"></i>
                              Présentateur
                            </div>
                            
                            {/* Indicateur de parole */}
                            {activeSpeaker === presenterId && (
                              <div style={{
                                position: 'absolute',
                                bottom: '1rem',
                                right: '1rem',
                                background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.9), rgba(37, 99, 235, 0.9))',
                                color: 'white',
                                padding: '0.5rem 1rem',
                                borderRadius: '20px',
                                fontSize: '0.875rem',
                                fontWeight: '600',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.5rem',
                                backdropFilter: 'blur(10px)',
                                border: '1px solid rgba(255,255,255,0.2)',
                                zIndex: 10,
                                animation: 'pulse 2s infinite'
                              }}>
                                <i className="fas fa-volume-up"></i>
                                Parle en ce moment
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>
                    
                    {/* Galerie des autres participants */}
                    {gridConfig.galleryArea?.visible !== false && (
                      <div className={`presenter-sidebar-${gridConfig.galleryArea?.direction || 'vertical'}`} style={{
                        width: gridConfig.galleryArea?.width || '30%',
                        height: gridConfig.galleryArea?.height || '100%',
                        background: 'rgba(0,0,0,0.2)',
                        borderRadius: '8px',
                        padding: '0.75rem',
                        backdropFilter: 'blur(10px)',
                        border: '1px solid rgba(255,255,255,0.1)',
                        overflow: 'hidden'
                      }}>
                        {gridConfig.galleryArea?.direction === 'vertical' ? (
                          // Galerie verticale
                          <div style={{
                            display: 'grid',
                            gridTemplateColumns: `repeat(${gridConfig.galleryCols || 1}, 1fr)`,
                            gridTemplateRows: `repeat(${gridConfig.galleryRows || 4}, 1fr)`,
                            gap: '0.75rem',
                            height: '100%'
                          }}>
                            {otherParticipants.map(([participantId, info]) => {
                              const isLocal = participantId === 'local';
                              const stream = isLocal ? localStream : peers[participantId]?.stream;
                              
                              return (
                                <div key={participantId} className="presenter-video-item">
                                  <ParticipantVideo
                                    stream={stream}
                                    name={info.userName}
                                    isLocal={isLocal}
                                    videoRef={isLocal ? localVideoRef : null}
                                    isVideoEnabled={info.isVideoEnabled}
                                    isAudioEnabled={info.isAudioEnabled}
                                    isScreenSharing={info.isScreenSharing}
                                    connectionQuality={info.connectionQuality}
                                    role={info.role}
                                    isSpeaking={activeSpeaker === participantId}
                                    isCompact={gridConfig.isCompactGallery}
                                    isHandRaised={info.isHandRaised}
                                    style={{ 
                                      width: '100%', 
                                      height: '100%',
                                      borderRadius: '6px'
                                    }}
                                  />
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          // Galerie horizontale (carrousel)
                          <div className="presenter-sidebar-horizontal">
                            {otherParticipants.map(([participantId, info]) => {
                              const isLocal = participantId === 'local';
                              const stream = isLocal ? localStream : peers[participantId]?.stream;
                              
                              return (
                                <div key={participantId} className="presenter-video-item presenter-video-item-compact">
                                  <ParticipantVideo
                                    stream={stream}
                                    name={info.userName}
                                    isLocal={isLocal}
                                    videoRef={isLocal ? localVideoRef : null}
                                    isVideoEnabled={info.isVideoEnabled}
                                    isAudioEnabled={info.isAudioEnabled}
                                    isScreenSharing={info.isScreenSharing}
                                    connectionQuality={info.connectionQuality}
                                    role={info.role}
                                    isSpeaking={activeSpeaker === participantId}
                                    isCompact={true}
                                    isHandRaised={info.isHandRaised}
                                    style={{ 
                                      width: '100%', 
                                      height: '100%',
                                      borderRadius: '4px'
                                    }}
                                  />
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  // MODE GRID NORMAL avec responsive - Fallback
                  <div 
                    className="participant-grid"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: `repeat(${gridConfig.columns || 2}, 1fr)`,
                      gridTemplateRows: `repeat(${gridConfig.rows || 1}, 1fr)`,
                      gap: isFullscreen ? '0.5rem' : '1rem',
                      width: '100%',
                      height: '100%',
                      padding: isFullscreen ? '0.5rem' : '1rem'
                    }}
                  >
                    {/* Vidéo locale */}
                    <div className={gridConfig.isCompact ? 'compact-video' : 'grid-video'}>
                      <ParticipantVideo
                        stream={localStream}
                        name={participantsInfo['local']?.userName || `${user?.firstname || ''} ${user?.lastname || ''} (Vous)`}
                        isLocal={true}
                        videoRef={localVideoRef}
                        isVideoEnabled={isVideoEnabled}
                        isAudioEnabled={isAudioEnabled}
                        isScreenSharing={isScreenSharing}
                        connectionQuality={participantsInfo['local']?.connectionQuality}
                        isSpeaking={activeSpeaker === 'local'}
                        isHandRaised={isRaiseHand}
                        isCompact={gridConfig.isCompact}
                      />
                    </div>

                    {/* Vidéos des autres participants */}
                    {Object.entries(peers).map(([peerId, peer]) => {
                      const info = participantsInfo[peerId];
                      return (
                        <div key={peerId} className={gridConfig.isCompact ? 'compact-video' : 'grid-video'}>
                          <ParticipantVideo
                            stream={peer.stream}
                            name={info?.userName || `Participant ${peerId.substring(0, 6)}`}
                            isLocal={false}
                            isVideoEnabled={info?.isVideoEnabled ?? true}
                            isAudioEnabled={info?.isAudioEnabled ?? true}
                            isScreenSharing={info?.isScreenSharing ?? false}
                            connectionQuality={info?.connectionQuality}
                            role={info?.role}
                            isSpeaking={activeSpeaker === peerId}
                            isHandRaised={info?.isHandRaised}
                            isCompact={gridConfig.isCompact}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
          
          {/* ✅ MOBILE : overlay sombre — ferme le tiroir en tapant en dehors */}
          {isMobileView && isChatOpen && (
            <div
              onClick={() => setIsChatOpen(false)}
              style={{
                position: 'fixed', inset: 0,
                background: 'rgba(0,0,0,0.45)',
                zIndex: 998,
                animation: 'fadeIn .25s ease'
              }}
            />
          )}

          {/* Panneau latéral avec chat et participants
              MOBILE  : tiroir coulissant depuis le bas (position fixed + transform)
              DESKTOP : panneau latéral droit classique (position relative + width)
          */}
          <div className={`chat-panel ${isChatOpen ? '' : 'chat-panel-collapsed'}`} style={
            isMobileView ? {
              position: 'fixed',
              left: 0, right: 0,
              bottom: keyboardHeight,
              width: '100%',
              maxHeight: '55dvh',
              minHeight: 280,
              background: 'rgba(15,23,42,0.98)',
              borderTop: '1px solid rgba(255,255,255,0.15)',
              borderRadius: '18px 18px 0 0',
              display: 'flex',
              flexDirection: 'column',
              backdropFilter: 'blur(16px)',
              zIndex: 999,
              boxShadow: '0 -6px 32px rgba(0,0,0,0.6)',
              transform: isChatOpen ? 'translateY(0)' : 'translateY(110%)',
              transition: 'transform .28s cubic-bezier(.4,0,.2,1)',
              overscrollBehavior: 'contain',
              WebkitOverflowScrolling: 'touch',
            } : {
              background: 'rgba(15, 23, 42, 0.95)',
              borderLeft: '1px solid rgba(255,255,255,0.1)',
              display: 'flex',
              flexDirection: 'column',
              backdropFilter: 'blur(10px)',
              transition: 'width .3s ease, opacity .3s ease',
              width: isChatOpen
                ? (window.innerWidth < 1024 ? '320px' : '380px')
                : '0',
              opacity: isChatOpen ? 1 : 0,
              overflow: 'hidden',
              flexShrink: 0,
              position: 'relative',
              zIndex: 10,
            }
          }>
            {/* Onglets Chat/Participants */}
            <div style={{
              display: 'flex',
              borderBottom: '1px solid rgba(255,255,255,0.1)',
              background: 'rgba(30, 41, 59, 0.8)',
              flexShrink: 0
            }}>
              {/* ✅ Poignée de glissement mobile */}
              {isMobileView && (
                <div style={{
                  position: 'absolute', top: 6, left: '50%',
                  transform: 'translateX(-50%)',
                  width: 36, height: 4, borderRadius: 2,
                  background: 'rgba(255,255,255,0.3)',
                  cursor: 'pointer'
                }} onClick={() => setIsChatOpen(false)} />
              )}
              <button
                onClick={() => setShowParticipantsList(false)}
                style={{
                  flex: 1,
                  padding: window.innerWidth < 768 ? '0.75rem' : '1rem',
                  background: !showParticipantsList ? 'rgba(59, 130, 246, 0.2)' : 'transparent',
                  border: 'none',
                  color: 'white',
                  fontSize: '0.875rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  transition: 'all 0.3s ease'
                }}
              >
                <i className="fas fa-comments"></i>
                Chat
              </button>
              <button
                onClick={() => setShowParticipantsList(true)}
                style={{
                  flex: 1,
                  padding: window.innerWidth < 768 ? '0.75rem' : '1rem',
                  background: showParticipantsList ? 'rgba(59, 130, 246, 0.2)' : 'transparent',
                  border: 'none',
                  color: 'white',
                  fontSize: '0.875rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  transition: 'all 0.3s ease'
                }}
              >
                <i className="fas fa-users"></i>
                Participants ({participantCount})
              </button>
              {/* ✅ Bouton fermeture mobile */}
              {isMobileView && (
                <button
                  onClick={() => setIsChatOpen(false)}
                  style={{
                    width: 44, background: 'transparent', border: 'none',
                    color: 'rgba(255,255,255,0.6)', cursor: 'pointer',
                    fontSize: '1.1rem', flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                  }}
                >
                  <i className="fas fa-times" />
                </button>
              )}
            </div>
            
            {/* Contenu des onglets */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              {showParticipantsList ? (
                // Liste des participants
                <div style={{ 
                  padding: '1rem',
                  overflowY: 'auto',
                  flex: 1
                }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem',
                    padding: '0.75rem',
                    background: 'rgba(59, 130, 246, 0.1)',
                    borderRadius: '8px',
                    marginBottom: '0.5rem',
                    border: '1px solid rgba(59, 130, 246, 0.3)'
                  }}>
                    <div style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, #3B82F6, #1D4ED8)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'white',
                      fontWeight: '600',
                      fontSize: '1rem'
                    }}>
                      {participantsInfo['local']?.userName?.charAt(0) || 'V'}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ color: 'white', fontWeight: '500', fontSize: '0.875rem' }}>
                        {participantsInfo['local']?.userName || 'Vous'}
                      </div>
                      <div style={{
                        fontSize: '0.75rem',
                        color: isAudioEnabled ? '#10B981' : '#9CA3AF',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.25rem'
                      }}>
                        <i className={`fas fa-microphone${isAudioEnabled ? '' : '-slash'}`}></i>
                        {isAudioEnabled ? 'Micro actif' : 'Micro coupé'}
                      </div>
                    </div>
                    <div style={{
                      padding: '0.25rem 0.5rem',
                      background: 'rgba(34, 197, 94, 0.2)',
                      color: '#10B981',
                      borderRadius: '4px',
                      fontSize: '0.75rem',
                      fontWeight: '600'
                    }}>
                      Vous
                    </div>
                  </div>
                  
                  {Object.entries(participantsInfo).map(([peerId, info]) => {
                    if (peerId === 'local') return null;
                    
                    return (
                      <div key={peerId} style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.75rem',
                        padding: '0.75rem',
                        background: 'rgba(255,255,255,0.05)',
                        borderRadius: '8px',
                        marginBottom: '0.5rem',
                        border: info.isSpeaking ? '1px solid rgba(59, 130, 246, 0.3)' : 'none'
                      }}>
                        <div style={{
                          width: '40px',
                          height: '40px',
                          borderRadius: '50%',
                          background: 'linear-gradient(135deg, #8B5CF6, #7C3AED)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: 'white',
                          fontWeight: '600',
                          fontSize: '1rem'
                        }}>
                          {info.userName?.charAt(0) || 'P'}
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ color: 'white', fontWeight: '500', fontSize: '0.875rem' }}>
                            {info.userName}
                          </div>
                          <div style={{
                            fontSize: '0.75rem',
                            color: info.isAudioEnabled ? '#10B981' : '#9CA3AF',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.25rem'
                          }}>
                            <i className={`fas fa-microphone${info.isAudioEnabled ? '' : '-slash'}`}></i>
                            {info.isAudioEnabled ? 'Micro actif' : 'Micro coupé'}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '0.25rem' }}>
                          {info.isHandRaised && (
                            <div style={{
                              padding: '0.25rem 0.5rem',
                              background: 'rgba(245, 158, 11, 0.2)',
                              color: '#F59E0B',
                              borderRadius: '4px',
                              fontSize: '0.75rem',
                              fontWeight: '600'
                            }}
                            title="Main levée"
                            >
                              <i className="fas fa-hand-paper"></i>
                            </div>
                          )}
                          {info.role === 'host' && (
                            <div style={{
                              padding: '0.25rem 0.5rem',
                              background: 'rgba(234, 179, 8, 0.2)',
                              color: '#F59E0B',
                              borderRadius: '4px',
                              fontSize: '0.75rem',
                              fontWeight: '600'
                            }}>
                              Hôte
                            </div>
                          )}
                          {presenterId === peerId && (
                            <div style={{
                              padding: '0.25rem 0.5rem',
                              background: 'rgba(245, 158, 11, 0.2)',
                              color: '#F59E0B',
                              borderRadius: '4px',
                              fontSize: '0.75rem',
                              fontWeight: '600'
                            }}
                            title="Présentateur"
                            >
                              <i className="fas fa-desktop"></i>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                // Chat
                <div style={{ 
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  padding: '1rem',
                  overflow: 'hidden'
                }}>
                  <div 
                    ref={chatContainerRef}
                    style={{
                      flex: 1,
                      overflowY: 'auto',
                      marginBottom: '1rem',
                      background: 'rgba(255,255,255,0.03)',
                      borderRadius: '8px',
                      padding: '1rem',
                      minHeight: '200px'
                    }}
                  >
                    {chatMessages.map((msg, index) => (
                      <div 
                        key={index}
                        className="chat-message"
                        style={{
                          marginBottom: '1rem',
                          padding: '0.75rem',
                          background: msg.isOwn ? 'rgba(59, 130, 246, 0.2)' : 'rgba(255,255,255,0.05)',
                          borderRadius: '8px',
                          borderLeft: `3px solid ${msg.isOwn ? '#3B82F6' : '#8B5CF6'}`
                        }}
                      >
                        {msg.type === 'system' ? (
                          <div style={{ 
                            color: '#9CA3AF', 
                            fontSize: '0.75rem',
                            fontStyle: 'italic',
                            textAlign: 'center'
                          }}>
                            {msg.message}
                          </div>
                        ) : (
                          <>
                            <div style={{ 
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              marginBottom: '0.25rem'
                            }}>
                              <div style={{ 
                                color: msg.isOwn ? '#3B82F6' : '#8B5CF6',
                                fontWeight: '600',
                                fontSize: '0.75rem'
                              }}>
                                {msg.userName} {msg.isOwn && '(Vous)'}
                              </div>
                              <div style={{ 
                                color: '#9CA3AF',
                                fontSize: '0.75rem'
                              }}>
                                {new Date(msg.timestamp).toLocaleTimeString('fr-FR', { 
                                  hour: '2-digit', 
                                  minute: '2-digit' 
                                })}
                              </div>
                            </div>
                            <div style={{ color: 'white', fontSize: '0.875rem', wordBreak: 'break-word' }}>
                              {msg.message}
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                    
                    {chatMessages.length === 0 && (
                      <div style={{ 
                        color: '#9CA3AF', 
                        textAlign: 'center',
                        padding: '2rem',
                        fontStyle: 'italic',
                        fontSize: '0.875rem'
                      }}>
                        Aucun message dans le chat. Soyez le premier à envoyer un message !
                      </div>
                    )}
                  </div>
                  
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input
                      type="text"
                      value={newChatMessage}
                      onChange={(e) => setNewChatMessage(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && sendChatMessage()}
                      placeholder="Tapez votre message..."
                      style={{
                        flex: 1,
                        padding: '0.75rem 1rem',
                        background: 'rgba(255,255,255,0.07)',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: '24px',
                        color: 'white',
                        // ✅ 16px minimum → iOS ne zoome pas au focus
                        fontSize: isMobileView ? '16px' : '0.875rem',
                        outline: 'none',
                      }}
                    />
                    <button
                      onClick={sendChatMessage}
                      disabled={!newChatMessage.trim()}
                      className="btn-tertiary"
                      style={{
                        padding: '0.75rem 1.5rem',
                        opacity: !newChatMessage.trim() ? 0.5 : 1
                      }}
                      title="Envoyer le message"
                    >
                      <i className="fas fa-paper-plane"></i>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Contrôles améliorés */}
        <SessionControls
          isAudioEnabled={isAudioEnabled}
          isVideoEnabled={isVideoEnabled}
          isScreenSharing={isScreenSharing}
          isRecording={isRecording}
          isMutedAll={isMutedAll}
          isFullscreen={isFullscreen}
          isRaiseHand={isRaiseHand}
          onToggleAudio={toggleAudio}
          onToggleVideo={toggleVideo}
          onToggleScreenShare={toggleScreenShare}
          onToggleRecording={toggleRecording}
          onToggleFullscreen={toggleFullscreen}
          onToggleRaiseHand={toggleRaiseHand}
          onMuteAll={muteAll}
          onUnmuteAll={unmuteAll}
          onLeave={leaveRoom}
          connectionQuality={connectionQuality}
          videoQuality={videoQuality}
          onVideoQualityChange={setVideoQuality}
          activeSpeaker={activeSpeaker}
          presenterId={presenterId}
          isInRoom={isInRoom}
          participantCount={participantCount}
          userRole={userRole}
          waitingRoomCount={waitingRoomUsers.length}
          onOpenWaitingRoom={() => setShowWaitingRoomModal(true)}
          // ✅ NOUVEAU: Props supplémentaires pour le layout
          currentLayout={currentLayout}
          onLayoutChange={(layout) => videoLayoutManagerRef.current?.setLayout(layout)}
          isChatOpen={isChatOpen}
        />

        {/* NOUVEAU: Modal pour la salle d'attente */}
        {showWaitingRoomModal && userRole === 'host' && <WaitingRoomModal />}
      </div>
    );
  }



  // Modal code CREATEUR
  const CreatorCodeModal = () => {
    if (!createdJoinCode) return null;
    const session = currentSessionRef.current;
    return (
      <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.8)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:9999 }}>
        <div style={{ background:'#1F2937', borderRadius:'20px', padding:'2.5rem', maxWidth:'420px', width:'92%', textAlign:'center', border:'1px solid rgba(102,126,234,0.4)', boxShadow:'0 30px 70px rgba(0,0,0,0.6)' }}>
          <div style={{ fontSize:'3.5rem', marginBottom:'0.75rem' }}>&#128273;</div>
          <h3 style={{ color:'white', fontSize:'1.3rem', margin:'0 0 0.5rem' }}>Code d&apos;acc&egrave;s g&eacute;n&eacute;r&eacute;</h3>
          <p style={{ color:'#9CA3AF', fontSize:'0.85rem', marginBottom:'1.5rem' }}>Partagez ce code aux participants. Sans lui, personne ne peut rejoindre.</p>
          <div style={{ background:'#111827', borderRadius:'14px', padding:'1.5rem', marginBottom:'1.5rem', border:'2px dashed rgba(102,126,234,0.5)' }}>
            <div style={{ fontSize:'3rem', fontWeight:'900', letterSpacing:'0.6em', color:'#667eea', fontFamily:'monospace', textIndent:'0.6em' }}>{createdJoinCode}</div>
          </div>
          <div style={{ display:'flex', gap:'0.75rem', justifyContent:'center', flexWrap:'wrap' }}>
            <button onClick={() => navigator.clipboard.writeText(createdJoinCode).then(() => showMessage('Code copie !', 'success')).catch(()=>{})}
              style={{ background:'rgba(102,126,234,0.15)', color:'#667eea', border:'1px solid #667eea', borderRadius:'10px', padding:'0.65rem 1.2rem', cursor:'pointer', fontSize:'0.875rem', fontWeight:'600' }}>
              &#128203; Copier le code
            </button>
            <button onClick={() => { setCreatedJoinCode(null); if (session) joinRoom(session); }}
              style={{ background:'linear-gradient(135deg,#667eea,#764ba2)', color:'white', border:'none', borderRadius:'10px', padding:'0.65rem 1.4rem', cursor:'pointer', fontSize:'0.875rem', fontWeight:'600' }}>
              Entrer dans la salle
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Modal code VISITEUR
  const JoinCodeModal = () => {
    if (!showCodeModal || !pendingLinkSession) return null;
    const handleVerify = async () => {
      if (!/^\d{6}$/.test(enteredCode.trim())) { setCodeError('6 chiffres requis.'); return; }
      setIsVerifyingCode(true); setCodeError('');
      try {
        const token = localStorage.getItem('token');
        const res = await axios.post(
          `${API_BASE_URL}/communications/sessions/verify-join-code/${pendingLinkSession.sessionId}`,
          { code: enteredCode.trim() },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (res.data.verified) {
          setShowCodeModal(false); setEnteredCode('');
          joinRoom(pendingLinkSession); setPendingLinkSession(null);
        }
      } catch (err) {
        const c = err.response?.data?.code;
        setCodeError(c === 'WRONG_CODE' ? 'Code incorrect. Reessayez.' : c === 'SESSION_LOCKED' ? 'Salle verrouillee.' : 'Erreur serveur.');
      } finally { setIsVerifyingCode(false); }
    };
    return (
      <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.85)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:9999 }}>
        <div style={{ background:'#1F2937', borderRadius:'20px', padding:'2.5rem', maxWidth:'380px', width:'92%', textAlign:'center', border:'1px solid rgba(102,126,234,0.4)', boxShadow:'0 30px 70px rgba(0,0,0,0.6)' }}>
          <div style={{ fontSize:'3.5rem', marginBottom:'0.75rem' }}>&#128272;</div>
          <h3 style={{ color:'white', fontSize:'1.3rem', margin:'0 0 0.5rem' }}>Code d&apos;acc&egrave;s requis</h3>
          <p style={{ color:'#9CA3AF', fontSize:'0.85rem', marginBottom:'1.5rem' }}>Demandez le code 6 chiffres a l&apos;organisateur.</p>
          <input type='text' maxLength={6} placeholder='000000'
            value={enteredCode}
            onChange={e => { setEnteredCode(e.target.value.replace(/\D/g,'')); setCodeError(''); }}
            onKeyDown={e => e.key==='Enter' && enteredCode.length===6 && handleVerify()}
            autoFocus
            style={{ width:'100%', textAlign:'center', fontSize:'2.2rem', fontWeight:'900', letterSpacing:'0.6em', fontFamily:'monospace', padding:'0.9rem 0.5rem', background:'#111827', color:'#667eea', border:'2px solid rgba(102,126,234,0.5)', borderRadius:'12px', outline:'none', marginBottom:'0.75rem', boxSizing:'border-box' }}
          />
          {codeError && <p style={{ color:'#EF4444', fontSize:'0.8rem', marginBottom:'0.75rem' }}>{codeError}</p>}
          <div style={{ display:'flex', gap:'0.75rem', justifyContent:'center' }}>
            <button onClick={() => { setShowCodeModal(false); setEnteredCode(''); setCodeError(''); setPendingLinkSession(null); }}
              style={{ background:'rgba(156,163,175,0.1)', color:'#9CA3AF', border:'1px solid rgba(156,163,175,0.3)', borderRadius:'10px', padding:'0.65rem 1.2rem', cursor:'pointer', fontSize:'0.875rem' }}>
              Annuler
            </button>
            <button onClick={handleVerify} disabled={enteredCode.length!==6||isVerifyingCode}
              style={{ background:enteredCode.length===6?'linear-gradient(135deg,#667eea,#764ba2)':'#374151', color:'white', border:'none', borderRadius:'10px', padding:'0.65rem 1.4rem', cursor:enteredCode.length===6?'pointer':'not-allowed', fontSize:'0.875rem', fontWeight:'600' }}>
              {isVerifyingCode ? 'Verification...' : 'Rejoindre'}
            </button>
          </div>
        </div>
      </div>
    );
  };

  // MODE LISTE DES SESSIONS — RESPONSIVE COMPLET

  return (
    <div style={{ padding: '1rem', minHeight: 'calc(100vh - 80px)', boxSizing: 'border-box' }}>
      <style>{globalStyles}{`
        /* ===== RESPONSIVE LISTE SESSIONS ===== */
        .comm-hero {
          background: linear-gradient(135deg, rgba(102,126,234,0.95), rgba(118,75,162,0.95));
          border-radius: 16px;
          padding: 2rem 1.5rem;
          margin-bottom: 1.5rem;
          position: relative;
          overflow: hidden;
        }
        .comm-hero-title {
          color: white;
          font-size: 1.75rem;
          font-weight: 800;
          margin: 0 0 0.75rem 0;
          line-height: 1.2;
        }
        .comm-hero-desc {
          color: rgba(255,255,255,0.9);
          font-size: 0.95rem;
          margin: 0 0 1.5rem 0;
          line-height: 1.5;
        }
        .comm-hero-actions {
          display: flex;
          gap: 0.75rem;
          flex-wrap: wrap;
        }
        .comm-btn-create {
          background: white;
          color: #4F46E5;
          border: none;
          border-radius: 10px;
          padding: 0.75rem 1.25rem;
          font-size: 0.95rem;
          font-weight: 700;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          transition: all 0.2s ease;
          box-shadow: 0 4px 12px rgba(0,0,0,0.15);
          white-space: nowrap;
        }
        .comm-btn-create:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 20px rgba(0,0,0,0.2);
        }
        .comm-btn-refresh {
          background: rgba(255,255,255,0.15);
          color: white;
          border: 1px solid rgba(255,255,255,0.3);
          border-radius: 10px;
          padding: 0.75rem 1.25rem;
          font-size: 0.95rem;
          font-weight: 600;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          transition: all 0.2s ease;
          white-space: nowrap;
        }
        .comm-btn-refresh:hover { background: rgba(255,255,255,0.25); }
        .comm-sessions-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 1rem;
        }
        .comm-card {
          background: white;
          border-radius: 14px;
          padding: 1.25rem;
          border: 1.5px solid rgba(0,0,0,0.07);
          box-shadow: 0 2px 12px rgba(0,0,0,0.06);
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
          transition: box-shadow 0.2s ease, transform 0.2s ease;
        }
        .comm-card:hover { box-shadow: 0 6px 24px rgba(0,0,0,0.1); transform: translateY(-2px); }
        .comm-card-title { font-size: 1rem; font-weight: 700; color: #1F2937; margin: 0; }
        .comm-card-desc { font-size: 0.85rem; color: #6B7280; margin: 0; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        .comm-card-badges { display: flex; gap: 0.5rem; flex-wrap: wrap; }
        .comm-badge { padding: 0.3rem 0.7rem; border-radius: 8px; font-size: 0.75rem; font-weight: 700; display: inline-flex; align-items: center; gap: 0.35rem; }
        .comm-badge-active { background: #D1FAE5; color: #065F46; }
        .comm-badge-scheduled { background: #DBEAFE; color: #1E40AF; }
        .comm-badge-participants { background: #EEF2FF; color: #4F46E5; }
        .comm-badge-private { background: #FEF3C7; color: #92400E; cursor: default; }
        .comm-badge-link { background: #EDE9FE; color: #5B21B6; cursor: pointer; }
        .comm-badge-link:hover { background: #DDD6FE; }
        .comm-badge-public { background: #D1FAE5; color: #065F46; }
        .comm-creator { font-size: 0.8rem; color: #9CA3AF; }
        .comm-join-btn {
          width: 100%;
          padding: 0.75rem;
          border-radius: 10px;
          border: none;
          font-size: 0.9rem;
          font-weight: 700;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          transition: all 0.2s ease;
          margin-top: auto;
        }
        .comm-join-btn:disabled { opacity: 0.5; cursor: not-allowed; }
        .comm-join-btn-active { background: linear-gradient(135deg, #3B82F6, #1D4ED8); color: white; }
        .comm-join-btn-active:not(:disabled):hover { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(59,130,246,0.4); }
        .comm-join-btn-full { background: #F3F4F6; color: #9CA3AF; }
        .comm-empty {
          text-align: center; padding: 3rem 1.5rem; background: white;
          border-radius: 16px; border: 2px dashed rgba(0,0,0,0.1);
        }
        .comm-modal-overlay {
          position: fixed; inset: 0; background: rgba(0,0,0,0.7);
          display: flex; align-items: flex-end; justify-content: center;
          z-index: 9999; backdrop-filter: blur(8px);
        }
        @media (min-width: 640px) {
          .comm-modal-overlay { align-items: center; }
          .comm-modal { border-radius: 20px !important; max-height: 90vh !important; border-bottom-left-radius: 20px !important; border-bottom-right-radius: 20px !important; }
          .comm-hero-title { font-size: 2.25rem; }
        }
        .comm-modal {
          background: white;
          border-radius: 20px 20px 0 0;
          padding: 1.5rem;
          width: 100%;
          max-width: 540px;
          max-height: 95vh;
          overflow-y: auto;
          position: relative;
          box-shadow: 0 -10px 60px rgba(0,0,0,0.3);
          animation: slideUp 0.3s ease-out;
        }
        @keyframes slideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }
        .comm-modal-handle {
          width: 48px; height: 4px; background: #E5E7EB;
          border-radius: 2px; margin: 0 auto 1.25rem;
        }
        .comm-field { margin-bottom: 1.25rem; }
        .comm-label { display: block; font-weight: 700; font-size: 0.9rem; color: #374151; margin-bottom: 0.5rem; }
        .comm-input {
          width: 100%; padding: 0.75rem 1rem; border: 2px solid #E5E7EB;
          border-radius: 10px; font-size: 0.95rem; background: #F9FAFB;
          box-sizing: border-box; font-family: inherit; transition: all 0.2s ease;
        }
        .comm-input:focus { outline: none; border-color: #3B82F6; background: white; box-shadow: 0 0 0 3px rgba(59,130,246,0.1); }
        .comm-access-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.5rem; }
        .comm-access-opt {
          padding: 0.75rem 0.5rem; border: 2px solid #E5E7EB; border-radius: 10px;
          background: #F9FAFB; cursor: pointer; text-align: center; transition: all 0.2s ease;
        }
        .comm-access-opt.selected { border-color: #3B82F6; background: #EFF6FF; }
        .comm-access-opt i { font-size: 1.25rem; display: block; margin-bottom: 0.35rem; color: #9CA3AF; }
        .comm-access-opt.selected i { color: #3B82F6; }
        .comm-access-opt-label { font-size: 0.75rem; font-weight: 700; color: #374151; }
        .comm-access-opt-desc { font-size: 0.65rem; color: #6B7280; margin-top: 0.2rem; }
        .comm-info-box { padding: 0.65rem 0.9rem; border-radius: 8px; font-size: 0.8rem; display: flex; align-items: flex-start; gap: 0.5rem; margin-top: 0.5rem; }
        .comm-info-link { background: #EDE9FE; color: #5B21B6; }
        .comm-info-private { background: #FEF3C7; color: #92400E; }
        .comm-modal-actions { display: flex; gap: 0.75rem; margin-top: 1.5rem; }
        .comm-modal-cancel {
          flex: 1; padding: 0.85rem; border: 2px solid #E5E7EB; border-radius: 10px;
          background: white; font-size: 0.9rem; font-weight: 600; color: #6B7280; cursor: pointer;
        }
        .comm-modal-submit {
          flex: 2; padding: 0.85rem; border: none; border-radius: 10px;
          background: linear-gradient(135deg, #3B82F6, #1D4ED8); color: white;
          font-size: 0.9rem; font-weight: 700; cursor: pointer; transition: all 0.2s ease;
        }
        .comm-modal-submit:disabled { opacity: 0.5; cursor: not-allowed; }
        .comm-modal-submit:not(:disabled):hover { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(59,130,246,0.4); }
      `}</style>

      {/* ===== HERO BANNER ===== */}
      <div className="comm-hero">
        <div style={{ position: 'absolute', top: '-80px', right: '-80px', width: '250px', height: '250px', background: 'radial-gradient(circle, rgba(255,255,255,0.12) 0%, transparent 70%)', borderRadius: '50%', pointerEvents: 'none' }}></div>
        <h1 className="comm-hero-title">
          <i className="fas fa-video" style={{ marginRight: '0.75rem', opacity: 0.9 }}></i>
          {userRole === 'host' ? 'Consultations' : 'Vidéoconférences'}
        </h1>
        <p className="comm-hero-desc">
          {userRole === 'host'
            ? 'Créez et gérez vos consultations en ligne avec salle d\'attente sécurisée'
            : 'Rejoignez vos consultations médicales en toute confidentialité'}
        </p>
        <div className="comm-hero-actions">
          <button className="comm-btn-create" onClick={() => setShowCreateModal(true)}>
            <i className="fas fa-plus-circle"></i>
            {userRole === 'host' ? 'Créer une consultation' : 'Créer une conférence'}
          </button>
          <button className="comm-btn-refresh" onClick={fetchSessions}>
            <i className="fas fa-sync-alt"></i>
            Actualiser
          </button>
        </div>
      </div>

      {/* Message alerte */}
      {message && (
        <div style={{
          background: message.includes('✅') ? 'linear-gradient(135deg, rgba(16,185,129,0.95), rgba(5,150,105,0.95))' :
                      message.includes('❌') ? 'linear-gradient(135deg, rgba(239,68,68,0.95), rgba(220,38,38,0.95))' :
                      message.includes('⚠️') ? 'linear-gradient(135deg, rgba(245,158,11,0.95), rgba(217,119,6,0.95))' :
                      'linear-gradient(135deg, rgba(59,130,246,0.95), rgba(37,99,235,0.95))',
          color: 'white', borderRadius: '10px', padding: '0.85rem 1.25rem',
          display: 'flex', alignItems: 'center', gap: '0.75rem',
          marginBottom: '1.25rem', fontSize: '0.9rem', fontWeight: '600'
        }}>
          <i className={`fas fa-${message.includes('✅') ? 'check-circle' : message.includes('❌') ? 'exclamation-circle' : 'info-circle'}`}></i>
          <span style={{ flex: 1 }}>{message.replace(/^[✅❌⚠️ℹ️]\s*/, '')}</span>
          <button onClick={() => setMessage('')} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', fontSize: '1.1rem', opacity: 0.8, padding: 0 }}>×</button>
        </div>
      )}

      {/* ===== GRILLE DES SESSIONS ===== */}
      {sessions.length > 0 ? (
        <div className="comm-sessions-grid">
          {sessions.map((session) => {
            const isFull = (session.currentParticipants || 0) >= session.maxParticipants;
            const canJoin = !isFull && (session.status === 'active' || session.status === 'scheduled');
            const userId = localStorage.getItem('userId');
            const isOwner = session.creator?._id === userId || session.creator?.id === userId;

            return (
              <div key={session.id || session._id} className="comm-card">
                {/* Titre */}
                <div>
                  <h3 className="comm-card-title">{session.title}</h3>
                  {session.description && (
                    <p className="comm-card-desc" style={{ marginTop: '0.35rem' }}>{session.description}</p>
                  )}
                </div>

                {/* Créateur */}
                {session.creator && (
                  <div className="comm-creator">
                    <i className="fas fa-user-md" style={{ marginRight: '0.35rem' }}></i>
                    {session.creator.firstname} {session.creator.lastname}
                    {session.creator.speciality && ` · ${session.creator.speciality}`}
                  </div>
                )}

                {/* Badges */}
                <div className="comm-card-badges">
                  <span className={`comm-badge ${session.status === 'active' ? 'comm-badge-active' : 'comm-badge-scheduled'}`}>
                    <i className={`fas fa-${session.status === 'active' ? 'circle' : 'clock'}`} style={{ fontSize: '0.6rem' }}></i>
                    {session.status === 'active' ? 'En direct' : 'Programmée'}
                  </span>
                  <span className="comm-badge comm-badge-participants">
                    <i className="fas fa-users" style={{ fontSize: '0.7rem' }}></i>
                    {session.currentParticipants || 0}/{session.maxParticipants}
                  </span>
                  {session.accessType === 'private' && (
                    <span className="comm-badge comm-badge-private">
                      <i className="fas fa-lock" style={{ fontSize: '0.7rem' }}></i>
                      Privée
                    </span>
                  )}
                  {session.accessType === 'link_only' && (
                    <span
                      className="comm-badge comm-badge-link"
                      onClick={() => {
                        const link = `${window.location.origin}/communication/join/${session.sessionId}`;
                        navigator.clipboard.writeText(link).then(() => showMessage('✅ Lien copié !', 'success')).catch(() => {});
                      }}
                      title="Cliquer pour copier le lien"
                    >
                      <i className="fas fa-link" style={{ fontSize: '0.7rem' }}></i>
                      Lien · Copier
                    </span>
                  )}
                  {session.accessType === 'public' && (
                    <span className="comm-badge comm-badge-public">
                      <i className="fas fa-globe" style={{ fontSize: '0.7rem' }}></i>
                      Publique
                    </span>
                  )}
                </div>

                {/* Bouton rejoindre */}
                <button
                  className={`comm-join-btn ${canJoin ? 'comm-join-btn-active' : 'comm-join-btn-full'}`}
                  onClick={() => {
                    setSelectedSession(session);
                    currentSessionRef.current = session;
                    if (session.accessType === 'link_only') {
                      const myId = user?._id?.toString() || user?.id?.toString();
                      const creatorId = session.creator?._id?.toString() || session.creator?.id?.toString();
                      if (myId !== creatorId) {
                        setPendingLinkSession(session);
                        setEnteredCode('');
                        setCodeError('');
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
        /* État vide */
        <div className="comm-empty">
          <div style={{ fontSize: '3rem', marginBottom: '1rem', opacity: 0.3 }}>
            <i className={`fas ${userRole === 'host' ? 'fa-stethoscope' : 'fa-video'}`}></i>
          </div>
          <h3 style={{ fontSize: '1.1rem', fontWeight: '700', color: '#1F2937', margin: '0 0 0.5rem' }}>
            {userRole === 'host' ? 'Aucune consultation' : 'Aucune session disponible'}
          </h3>
          <p style={{ color: '#6B7280', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
            {userRole === 'host' ? 'Créez votre première consultation pour commencer' : 'Les sessions publiées apparaîtront ici automatiquement'}
          </p>
          <button className="comm-btn-create" onClick={() => setShowCreateModal(true)} style={{ margin: '0 auto' }}>
            <i className="fas fa-plus-circle"></i>
            {userRole === 'host' ? 'Créer ma première consultation' : 'Créer une session'}
          </button>
        </div>
      )}

      {/* ===== MODAL CRÉATION ===== */}
      <CreatorCodeModal />
      <JoinCodeModal />
      {showCreateModal && (
        <div className="comm-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) { setShowCreateModal(false); setNewSessionTitle(''); setNewSessionDescription(''); } }}>
          <div className="comm-modal">
            <div className="comm-modal-handle"></div>

            {/* En-tête */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
              <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: 'linear-gradient(135deg, #3B82F6, #1D4ED8)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <i className="fas fa-plus" style={{ color: 'white', fontSize: '1.1rem' }}></i>
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800', color: '#1F2937' }}>
                  {userRole === 'host' ? 'Nouvelle consultation' : 'Nouvelle conférence'}
                </h3>
                <p style={{ margin: 0, fontSize: '0.8rem', color: '#6B7280' }}>
                  {userRole === 'host' ? 'Sécurisée avec salle d\'attente' : 'Rejoindre en temps réel'}
                </p>
              </div>
            </div>

            <form onSubmit={(e) => { e.preventDefault(); createSession(); }}>
              {/* Titre */}
              <div className="comm-field">
                <label className="comm-label">Titre *</label>
                <input
                  type="text"
                  className="comm-input"
                  value={newSessionTitle}
                  onChange={(e) => setNewSessionTitle(e.target.value)}
                  placeholder={userRole === 'host' ? 'Ex: Consultation suivi, Urgence...' : 'Ex: Réunion équipe, Briefing...'}
                  autoFocus
                />
              </div>

              {/* Description */}
              <div className="comm-field">
                <label className="comm-label">Description <span style={{ fontWeight: 400, color: '#9CA3AF' }}>(optionnel)</span></label>
                <textarea
                  className="comm-input"
                  value={newSessionDescription}
                  onChange={(e) => setNewSessionDescription(e.target.value)}
                  placeholder="Décrivez l'objet de cette session..."
                  rows={2}
                  style={{ resize: 'vertical' }}
                />
              </div>

              {/* Type */}
              <div className="comm-field">
                <label className="comm-label">Type de session</label>
                <select
                  className="comm-input"
                  value={newSessionType}
                  onChange={(e) => setNewSessionType(e.target.value)}
                  style={{ cursor: 'pointer' }}
                >
                  <option value="one-to-one">1 à 1 — Consultation individuelle</option>
                  <option value="group">Groupe — Jusqu'à {user?.userType === 'admin' ? 1000 : user?.userType === 'medecin' ? 50 : 10} participants</option>
                  <option value="conference">Conférence — Présentation</option>
                </select>
              </div>

              {/* Confidentialité */}
              <div className="comm-field">
                <label className="comm-label">Confidentialité</label>
                <div className="comm-access-grid">
                  {[
                    { value: 'public',    icon: 'fa-globe', label: 'Publique',   desc: 'Visible par tous' },
                    { value: 'link_only', icon: 'fa-link',  label: 'Par lien',   desc: 'Via lien uniquement' },
                    { value: 'private',   icon: 'fa-lock',  label: 'Privée',     desc: 'Salle d\'attente' }
                  ].map(opt => (
                    <div
                      key={opt.value}
                      className={`comm-access-opt${newSessionAccessType === opt.value ? ' selected' : ''}`}
                      onClick={() => setNewSessionAccessType(opt.value)}
                    >
                      <i className={`fas ${opt.icon}`}></i>
                      <div className="comm-access-opt-label">{opt.label}</div>
                      <div className="comm-access-opt-desc">{opt.desc}</div>
                    </div>
                  ))}
                </div>
                {newSessionAccessType === 'link_only' && (
                  <div className="comm-info-box comm-info-link">
                    <i className="fas fa-info-circle" style={{ marginTop: '0.1rem', flexShrink: 0 }}></i>
                    Un lien de partage sera généré. Seules les personnes avec ce lien pourront rejoindre.
                  </div>
                )}
                {newSessionAccessType === 'private' && (
                  <div className="comm-info-box comm-info-private">
                    <i className="fas fa-info-circle" style={{ marginTop: '0.1rem', flexShrink: 0 }}></i>
                    Les participants devront attendre votre autorisation en salle d'attente.
                  </div>
                )}
              </div>

              {/* Boutons */}
              <div className="comm-modal-actions">
                <button
                  type="button"
                  className="comm-modal-cancel"
                  onClick={() => { setShowCreateModal(false); setNewSessionTitle(''); setNewSessionDescription(''); }}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="comm-modal-submit"
                  disabled={isCreating || !newSessionTitle.trim()}
                >
                  {isCreating ? (
                    <><i className="fas fa-spinner fa-spin"></i> Création...</>
                  ) : (
                    <><i className="fas fa-check"></i> {userRole === 'host' ? 'Créer la consultation' : 'Créer la conférence'}</>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
};

export default CommunicationRoom;