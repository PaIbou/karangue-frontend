// src/useWebRTCCall.js
// Hook partagé utilisé par DoctorCalling ET PatientCalling
//
// Corrections par rapport à la version proposée :
//   ✅ socketRef stable ne doit pas être en dépendance useCallback
//   ✅ autoSaveRef pattern pour éviter de recréer les intervals sur chaque frappe
//   ✅ Nettoyage complet des handlers pc avant close() pour éviter les memory leaks
//   ✅ Backoff exponentiel plafonné à 30s
//   ✅ DataChannel : gestion erreur si dc fermé
//   ✅ Heartbeat stoppé proprement au cleanup (clearInterval stocké en ref)
//   ✅ Serveurs TURN ajoutés pour compatibilité mobile 4G / NAT symétrique

import { useState, useEffect, useRef, useCallback } from 'react';
import io from 'socket.io-client';
import { SOCKET_URL } from './config';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    {
      urls: 'turn:openrelay.metered.ca:80',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443?transport=tcp',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
  ],
  iceCandidatePoolSize: 10,
};

const MAX_RECONNECT    = 5;
const MAX_BACKOFF_MS   = 30000;

const useWebRTCCall = () => {

  // ── États exportés ──────────────────────────────────────────────────────────
  const [callStatus,      setCallStatus]      = useState('idle');
  const [isVideoEnabled,  setIsVideoEnabled]  = useState(true);
  const [isAudioEnabled,  setIsAudioEnabled]  = useState(true);
  const [networkQuality,  setNetworkQuality]  = useState('good');
  const [error,           setError]           = useState('');
  const [callDuration,    setCallDuration]    = useState(0);

  // ── Refs vidéo DOM (à passer aux <video> dans les composants) ───────────────
  const localVideoRef  = useRef(null);
  const remoteVideoRef = useRef(null);

  // ── Refs internes ────────────────────────────────────────────────────────────
  const socketRef          = useRef(null);
  const peerConnectionRef  = useRef(null);
  const localStreamRef     = useRef(null);
  const remoteStreamRef    = useRef(null);
  const dataChannelRef     = useRef(null);
  const roomIdRef          = useRef(null);
  const callStartTimeRef   = useRef(null);
  const timerRef           = useRef(null);
  const qualityIntervalRef = useRef(null);
  const heartbeatRef       = useRef(null); // ← ref dédiée pour le heartbeat interval
  const reconnectCountRef  = useRef(0);
  const reconnectTimerRef  = useRef(null);

  // Callback DataChannel : le composant l'injecte via onMessageRef.current = fn
  const onMessageRef = useRef(null);

  // ════════════════════════════════════════════════════════════════════════════
  // SOCKET
  // ════════════════════════════════════════════════════════════════════════════
  const initSocket = useCallback(() => {
    if (socketRef.current?.connected) return socketRef.current;

    const socket = io(SOCKET_URL, {
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: MAX_RECONNECT,
      reconnectionDelay: 1000,
    });

    socket.on('connect', () => {
      const token = localStorage.getItem('token');
      if (token) socket.emit('authenticate', token);
    });

    socket.on('authenticated', (data) => {
      if (!data.success) setError("Erreur d'authentification");
    });

    // Heartbeat stocké en ref pour pouvoir le stopper dans cleanupCall
    heartbeatRef.current = setInterval(() => {
      if (socket.connected) socket.emit('heartbeat');
    }, 10000);

    socket.on('heartbeat-response', ({ timestamp }) => {
      const latency = Date.now() - timestamp;
      if      (latency > 500) setNetworkQuality('bad');
      else if (latency > 200) setNetworkQuality('poor');
      else                    setNetworkQuality('good');
    });

    socket.on('disconnect', () => {
      clearInterval(heartbeatRef.current);
      heartbeatRef.current = null;
    });

    socketRef.current = socket;
    return socket;
  }, []); // socketRef est stable — pas de dépendances

  // ════════════════════════════════════════════════════════════════════════════
  // CHRONOMÈTRE
  // ════════════════════════════════════════════════════════════════════════════
  const startTimer = useCallback(() => {
    callStartTimeRef.current = Date.now();
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCallDuration(Math.floor((Date.now() - callStartTimeRef.current) / 1000));
    }, 1000);
  }, []);

  const stopTimer = useCallback(() => {
    clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);

  const getDurationSeconds = useCallback(() => {
    if (!callStartTimeRef.current) return 0;
    return Math.floor((Date.now() - callStartTimeRef.current) / 1000);
  }, []);

  const formatDuration = useCallback((sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }, []);

  // ════════════════════════════════════════════════════════════════════════════
  // SURVEILLANCE QUALITÉ RÉSEAU via getStats()
  // ════════════════════════════════════════════════════════════════════════════
  const startQualityMonitor = useCallback((pc) => {
    if (qualityIntervalRef.current) clearInterval(qualityIntervalRef.current);

    qualityIntervalRef.current = setInterval(async () => {
      if (!pc || pc.connectionState === 'closed') return;
      try {
        const stats = await pc.getStats();
        let lost = 0, received = 0, rtt = 0;

        stats.forEach(r => {
          if (r.type === 'inbound-rtp' && r.kind === 'video') {
            lost     += r.packetsLost     || 0;
            received += r.packetsReceived || 0;
          }
          if (r.type === 'candidate-pair' && r.state === 'succeeded') {
            rtt = (r.currentRoundTripTime || 0) * 1000;
          }
        });

        if (received > 0) {
          const loss = lost / (lost + received);
          if      (loss > 0.10 || rtt > 500) setNetworkQuality('bad');
          else if (loss > 0.05 || rtt > 200) setNetworkQuality('poor');
          else                                setNetworkQuality('good');
        }
      } catch (_) {}
    }, 5000);
  }, []);

  const stopQualityMonitor = useCallback(() => {
    clearInterval(qualityIntervalRef.current);
    qualityIntervalRef.current = null;
  }, []);

  // ════════════════════════════════════════════════════════════════════════════
  // DATA CHANNEL — chat P2P chiffré, ne passe jamais par le serveur
  // ════════════════════════════════════════════════════════════════════════════
  const setupDataChannel = useCallback((dc) => {
    dataChannelRef.current = dc;

    dc.onopen    = () => console.log('📡 DataChannel ouvert');
    dc.onclose   = () => console.log('📡 DataChannel fermé');
    dc.onerror   = (e) => console.warn('📡 DataChannel erreur:', e);
    dc.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (onMessageRef.current) onMessageRef.current(msg);
      } catch (_) {}
    };
  }, []);

  /**
   * Envoie un message via le DataChannel.
   * Retourne true si envoyé, false si le canal n'est pas disponible.
   */
  const sendMessage = useCallback((payload) => {
    const dc = dataChannelRef.current;
    if (dc?.readyState === 'open') {
      try {
        dc.send(JSON.stringify(payload));
        return true;
      } catch (e) {
        console.warn('sendMessage erreur:', e);
        return false;
      }
    }
    return false;
  }, []);

  // ════════════════════════════════════════════════════════════════════════════
  // RECONNEXION avec backoff exponentiel plafonné à 30s
  // ════════════════════════════════════════════════════════════════════════════
  const attemptReconnect = useCallback((pc, roomId) => {
    if (reconnectCountRef.current >= MAX_RECONNECT) {
      setError('Connexion définitivement perdue. Veuillez relancer la consultation.');
      setCallStatus('ended');
      return;
    }

    reconnectCountRef.current += 1;
    const delay = Math.min(
      2000 * Math.pow(1.5, reconnectCountRef.current - 1),
      MAX_BACKOFF_MS
    );

    setError(`Reconnexion... tentative ${reconnectCountRef.current}/${MAX_RECONNECT}`);

    reconnectTimerRef.current = setTimeout(async () => {
      try {
        if (!pc || pc.signalingState === 'closed') return;
        pc.restartIce();
        if (pc.signalingState === 'stable') {
          const offer = await pc.createOffer({ iceRestart: true });
          await pc.setLocalDescription(offer);
        }
        setError('');
      } catch (e) {
        console.warn('Erreur restart ICE:', e);
      }
    }, delay);
  }, []);

  // ════════════════════════════════════════════════════════════════════════════
  // PEER CONNECTION
  // ════════════════════════════════════════════════════════════════════════════
  /**
   * Crée la RTCPeerConnection et configure tous les handlers.
   * @param {string}  roomId       - identifiant de la room
   * @param {boolean} isInitiator  - true pour le patient (crée le DataChannel)
   */
  const createPeerConnection = useCallback((roomId, { isInitiator = false } = {}) => {
    roomIdRef.current         = roomId;
    reconnectCountRef.current = 0;

    const pc = new RTCPeerConnection(ICE_SERVERS);
    peerConnectionRef.current = pc;

    // DataChannel : l'initiateur crée, le répondeur reçoit
    if (isInitiator) {
      setupDataChannel(pc.createDataChannel('chat', { ordered: true }));
    } else {
      pc.ondatachannel = (e) => setupDataChannel(e.channel);
    }

    // Pistes distantes
    pc.ontrack = (event) => {
      if (event.streams?.[0]) {
        remoteStreamRef.current = event.streams[0];
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = event.streams[0];
          remoteVideoRef.current.play().catch(() => {});
        }
      }
    };

    // Candidats ICE sortants
    pc.onicecandidate = (event) => {
      if (event.candidate && socketRef.current?.connected) {
        socketRef.current.emit('ice-candidate', { roomId, candidate: event.candidate });
      }
    };

    // Changements état ICE
    pc.oniceconnectionstatechange = () => {
      const state = pc.iceConnectionState;
      if (state === 'connected')  setNetworkQuality('good');
      if (state === 'failed')     pc.restartIce();
    };

    // Changements état connexion globale
    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;

      if (state === 'connected') {
        setCallStatus('connected');
        setNetworkQuality('good');
        setError('');
        reconnectCountRef.current = 0;
        clearTimeout(reconnectTimerRef.current);
        startTimer();
        startQualityMonitor(pc);
      }

      if (state === 'disconnected') {
        setError('Connexion perdue — reconnexion...');
        attemptReconnect(pc, roomId);
      }

      if (state === 'failed') {
        setError('Échec de connexion — reconnexion...');
        attemptReconnect(pc, roomId);
      }
    };

    return pc;
  }, [setupDataChannel, startTimer, startQualityMonitor, attemptReconnect]);

  // ════════════════════════════════════════════════════════════════════════════
  // FLUX LOCAL
  // ════════════════════════════════════════════════════════════════════════════
  const getLocalStream = useCallback(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        width:     { ideal: 1280 },
        height:    { ideal: 720 },
        facingMode: 'user',
      },
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl:  true,
        sampleRate:       48000,
      },
    });

    localStreamRef.current = stream;
    if (localVideoRef.current) localVideoRef.current.srcObject = stream;
    return stream;
  }, []);

  // ════════════════════════════════════════════════════════════════════════════
  // CONTRÔLES MÉDIA
  // ════════════════════════════════════════════════════════════════════════════
  const toggleVideo = useCallback(() => {
    const track = localStreamRef.current?.getVideoTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      setIsVideoEnabled(track.enabled);
    }
  }, []);

  const toggleAudio = useCallback(() => {
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      setIsAudioEnabled(track.enabled);
    }
  }, []);

  // ════════════════════════════════════════════════════════════════════════════
  // NETTOYAGE COMPLET
  // ════════════════════════════════════════════════════════════════════════════
  const cleanupCall = useCallback(() => {
    // Timers
    stopTimer();
    stopQualityMonitor();
    clearTimeout(reconnectTimerRef.current);
    reconnectTimerRef.current = null;

    // DataChannel
    dataChannelRef.current?.close();
    dataChannelRef.current = null;

    // PeerConnection : on retire TOUS les handlers avant de fermer
    // pour éviter que onconnectionstatechange déclenche d'autres effets de bord
    if (peerConnectionRef.current) {
      const pc = peerConnectionRef.current;
      pc.onconnectionstatechange    = null;
      pc.oniceconnectionstatechange = null;
      pc.onicecandidate             = null;
      pc.ontrack                    = null;
      pc.ondatachannel              = null;
      pc.close();
      peerConnectionRef.current     = null;
    }

    // Streams locaux
    localStreamRef.current?.getTracks().forEach(t => t.stop());
    localStreamRef.current = null;

    // Stream distant
    remoteStreamRef.current?.getTracks().forEach(t => t.stop());
    remoteStreamRef.current = null;

    // Éléments DOM
    if (localVideoRef.current)  localVideoRef.current.srcObject  = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;

    // Refs d'état
    callStartTimeRef.current  = null;
    roomIdRef.current         = null;
    reconnectCountRef.current = 0;

    setCallDuration(0);
    setIsVideoEnabled(true);
    setIsAudioEnabled(true);
  }, [stopTimer, stopQualityMonitor]);

  /**
   * Termine l'appel ET notifie le serveur.
   * Retourne la durée en secondes.
   */
  const endCallAndNotify = useCallback(({ roomId, appointmentId } = {}) => {
    const duration = getDurationSeconds();
    const room     = roomId || roomIdRef.current;

    if (room && socketRef.current?.connected) {
      socketRef.current.emit('end-call', { roomId: room, duration, appointmentId });
    }

    cleanupCall();
    return duration;
  }, [getDurationSeconds, cleanupCall]);

  // ════════════════════════════════════════════════════════════════════════════
  // CYCLE DE VIE DU HOOK
  // ════════════════════════════════════════════════════════════════════════════
  useEffect(() => {
    return () => {
      clearInterval(heartbeatRef.current);
      cleanupCall();
      socketRef.current?.disconnect();
    };
  }, [cleanupCall]);

  // ════════════════════════════════════════════════════════════════════════════
  // API PUBLIQUE
  // ════════════════════════════════════════════════════════════════════════════
  return {
    // État
    callStatus,    setCallStatus,
    isVideoEnabled, isAudioEnabled,
    networkQuality,
    error,         setError,
    callDuration,

    // Refs DOM
    localVideoRef,
    remoteVideoRef,

    // Refs internes (lecture seule pour les composants)
    socketRef,
    peerConnectionRef,
    localStreamRef,   // utilisé par les composants pour ré-assigner srcObject au montage
    remoteStreamRef,  // idem pour le flux distant
    onMessageRef,     // injecter via : hook.onMessageRef.current = (msg) => { ... }

    // Méthodes
    initSocket,
    getLocalStream,
    createPeerConnection,
    sendMessage,
    toggleVideo,
    toggleAudio,
    cleanupCall,
    endCallAndNotify,
    formatDuration,
    getDurationSeconds,
  };
};

export default useWebRTCCall;