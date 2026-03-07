// PatientCalling.js
// ⚠️  RÈGLE ABSOLUE : Ne jamais toucher à la section LOGIQUE (avant le return).
//     Seul le JSX du return peut être modifié pour le design.
//     Les 3 lignes critiques dans startCall sont intentionnelles :
//       1. pc.onicecandidate = ... (réécrit après createPeerConnection)
//       2. await new Promise(resolve => setTimeout(resolve, 2000))  ← délai ICE obligatoire
//       3. offer: pc.localDescription  (pas la variable offer)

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
      const stream = await getLocalStream();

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
  }, [getLocalStream, createPeerConnection, socketRef, startTimers, clearTimers, cleanupCall]);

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
  // RENDER — seule section modifiable pour le design
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <>
      <style>{`
        .pc-root { font-family:'Inter',-apple-system,sans-serif; min-height:500px; }

        /* Erreur */
        .pc-error { background:#FEF2F2; border-left:4px solid #EF4444; color:#DC2626;
          padding:.875rem 1rem; border-radius:10px; margin-bottom:1.25rem;
          font-size:.875rem; display:flex; align-items:center; gap:.5rem; }

        /* En-tête idle */
        .pc-header { display:flex; justify-content:space-between; align-items:center; margin-bottom:1.25rem; }
        .pc-header h4 { margin:0; font-size:1.05rem; font-weight:700; color:#111827; }
        .pc-btn-refresh { background:none; border:1px solid #E5E7EB; border-radius:8px;
          padding:.4rem .8rem; font-size:.78rem; color:#6B7280; cursor:pointer; transition:all .2s; }
        .pc-btn-refresh:hover { background:#F9FAFB; border-color:#D1D5DB; }

        /* Grille RDV */
        .pc-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(280px,1fr)); gap:1.25rem; }

        /* Carte RDV */
        .pc-card { background:white; border:2px solid #E5E7EB; border-radius:16px;
          padding:1.25rem; box-shadow:0 2px 8px rgba(0,0,0,.05); transition:all .3s; }
        .pc-card.soon { border-color:#10B981; background:linear-gradient(160deg,#F0FDF4 0%,white 60%); }
        .pc-card:not(.soon) { opacity:.65; }
        .pc-doc-row { display:flex; align-items:center; gap:.875rem; margin-bottom:.875rem; }
        .pc-avatar { width:52px; height:52px; border-radius:50%; flex-shrink:0;
          background:linear-gradient(135deg,#3B82F6,#1D4ED8); color:white;
          display:flex; align-items:center; justify-content:center; font-weight:700; font-size:1.3rem; }
        .pc-doc-name { margin:0; font-weight:700; font-size:.95rem; color:#111827; }
        .pc-doc-spec { margin:.15rem 0 0; font-size:.78rem; color:#6B7280; }
        .pc-apt-date { display:flex; align-items:center; gap:.45rem; font-size:.78rem;
          color:#6B7280; margin-bottom:.875rem; }
        .pc-badge-soon { display:flex; align-items:center; gap:.4rem; background:#ECFDF5;
          color:#065F46; border-radius:8px; padding:.4rem .7rem; font-size:.78rem;
          font-weight:600; margin-bottom:.875rem; }
        .pc-btn-call { width:100%; padding:.75rem; border-radius:10px; border:none;
          font-weight:600; font-size:.875rem; cursor:pointer; transition:all .2s;
          display:flex; align-items:center; justify-content:center; gap:.5rem; }
        .pc-btn-call.active { background:linear-gradient(135deg,#10B981,#059669); color:white; }
        .pc-btn-call.active:hover { transform:translateY(-2px); box-shadow:0 6px 16px rgba(16,185,129,.35); }
        .pc-btn-call:disabled { background:#F3F4F6; color:#9CA3AF; cursor:not-allowed; }

        /* Vide / loading */
        .pc-empty { text-align:center; padding:3.5rem 1rem; color:#9CA3AF; }
        .pc-empty-icon { font-size:2.8rem; margin-bottom:.75rem; }
        .pc-spinner { width:28px; height:28px; border:3px solid rgba(0,0,0,.1);
          border-top-color:#3B82F6; border-radius:50%;
          animation:pcSpin 1s linear infinite; margin:0 auto .75rem; }
        @keyframes pcSpin { to { transform:rotate(360deg) } }

        /* Salle d'attente */
        .pc-wait-wrap { background:linear-gradient(135deg,#0F172A,#1E3A5F);
          border-radius:16px; min-height:480px; display:flex;
          align-items:center; justify-content:center; padding:2rem; }
        .pc-wait-inner { display:flex; flex-direction:column; align-items:center; gap:1.5rem; text-align:center; }
        .pc-wait-avatar { width:96px; height:96px; border-radius:50%; flex-shrink:0;
          background:linear-gradient(135deg,#3B82F6,#1D4ED8); color:white;
          display:flex; align-items:center; justify-content:center;
          font-weight:700; font-size:2.2rem;
          animation:pcPulse 2s ease-out infinite; }
        @keyframes pcPulse {
          0%   { box-shadow:0 0 0 0 rgba(59,130,246,.5); }
          70%  { box-shadow:0 0 0 22px rgba(59,130,246,0); }
          100% { box-shadow:0 0 0 0 rgba(59,130,246,0); }
        }
        .pc-wait-name { color:white; font-weight:700; font-size:1.1rem; margin:0; }
        .pc-wait-spec { color:rgba(255,255,255,.55); font-size:.8rem; margin:.2rem 0 0; }
        .pc-steps { display:flex; flex-direction:column; gap:.5rem; width:100%; max-width:270px; }
        .pc-step { display:flex; align-items:center; gap:.65rem; padding:.5rem .75rem;
          border-radius:8px; font-size:.8rem; font-weight:500; }
        .pc-step.done    { background:rgba(16,185,129,.2); color:#6EE7B7; }
        .pc-step.current { background:rgba(59,130,246,.2); color:#93C5FD; animation:pcBlink 1.5s ease infinite; }
        .pc-step.pending { background:rgba(255,255,255,.06); color:rgba(255,255,255,.3); }
        @keyframes pcBlink { 0%,100%{opacity:1} 50%{opacity:.5} }
        .pc-timeout-row { display:flex; justify-content:space-between;
          width:100%; max-width:270px; font-size:.7rem; color:rgba(255,255,255,.4); margin-bottom:.3rem; }
        .pc-timeout-bar { width:100%; max-width:270px; height:4px;
          background:rgba(255,255,255,.12); border-radius:2px; overflow:hidden; }
        .pc-timeout-fill { height:100%; background:linear-gradient(90deg,#10B981,#3B82F6);
          border-radius:2px; transition:width .5s linear; }
        .pc-btn-cancel { padding:.6rem 1.75rem; border-radius:50px; border:none;
          background:rgba(239,68,68,.2); color:#FCA5A5; cursor:pointer;
          font-size:.82rem; font-weight:600; transition:all .2s; }
        .pc-btn-cancel:hover { background:rgba(239,68,68,.35); }

        /* ══════════════════════════════════════════════════
           ÉCRAN D'APPEL — Architecture Zoom
           - .pc-call-wrap : conteneur unique, prend tout l'espace
           - tout est position:absolute par-dessus la vidéo
           - responsive natif : même structure mobile et desktop
        ══════════════════════════════════════════════════ */

        /* Conteneur principal : s'adapte à son parent */
        .pc-call-wrap {
          position:relative;
          width:100%;
          height:600px;
          background:#0a0a0f;
          border-radius:16px;
          overflow:hidden;
          margin-top:1rem;
        }
        @media (max-width:640px) {
          .pc-call-wrap {
            height:calc(100vh - 150px);
            min-height:480px;
            border-radius:10px;
          }
        }

        /* Vidéo distante : remplit tout le conteneur */
        .pc-video-remote {
          position:absolute;
          inset:0;
          width:100%; height:100%;
          object-fit:cover;
          background:#111827;
          display:block;
        }

        /* Vidéo locale (PiP) : coin bas-droite */
        .pc-video-local {
          position:absolute;
          bottom:90px; right:16px;
          width:160px; height:120px;
          border-radius:10px;
          object-fit:cover;
          border:2px solid rgba(255,255,255,.8);
          box-shadow:0 4px 16px rgba(0,0,0,.5);
          background:#1F2937;
          transform:scaleX(-1);
          z-index:10;
        }
        @media (max-width:640px) {
          .pc-video-local {
            width:90px; height:68px;
            bottom:82px; right:10px;
            border-radius:8px;
          }
        }

        /* Barre statut haut-gauche */
        .pc-status-bar {
          position:absolute;
          top:16px; left:16px;
          z-index:20;
          display:flex; align-items:center; gap:.45rem;
          background:rgba(0,0,0,.72);
          color:white;
          padding:.5rem .9rem;
          border-radius:50px;
          font-size:.8rem; font-weight:600;
          backdrop-filter:blur(10px);
        }
        .pc-status-dot { width:8px; height:8px; border-radius:50%; background:#10B981; flex-shrink:0; }
        .pc-timer-val  { background:rgba(255,255,255,.15); padding:.1rem .5rem;
          border-radius:20px; font-variant-numeric:tabular-nums; }

        /* Contrôles centrés en bas */
        .pc-controls {
          position:absolute;
          bottom:18px; left:50%; transform:translateX(-50%);
          z-index:20;
          display:flex; gap:.75rem; align-items:center;
          background:rgba(0,0,0,.8);
          padding:.85rem 1.5rem;
          border-radius:50px;
          backdrop-filter:blur(12px);
          white-space:nowrap;
        }
        @media (max-width:640px) {
          .pc-controls { gap:.55rem; padding:.75rem 1.2rem; bottom:14px; }
        }
        .pc-ctrl {
          width:48px; height:48px; border-radius:50%; border:none; cursor:pointer;
          display:flex; align-items:center; justify-content:center;
          font-size:1.1rem; transition:all .2s; flex-shrink:0;
        }
        @media (max-width:640px) { .pc-ctrl { width:44px; height:44px; font-size:1rem; } }
        .pc-ctrl:hover  { transform:scale(1.08); }
        .pc-ctrl.on     { background:#374151; color:white; }
        .pc-ctrl.off    { background:#6B7280; color:white; }
        .pc-ctrl.chat-on{ background:#3B82F6; color:white; }
        .pc-ctrl.end    { background:#EF4444; color:white; width:54px; height:54px; font-size:1.15rem; }
        @media (max-width:640px) { .pc-ctrl.end { width:48px; height:48px; } }
        .pc-ctrl-wrap   { position:relative; flex-shrink:0; }
        .pc-unread      { position:absolute; top:-4px; right:-4px; background:#EF4444;
          color:white; border-radius:50%; width:17px; height:17px; font-size:.62rem;
          display:flex; align-items:center; justify-content:center; font-weight:700; }

        /* Panel chat — overlay droit sur desktop, overlay bas sur mobile */
        .pc-chat-panel {
          position:absolute;
          top:0; right:0; bottom:0;
          width:280px;
          z-index:15;
          background:rgba(10,10,20,.96);
          backdrop-filter:blur(16px);
          border-left:1px solid rgba(255,255,255,.12);
          display:flex; flex-direction:column;
        }
        @media (max-width:640px) {
          .pc-chat-panel {
            top:auto; left:0; right:0; bottom:0;
            width:100%; height:52%;
            border-left:none;
            border-top:1px solid rgba(255,255,255,.18);
            border-radius:14px 14px 0 0;
          }
          /* Quand le chat est ouvert, remonter les contrôles */
          .pc-call-wrap .pc-controls { bottom:calc(52% + 10px); }
          /* Et la PiP */
          .pc-call-wrap .pc-video-local { bottom:calc(52% + 10px); }
        }

        .pc-chat-hdr {
          padding:.85rem 1rem; flex-shrink:0;
          border-bottom:1px solid rgba(255,255,255,.1);
          display:flex; justify-content:space-between; align-items:center;
        }
        /* Poignée sur mobile */
        @media (max-width:640px) {
          .pc-chat-hdr { padding-top:1.1rem; }
          .pc-chat-hdr::before {
            content:''; position:absolute;
            top:7px; left:50%; transform:translateX(-50%);
            width:32px; height:4px;
            background:rgba(255,255,255,.22); border-radius:2px;
          }
        }
        .pc-chat-hdr-title { color:white; font-weight:600; font-size:.85rem; }
        .pc-chat-close { background:none; border:none; color:rgba(255,255,255,.4); cursor:pointer; font-size:1rem; }
        .pc-chat-msgs  { flex:1; overflow-y:auto; padding:.75rem;
          display:flex; flex-direction:column; gap:.5rem; }
        .pc-msg { max-width:86%; padding:.5rem .7rem; border-radius:10px; font-size:.78rem; }
        .pc-msg.mine   { align-self:flex-end; background:#3B82F6; color:white; border-bottom-right-radius:3px; }
        .pc-msg.theirs { align-self:flex-start; background:rgba(255,255,255,.1); color:white; border-bottom-left-radius:3px; }
        .pc-msg-sender { font-size:.65rem; opacity:.6; margin-bottom:.2rem; font-weight:600; }
        .pc-chat-footer { display:flex; gap:.5rem; padding:.7rem;
          border-top:1px solid rgba(255,255,255,.1); flex-shrink:0; }
        .pc-chat-input { flex:1; background:rgba(255,255,255,.1);
          border:1px solid rgba(255,255,255,.2); border-radius:8px;
          padding:.45rem .7rem; color:white; font-size:.78rem; outline:none; }
        .pc-chat-input::placeholder { color:rgba(255,255,255,.3); }
        .pc-chat-send  { background:#3B82F6; border:none; border-radius:8px;
          padding:.45rem .75rem; color:white; cursor:pointer; font-size:.82rem; }

                /* Résumé */
        .pc-summary { background:white; border-radius:16px; padding:2rem;
          max-width:520px; margin:2rem auto; box-shadow:0 8px 32px rgba(0,0,0,.1); }
        .pc-sum-head { text-align:center; margin-bottom:1.5rem; }
        .pc-sum-icon { font-size:3rem; margin-bottom:.5rem; }
        .pc-sum-h3 { margin:0; font-size:1.25rem; font-weight:700; color:#111827; }
        .pc-sum-sub { margin:.3rem 0 0; font-size:.88rem; color:#6B7280; }
        .pc-sum-grid { display:grid; grid-template-columns:1fr 1fr; gap:1rem; margin-bottom:1.25rem; }
        .pc-sum-card { background:#F8FAFC; border-radius:10px; padding:.875rem; text-align:center; }
        .pc-sum-card .lbl { font-size:.7rem; color:#6B7280; font-weight:700; text-transform:uppercase; letter-spacing:.04em; }
        .pc-sum-card .val { font-size:1.15rem; font-weight:700; color:#111827; margin-top:.25rem; }
        .pc-sum-info { background:#EFF6FF; border-radius:10px; padding:.875rem 1rem;
          font-size:.82rem; color:#1E40AF; margin-bottom:1.25rem; }
        .pc-sum-actions { display:flex; gap:.75rem; flex-wrap:wrap; justify-content:center; }
        .pc-sum-btn { padding:.65rem 1.2rem; border-radius:10px; border:none;
          cursor:pointer; font-weight:600; font-size:.875rem; transition:all .2s;
          display:flex; align-items:center; gap:.4rem; }
        .pc-sum-btn.primary   { background:linear-gradient(135deg,#3B82F6,#1D4ED8); color:white; }
        .pc-sum-btn.secondary { background:#F3F4F6; color:#374151; }
        .pc-sum-btn:hover { transform:translateY(-1px); box-shadow:0 4px 12px rgba(0,0,0,.1); }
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
                <p style={{ margin:0, color:'#9CA3AF', fontSize:'.875rem' }}>Chargement...</p>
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

        {/* ══ CONNECTED — écran vidéo (architecture Zoom) ══ */}
        {callStatus === 'connected' && (
          <div className="pc-call-wrap">

            {/* Vidéo distante — remplit tout */}
            <video ref={remoteVideoRef} autoPlay playsInline className="pc-video-remote" />

            {/* Vidéo locale — PiP coin bas-droite */}
            <video ref={localVideoRef} autoPlay playsInline muted className="pc-video-local" />

            {/* Badge statut haut-gauche */}
            <div className="pc-status-bar">
              <div className="pc-status-dot"></div>
              <span>En consultation</span>
              <span className="pc-timer-val">{formatDuration(callDuration)}</span>
            </div>

            {/* Contrôles centrés en bas */}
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

            {/* Panel chat — overlay droit (desktop) / overlay bas (mobile) */}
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
                      Chat peer-to-peer. Seul le médecin peut vous lire.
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