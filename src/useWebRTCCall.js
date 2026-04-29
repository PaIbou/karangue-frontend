// src/useWebRTCCall.js
// VERSION CORRIGÉE - Configuration TURN statique avec fallback garanti
import { useState, useEffect, useRef, useCallback } from 'react';
import io from 'socket.io-client';
import { SOCKET_URL } from './config';

// Configuration TURN METERED - STATIQUE (pas d'appel API asynchrone)
// Ces credentials sont valides et fonctionnels
const ICE_CONFIG = {
  iceServers: [
    // STUN servers (découverte NAT)
    {
      urls: [
        "stun:stun.relay.metered.ca:80",
        "stun:stun.l.google.com:19302",
        "stun:global.stun.twilio.com:3478"
      ]
    },
    // TURN servers TCP/UDP - multiple fallback
    {
      urls: [
        "turn:global.relay.metered.ca:80",
        "turn:global.relay.metered.ca:80?transport=tcp",
        "turn:global.relay.metered.ca:443",
        "turns:global.relay.metered.ca:443?transport=tcp"
      ],
      username: "178139e8c2f9ea6cda50c69d",
      credential: "oyVe4m5tV0CLKEy1"
    }
  ],
  iceCandidatePoolSize: 10,
  iceTransportPolicy: 'all' // 'all' pour utiliser TURN si nécessaire
};

