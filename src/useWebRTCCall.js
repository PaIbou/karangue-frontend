// src/useWebRTCCall.js
// VERSION DEBUG ULTRA-DÉTAILLÉE
import { useState, useEffect, useRef, useCallback } from 'react';
import io from 'socket.io-client';
import { SOCKET_URL } from './config';

// Configuration ICE simplifiée (on vire tout ce qui est superflu)
const ICE_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" }
  ],
  iceCandidatePoolSize: 5
};

const useWebRTCCall = () => {
  // États
  const [callStatus, setCallStatus] = useState('idle');
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [networkQuality, setNetworkQuality] = useState('good');
  const [error, setError] = useState('');
  const [callDuration, setCallDuration] = useState(0);
  const [iceDebug, setIceDebug] = useState([]);

  // Refs
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const socketRef = useRef(null);
  const peerConnectionRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const dataChannelRef = useRef(null);
  const roomIdRef = useRef(null);
  const callStartTimeRef = useRef(null);
  const timerRef = useRef(null);
  const onMessageRef = useRef(null);
  
  // Compteurs
  const candidatesCountRef = useRef({ host: 0, srflx: 0, relay: 0, total: 0 });

  // =====================================================
  // SOCKET.IO
  // =====================================================
  const initSocket = useCallback(() => {
    if (socketRef.current?.connected) {
      console.log('🔌 Socket déjà connecté');
      return socketRef.current;
    }

    console.log('🔌 Initialisation socket...');
    const socket = io(SOCKET_URL, {
      transports: ['websocket'],
      reconnection: true
    });

    socket.on('connect', () => {
      console.log('✅ Socket connecté - ID:', socket.id);
      const token = localStorage.getItem('token');
      if (token) socket.emit('authenticate', token);
    });

    socket.on('connect_error', (err) => {
      console.error('❌ Socket connection error:', err);
    });

    socket.on('authenticated', (data) => {
      console.log('🔐 Socket authentifié:', data);
    });

    socketRef.current = socket;
    return socket;
  }, []);

  // =====================================================
  // CHRONOMÈTRE
  // =====================================================
  const startTimer = useCallback(() => {
    console.log('⏱️ Démarrage chronomètre');
    callStartTimeRef.current = Date.now();
    timerRef.current = setInterval(() => {
      setCallDuration(Math.floor((Date.now() - callStartTimeRef.current) / 1000));
    }, 1000);
  }, []);

  const stopTimer = useCallback(() => {
    console.log('⏱️ Arrêt chronomètre');
    clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);

  const formatDuration = useCallback((sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }, []);

  const getDurationSeconds = useCallback(() => {
    if (!callStartTimeRef.current) return 0;
    return Math.floor((Date.now() - callStartTimeRef.current) / 1000);
  }, []);

  // =====================================================
  // FLUX LOCAL
  // =====================================================
  const getLocalStream = useCallback(async () => {
    console.log('📹 Demande accès caméra/micro...');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
      });

      console.log('✅ Flux local obtenu:', {
        videoTracks: stream.getVideoTracks().length,
        audioTracks: stream.getAudioTracks().length,
        videoEnabled: stream.getVideoTracks()[0]?.enabled,
        audioEnabled: stream.getAudioTracks()[0]?.enabled
      });

      localStreamRef.current = stream;
      
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
        console.log('📹 Flux local attaché à la vidéo');
      }

      return stream;
    } catch (err) {
      console.error('❌ Erreur getUserMedia:', {
        name: err.name,
        message: err.message,
        constraint: err.constraint
      });
      throw err;
    }
  }, []);

  // =====================================================
  // DATA CHANNEL
  // =====================================================
  const setupDataChannel = useCallback((dc) => {
    console.log('📡 Configuration DataChannel:', {
      label: dc.label,
      id: dc.id,
      readyState: dc.readyState
    });

    dataChannelRef.current = dc;

    dc.onopen = () => {
      console.log('✅ DataChannel ouvert');
    };

    dc.onclose = () => {
      console.log('📡 DataChannel fermé');
    };

    dc.onerror = (e) => {
      console.error('❌ DataChannel erreur:', e);
    };

    dc.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        console.log('📨 Message reçu via DataChannel:', msg);
        if (onMessageRef.current) onMessageRef.current(msg);
      } catch (e) {
        console.error('❌ Erreur parsing message:', e);
      }
    };
  }, []);

  const sendMessage = useCallback((payload) => {
    const dc = dataChannelRef.current;
    if (dc?.readyState === 'open') {
      try {
        dc.send(JSON.stringify(payload));
        console.log('📤 Message envoyé via DataChannel:', payload);
        return true;
      } catch (e) {
        console.error('❌ Erreur envoi message:', e);
        return false;
      }
    }
    console.warn('⚠️ DataChannel non disponible');
    return false;
  }, []);

  // =====================================================
  // PEER CONNECTION
  // =====================================================
  const createPeerConnection = useCallback((roomId, { isInitiator = false } = {}) => {
    console.log('🔧 Création PeerConnection:', {
      roomId,
      isInitiator,
      iceServers: ICE_SERVERS
    });

    roomIdRef.current = roomId;
    candidatesCountRef.current = { host: 0, srflx: 0, relay: 0, total: 0 };
    setIceDebug([]);

    const pc = new RTCPeerConnection(ICE_SERVERS);
    peerConnectionRef.current = pc;

    // Configuration DataChannel
    if (isInitiator) {
      console.log('📡 Création DataChannel (initiateur)');
      const dc = pc.createDataChannel('chat', { ordered: true });
      setupDataChannel(dc);
    } else {
      pc.ondatachannel = (event) => {
        console.log('📡 DataChannel reçu (non-initiateur)');
        setupDataChannel(event.channel);
      };
    }

    // Gestion des tracks
    pc.ontrack = (event) => {
      console.log('📹 Track reçu:', {
        kind: event.track.kind,
        id: event.track.id,
        enabled: event.track.enabled,
        muted: event.track.muted,
        readyState: event.track.readyState
      });

      if (event.streams && event.streams[0]) {
        remoteStreamRef.current = event.streams[0];
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = event.streams[0];
          console.log('📹 Flux distant attaché à la vidéo');
        }
      }
    };

    // Gestion des candidats ICE
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        candidatesCountRef.current.total++;
        
        const type = event.candidate.type;
        if (type === 'host') candidatesCountRef.current.host++;
        else if (type === 'srflx') candidatesCountRef.current.srflx++;
        else if (type === 'relay') candidatesCountRef.current.relay++;

        const emoji = type === 'host' ? '🏠' : type === 'srflx' ? '🌐' : '🔄';
        
        console.log(`${emoji} Candidat ICE généré:`, {
          type: event.candidate.type,
          protocol: event.candidate.protocol,
          address: event.candidate.address || 'N/A',
          port: event.candidate.port,
          candidate: event.candidate.candidate.substring(0, 100) + '...'
        });

        setIceDebug(prev => [...prev, {
          time: Date.now(),
          type: event.candidate.type,
          protocol: event.candidate.protocol,
          address: event.candidate.address,
          port: event.candidate.port,
          candidate: event.candidate.candidate
        }]);

        // Envoi au pair via socket
        if (socketRef.current?.connected) {
          const candidateData = {
            candidate: event.candidate.candidate,
            sdpMid: event.candidate.sdpMid,
            sdpMLineIndex: event.candidate.sdpMLineIndex
          };
          
          socketRef.current.emit('ice-candidate', { roomId, candidate: candidateData });
          console.log('📤 Candidat envoyé au pair');
        }
      } else {
        console.log('🏁 ICE gathering terminé - Résumé:', candidatesCountRef.current);
      }
    };

    // État de la connexion ICE
    pc.oniceconnectionstatechange = () => {
      const state = pc.iceConnectionState;
      console.log('🧊 ICE connection state:', state);
      
      if (state === 'connected') {
        console.log('✅ ICE connecté - communication P2P établie');
      } else if (state === 'failed') {
        console.error('❌ ICE failed');
      } else if (state === 'disconnected') {
        console.warn('⚠️ ICE disconnected');
      }
    };

    pc.onicegatheringstatechange = () => {
      console.log('🧊 ICE gathering state:', pc.iceGatheringState);
    };

    pc.onsignalingstatechange = () => {
      console.log('📡 Signaling state:', pc.signalingState);
    };

    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;
      console.log('🔌 Connection state:', state);

      if (state === 'connected') {
        setCallStatus('connected');
        setError('');
        startTimer();
        console.log('✅ Appel connecté avec succès!');
      } else if (state === 'failed') {
        setError('Échec de connexion');
      } else if (state === 'closed') {
        console.log('🔌 Connection fermée');
      }
    };

    return pc;
  }, [setupDataChannel, startTimer]);

  // =====================================================
  // CONTRÔLES MÉDIA
  // =====================================================
  const toggleVideo = useCallback(() => {
    const track = localStreamRef.current?.getVideoTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      setIsVideoEnabled(track.enabled);
      console.log(`📹 Caméra ${track.enabled ? 'activée' : 'désactivée'}`);
    }
  }, []);

  const toggleAudio = useCallback(() => {
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      setIsAudioEnabled(track.enabled);
      console.log(`🎤 Micro ${track.enabled ? 'activé' : 'désactivé'}`);
    }
  }, []);

  // =====================================================
  // NETTOYAGE
  // =====================================================
  const cleanupCall = useCallback(() => {
    console.log('🧹 Nettoyage complet de l\'appel');
    
    stopTimer();

    if (dataChannelRef.current) {
      dataChannelRef.current.close();
      dataChannelRef.current = null;
    }

    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => {
        track.stop();
        console.log(`🛑 Track arrêtée: ${track.kind}`);
      });
      localStreamRef.current = null;
    }

    if (remoteStreamRef.current) {
      remoteStreamRef.current = null;
    }

    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;

    callStartTimeRef.current = null;
    setCallDuration(0);
    setIceDebug([]);
  }, [stopTimer]);

  const endCallAndNotify = useCallback(({ roomId, appointmentId } = {}) => {
    const duration = getDurationSeconds();
    console.log(`📞 Fin d'appel - Durée: ${duration}s`);
    
    if (roomId && socketRef.current?.connected) {
      socketRef.current.emit('end-call', { roomId, duration, appointmentId });
    }
    
    cleanupCall();
    return duration;
  }, [getDurationSeconds, cleanupCall]);

  // Cleanup final
  useEffect(() => {
    return () => {
      console.log('🧹 Nettoyage final du hook');
      cleanupCall();
      socketRef.current?.disconnect();
    };
  }, [cleanupCall]);

  // =====================================================
  // API PUBLIQUE
  // =====================================================
  return {
    callStatus, setCallStatus,
    isVideoEnabled, isAudioEnabled,
    networkQuality,
    error, setError,
    callDuration,
    iceDebug,

    localVideoRef,
    remoteVideoRef,

    socketRef,
    peerConnectionRef,
    localStreamRef,
    remoteStreamRef,
    onMessageRef,

    initSocket,
    getLocalStream,
    createPeerConnection,
    sendMessage,
    toggleVideo,
    toggleAudio,
    cleanupCall,
    endCallAndNotify,
    formatDuration,
    getDurationSeconds
  };
};

export default useWebRTCCall;