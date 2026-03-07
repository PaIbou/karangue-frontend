// PatientCalling.js - VERSION PROFESSIONNELLE (style Zoom)
// Design inspiré des apps de téléconsultation
import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { API_BASE_URL } from './config';
import useWebRTCCall from './useWebRTCCall';

const api = axios.create({ baseURL: `${API_BASE_URL}` });
api.interceptors.request.use(cfg => {
  const token = localStorage.getItem('token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

const CALL_TIMEOUT_SEC = 60;

const PatientCalling = ({ setActiveTab = null }) => {
  const hook = useWebRTCCall();
  const {
    callStatus, setCallStatus,
    isVideoEnabled, isAudioEnabled,
    error, setError,
    callDuration,
    localVideoRef, remoteVideoRef,
    socketRef, peerConnectionRef,
    localStreamRef, remoteStreamRef,
    onMessageRef,
    initSocket, getLocalStream,
    createPeerConnection, sendMessage,
    toggleVideo, toggleAudio,
    cleanupCall, endCallAndNotify, formatDuration,
    iceDebug
  } = hook;

  const [appointments,  setAppointments]  = useState([]);
  const [isLoading,     setIsLoading]     = useState(true);
  const [currentCall,   setCurrentCall]   = useState(null);
  const [callSummary,   setCallSummary]   = useState(null);
  const [waitStep,      setWaitStep]      = useState(0);
  const [timeoutPct,    setTimeoutPct]    = useState(100);
  const [chatOpen,      setChatOpen]      = useState(false);
  const [chatMessages,  setChatMessages]  = useState([]);
  const [chatInput,     setChatInput]     = useState('');
  const [unread,        setUnread]        = useState(0);
  const chatEndRef      = useRef(null);
  const timeoutRef      = useRef(null);
  const progressRef     = useRef(null);
  const candidateCountRef = useRef(0);
  
  // 📱 Détection mobile pour adapter la résolution
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // ─── CORRECTION VIDÉO : ne pas modifier ───────────────────────────────────
  useEffect(() => {
    if (callStatus === 'connected') {
      if (localStreamRef.current && localVideoRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
        localVideoRef.current.play().catch(e => console.warn('⚠️ Erreur play local:', e));
      }
      if (remoteStreamRef.current && remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteStreamRef.current;
        remoteVideoRef.current.play().catch(e => console.warn('⚠️ Erreur play distant:', e));
      }
      setTimeout(() => {
        if (localStreamRef.current && localVideoRef.current && !localVideoRef.current.srcObject) {
          localVideoRef.current.srcObject = localStreamRef.current;
          localVideoRef.current.play().catch(() => {});
        }
        if (remoteStreamRef.current && remoteVideoRef.current && !remoteVideoRef.current.srcObject) {
          remoteVideoRef.current.srcObject = remoteStreamRef.current;
          remoteVideoRef.current.play().catch(() => {});
        }
      }, 1000);
    }
  }, [callStatus, localStreamRef.current, remoteStreamRef.current]);

  // ─── SOCKET LISTENERS : ne pas modifier ───────────────────────────────────
  useEffect(() => {
    const socket = initSocket();

    socket.on('call-accepted', async (data) => {
      clearTimers();
      setWaitStep(2);
      try {
        const pc = peerConnectionRef.current;
        if (!pc) return;
        await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
      } catch (err) {
        setError('Erreur de connexion');
        cleanupCall();
        setCallStatus('idle');
        setCurrentCall(null);
      }
    });

    socket.on('call-rejected', (data) => {
      clearTimers();
      setError(data.message || 'Appel refusé');
      cleanupCall();
      setCallStatus('idle');
      setCurrentCall(null);
    });

    socket.on('call-seen', () => { setWaitStep(1); });

    socket.on('ice-candidate', async ({ candidate }) => {
      if (!candidate?.candidate) return;
      const pc = peerConnectionRef.current;
      if (!pc) return;
      try {
        await pc.addIceCandidate({
          candidate:     candidate.candidate,
          sdpMid:        candidate.sdpMid,
          sdpMLineIndex: candidate.sdpMLineIndex,
        });
      } catch (e) {
        console.warn('⚠️ Erreur ajout:', e.message);
      }
    });

    socket.on('call-ended', () => _finishCall('doctor'));
    socket.on('call-error', ({ message }) => setError(message));

    return () => {
      socket.off('call-accepted');
      socket.off('call-rejected');
      socket.off('call-seen');
      socket.off('ice-candidate');
      socket.off('call-ended');
      socket.off('call-error');
    };
  }, [initSocket]);

  useEffect(() => {
    onMessageRef.current = (msg) => {
      if (msg.type === 'chat') {
        setChatMessages(prev => [...prev, msg]);
        if (!chatOpen) setUnread(n => n + 1);
      }
    };
  }, [chatOpen]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const fetchAppointments = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/appointments/patient-appointments');
      const now = new Date();
      const upcoming = res.data.filter(apt => {
        const aptDate = new Date(apt.date);
        return aptDate > new Date(now.getTime() - 30 * 60 * 1000);
      });
      setAppointments(upcoming);
    } catch (err) {
      setError('Impossible de charger les rendez-vous');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { fetchAppointments(); }, [fetchAppointments]);

  const clearTimers = useCallback(() => {
    clearTimeout(timeoutRef.current);
    clearInterval(progressRef.current);
    timeoutRef.current  = null;
    progressRef.current = null;
    setTimeoutPct(100);
  }, []);

  const startTimers = useCallback(() => {
    let elapsed = 0;
    setTimeoutPct(100);
    progressRef.current = setInterval(() => {
      elapsed += 0.5;
      setTimeoutPct(Math.max(0, 100 - (elapsed / CALL_TIMEOUT_SEC) * 100));
    }, 500);
    timeoutRef.current = setTimeout(() => {
      clearTimers();
      setError("Le médecin n'a pas répondu");
      cleanupCall();
      setCallStatus('idle');
      setCurrentCall(null);
    }, CALL_TIMEOUT_SEC * 1000);
  }, [clearTimers, cleanupCall]);

  // ─── ⚠️ startCall : NE JAMAIS MODIFIER CET ORDRE ──────────────────────────
  const startCall = useCallback(async (doctor, appointment) => {
    setError('');
    setCallStatus('calling');
    setWaitStep(0);
    setCurrentCall({ doctor, appointment, roomId: `room_${appointment._id}` });
    candidateCountRef.current = 0;

    try {
      // 📹 Résolution adaptative (comme Zoom)
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: isMobile ? 640 : 1280 },
          height: { ideal: isMobile ? 360 : 720 },
          frameRate: { ideal: 30, max: 30 }
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      const pc = createPeerConnection(`room_${appointment._id}`, { isInitiator: true });
      if (!pc) throw new Error('Échec création PeerConnection');

      stream.getTracks().forEach(track => pc.addTrack(track, stream));

      // ⚠️ 1 — réécrit onicecandidate APRÈS createPeerConnection
      pc.onicecandidate = (event) => {
        if (event.candidate) candidateCountRef.current++;
      };

      const offer = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
      });
      await pc.setLocalDescription(offer);

      // ⚠️ 2 — délai obligatoire : laisse ICE gatherer collecter les candidats srflx
      await new Promise(resolve => setTimeout(resolve, 2000));

      socketRef.current.emit('call-user', {
        doctorId:      doctor._id,
        appointmentId: appointment._id,
        // ⚠️ 3 — pc.localDescription (pas offer) : contient les candidats ICE finaux
        offer: pc.localDescription,
      });

      startTimers();

    } catch (err) {
      setError(err.message || "Impossible de démarrer l'appel");
      clearTimers();
      cleanupCall();
      setCallStatus('idle');
      setCurrentCall(null);
    }
  }, [createPeerConnection, socketRef, startTimers, clearTimers, cleanupCall, isMobile]);

  const _finishCall = useCallback((initiator = 'patient') => {
    clearTimers();
    const duration = endCallAndNotify({
      roomId:        currentCall?.roomId,
      appointmentId: currentCall?.appointment?._id,
    });
    setCallSummary({ duration, doctor: currentCall?.doctor });
    setCallStatus('ended');
    setCurrentCall(null);
    setChatOpen(false);
    setUnread(0);
  }, [currentCall, clearTimers, endCallAndNotify]);

  const cancelCall = useCallback(() => {
    clearTimers();
    if (currentCall?.roomId) socketRef.current?.emit('end-call', { roomId: currentCall.roomId });
    cleanupCall();
    setCallStatus('idle');
    setCurrentCall(null);
  }, [currentCall, clearTimers, cleanupCall, socketRef]);

  const sendChat = useCallback(() => {
    if (!chatInput.trim()) return;
    const msg = { type:'chat', text:chatInput.trim(), sender:'patient', senderLabel:'Patient', ts:Date.now() };
    if (sendMessage(msg)) { setChatMessages(prev => [...prev, msg]); setChatInput(''); }
  }, [chatInput, sendMessage]);

  const reset = useCallback(() => {
    setCallSummary(null);
    setCallStatus('idle');
    setChatMessages([]);
  }, []);

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER — section modifiable
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <>
      <style>{`
        .pc-root { 
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
          min-height: 500px;
          background: #f8fafc;
        }

        /* Erreur */
        .pc-error { 
          background: #FEF2F2;
          border-left: 4px solid #EF4444;
          color: #DC2626;
          padding: 0.875rem 1rem;
          border-radius: 10px;
          margin-bottom: 1.25rem;
          font-size: 0.875rem;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        /* En-tête idle */
        .pc-header { 
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1.5rem;
        }
        .pc-header h4 { 
          margin: 0;
          font-size: 1.1rem;
          font-weight: 600;
          color: #0f172a;
        }
        .pc-btn-refresh { 
          background: white;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          padding: 0.4rem 0.8rem;
          font-size: 0.78rem;
          color: #475569;
          cursor: pointer;
          transition: all 0.2s;
          box-shadow: 0 1px 2px rgba(0,0,0,0.05);
        }
        .pc-btn-refresh:hover { 
          background: #f8fafc;
          border-color: #94a3b8;
        }

        /* Grille RDV */
        .pc-grid { 
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
          gap: 1.25rem;
        }

        /* Carte RDV */
        .pc-card { 
          background: white;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 1.25rem;
          box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);
          transition: all 0.3s;
        }
        .pc-card.soon { 
          border-color: #10B981;
          background: linear-gradient(160deg, #f0fdf4 0%, white 60%);
          box-shadow: 0 4px 12px rgba(16,185,129,0.15);
        }
        .pc-card:not(.soon) { 
          opacity: 0.7;
        }
        .pc-doc-row { 
          display: flex;
          align-items: center;
          gap: 0.875rem;
          margin-bottom: 0.875rem;
        }
        .pc-avatar { 
          width: 52px;
          height: 52px;
          border-radius: 50%;
          flex-shrink: 0;
          background: linear-gradient(135deg, #3B82F6, #1D4ED8);
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
          font-size: 1.2rem;
        }
        .pc-doc-name { 
          margin: 0;
          font-weight: 600;
          font-size: 0.95rem;
          color: #0f172a;
        }
        .pc-doc-spec { 
          margin: 0.15rem 0 0;
          font-size: 0.78rem;
          color: #64748b;
        }
        .pc-apt-date { 
          display: flex;
          align-items: center;
          gap: 0.45rem;
          font-size: 0.78rem;
          color: #64748b;
          margin-bottom: 0.875rem;
        }
        .pc-badge-soon { 
          display: flex;
          align-items: center;
          gap: 0.4rem;
          background: #ECFDF5;
          color: #065F46;
          border-radius: 8px;
          padding: 0.4rem 0.7rem;
          font-size: 0.78rem;
          font-weight: 600;
          margin-bottom: 0.875rem;
        }
        .pc-btn-call { 
          width: 100%;
          padding: 0.75rem;
          border-radius: 10px;
          border: none;
          font-weight: 600;
          font-size: 0.875rem;
          cursor: pointer;
          transition: all 0.2s;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
        }
        .pc-btn-call.active { 
          background: linear-gradient(135deg, #10B981, #059669);
          color: white;
        }
        .pc-btn-call.active:hover { 
          transform: translateY(-2px);
          box-shadow: 0 6px 16px rgba(16,185,129,0.35);
        }
        .pc-btn-call:disabled { 
          background: #f1f5f9;
          color: #94a3b8;
          cursor: not-allowed;
        }

        /* Vide / loading */
        .pc-empty { 
          text-align: center;
          padding: 3.5rem 1rem;
          color: #94a3b8;
        }
        .pc-empty-icon { 
          font-size: 3rem;
          margin-bottom: 0.75rem;
        }
        .pc-spinner { 
          width: 28px;
          height: 28px;
          border: 3px solid rgba(0,0,0,0.1);
          border-top-color: #3B82F6;
          border-radius: 50%;
          animation: pcSpin 1s linear infinite;
          margin: 0 auto 0.75rem;
        }
        @keyframes pcSpin { to { transform: rotate(360deg); } }

        /* Salle d'attente */
        .pc-wait-wrap { 
          background: linear-gradient(135deg, #0F172A, #1E3A5F);
          border-radius: 16px;
          min-height: 480px;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 2rem;
        }
        .pc-wait-inner { 
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 1.5rem;
          text-align: center;
        }
        .pc-wait-avatar { 
          width: 96px;
          height: 96px;
          border-radius: 50%;
          flex-shrink: 0;
          background: linear-gradient(135deg, #3B82F6, #1D4ED8);
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
          font-size: 2.2rem;
          animation: pcPulse 2s ease-out infinite;
        }
        @keyframes pcPulse {
          0%   { box-shadow: 0 0 0 0 rgba(59,130,246,0.5); }
          70%  { box-shadow: 0 0 0 22px rgba(59,130,246,0); }
          100% { box-shadow: 0 0 0 0 rgba(59,130,246,0); }
        }
        .pc-wait-name { 
          color: white;
          font-weight: 600;
          font-size: 1.1rem;
          margin: 0;
        }
        .pc-wait-spec { 
          color: rgba(255,255,255,0.55);
          font-size: 0.8rem;
          margin: 0.2rem 0 0;
        }
        .pc-steps { 
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
          width: 100%;
          max-width: 270px;
        }
        .pc-step { 
          display: flex;
          align-items: center;
          gap: 0.65rem;
          padding: 0.5rem 0.75rem;
          border-radius: 8px;
          font-size: 0.8rem;
          font-weight: 500;
        }
        .pc-step.done    { 
          background: rgba(16,185,129,0.2);
          color: #6EE7B7;
        }
        .pc-step.current { 
          background: rgba(59,130,246,0.2);
          color: #93C5FD;
          animation: pcBlink 1.5s ease infinite;
        }
        .pc-step.pending { 
          background: rgba(255,255,255,0.06);
          color: rgba(255,255,255,0.3);
        }
        @keyframes pcBlink { 
          0%,100% { opacity: 1; }
          50%     { opacity: 0.5; }
        }
        .pc-timeout-row { 
          display: flex;
          justify-content: space-between;
          width: 100%;
          max-width: 270px;
          font-size: 0.7rem;
          color: rgba(255,255,255,0.4);
          margin-bottom: 0.3rem;
        }
        .pc-timeout-bar { 
          width: 100%;
          max-width: 270px;
          height: 4px;
          background: rgba(255,255,255,0.12);
          border-radius: 2px;
          overflow: hidden;
        }
        .pc-timeout-fill { 
          height: 100%;
          background: linear-gradient(90deg, #10B981, #3B82F6);
          border-radius: 2px;
          transition: width 0.5s linear;
        }
        .pc-btn-cancel { 
          padding: 0.6rem 1.75rem;
          border-radius: 50px;
          border: none;
          background: rgba(239,68,68,0.2);
          color: #FCA5A5;
          cursor: pointer;
          font-size: 0.82rem;
          font-weight: 600;
          transition: all 0.2s;
        }
        .pc-btn-cancel:hover { 
          background: rgba(239,68,68,0.35);
        }

        /* ===== ZOOM-LIKE VIDEO LAYOUT ===== */
        .pc-video-wrap { 
          position: relative;
          background: #0a0a0f;
          border-radius: 16px;
          overflow: hidden;
          width: 100%;
          max-width: 1280px;
          margin: 1rem auto 0;
          aspect-ratio: 16 / 9;  /* Ratio professionnel 16:9 comme Zoom */
          box-shadow: 0 20px 40px rgba(0,0,0,0.3);
        }

        /* Vidéo distante (plein écran, object-fit: cover) */
        .pc-video-remote { 
          width: 100%;
          height: 100%;
          object-fit: cover;  /* Remplit l'espace sans déformation */
          background: #111827;
          display: block;
        }

        /* Miniature locale (comme Zoom) */
        .pc-video-local { 
          position: absolute;
          bottom: 100px;
          right: 20px;
          z-index: 10;
          width: 180px;
          height: 101px;  /* 16:9 ratio */
          border-radius: 8px;
          object-fit: cover;
          border: 2px solid rgba(255,255,255,0.8);
          box-shadow: 0 4px 16px rgba(0,0,0,0.4);
          background: #1F2937;
          transform: scaleX(-1);
          display: block;
          transition: all 0.2s;
        }
        .pc-video-local:hover {
          transform: scaleX(-1) scale(1.02);
          border-color: #3B82F6;
        }

        /* Adaptation mobile */
        @media (max-width: 768px) {
          .pc-video-local { 
            width: 120px;
            height: 68px;  /* 16:9 ratio */
            bottom: 80px;
            right: 12px;
          }
        }

        /* Badge statut */
        .pc-status-bar { 
          position: absolute;
          top: 16px;
          left: 16px;
          z-index: 20;
          display: flex;
          align-items: center;
          gap: 0.45rem;
          background: rgba(0,0,0,0.7);
          color: white;
          padding: 0.5rem 0.9rem;
          border-radius: 50px;
          font-size: 0.8rem;
          font-weight: 500;
          backdrop-filter: blur(10px);
          border: 1px solid rgba(255,255,255,0.2);
        }
        .pc-status-dot { 
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #10B981;
          flex-shrink: 0;
        }
        .pc-timer-val { 
          background: rgba(255,255,255,0.15);
          padding: 0.1rem 0.5rem;
          border-radius: 20px;
          font-variant-numeric: tabular-nums;
        }

        /* Contrôles (style Zoom) */
        .pc-controls { 
          position: absolute;
          bottom: 20px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 20;
          display: flex;
          gap: 0.75rem;
          background: rgba(30,30,40,0.9);
          padding: 0.75rem 1.25rem;
          border-radius: 50px;
          backdrop-filter: blur(12px);
          align-items: center;
          border: 1px solid rgba(255,255,255,0.15);
          box-shadow: 0 4px 16px rgba(0,0,0,0.3);
        }
        .pc-ctrl { 
          width: 48px;
          height: 48px;
          border-radius: 50%;
          border: none;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.1rem;
          transition: all 0.2s;
          background: rgba(255,255,255,0.1);
          color: white;
        }
        .pc-ctrl:hover { 
          transform: scale(1.1);
          background: rgba(255,255,255,0.2);
        }
        .pc-ctrl.off { 
          background: #6B7280;
          color: white;
        }
        .pc-ctrl.chat-on { 
          background: #3B82F6;
          color: white;
        }
        .pc-ctrl.end { 
          background: #EF4444;
          color: white;
          width: 56px;
          height: 56px;
          font-size: 1.2rem;
        }
        .pc-ctrl-wrap { 
          position: relative;
        }
        .pc-unread { 
          position: absolute;
          top: -4px;
          right: -4px;
          background: #EF4444;
          color: white;
          border-radius: 50%;
          width: 17px;
          height: 17px;
          font-size: 0.62rem;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 700;
        }

        /* Panel chat (comme DoctorCalling) */
        .pc-chat-panel { 
          position: absolute;
          right: 0;
          top: 0;
          bottom: 0;
          width: 280px;
          z-index: 15;
          background: rgba(20,25,35,0.98);
          backdrop-filter: blur(16px);
          border-left: 1px solid rgba(255,255,255,0.1);
          display: flex;
          flex-direction: column;
          box-shadow: -4px 0 20px rgba(0,0,0,0.3);
          animation: slideIn 0.2s ease-out;
        }
        @keyframes slideIn {
          from { transform: translateX(100%); }
          to   { transform: translateX(0); }
        }

        @media (max-width: 768px) {
          .pc-chat-panel {
            top: auto;
            left: 0;
            right: 0;
            bottom: 0;
            width: 100%;
            height: 45%;
            border-left: none;
            border-top: 1px solid rgba(255,255,255,0.2);
            border-radius: 16px 16px 0 0;
          }
        }

        .pc-chat-hdr { 
          padding: 0.85rem 1rem;
          flex-shrink: 0;
          border-bottom: 1px solid rgba(255,255,255,0.1);
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .pc-chat-hdr-title { 
          color: white;
          font-weight: 600;
          font-size: 0.82rem;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }
        .pc-chat-close { 
          background: none;
          border: none;
          color: rgba(255,255,255,0.4);
          cursor: pointer;
          font-size: 1rem;
          padding: 0.25rem;
        }
        .pc-chat-close:hover {
          color: white;
        }
        .pc-chat-msgs { 
          flex: 1;
          overflow-y: auto;
          padding: 0.75rem;
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }
        .pc-msg { 
          max-width: 86%;
          padding: 0.5rem 0.7rem;
          border-radius: 12px;
          font-size: 0.78rem;
          line-height: 1.4;
        }
        .pc-msg.mine { 
          align-self: flex-end;
          background: #3B82F6;
          color: white;
          border-bottom-right-radius: 4px;
        }
        .pc-msg.theirs { 
          align-self: flex-start;
          background: rgba(255,255,255,0.1);
          color: white;
          border-bottom-left-radius: 4px;
        }
        .pc-msg-sender { 
          font-size: 0.65rem;
          opacity: 0.6;
          margin-bottom: 0.2rem;
          font-weight: 600;
        }
        .pc-chat-footer { 
          display: flex;
          gap: 0.5rem;
          padding: 0.7rem;
          border-top: 1px solid rgba(255,255,255,0.1);
          flex-shrink: 0;
        }
        .pc-chat-input { 
          flex: 1;
          background: rgba(255,255,255,0.1);
          border: 1px solid rgba(255,255,255,0.2);
          border-radius: 8px;
          padding: 0.45rem 0.7rem;
          color: white;
          font-size: 0.78rem;
          outline: none;
        }
        .pc-chat-input:focus {
          border-color: #3B82F6;
        }
        .pc-chat-input::placeholder { 
          color: rgba(255,255,255,0.3);
        }
        .pc-chat-send { 
          background: #3B82F6;
          border: none;
          border-radius: 8px;
          padding: 0.45rem 0.75rem;
          color: white;
          cursor: pointer;
          font-size: 0.82rem;
        }
        .pc-chat-send:hover {
          background: #2563eb;
        }

        /* Résumé */
        .pc-summary { 
          background: white;
          border-radius: 16px;
          padding: 2rem;
          max-width: 520px;
          margin: 2rem auto;
          box-shadow: 0 8px 32px rgba(0,0,0,0.1);
        }
        .pc-sum-head { 
          text-align: center;
          margin-bottom: 1.5rem;
        }
        .pc-sum-icon { 
          font-size: 3rem;
          margin-bottom: 0.5rem;
        }
        .pc-sum-h3 { 
          margin: 0;
          font-size: 1.25rem;
          font-weight: 700;
          color: #0f172a;
        }
        .pc-sum-sub { 
          margin: 0.3rem 0 0;
          font-size: 0.88rem;
          color: #64748b;
        }
        .pc-sum-grid { 
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1rem;
          margin-bottom: 1.25rem;
        }
        .pc-sum-card { 
          background: #f8fafc;
          border-radius: 10px;
          padding: 0.875rem;
          text-align: center;
        }
        .pc-sum-card .lbl { 
          font-size: 0.7rem;
          color: #64748b;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }
        .pc-sum-card .val { 
          font-size: 1.15rem;
          font-weight: 700;
          color: #0f172a;
          margin-top: 0.25rem;
        }
        .pc-sum-info { 
          background: #eff6ff;
          border-radius: 10px;
          padding: 0.875rem 1rem;
          font-size: 0.82rem;
          color: #1e40af;
          margin-bottom: 1.25rem;
        }
        .pc-sum-actions { 
          display: flex;
          gap: 0.75rem;
          flex-wrap: wrap;
          justify-content: center;
        }
        .pc-sum-btn { 
          padding: 0.65rem 1.2rem;
          border-radius: 10px;
          border: none;
          cursor: pointer;
          font-weight: 600;
          font-size: 0.875rem;
          transition: all 0.2s;
          display: flex;
          align-items: center;
          gap: 0.4rem;
        }
        .pc-sum-btn.primary { 
          background: linear-gradient(135deg, #3B82F6, #1D4ED8);
          color: white;
        }
        .pc-sum-btn.secondary { 
          background: #f1f5f9;
          color: #334155;
        }
        .pc-sum-btn:hover { 
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(0,0,0,0.1);
        }
      `}</style>

      <div className="pc-root">

        {error && (
          <div className="pc-error">
            <i className="fas fa-exclamation-triangle"></i> {error}
          </div>
        )}

        {/* ══ IDLE — liste des rendez-vous ══ */}
        {callStatus === 'idle' && !callSummary && (
          <>
            <div className="pc-header">
              <h4>
                <i className="fas fa-calendar-check" style={{ color:'#3B82F6', marginRight:'.5rem' }}></i>
                Mes consultations
              </h4>
              <button className="pc-btn-refresh" onClick={fetchAppointments}>
                <i className="fas fa-sync-alt"></i> Actualiser
              </button>
            </div>

            {isLoading ? (
              <div style={{ textAlign:'center', padding:'3rem' }}>
                <div className="pc-spinner"></div>
                <p style={{ margin:0, color:'#94a3b8', fontSize:'.875rem' }}>Chargement...</p>
              </div>
            ) : appointments.length === 0 ? (
              <div className="pc-empty">
                <div className="pc-empty-icon">📅</div>
                <p style={{ margin:0, fontSize:'.9rem' }}>Aucun rendez-vous à venir</p>
                <p style={{ margin:'.4rem 0 0', fontSize:'.78rem' }}>Prenez rendez-vous pour accéder à la téléconsultation.</p>
              </div>
            ) : (
              <div className="pc-grid">
                {appointments.map(apt => {
                  const diff = (new Date(apt.date) - new Date()) / 60000;
                  const soon = diff >= -10 && diff <= 10;
                  return (
                    <div key={apt._id} className={`pc-card${soon ? ' soon' : ''}`}>
                      <div className="pc-doc-row">
                        <div className="pc-avatar">
                          {apt.doctor.firstname?.[0]}{apt.doctor.lastname?.[0]}
                        </div>
                        <div>
                          <p className="pc-doc-name">Dr. {apt.doctor.firstname} {apt.doctor.lastname}</p>
                          <p className="pc-doc-spec">{apt.doctor.speciality}</p>
                        </div>
                      </div>
                      <div className="pc-apt-date">
                        <i className="fas fa-clock"></i>
                        {new Date(apt.date).toLocaleString('fr-FR', {
                          weekday:'long', day:'numeric', month:'long',
                          hour:'2-digit', minute:'2-digit',
                        })}
                      </div>
                      {soon && (
                        <div className="pc-badge-soon">
                          <i className="fas fa-check-circle"></i>
                          Consultation disponible maintenant
                        </div>
                      )}
                      <button
                        className={`pc-btn-call${soon ? ' active' : ''}`}
                        onClick={() => startCall(apt.doctor, apt)}
                        disabled={!soon}
                      >
                        <i className="fas fa-video"></i>
                        {soon ? 'Démarrer la consultation' : 'Pas encore disponible'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* ══ CALLING — salle d'attente ══ */}
        {callStatus === 'calling' && currentCall && (
          <div className="pc-wait-wrap">
            <div className="pc-wait-inner">
              <div className="pc-wait-avatar">
                {currentCall.doctor.firstname?.[0]}{currentCall.doctor.lastname?.[0]}
              </div>
              <div>
                <p className="pc-wait-name">Dr. {currentCall.doctor.firstname} {currentCall.doctor.lastname}</p>
                <p className="pc-wait-spec">{currentCall.doctor.speciality}</p>
              </div>

              <div className="pc-steps">
                {[
                  { label:'Notification envoyée',  state: waitStep > 0 ? 'done' : 'current'  },
                  { label:'Médecin averti',          state: waitStep > 1 ? 'done' : waitStep === 1 ? 'current' : 'pending' },
                  { label:'Connexion en cours...',   state: waitStep >= 2 ? 'current' : 'pending' },
                ].map((s, i) => (
                  <div key={i} className={`pc-step ${s.state}`}>
                    <i className={`fas fa-${s.state === 'done' ? 'check-circle' : s.state === 'current' ? 'circle-notch fa-spin' : 'circle'}`}></i>
                    {s.label}
                  </div>
                ))}
              </div>

              <div style={{ width:'100%', maxWidth:'270px' }}>
                <div className="pc-timeout-row">
                  <span>Expiration</span>
                  <span>{Math.round(timeoutPct * CALL_TIMEOUT_SEC / 100)}s</span>
                </div>
                <div className="pc-timeout-bar">
                  <div className="pc-timeout-fill" style={{ width:`${timeoutPct}%` }}></div>
                </div>
              </div>

              <button className="pc-btn-cancel" onClick={cancelCall}>
                <i className="fas fa-phone-slash"></i> Annuler l'appel
              </button>
            </div>
          </div>
        )}

        {/* ══ CONNECTED — écran vidéo style Zoom ══ */}
        {callStatus === 'connected' && (
          <div className="pc-video-wrap">
            {/* Vidéo distante (plein écran) */}
            <video 
              ref={remoteVideoRef} 
              autoPlay 
              playsInline 
              className="pc-video-remote" 
            />
            
            {/* Miniature locale (comme Zoom) */}
            <video 
              ref={localVideoRef}  
              autoPlay 
              playsInline 
              muted 
              className="pc-video-local" 
            />

            {/* Badge statut */}
            <div className="pc-status-bar">
              <div className="pc-status-dot"></div>
              <span>En consultation</span>
              <span className="pc-timer-val">{formatDuration(callDuration)}</span>
            </div>

            {/* Panel chat (à droite comme DoctorCalling) */}
            {chatOpen && (
              <div className="pc-chat-panel">
                <div className="pc-chat-hdr">
                  <span className="pc-chat-hdr-title">
                    <i className="fas fa-comments"></i> Chat
                  </span>
                  <button className="pc-chat-close" onClick={() => setChatOpen(false)}>✕</button>
                </div>
                <div className="pc-chat-msgs">
                  {chatMessages.length === 0 && (
                    <p style={{ color:'rgba(255,255,255,.3)', fontSize:'.78rem', textAlign:'center', marginTop:'2rem' }}>
                      Aucun message. Le chat est peer-to-peer.
                    </p>
                  )}
                  {chatMessages.map((msg, i) => (
                    <div key={i} className={`pc-msg ${msg.sender === 'patient' ? 'mine' : 'theirs'}`}>
                      {msg.sender !== 'patient' && <div className="pc-msg-sender">{msg.senderLabel}</div>}
                      {msg.text}
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>
                <div className="pc-chat-footer">
                  <input
                    className="pc-chat-input"
                    value={chatInput}
                    onChange={e => setChatInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && sendChat()}
                    placeholder="Écrire un message..."
                  />
                  <button className="pc-chat-send" onClick={sendChat}>
                    <i className="fas fa-paper-plane"></i>
                  </button>
                </div>
              </div>
            )}

            {/* Contrôles */}
            <div className="pc-controls">
              <button className={`pc-ctrl ${isVideoEnabled ? 'on' : 'off'}`} onClick={toggleVideo}>
                <i className={`fas fa-video${!isVideoEnabled ? '-slash' : ''}`}></i>
              </button>
              <button className={`pc-ctrl ${isAudioEnabled ? 'on' : 'off'}`} onClick={toggleAudio}>
                <i className={`fas fa-microphone${!isAudioEnabled ? '-slash' : ''}`}></i>
              </button>
              <div className="pc-ctrl-wrap">
                <button
                  className={`pc-ctrl ${chatOpen ? 'chat-on' : 'on'}`}
                  onClick={() => { setChatOpen(o => !o); setUnread(0); }}
                >
                  <i className="fas fa-comments"></i>
                </button>
                {unread > 0 && <span className="pc-unread">{unread}</span>}
              </div>
              <button className="pc-ctrl end" onClick={() => _finishCall('patient')}>
                <i className="fas fa-phone-slash"></i>
              </button>
            </div>
          </div>
        )}

        {/* ══ ENDED — résumé post-consultation ══ */}
        {callStatus === 'ended' && callSummary && (
          <div className="pc-summary">
            <div className="pc-sum-head">
              <div className="pc-sum-icon">✅</div>
              <h3 className="pc-sum-h3">Consultation terminée</h3>
              {callSummary.doctor && (
                <p className="pc-sum-sub">avec Dr. {callSummary.doctor.firstname} {callSummary.doctor.lastname}</p>
              )}
            </div>
            <div className="pc-sum-grid">
              <div className="pc-sum-card">
                <div className="lbl">Durée</div>
                <div className="val">{formatDuration(callSummary.duration)}</div>
              </div>
              <div className="pc-sum-card">
                <div className="lbl">Spécialité</div>
                <div className="val" style={{ fontSize:'.85rem' }}>{callSummary.doctor?.speciality || '—'}</div>
              </div>
            </div>
            <div className="pc-sum-info">
              <i className="fas fa-info-circle" style={{ marginRight:'.5rem' }}></i>
              Votre médecin peut vous envoyer une ordonnance dans votre espace documents.
            </div>
            <div className="pc-sum-actions">
              {setActiveTab && (
                <button className="pc-sum-btn primary" onClick={() => { reset(); setActiveTab('dashboard'); }}>
                  <i className="fas fa-home"></i> Tableau de bord
                </button>
              )}
              {setActiveTab && (
                <button className="pc-sum-btn secondary" onClick={() => { reset(); setActiveTab('documents'); }}>
                  <i className="fas fa-folder-open"></i> Mes documents
                </button>
              )}
              <button className="pc-sum-btn secondary" onClick={reset}>Fermer</button>
            </div>
          </div>
        )}

      </div>
    </>
  );
};

export default PatientCalling;