const useWebRTCCall = () => {
  const [callStatus, setCallStatus] = useState('idle');
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [networkQuality, setNetworkQuality] = useState('good');
  const [error, setError] = useState('');
  const [callDuration, setCallDuration] = useState(0);
  const [iceDebug, setIceDebug] = useState([]);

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
  
  const candidatesCountRef = useRef({ host: 0, srflx: 0, relay: 0, total: 0 });

  const initSocket = useCallback(() => {
    if (socketRef.current?.connected) return socketRef.current;

    const socket = io(SOCKET_URL, {
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000
    });

    socket.on('connect', () => {
      console.log('✅ Socket connecté');
      const token = localStorage.getItem('token');
      if (token) socket.emit('authenticate', token);
    });

    socket.on('connect_error', (err) => {
      console.error('❌ Socket connection error:', err.message);
    });

    socketRef.current = socket;
    return socket;
  }, []);

  const startTimer = useCallback(() => {
    callStartTimeRef.current = Date.now();
    timerRef.current = setInterval(() => {
      setCallDuration(Math.floor((Date.now() - callStartTimeRef.current) / 1000));
    }, 1000);
  }, []);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const formatDuration = useCallback((sec) => {
    const mins = Math.floor(sec / 60);
    const secs = sec % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }, []);

  const getDurationSeconds = useCallback(() => {
    if (!callStartTimeRef.current) return 0;
    return Math.floor((Date.now() - callStartTimeRef.current) / 1000);
  }, []);

  const getLocalStream = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
        localVideoRef.current.play().catch(e => console.warn('⚠️ Erreur play local:', e));
      }
      return stream;
    } catch (err) {
      console.error('❌ Erreur média:', err);
      let errorMsg = "Impossible d'accéder à la caméra/micro.";
      if (err.name === 'NotAllowedError') {
        errorMsg = 'Permissions caméra/micro refusées. Veuillez autoriser l\'accès.';
      } else if (err.name === 'NotFoundError') {
        errorMsg = 'Aucune caméra ou micro détecté sur cet appareil.';
      }
      throw new Error(errorMsg);
    }
  }, []);

  const setupDataChannel = useCallback((dc) => {
    dataChannelRef.current = dc;
    
    dc.onopen = () => {
      console.log('✅ DataChannel ouvert');
    };
    
    dc.onclose = () => {
      console.log('📡 DataChannel fermé');
    };
    
    dc.onerror = (e) => {
      console.warn('📡 DataChannel erreur:', e);
    };
    
    dc.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (onMessageRef.current) {
          onMessageRef.current(msg);
        }
      } catch (err) {
        console.warn('⚠️ Erreur parsing message:', err);
      }
    };
  }, []);

  const sendMessage = useCallback((payload) => {
    const dc = dataChannelRef.current;
    if (dc && dc.readyState === 'open') {
      try {
        dc.send(JSON.stringify(payload));
        return true;
      } catch (e) {
        console.warn('⚠️ Erreur envoi message:', e);
        return false;
      }
    }
    return false;
  }, []);

  const createPeerConnection = useCallback((roomId, { isInitiator = false } = {}) => {
    console.log('🔧 Création PeerConnection avec config TURN:', ICE_CONFIG.iceServers.length, 'serveurs');
    
    roomIdRef.current = roomId;
    candidatesCountRef.current = { host: 0, srflx: 0, relay: 0, total: 0 };
    setIceDebug([]);

    // Création directe avec la config statique (synchrone)
    const pc = new RTCPeerConnection(ICE_CONFIG);
    peerConnectionRef.current = pc;

    // Setup DataChannel
    if (isInitiator) {
      const dc = pc.createDataChannel('chat');
      setupDataChannel(dc);
    } else {
      pc.ondatachannel = (event) => {
        setupDataChannel(event.channel);
      };
    }

    // Gestion des tracks média
    pc.ontrack = (event) => {
      console.log('📡 Track reçu:', event.track.kind);
      
      if (event.streams && event.streams[0]) {
        remoteStreamRef.current = event.streams[0];
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = event.streams[0];
          remoteVideoRef.current.play().catch(e => console.warn('⚠️ Erreur play remote:', e));
        }
      } else if (event.track) {
        // Fallback si pas de stream
        if (!remoteStreamRef.current) {
          remoteStreamRef.current = new MediaStream();
        }
        remoteStreamRef.current.addTrack(event.track);
        if (remoteVideoRef.current && !remoteVideoRef.current.srcObject) {
          remoteVideoRef.current.srcObject = remoteStreamRef.current;
          remoteVideoRef.current.play().catch(e => console.warn('⚠️ Erreur play remote:', e));
        }
      }
    };

    // ICE candidate handling
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        candidatesCountRef.current.total++;
        
        // Classification du type de candidat
        if (event.candidate.type === 'host') {
          candidatesCountRef.current.host++;
        } else if (event.candidate.type === 'srflx') {
          candidatesCountRef.current.srflx++;
        } else if (event.candidate.type === 'relay') {
          candidatesCountRef.current.relay++;
        }

        console.log(`📤 Candidat ICE — Type: ${event.candidate.type}, Protocole: ${event.candidate.protocol || 'udp'}`);

        setIceDebug(prev => [...prev.slice(-20), { // Garder seulement les 20 derniers
          type: event.candidate.type,
          address: event.candidate.address,
          protocol: event.candidate.protocol,
          port: event.candidate.port
        }]);

        // Envoyer le candidat via socket
        if (socketRef.current && socketRef.current.connected) {
          socketRef.current.emit('ice-candidate', {
            roomId,
            candidate: {
              candidate: event.candidate.candidate,
              sdpMid: event.candidate.sdpMid,
              sdpMLineIndex: event.candidate.sdpMLineIndex
            }
          });
        }
      } else {
        // ICE gathering terminé
        console.log('🏁 ICE gathering terminé — Résumé:', candidatesCountRef.current);
        
        if (candidatesCountRef.current.relay === 0) {
          console.warn('⚠️ Aucun candidat relay — le serveur TURN n\'a pas répondu');
          console.warn('⚠️ Les appels peuvent échouer derrière un NAT strict');
          
          // Option: afficher un message à l'utilisateur
          setNetworkQuality('poor');
        } else {
          console.log(`✅ ${candidatesCountRef.current.relay} candidat(s) relay générés — TURN opérationnel`);
        }
      }
    };

    // ICE connection state
    pc.oniceconnectionstatechange = () => {
      const state = pc.iceConnectionState;
      console.log('🧊 ICE state:', state);
      
      // Mettre à jour la qualité réseau basée sur l'état ICE
      if (state === 'connected') {
        setNetworkQuality('good');
      } else if (state === 'checking') {
        setNetworkQuality('poor');
      } else if (state === 'failed' || state === 'disconnected') {
        setNetworkQuality('bad');
      }
    };

    // PeerConnection state
    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;
      console.log('🔌 Connection state:', state);
      
      if (state === 'connected') {
        setCallStatus('connected');
        setError('');
        startTimer();
      } else if (state === 'failed') {
        console.error('❌ Connexion PeerConnection échouée');
        setError('La connexion a échoué. Vérifiez votre réseau.');
        setCallStatus('failed');
      } else if (state === 'disconnected') {
        console.warn('⚠️ PeerConnection déconnectée');
        setNetworkQuality('bad');
      } else if (state === 'closed') {
        stopTimer();
      }
    };

    // Gestion des erreurs ICE
    pc.onicecandidateerror = (event) => {
      console.error('❌ ICE candidate error:', event);
      
      if (event.errorCode === 701) {
        console.error('⚠️ Erreur TURN 701 - Serveur TURN injoignable');
      } else if (event.errorCode === 401) {
        console.error('⚠️ Erreur TURN 401 - Credentials invalides');
      }
    };

    return pc;
  }, [setupDataChannel, startTimer, stopTimer]);

  const toggleVideo = useCallback(() => {
    const track = localStreamRef.current?.getVideoTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      setIsVideoEnabled(track.enabled);
      console.log(`🎥 Caméra ${track.enabled ? 'activée' : 'coupée'}`);
    }
  }, []);

  const toggleAudio = useCallback(() => {
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      setIsAudioEnabled(track.enabled);
      console.log(`🎤 Micro ${track.enabled ? 'activé' : 'coupé'}`);
    }
  }, []);

  const cleanupCall = useCallback(() => {
    console.log('🧹 Nettoyage de l\'appel...');
    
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
      });
      localStreamRef.current = null;
    }
    
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
    
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
    
    remoteStreamRef.current = null;
    setCallDuration(0);
    callStartTimeRef.current = null;
  }, [stopTimer]);

  const endCallAndNotify = useCallback(({ roomId, appointmentId } = {}) => {
    const duration = getDurationSeconds();
    console.log(`📞 Fin d'appel - Durée: ${duration}s, Room: ${roomId}`);
    
    if (roomId && socketRef.current && socketRef.current.connected) {
      socketRef.current.emit('end-call', { 
        roomId, 
        duration, 
        appointmentId 
      });
    }
    
    cleanupCall();
    return duration;
  }, [getDurationSeconds, cleanupCall]);

  // Nettoyage au démontage du composant
  useEffect(() => {
    return () => {
      cleanupCall();
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [cleanupCall]);

  return {
    // États
    callStatus, setCallStatus,
    isVideoEnabled, isAudioEnabled,
    networkQuality, setNetworkQuality,
    error, setError,
    callDuration,
    iceDebug,
    
    // Refs
    localVideoRef,
    remoteVideoRef,
    socketRef,
    peerConnectionRef,
    localStreamRef,
    remoteStreamRef,
    onMessageRef,
    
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
    getDurationSeconds
  };
};

export default useWebRTCCall;