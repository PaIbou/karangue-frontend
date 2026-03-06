// src/useWebRTCCall.js
// VERSION FINALE AVEC RÉENVOI DES CANDIDATS HOST
import { useState, useEffect, useRef, useCallback } from 'react';
import io from 'socket.io-client';
import { SOCKET_URL } from './config';

const ICE_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" }
  ],
  iceCandidatePoolSize: 5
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
      reconnection: true
    });

    socket.on('connect', () => {
      console.log('✅ Socket connecté');
      const token = localStorage.getItem('token');
      if (token) socket.emit('authenticate', token);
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
    clearInterval(timerRef.current);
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

  const getLocalStream = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
      });

      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      return stream;
    } catch (err) {
      console.error('Erreur média:', err);
      throw err;
    }
  }, []);

  const setupDataChannel = useCallback((dc) => {
    dataChannelRef.current = dc;

    dc.onopen = () => console.log('✅ DataChannel ouvert');
    dc.onclose = () => console.log('📡 DataChannel fermé');
    dc.onerror = (e) => console.warn('📡 DataChannel erreur:', e);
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
      try {
        dc.send(JSON.stringify(payload));
        return true;
      } catch (e) {
        return false;
      }
    }
    return false;
  }, []);

  const createPeerConnection = useCallback((roomId, { isInitiator = false } = {}) => {
    roomIdRef.current = roomId;
    candidatesCountRef.current = { host: 0, srflx: 0, relay: 0, total: 0 };
    setIceDebug([]);

    const pc = new RTCPeerConnection(ICE_SERVERS);
    peerConnectionRef.current = pc;

    if (isInitiator) {
      setupDataChannel(pc.createDataChannel('chat'));
    } else {
      pc.ondatachannel = (e) => setupDataChannel(e.channel);
    }

    pc.ontrack = (event) => {
      if (event.streams?.[0]) {
        remoteStreamRef.current = event.streams[0];
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = event.streams[0];
        }
      }
    };

    // ENVOI DES CANDIDATS AVEC RÉENVOI POUR LES HOSTS
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        candidatesCountRef.current.total++;
        if (event.candidate.type === 'host') candidatesCountRef.current.host++;
        else if (event.candidate.type === 'srflx') candidatesCountRef.current.srflx++;
        else if (event.candidate.type === 'relay') candidatesCountRef.current.relay++;

        console.log(`📤 ENVOI CANDIDAT - Type: ${event.candidate.type}, Addr: ${event.candidate.address || 'N/A'}`);

        setIceDebug(prev => [...prev, {
          type: event.candidate.type,
          address: event.candidate.address,
          protocol: event.candidate.protocol
        }]);

        if (socketRef.current?.connected) {
          // Envoi normal
          socketRef.current.emit('ice-candidate', {
            roomId,
            candidate: {
              candidate: event.candidate.candidate,
              sdpMid: event.candidate.sdpMid,
              sdpMLineIndex: event.candidate.sdpMLineIndex
            }
          });
          
          // RÉENVOI DES CANDIDATS HOST APRÈS 100ms (pour être sûr)
          if (event.candidate.type === 'host') {
            setTimeout(() => {
              if (socketRef.current?.connected) {
                console.log(`🔄 RÉENVOI candidat host ${event.candidate.address}`);
                socketRef.current.emit('ice-candidate', {
                  roomId,
                  candidate: {
                    candidate: event.candidate.candidate,
                    sdpMid: event.candidate.sdpMid,
                    sdpMLineIndex: event.candidate.sdpMLineIndex
                  }
                });
              }
            }, 100);
          }
        }
      } else {
        console.log('🏁 ICE gathering terminé - Résumé:', candidatesCountRef.current);
      }
    };

    pc.oniceconnectionstatechange = () => {
      console.log('🧊 ICE state:', pc.iceConnectionState);
    };

    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;
      console.log('🔌 Connection state:', state);

      if (state === 'connected') {
        setCallStatus('connected');
        setError('');
        startTimer();
      }
    };

    return pc;
  }, [setupDataChannel, startTimer]);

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

  const cleanupCall = useCallback(() => {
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
      localStreamRef.current.getTracks().forEach(t => t.stop());
      localStreamRef.current = null;
    }

    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;

    setCallDuration(0);
  }, [stopTimer]);

  const endCallAndNotify = useCallback(({ roomId, appointmentId } = {}) => {
    const duration = getDurationSeconds();
    if (roomId && socketRef.current?.connected) {
      socketRef.current.emit('end-call', { roomId, duration, appointmentId });
    }
    cleanupCall();
    return duration;
  }, [getDurationSeconds, cleanupCall]);

  useEffect(() => {
    return () => {
      cleanupCall();
      socketRef.current?.disconnect();
    };
  }, [cleanupCall]);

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