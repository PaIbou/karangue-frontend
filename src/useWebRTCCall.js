// useWebRTCCall.js — VERSION CORRIGÉE v4
//
// ✅ FIX PRINCIPAL (race condition ICE cross-device) :
//    - addRemoteCandidate() : met les candidats en file d'attente si remoteDescription absente
//    - flushIceCandidateQueue() : à appeler juste après setRemoteDescription()
//
// Ces deux fonctions remplacent les anciens buildIceCandidate() + pendingCandidatesRef
// dans PatientCalling et DoctorCalling.

import { useState, useEffect, useRef, useCallback } from 'react';
import io from 'socket.io-client';
import { SOCKET_URL } from './config';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    {
      urls: 'stun:stun.relay.metered.ca:80',
    },
    {
      urls: 'turn:global.relay.metered.ca:80',
      username: '454eadbec03a506f162777a2',
      credential: 'SRSdDyiHkDdvuDr7',
    },
    {
      urls: 'turn:global.relay.metered.ca:80?transport=tcp',
      username: '454eadbec03a506f162777a2',
      credential: 'SRSdDyiHkDdvuDr7',
    },
    {
      urls: 'turn:global.relay.metered.ca:443',
      username: '454eadbec03a506f162777a2',
      credential: 'SRSdDyiHkDdvuDr7',
    },
    {
      urls: 'turns:global.relay.metered.ca:443?transport=tcp',
      username: '454eadbec03a506f162777a2',
      credential: 'SRSdDyiHkDdvuDr7',
    },
  ],
  iceCandidatePoolSize: 10,
  iceTransportPolicy: 'all',
};

const MAX_RECONNECT  = 5;
const MAX_BACKOFF_MS = 30000;

