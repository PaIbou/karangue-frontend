// PatientCalling.js - Version mobile optimisée
// ⚠️ RÈGLE ABSOLUE : Ne jamais toucher à la section LOGIQUE (avant le return).
// Seul le JSX du return peut être modifié pour le design.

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
  const [panel,         setPanel]         = useState(null); // null | 'chat'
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
        if (panel !== 'chat') setUnread(n => n + 1);
      }
    };
  }, [panel]);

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
    setPanel(null);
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

  const openPanel = useCallback((p) => {
    setPanel(prev => prev === p ? null : p);
    if (p === 'chat') setUnread(0);
  }, []);

  const reset = useCallback(() => {
    setCallSummary(null);
    setCallStatus('idle');
    setChatMessages([]);
  }, []);

  const isAppointmentSoon = (date) => {
    const diff = (new Date(date) - new Date()) / 60000;
    return diff >= -10 && diff <= 10;
  };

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

        /* ── En-tête idle ── */
        .pc-header { display:flex; justify-content:space-between; align-items:center; margin-bottom:1.25rem; }
        .pc-header h4 { margin:0; font-size:1.05rem; font-weight:700; color:#111827; }
        .pc-btn-refresh { background:none; border:1px solid #E5E7EB; border-radius:8px;
          padding:.4rem .8rem; font-size:.78rem; color:#6B7280; cursor:pointer; transition:all .2s; }
        .pc-btn-refresh:hover { background:#F9FAFB; border-color:#D1D5DB; }

        /* ── Grille RDV ── */
        .pc-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(280px,1fr)); gap:1.25rem; }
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

        /* ── Vide / loading ── */
        .pc-empty { text-align:center; padding:3.5rem 1rem; color:#9CA3AF; }
        .pc-empty-icon { font-size:2.8rem; margin-bottom:.75rem; }
        .pc-spinner-sm { width:28px; height:28px; border:3px solid rgba(0,0,0,.1);
          border-top-color:#3B82F6; border-radius:50%;
          animation:pcSpin 1s linear infinite; margin:0 auto .75rem; }
        @keyframes pcSpin { to { transform:rotate(360deg) } }

        /* ── Salle d'attente ── */
        .pc-wait-wrap { background:linear-gradient(135deg,#0F172A,#1E3A5F);
          border-radius:16px; min-height:480px; display:flex;
          align-items:center; justify-content:center; padding:2rem; }
        .pc-wait-inner { display:flex; flex-direction:column; align-items:center; gap:1.5rem; text-align:center; }
        .pc-wait-avatar { width:96px; height:96px; border-radius:50%;
          background:linear-gradient(135deg,#3B82F6,#1D4ED8); color:white;
          display:flex; align-items:center; justify-content:center;
          font-weight:700; font-size:2.2rem; animation:pcPulse 2s ease-out infinite; }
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

        /* Animation pour le panel */
        @keyframes slideIn {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        .animate-slideIn {
          animation: slideIn 0.25s ease-out;
        }
      `}</style>

      <div className="pc-root">

        {error && (
          <div className="pc-error">
            <i className="fas fa-exclamation-triangle"></i> {error}
          </div>
        )}

        {/* ══ IDLE — liste des RDV ══ */}
        {callStatus === 'idle' && !callSummary && (
          <>
            <div className="pc-header">
              <h4>
                <i className="fas fa-calendar-check" style={{ color:'#3B82F6', marginRight:'.5rem' }}></i>
                Mes consultations à venir
              </h4>
              <button className="pc-btn-refresh" onClick={fetchAppointments}>
                <i className="fas fa-sync-alt"></i> Actualiser
              </button>
            </div>

            {isLoading ? (
              <div style={{ textAlign:'center', padding:'3rem' }}>
                <div className="pc-spinner-sm"></div>
                <p style={{ color:'#9CA3AF', margin:0, fontSize:'.875rem' }}>Chargement...</p>
              </div>
            ) : appointments.length === 0 ? (
              <div className="pc-empty">
                <div className="pc-empty-icon">📅</div>
                <p style={{ margin:0, fontSize:'.9rem' }}>Aucun rendez-vous à venir</p>
                <p style={{ margin:'.35rem 0 0', fontSize:'.78rem', color:'#D1D5DB' }}>
                  Prenez un rendez-vous pour accéder à la téléconsultation.
                </p>
              </div>
            ) : (
              <div className="pc-grid">
                {appointments.map(apt => {
                  const soon = isAppointmentSoon(apt.date);
                  return (
                    <div key={apt._id} className={`pc-card ${soon ? 'soon' : ''}`}>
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
                          <i className="fas fa-check-circle"></i> Disponible maintenant
                        </div>
                      )}
                      <button
                        className={`pc-btn-call ${soon ? 'active' : ''}`}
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
                  { label:'Notification envoyée', done: waitStep >= 0, active: waitStep === 0 },
                  { label:'Médecin averti',         done: waitStep >= 1, active: waitStep === 1 },
                  { label:'Connexion en cours...',  done: waitStep >= 2, active: waitStep === 2 },
                ].map((step, i) => (
                  <div key={i} className={`pc-step ${
                    step.done && !step.active ? 'done' : step.active ? 'current' : 'pending'
                  }`}>
                    <i className={`fas ${
                      step.done && !step.active ? 'fa-check-circle'
                      : step.active ? 'fa-spinner fa-spin'
                      : 'fa-clock'
                    }`}></i>
                    {step.label}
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
                <i className="fas fa-phone-slash"></i> Annuler
              </button>
            </div>
          </div>
        )}

        {/* ══ CONNECTED — écran vidéo OPTIMISÉ MOBILE ══ */}
        {callStatus === 'connected' && (
          <div className="relative bg-[#0a0a0f] rounded-2xl overflow-hidden 
                          h-[calc(100vh-120px)] sm:h-[600px] lg:h-[650px]
                          w-full max-w-7xl mx-auto mt-4">
            
            {/* Vidéo distante */}
            <video 
              ref={remoteVideoRef} 
              autoPlay 
              playsInline 
              className="w-full h-full object-cover bg-gray-900 block"
            />
            
            {/* Vidéo locale - PLUS PETITE sur mobile */}
            <video 
              ref={localVideoRef}  
              autoPlay 
              playsInline 
              muted  
              className="absolute bottom-20 right-2 z-10 
                         w-16 h-24 sm:w-24 sm:h-32 md:w-32 md:h-40
                         rounded-lg object-cover border-2 sm:border-4 border-white/80 
                         shadow-xl bg-gray-700 scale-x-[-1] block"
            />

            {/* Status bar - plus compacte sur mobile */}
            <div className="absolute top-2 left-2 z-20">
              <div className="bg-black/75 text-white px-2 py-1 sm:px-4 sm:py-2 
                              rounded-full font-semibold text-[0.65rem] sm:text-sm
                              backdrop-blur border border-white/10
                              flex items-center gap-1 sm:gap-2">
                <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-green-500 rounded-full animate-pulse"></span>
                <span className="hidden xs:inline">En consultation</span>
                <span className="inline xs:hidden">📞</span>
                <span className="bg-white/20 px-1 py-0.5 sm:px-2 sm:py-0.5 
                                 rounded-full font-mono text-[0.6rem] sm:text-xs">
                  {formatDuration(callDuration)}
                </span>
              </div>
            </div>

            {/* PANEL LATÉRAL - Plein écran sur mobile */}
            {panel !== null && (
              <div className="absolute inset-0 z-30
                              bg-[#0c0c16] backdrop-blur
                              animate-slideIn
                              flex flex-col">
                
                {/* En-tête du panel */}
                <div className="flex justify-between items-center 
                                px-4 py-3 border-b border-white/10">
                  <span className="text-white font-semibold text-base flex items-center gap-2">
                    <i className="fas fa-comments"></i> 
                    Chat
                  </span>
                  <button 
                    className="text-white/60 hover:text-white bg-none border-0 
                               cursor-pointer p-2 text-xl"
                    onClick={() => setPanel(null)}
                  >
                    ✕
                  </button>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-3 space-y-2">
                  {chatMessages.length === 0 && (
                    <p className="text-white/30 text-sm text-center mt-8">
                      Aucun message
                    </p>
                  )}
                  {chatMessages.map((msg, i) => (
                    <div 
                      key={i} 
                      className={`max-w-[85%] p-2.5 rounded-lg text-sm
                        ${msg.sender === 'patient' 
                          ? 'ml-auto bg-blue-600 text-white rounded-br-none' 
                          : 'mr-auto bg-white/10 text-white rounded-bl-none'
                        }`}
                    >
                      {msg.sender !== 'patient' && 
                        <div className="text-[0.65rem] opacity-70 mb-1 font-semibold">
                          {msg.senderLabel}
                        </div>
                      }
                      {msg.text}
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>

                {/* Input */}
                <div className="p-3 border-t border-white/10 flex gap-2 bg-[#0c0c16]">
                  <input
                    className="flex-1 bg-white/15 border border-white/20 
                               rounded-xl px-4 py-3 text-white text-base
                               placeholder-white/40 outline-none"
                    value={chatInput}
                    onChange={e => setChatInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && sendChat()}
                    placeholder="Écrire un message..."
                  />
                  <button 
                    className="bg-blue-600 border-0 rounded-xl px-5 py-3 
                               text-white cursor-pointer text-base hover:opacity-90"
                    onClick={sendChat}
                  >
                    <i className="fas fa-paper-plane"></i>
                  </button>
                </div>
              </div>
            )}

            {/* Contrôles - repositionnés pour mobile */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20
                            flex gap-2 sm:gap-3 
                            bg-black/80 backdrop-blur 
                            px-3 py-2 sm:px-5 sm:py-3 
                            rounded-full shadow-lg">
              
              <button
                className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full border-0 
                           flex items-center justify-center text-sm sm:text-base
                           transition-transform active:scale-95 hover:scale-110
                           ${isVideoEnabled ? 'bg-gray-700 text-white' : 'bg-gray-500 text-white'}`}
                onClick={toggleVideo}
              >
                <i className={`fas fa-video${!isVideoEnabled ? '-slash' : ''}`}></i>
              </button>

              <button
                className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full border-0 
                           flex items-center justify-center text-sm sm:text-base
                           transition-transform active:scale-95 hover:scale-110
                           ${isAudioEnabled ? 'bg-gray-700 text-white' : 'bg-gray-500 text-white'}`}
                onClick={toggleAudio}
              >
                <i className={`fas fa-microphone${!isAudioEnabled ? '-slash' : ''}`}></i>
              </button>

              <div className="relative">
                <button
                  className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full border-0 
                             flex items-center justify-center text-sm sm:text-base
                             transition-transform active:scale-95 hover:scale-110
                             ${panel === 'chat' ? 'bg-blue-600 text-white' : 'bg-gray-700 text-white'}`}
                  onClick={() => openPanel('chat')}
                >
                  <i className="fas fa-comments"></i>
                </button>
                {unread > 0 && (
                  <span className="absolute -top-1 -right-1 
                                 bg-red-500 text-white 
                                 w-4 h-4 sm:w-5 sm:h-5 
                                 rounded-full 
                                 flex items-center justify-center 
                                 text-[0.6rem] sm:text-xs 
                                 font-bold">
                    {unread}
                  </span>
                )}
              </div>

              <button
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-full border-0 
                           bg-red-500 text-white 
                           flex items-center justify-center 
                           text-base sm:text-lg
                           transition-transform active:scale-95 hover:scale-110"
                onClick={() => _finishCall('patient')}
              >
                <i className="fas fa-phone-slash"></i>
              </button>
            </div>

          </div>
        )}

        {/* ══ ENDED — résumé post-consultation ══ */}
        {callStatus === 'ended' && callSummary && (
          <div className="bg-white rounded-2xl p-4 sm:p-6 md:p-8
                          max-w-[90%] sm:max-w-[520px] 
                          mx-auto my-8 shadow-xl">
            <div className="text-center mb-4 sm:mb-6">
              <div className="text-4xl sm:text-5xl mb-2">✅</div>
              <h3 className="text-lg sm:text-xl font-bold text-gray-900 m-0">
                Consultation terminée
              </h3>
              {callSummary.doctor && (
                <p className="text-xs sm:text-sm text-gray-500 mt-1">
                  avec Dr. {callSummary.doctor.firstname} {callSummary.doctor.lastname}
                </p>
              )}
            </div>
            
            <div className="grid grid-cols-2 gap-3 sm:gap-4 mb-4">
              <div className="bg-gray-50 rounded-xl p-3 sm:p-4 text-center">
                <div className="text-xs font-semibold text-gray-500 uppercase">Durée</div>
                <div className="text-base sm:text-lg font-bold text-gray-900 mt-1">
                  {formatDuration(callSummary.duration)}
                </div>
              </div>
              <div className="bg-gray-50 rounded-xl p-3 sm:p-4 text-center">
                <div className="text-xs font-semibold text-gray-500 uppercase">Spécialité</div>
                <div className="text-xs sm:text-sm font-bold text-gray-900 mt-1">
                  {callSummary.doctor?.speciality || '—'}
                </div>
              </div>
            </div>
            
            <div className="bg-blue-50 rounded-xl p-3 sm:p-4 mb-4 text-xs sm:text-sm text-blue-800">
              <i className="fas fa-info-circle mr-2"></i>
              Votre médecin peut vous envoyer une ordonnance dans votre espace documents.
            </div>
            
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 justify-center">
              {setActiveTab && (
                <>
                  <button 
                    className="px-4 py-2 sm:px-5 sm:py-2.5 bg-blue-600 text-white 
                               rounded-xl font-semibold text-sm
                               hover:shadow-lg transition-all active:scale-95"
                    onClick={() => { reset(); setActiveTab('dashboard'); }}
                  >
                    <i className="fas fa-home mr-2"></i>
                    Tableau de bord
                  </button>
                  <button 
                    className="px-4 py-2 sm:px-5 sm:py-2.5 bg-gray-100 text-gray-700 
                               rounded-xl font-semibold text-sm
                               hover:shadow-lg transition-all active:scale-95"
                    onClick={() => { reset(); setActiveTab('documents'); }}
                  >
                    <i className="fas fa-folder-open mr-2"></i>
                    Mes documents
                  </button>
                </>
              )}
              <button 
                className="px-4 py-2 sm:px-5 sm:py-2.5 bg-gray-100 text-gray-700 
                           rounded-xl font-semibold text-sm
                           hover:shadow-lg transition-all active:scale-95"
                onClick={reset}
              >
                Fermer
              </button>
            </div>
          </div>
        )}

      </div>
    </>
  );
};

export default PatientCalling;