const useWebRTCCall = () => {

  // ── États exportés ───────────────────────────────────────────────────────
  const [callStatus,     setCallStatus]     = useState('idle');
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [networkQuality, setNetworkQuality] = useState('good');
  const [error,          setError]          = useState('');
  const [callDuration,   setCallDuration]   = useState(0);
  const [iceDebug,       setIceDebug]       = useState([]);

  // ── Refs vidéo DOM ───────────────────────────────────────────────────────
  const localVideoRef  = useRef(null);
  const remoteVideoRef = useRef(null);

  // ── Refs internes ────────────────────────────────────────────────────────
  const socketRef          = useRef(null);
  const peerConnectionRef  = useRef(null);
  const localStreamRef     = useRef(null);
  const remoteStreamRef    = useRef(null);
  const dataChannelRef     = useRef(null);
  const roomIdRef          = useRef(null);
  const callStartTimeRef   = useRef(null);
  const timerRef           = useRef(null);
  const qualityIntervalRef = useRef(null);
  const heartbeatRef       = useRef(null);
  const reconnectCountRef  = useRef(0);
  const reconnectTimerRef  = useRef(null);
  const candidatesCountRef = useRef({ host: 0, srflx: 0, relay: 0 });
  const onMessageRef       = useRef(null);

  // ✅ FIX — File d'attente ICE + flag remoteDescription settée
  const iceCandidateQueueRef = useRef([]);
  const remoteDescSetRef     = useRef(false);

  // ════════════════════════════════════════════════════════════════════════
  // SOCKET
  // ════════════════════════════════════════════════════════════════════════
  const initSocket = useCallback(() => {
    if (socketRef.current?.connected) return socketRef.current;

    const socket = io(SOCKET_URL, {
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: MAX_RECONNECT,
      reconnectionDelay: 1000,
    });

    socket.on('connect', () => {
      console.log('🔌 Socket connecté:', socket.id);
      const token = localStorage.getItem('token');
      if (token) socket.emit('authenticate', token);
    });

    socket.on('authenticated', (data) => {
      if (!data.success) setError("Erreur d'authentification socket");
      else console.log('✅ Socket authentifié');
    });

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
      console.log('🔌 Socket déconnecté');
      clearInterval(heartbeatRef.current);
      heartbeatRef.current = null;
    });

    socketRef.current = socket;
    return socket;
  }, []);

  // ════════════════════════════════════════════════════════════════════════
  // CHRONOMÈTRE
  // ════════════════════════════════════════════════════════════════════════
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

  // ════════════════════════════════════════════════════════════════════════
  // SURVEILLANCE QUALITÉ RÉSEAU
  // ════════════════════════════════════════════════════════════════════════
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

  // ════════════════════════════════════════════════════════════════════════
  // DATA CHANNEL
  // ════════════════════════════════════════════════════════════════════════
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

  const sendMessage = useCallback((payload) => {
    const dc = dataChannelRef.current;
    if (dc?.readyState === 'open') {
      try { dc.send(JSON.stringify(payload)); return true; }
      catch (e) { console.warn('sendMessage erreur:', e); return false; }
    }
    return false;
  }, []);

  // ════════════════════════════════════════════════════════════════════════
  // ✅ FIX — addRemoteCandidate
  // Appelé depuis PatientCalling et DoctorCalling à la place de pc.addIceCandidate()
  // Si remoteDescription n'est pas encore settée → met en file d'attente
  // ════════════════════════════════════════════════════════════════════════
  const addRemoteCandidate = useCallback(async (candidateObj) => {
    if (!candidateObj?.candidate) {
      console.warn('⚠️ Candidat ICE ignoré : chaîne SDP manquante');
      return;
    }

    const iceCandidate = new RTCIceCandidate({
      candidate:        candidateObj.candidate,
      sdpMid:           candidateObj.sdpMid,
      sdpMLineIndex:    candidateObj.sdpMLineIndex,
      usernameFragment: candidateObj.usernameFragment ?? null,
    });

    const pc = peerConnectionRef.current;

    // Pas de PC ou remoteDescription pas encore settée → file d'attente
    if (!pc || !remoteDescSetRef.current || !pc.remoteDescription) {
      const t = candidateObj.type || '?';
      console.log(`⏳ ICE ${t} mis en file d'attente (remoteDescription absente)`);
      iceCandidateQueueRef.current.push(iceCandidate);
      return;
    }

    try {
      await pc.addIceCandidate(iceCandidate);
      const t     = candidateObj.type || '?';
      const emoji = t === 'relay' ? '🔄' : t === 'srflx' ? '🌐' : '🏠';
      console.log(`${emoji} Candidat distant ajouté: ${t}`);
    } catch (e) {
      console.warn('❌ addIceCandidate:', e.message);
    }
  }, []);

  // ════════════════════════════════════════════════════════════════════════
  // ✅ FIX — flushIceCandidateQueue
  // À appeler immédiatement après chaque setRemoteDescription()
  // ════════════════════════════════════════════════════════════════════════
  const flushIceCandidateQueue = useCallback(async () => {
    remoteDescSetRef.current = true;
    const queue = iceCandidateQueueRef.current.splice(0); // vide le tableau

    if (queue.length > 0) {
      console.log(`📨 Flush file ICE : ${queue.length} candidat(s) en attente`);
    }

    const pc = peerConnectionRef.current;
    if (!pc) return;

    for (const iceCandidate of queue) {
      try {
        await pc.addIceCandidate(iceCandidate);
        console.log('✅ Candidat en attente appliqué');
      } catch (e) {
        console.warn('❌ Candidat en attente échoué:', e.message);
      }
    }
  }, []);

  // ════════════════════════════════════════════════════════════════════════
  // RECONNEXION ICE
  // ════════════════════════════════════════════════════════════════════════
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

  // ════════════════════════════════════════════════════════════════════════
  // PEER CONNECTION
  // ════════════════════════════════════════════════════════════════════════
  const createPeerConnection = useCallback((roomId, { isInitiator = false } = {}) => {
    roomIdRef.current          = roomId;
    reconnectCountRef.current  = 0;
    candidatesCountRef.current = { host: 0, srflx: 0, relay: 0 };
    // ✅ Réinitialiser la file ICE à chaque nouvel appel
    iceCandidateQueueRef.current = [];
    remoteDescSetRef.current     = false;
    setIceDebug([]);

    console.log(`🧊 Création PeerConnection — roomId: ${roomId}, initiateur: ${isInitiator}`);
    const pc = new RTCPeerConnection(ICE_SERVERS);
    peerConnectionRef.current = pc;

    if (isInitiator) {
      setupDataChannel(pc.createDataChannel('chat', { ordered: true }));
    } else {
      pc.ondatachannel = (e) => setupDataChannel(e.channel);
    }

    pc.ontrack = (event) => {
      console.log('📹 Track reçu:', event.track.kind);
      if (event.streams?.[0]) {
        remoteStreamRef.current = event.streams[0];
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = event.streams[0];
          remoteVideoRef.current.play().catch(() => {});
        }
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        const t = event.candidate.type || '?';
        if (t === 'host')       candidatesCountRef.current.host++;
        else if (t === 'srflx') candidatesCountRef.current.srflx++;
        else if (t === 'relay') candidatesCountRef.current.relay++;

        const emoji = t === 'relay' ? '🔄' : t === 'srflx' ? '🌐' : '🏠';
        console.log(`${emoji} Candidat local ${t} (${event.candidate.protocol}): ${event.candidate.address || 'N/A'}`);

        setIceDebug(prev => [...prev, {
          time:     new Date().toISOString(),
          type:     t,
          protocol: event.candidate.protocol,
          address:  event.candidate.address,
        }]);

        if (socketRef.current?.connected) {
          socketRef.current.emit('ice-candidate', {
            roomId,
            candidate: {
              candidate:        event.candidate.candidate,
              sdpMid:           event.candidate.sdpMid,
              sdpMLineIndex:    event.candidate.sdpMLineIndex,
              usernameFragment: event.candidate.usernameFragment,
              type:             event.candidate.type,
              protocol:         event.candidate.protocol,
              address:          event.candidate.address,
              port:             event.candidate.port,
            },
          });
        }
      } else {
        const c = candidatesCountRef.current;
        console.log(`📊 ICE gathering terminé — host:${c.host} srflx:${c.srflx} relay:${c.relay}`);
        if (c.relay === 0) {
          console.warn('⚠️ AUCUN candidat relay ! Vérifiez vos credentials TURN.');
        }
      }
    };

    pc.oniceconnectionstatechange = () => {
      const state = pc.iceConnectionState;
      console.log('🧊 ICE connection state:', state);
      if (state === 'connected') setNetworkQuality('good');
      if (state === 'failed') {
        console.warn('❌ ICE failed — restart ICE');
        pc.restartIce();
      }
    };

    pc.onicegatheringstatechange = () => {
      console.log('🧊 ICE gathering state:', pc.iceGatheringState);
    };

    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;
      console.log('📡 Connection state:', state);

      if (state === 'connected') {
        setCallStatus('connected');
        setNetworkQuality('good');
        setError('');
        reconnectCountRef.current = 0;
        clearTimeout(reconnectTimerRef.current);
        startTimer();
        startQualityMonitor(pc);
        console.log('✅ Appel connecté avec succès');
      }
      if (state === 'disconnected') {
        setError('Connexion perdue — reconnexion...');
        attemptReconnect(pc, roomId);
      }
      if (state === 'failed') {
        setError('Échec de connexion — reconnexion...');
        attemptReconnect(pc, roomId);
      }
      if (state === 'closed') {
        console.log('📡 PeerConnection fermée');
      }
    };

    return pc;
  }, [setupDataChannel, startTimer, startQualityMonitor, attemptReconnect]);

  // ════════════════════════════════════════════════════════════════════════
  // FLUX LOCAL
  // ════════════════════════════════════════════════════════════════════════
  const getLocalStream = useCallback(async () => {
    console.log('📹 Demande accès caméra/micro...');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width:      { ideal: 1280 },
          height:     { ideal: 720 },
          facingMode: 'user',
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl:  true,
          sampleRate:       48000,
        },
      });
      console.log('✅ Flux local obtenu');
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      return stream;
    } catch (err) {
      console.error('❌ Erreur accès médias:', err);
      throw err;
    }
  }, []);

  // ════════════════════════════════════════════════════════════════════════
  // CONTRÔLES MÉDIA
  // ════════════════════════════════════════════════════════════════════════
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

  // ════════════════════════════════════════════════════════════════════════
  // NETTOYAGE
  // ════════════════════════════════════════════════════════════════════════
  const cleanupCall = useCallback(() => {
    console.log('🧹 Nettoyage appel...');
    stopTimer();
    stopQualityMonitor();
    clearTimeout(reconnectTimerRef.current);
    reconnectTimerRef.current = null;

    dataChannelRef.current?.close();
    dataChannelRef.current = null;

    if (peerConnectionRef.current) {
      const pc = peerConnectionRef.current;
      pc.onconnectionstatechange    = null;
      pc.oniceconnectionstatechange = null;
      pc.onicecandidate             = null;
      pc.ontrack                    = null;
      pc.ondatachannel              = null;
      pc.onicegatheringstatechange  = null;
      pc.close();
      peerConnectionRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(t => t.stop());
      localStreamRef.current = null;
    }

    if (remoteStreamRef.current) {
      remoteStreamRef.current.getTracks().forEach(t => t.stop());
      remoteStreamRef.current = null;
    }

    if (localVideoRef.current)  localVideoRef.current.srcObject  = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;

    callStartTimeRef.current  = null;
    roomIdRef.current         = null;
    reconnectCountRef.current = 0;
    // ✅ Réinitialiser la file ICE au cleanup
    iceCandidateQueueRef.current = [];
    remoteDescSetRef.current     = false;
    setIceDebug([]);
    setCallDuration(0);
    setIsVideoEnabled(true);
    setIsAudioEnabled(true);
  }, [stopTimer, stopQualityMonitor]);

  const endCallAndNotify = useCallback(({ roomId, appointmentId } = {}) => {
    const duration = getDurationSeconds();
    const room     = roomId || roomIdRef.current;
    console.log(`📞 Fin d'appel — durée: ${duration}s, room: ${room}`);
    if (room && socketRef.current?.connected) {
      socketRef.current.emit('end-call', { roomId: room, duration, appointmentId });
    }
    cleanupCall();
    return duration;
  }, [getDurationSeconds, cleanupCall]);

  // ════════════════════════════════════════════════════════════════════════
  // CYCLE DE VIE
  // ════════════════════════════════════════════════════════════════════════
  useEffect(() => {
    return () => {
      console.log('🧹 Démontage du hook useWebRTCCall');
      clearInterval(heartbeatRef.current);
      cleanupCall();
      socketRef.current?.disconnect();
    };
  }, [cleanupCall]);

  // ════════════════════════════════════════════════════════════════════════
  // API PUBLIQUE
  // ════════════════════════════════════════════════════════════════════════
  return {
    // États
    callStatus,    setCallStatus,
    isVideoEnabled, isAudioEnabled,
    networkQuality,
    error,         setError,
    callDuration,
    iceDebug,

    // Refs DOM
    localVideoRef,
    remoteVideoRef,

    // Refs internes (accès direct si nécessaire)
    socketRef,
    peerConnectionRef,
    localStreamRef,
    remoteStreamRef,
    onMessageRef,

    // Fonctions
    initSocket,
    getLocalStream,
    createPeerConnection,
    addRemoteCandidate,      // ✅ NOUVEAU — remplace buildIceCandidate + addIceCandidate direct
    flushIceCandidateQueue,  // ✅ NOUVEAU — à appeler après chaque setRemoteDescription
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