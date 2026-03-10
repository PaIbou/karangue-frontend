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

// Hook personnalisé pour la détection d'écran
const useWindowSize = () => {
  const [windowSize, setWindowSize] = useState({
    width: window.innerWidth,
    height: window.innerHeight,
    isMobile: window.innerWidth <= 768,
    isDesktop: window.innerWidth > 1024,
    isTablet: window.innerWidth > 768 && window.innerWidth <= 1024
  });

  useEffect(() => {
    let timeoutId;
    const handleResize = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        setWindowSize({
          width: window.innerWidth,
          height: window.innerHeight,
          isMobile: window.innerWidth <= 768,
          isDesktop: window.innerWidth > 1024,
          isTablet: window.innerWidth > 768 && window.innerWidth <= 1024
        });
      }, 100);
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      clearTimeout(timeoutId);
    };
  }, []);

  return windowSize;
};

const PatientCalling = ({ setActiveTab = null }) => {
  const windowSize = useWindowSize();
  const hook = useWebRTCCall();
  const {
    callStatus, setCallStatus,
    isVideoEnabled, isAudioEnabled,
    networkQuality,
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

  // ✅ Drag & drop self view
  const selfViewRef     = useRef(null);
  const dragState       = useRef({ dragging: false, startX: 0, startY: 0, origRight: 0, origBottom: 0 });
  const [selfPos, setSelfPos] = useState(
    windowSize.isMobile ? { right: 12, bottom: 110 } : 
    windowSize.isDesktop ? { right: 30, bottom: 140 } : 
    { right: 20, bottom: 100 }
  );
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

  // ─── Drag & drop handlers ───────────────────────────────────────────────
  const onSelfPointerDown = useCallback((e) => {
    e.preventDefault();
    const el = selfViewRef.current;
    if (!el) return;
    el.setPointerCapture(e.pointerId);
    el.classList.add('dragging');
    dragState.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      origRight: selfPos.right,
      origBottom: selfPos.bottom,
    };
  }, [selfPos]);

  const onSelfPointerMove = useCallback((e) => {
    if (!dragState.current.dragging) return;
    const { startX, startY, origRight, origBottom } = dragState.current;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    const wrap = selfViewRef.current?.parentElement;
    if (!wrap) return;
    const elW = selfViewRef.current.offsetWidth;
    const elH = selfViewRef.current.offsetHeight;
    const wW = wrap.offsetWidth;
    const wH = wrap.offsetHeight;
    const newRight  = Math.min(wW - elW - 4, Math.max(4, origRight  - dx));
    const newBottom = Math.min(wH - elH - 4, Math.max(4, origBottom - dy));
    setSelfPos({ right: newRight, bottom: newBottom });
  }, []);

  const onSelfPointerUp = useCallback(() => {
    dragState.current.dragging = false;
    selfViewRef.current?.classList.remove('dragging');
  }, []);

  // ─── Render pour desktop ultra-optimisé ─────────────────────────────────
  const renderDesktopLayout = useCallback(() => (
    <div className="pc-video-wrap desktop-enhanced">
      <video ref={remoteVideoRef} autoPlay playsInline className="pc-video-remote" />
      <video
        ref={(el) => { localVideoRef.current = el; selfViewRef.current = el; }}
        autoPlay playsInline muted
        className="pc-video-local"
        style={{
          right: selfPos.right,
          bottom: selfPos.bottom,
          width: '240px',
          height: '160px',
        }}
        onPointerDown={onSelfPointerDown}
        onPointerMove={onSelfPointerMove}
        onPointerUp={onSelfPointerUp}
      />

      {/* Statut avec informations supplémentaires sur desktop */}
      <div className="pc-status-bar">
        <div className="pc-pill">
          <div className="pc-dot"></div>
          <span>En consultation</span>
          <span className="pc-timer-val">{formatDuration(callDuration)}</span>
        </div>
        {windowSize.isDesktop && (
          <div className="pc-pill desktop-info">
            <i className="fas fa-wifi"></i>
            <span>{networkQuality === 'good' ? 'Excellente connexion' : 'Connexion stable'}</span>
          </div>
        )}
      </div>

      {/* Panel latéral */}
      {panel !== null && (
        <div className="pc-panel">
          <div className="pc-panel-hdr">
            <span className="pc-panel-title">
              <i className="fas fa-comments"></i> Chat
            </span>
            <button className="pc-panel-close" onClick={() => setPanel(null)}>✕</button>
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

      {/* Contrôles avec labels optimisés */}
      <div className="pc-controls">
        <button
          className={`pc-ctrl ${isVideoEnabled ? 'on' : 'off'}`}
          onClick={toggleVideo}
          title={isVideoEnabled ? 'Couper caméra' : 'Activer caméra'}
        >
          <i className={`fas fa-video${!isVideoEnabled ? '-slash' : ''}`}></i>
          <span className="ctrl-label">Caméra</span>
        </button>

        <button
          className={`pc-ctrl ${isAudioEnabled ? 'on' : 'off'}`}
          onClick={toggleAudio}
          title={isAudioEnabled ? 'Couper micro' : 'Activer micro'}
        >
          <i className={`fas fa-microphone${!isAudioEnabled ? '-slash' : ''}`}></i>
          <span className="ctrl-label">Micro</span>
        </button>

        <div className="pc-ctrl-wrap">
          <button
            className={`pc-ctrl ${panel === 'chat' ? 'panel-active' : 'on'}`}
            onClick={() => openPanel('chat')}
            title="Chat"
          >
            <i className="fas fa-comments"></i>
            <span className="ctrl-label">Chat</span>
          </button>
          {unread > 0 && <span className="pc-unread">{unread}</span>}
        </div>

        <button
          className="pc-ctrl end"
          onClick={() => _finishCall('patient')}
          title="Terminer"
        >
          <i className="fas fa-phone-slash"></i>
          <span className="ctrl-label">Raccrocher</span>
        </button>
      </div>
    </div>
  ), [remoteVideoRef, localVideoRef, selfPos, onSelfPointerDown, onSelfPointerMove, onSelfPointerUp, 
      windowSize.isDesktop, formatDuration, callDuration, networkQuality, panel, chatMessages, 
      chatInput, sendChat, isVideoEnabled, isAudioEnabled, toggleVideo, toggleAudio, 
      openPanel, unread, _finishCall]);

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
        @media (min-width: 1024px) {
          .pc-grid {
            grid-template-columns: repeat(3, 1fr) !important;
            gap: 2rem !important;
          }
        }
        @media (min-width: 1600px) {
          .pc-grid {
            grid-template-columns: repeat(4, 1fr) !important;
          }
        }
        
        .pc-card { background:white; border:2px solid #E5E7EB; border-radius:16px;
          padding:1.25rem; box-shadow:0 2px 8px rgba(0,0,0,.05); transition:all .3s; }
        @media (min-width: 1024px) {
          .pc-card {
            padding: 1.75rem !important;
          }
        }
        
        .pc-card.soon { border-color:#10B981; background:linear-gradient(160deg,#F0FDF4 0%,white 60%); }
        .pc-card:not(.soon) { opacity:.65; }
        .pc-doc-row { display:flex; align-items:center; gap:.875rem; margin-bottom:.875rem; }
        .pc-avatar { width:52px; height:52px; border-radius:50%; flex-shrink:0;
          background:linear-gradient(135deg,#3B82F6,#1D4ED8); color:white;
          display:flex; align-items:center; justify-content:center; font-weight:700; font-size:1.3rem; }
        .pc-doc-name { margin:0; font-weight:700; font-size:.95rem; color:#111827; }
        @media (min-width: 1024px) {
          .pc-doc-name {
            font-size: 1.1rem !important;
          }
        }
        
        .pc-doc-spec { margin:.15rem 0 0; font-size:.78rem; color:#6B7280; }
        .pc-apt-date { display:flex; align-items:center; gap:.45rem; font-size:.78rem;
          color:#6B7280; margin-bottom:.875rem; }
        @media (min-width: 1024px) {
          .pc-apt-date {
            font-size: 0.9rem !important;
          }
        }
        
        .pc-badge-soon { display:flex; align-items:center; gap:.4rem; background:#ECFDF5;
          color:#065F46; border-radius:8px; padding:.4rem .7rem; font-size:.78rem;
          font-weight:600; margin-bottom:.875rem; }
        .pc-btn-call { width:100%; padding:.75rem; border-radius:10px; border:none;
          font-weight:600; font-size:.875rem; cursor:pointer; transition:all .2s;
          display:flex; align-items:center; justify-content:center; gap:.5rem; }
        @media (min-width: 1024px) {
          .pc-btn-call {
            padding: 1rem !important;
            font-size: 1rem !important;
          }
        }
        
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

        /* ════════════════════════════════════════════════════
           VIDÉO — Version Desktop Ultra-Optimisée
           ════════════════════════════════════════════════════ */
        .pc-video-wrap {
          position: relative;
          background: #0a0a0f;
          border-radius: 16px;
          overflow: hidden;
          height: 600px;
          margin-top: 1rem;
          box-shadow: 0 20px 40px rgba(0,0,0,0.3);
        }
        
        /* Version Desktop améliorée */
        .pc-video-wrap.desktop-enhanced {
          height: 750px !important;
          border-radius: 28px !important;
          box-shadow: 0 30px 60px rgba(0,0,0,0.4);
        }
        
        @media (min-width: 1024px) {
          .pc-video-wrap {
            height: 750px !important;
            border-radius: 28px !important;
          }
        }
        
        @media (max-width: 768px) {
          .pc-root { padding: 0 !important; margin: 0 !important; }
          .pc-video-wrap { height: 100svh; min-height: 100svh; border-radius: 0; margin: 0; }
        }
        
        /* Vidéo distante — plein écran du container */
        .pc-video-remote {
          width: 100%; height: 100%;
          object-fit: cover;
          background: #111827;
          display: block;
        }
        
        /* Self view flottante — style Picture-in-Picture amélioré */
        .pc-video-local {
          position: absolute;
          z-index: 10;
          border-radius: 16px;
          object-fit: cover;
          border: 3px solid rgba(255,255,255,0.9);
          box-shadow: 0 10px 30px rgba(0,0,0,0.5);
          background: #1F2937;
          transform: scaleX(-1);
          display: block;
          cursor: grab;
          transition: all 0.2s ease;
          user-select: none;
        }
        
        @media (min-width: 1024px) {
          .pc-video-local {
            width: 240px !important;
            height: 160px !important;
            bottom: 140px !important;
            right: 30px !important;
            border-width: 3px !important;
            border-radius: 20px !important;
          }
        }
        
        .pc-video-local:hover {
          transform: scaleX(-1) scale(1.02);
          border-color: rgba(59,130,246,0.9);
        }
        
        .pc-video-local:active { cursor: grabbing; }
        .pc-video-local.dragging {
          box-shadow: 0 15px 40px rgba(0,0,0,0.8);
          border-color: #3B82F6;
          opacity: 0.95;
        }
        
        @media (max-width: 768px) {
          .pc-video-wrap { height: 100svh; border-radius: 0; margin-top: 0; }
          .pc-video-local {
            width: 100px; height: 72px;
            bottom: 90px; right: 12px;
            border-radius: 8px;
            border-width: 2px;
          }
        }

        /* Barre statut améliorée desktop */
        .pc-status-bar { 
          position:absolute; 
          top:20px; 
          left:20px; 
          z-index:20;
          display:flex; 
          align-items:center; 
          gap:1rem;
          flex-wrap: wrap;
        }
        
        .pc-pill { 
          background:rgba(0,0,0,.75); 
          color:white; 
          padding:0.6rem 1.2rem;
          border-radius:50px; 
          font-weight:600; 
          font-size:0.9rem;
          backdrop-filter:blur(12px); 
          display:flex; 
          align-items:center; 
          gap:0.6rem;
          border:1px solid rgba(255,255,255,.15);
          box-shadow: 0 4px 12px rgba(0,0,0,0.2);
        }
        
        .pc-pill.desktop-info {
          background:rgba(59,130,246,0.85);
          border-color: rgba(255,255,255,0.2);
        }
        
        @media (min-width: 1024px) {
          .pc-pill {
            padding: 0.75rem 1.5rem !important;
            font-size: 1rem !important;
          }
        }
        
        .pc-dot { 
          width:10px; 
          height:10px; 
          border-radius:50%; 
          background:#10B981; 
          flex-shrink:0;
          box-shadow: 0 0 10px rgba(16,185,129,0.5);
        }
        
        .pc-timer-val { 
          background:rgba(255,255,255,.15); 
          padding:0.2rem 0.6rem;
          border-radius:30px; 
          font-variant-numeric:tabular-nums;
          font-weight:500;
        }
        
        @media (min-width: 1024px) {
          .pc-timer-val {
            font-size: 1rem !important;
            padding: 0.25rem 0.75rem !important;
          }
        }

        /* Contrôles — Version desktop ultra-optimisée */
        .pc-controls { 
          position:absolute; 
          bottom:30px; 
          left:50%; 
          transform:translateX(-50%);
          display:flex; 
          gap:1.25rem; 
          background:rgba(0,0,0,.85); 
          padding:1rem 2rem;
          border-radius:60px; 
          backdrop-filter:blur(16px); 
          z-index:20; 
          align-items:center;
          border:1px solid rgba(255,255,255,.1);
          box-shadow: 0 10px 30px rgba(0,0,0,0.3);
        }
        
        @media (min-width: 1024px) {
          .pc-controls {
            gap: 1.5rem !important;
            padding: 1.2rem 2.5rem !important;
            bottom: 40px !important;
          }
        }
        
        .pc-ctrl { 
          min-width: 90px;
          height: auto;
          padding: 0.75rem 1rem;
          border-radius: 40px;
          border: none;
          cursor: pointer;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0.3rem;
          font-size: 1.2rem;
          transition: all 0.2s ease;
          position: relative;
          background: #374151;
          color: white;
        }
        
        @media (min-width: 1024px) {
          .pc-ctrl {
            min-width: 100px !important;
            padding: 0.9rem 1.2rem !important;
            gap: 0.4rem !important;
          }
        }
        
        .pc-ctrl.on { 
          background: #374151; 
          color: white;
          border: 1px solid rgba(255,255,255,0.2);
        }
        
        .pc-ctrl.off { 
          background: #6B7280; 
          color: #E5E7EB;
          opacity: 0.8;
        }
        
        .pc-ctrl.end { 
          background: linear-gradient(135deg, #EF4444, #DC2626);
          color: white;
          border: 1px solid rgba(255,255,255,0.3);
          box-shadow: 0 4px 15px rgba(239,68,68,0.3);
        }
        
        .pc-ctrl.panel-active { 
          background: #3B82F6; 
          color: white;
          border: 1px solid rgba(255,255,255,0.3);
        }
        
        .pc-ctrl:hover {
          transform: scale(1.05);
          box-shadow: 0 8px 20px rgba(0,0,0,0.3);
        }
        
        .pc-ctrl.end:hover {
          background: linear-gradient(135deg, #DC2626, #B91C1C);
          box-shadow: 0 8px 25px rgba(239,68,68,0.5);
        }
        
        .ctrl-label {
          font-size: 0.7rem;
          font-weight: 500;
          letter-spacing: 0.3px;
          opacity: 0.9;
          text-transform: uppercase;
        }
        
        .pc-ctrl-wrap { 
          position:relative;
          display: inline-block;
        }
        
        .pc-unread { 
          position:absolute; 
          top:-6px; 
          right:-6px; 
          background:#EF4444; 
          color:white;
          border-radius:50%; 
          width:20px; 
          height:20px; 
          font-size:0.7rem;
          display:flex; 
          align-items:center; 
          justify-content:center; 
          font-weight:700;
          border: 2px solid rgba(0,0,0,0.3);
        }

        /* Panel latéral — version desktop plus large */
        .pc-panel { 
          position:absolute; 
          right:0; 
          top:0; 
          bottom:0; 
          width:320px;
          background:rgba(12,12,22,.96); 
          backdrop-filter:blur(20px);
          border-left:1px solid rgba(255,255,255,.15); 
          z-index:15;
          display:flex; 
          flex-direction:column;
          animation:pcSlideIn .25s ease;
          box-shadow: -10px 0 30px rgba(0,0,0,0.3);
        }
        
        @media (min-width: 1024px) {
          .pc-panel {
            width: 380px !important;
          }
        }
        
        @keyframes pcSlideIn {
          from { transform:translateX(100%); opacity:0; }
          to   { transform:translateX(0);    opacity:1; }
        }

        /* En-tête panel */
        .pc-panel-hdr { 
          display:flex; 
          justify-content:space-between; 
          align-items:center;
          padding:1rem 1.25rem; 
          border-bottom:1px solid rgba(255,255,255,.1); 
          flex-shrink:0; 
        }
        
        .pc-panel-title { 
          color:white; 
          font-weight:600; 
          font-size:0.9rem;
          display:flex; 
          align-items:center; 
          gap:0.6rem; 
        }
        
        .pc-panel-close { 
          background:rgba(255,255,255,.1); 
          border:none; 
          color:white;
          cursor:pointer; 
          padding:0.25rem 0.6rem; 
          border-radius:20px;
          font-size:0.9rem; 
          transition:all 0.2s; 
        }
        
        .pc-panel-close:hover { 
          background:rgba(255,255,255,.2); 
        }

        /* Messages */
        .pc-chat-msgs { 
          flex:1; 
          overflow-y:auto; 
          padding:1rem;
          display:flex; 
          flex-direction:column; 
          gap:0.6rem; 
        }
        
        @media (min-width: 1024px) {
          .pc-chat-msgs {
            padding: 1.25rem !important;
            gap: 0.75rem !important;
          }
        }
        
        .pc-msg { 
          max-width:85%; 
          padding:0.6rem 1rem; 
          border-radius:12px; 
          font-size:0.85rem; 
          line-height:1.4;
        }
        
        @media (min-width: 1024px) {
          .pc-msg {
            max-width: 90% !important;
            padding: 0.8rem 1.2rem !important;
            font-size: 0.95rem !important;
          }
        }
        
        .pc-msg.mine   { 
          align-self:flex-end; 
          background:#3B82F6; 
          color:white; 
          border-bottom-right-radius:4px; 
        }
        
        .pc-msg.theirs { 
          align-self:flex-start; 
          background:rgba(255,255,255,.1); 
          color:white; 
          border-bottom-left-radius:4px; 
        }
        
        .pc-msg-sender { 
          font-size:0.7rem; 
          opacity:0.7; 
          margin-bottom:0.3rem; 
          font-weight:600; 
        }

        /* Pied de chat */
        .pc-chat-footer { 
          display:flex; 
          gap:0.75rem; 
          padding:1rem;
          border-top:1px solid rgba(255,255,255,.1); 
          flex-shrink:0; 
          background:rgba(0,0,0,0.2);
        }
        
        .pc-chat-input { 
          flex:1; 
          background:rgba(255,255,255,.1);
          border:1px solid rgba(255,255,255,.15); 
          border-radius:30px;
          padding:0.6rem 1.2rem; 
          color:white; 
          font-size:0.85rem; 
          outline:none; 
          transition: all 0.2s;
        }
        
        .pc-chat-input:focus {
          border-color: #3B82F6;
          background: rgba(255,255,255,.15);
        }
        
        .pc-chat-input::placeholder { 
          color:rgba(255,255,255,.4); 
        }
        
        .pc-chat-send { 
          background:#3B82F6; 
          border:none; 
          border-radius:30px;
          padding:0.6rem 1.2rem; 
          color:white; 
          cursor:pointer; 
          font-size:0.85rem; 
          font-weight:600;
          transition:all 0.2s;
          display: flex;
          align-items: center;
          gap: 0.3rem;
        }
        
        .pc-chat-send:hover { 
          background: #2563EB;
          transform: scale(1.05);
        }

        /* Résumé */
        .pc-summary { 
          background:white; 
          border-radius:20px; 
          padding:2.5rem;
          max-width:600px; 
          margin:2rem auto; 
          box-shadow:0 20px 60px rgba(0,0,0,0.15); 
        }
        
        .pc-sum-head { 
          text-align:center; 
          margin-bottom:2rem; 
        }
        
        .pc-sum-icon { 
          font-size:4rem; 
          margin-bottom:1rem; 
        }
        
        .pc-sum-h3   { 
          margin:0; 
          font-size:1.5rem; 
          font-weight:700; 
          color:#111827; 
        }
        
        .pc-sum-sub  { 
          margin:0.5rem 0 0; 
          font-size:0.95rem; 
          color:#6B7280; 
        }
        
        .pc-sum-grid { 
          display:grid; 
          grid-template-columns:1fr 1fr; 
          gap:1.5rem; 
          margin-bottom:2rem; 
        }
        
        .pc-sum-card { 
          background:#F8FAFC; 
          border-radius:16px; 
          padding:1.5rem; 
          text-align:center; 
        }
        
        .pc-sum-card .lbl { 
          font-size:0.8rem; 
          color:#6B7280; 
          font-weight:600; 
          text-transform:uppercase; 
          letter-spacing:0.5px;
        }
        
        .pc-sum-card .val { 
          font-size:1.3rem; 
          font-weight:700; 
          color:#111827; 
          margin-top:0.5rem; 
        }
        
        .pc-sum-info { 
          background:#F0F9FF; 
          border-radius:16px; 
          padding:1.25rem 1.5rem;
          margin-bottom:2rem; 
          font-size:0.9rem; 
          color:#0C4A6E;
          border:1px solid #BAE6FD;
        }
        
        .pc-sum-actions { 
          display:flex; 
          gap:1rem; 
          justify-content:center; 
          flex-wrap:wrap; 
        }
        
        .pc-sum-btn { 
          padding:0.8rem 1.5rem; 
          border-radius:12px; 
          border:none; 
          cursor:pointer;
          font-weight:600; 
          font-size:0.95rem; 
          transition:all 0.2s;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }
        
        .pc-sum-btn.primary   { 
          background:linear-gradient(135deg,#3B82F6,#1D4ED8); 
          color:white; 
        }
        
        .pc-sum-btn.secondary { 
          background:#F3F4F6; 
          color:#374151; 
        }
        
        .pc-sum-btn:hover { 
          transform:translateY(-2px); 
          box-shadow:0 8px 20px rgba(0,0,0,0.1); 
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

        {/* ══ CONNECTED — écran vidéo avec layout conditionnel ══ */}
        {callStatus === 'connected' && (
          windowSize.isDesktop ? renderDesktopLayout() : (
            <div className="pc-video-wrap">
              <video ref={remoteVideoRef} autoPlay playsInline className="pc-video-remote" />
              <video
                ref={(el) => { localVideoRef.current = el; selfViewRef.current = el; }}
                autoPlay playsInline muted
                className="pc-video-local"
                style={{
                  right: selfPos.right,
                  bottom: selfPos.bottom,
                  width: windowSize.isMobile ? '100px' : '160px',
                  height: windowSize.isMobile ? '72px'  : '112px',
                }}
                onPointerDown={onSelfPointerDown}
                onPointerMove={onSelfPointerMove}
                onPointerUp={onSelfPointerUp}
              />

              {/* Statut haut gauche */}
              <div className="pc-status-bar">
                <div className="pc-pill">
                  <div className="pc-dot"></div>
                  <span>En consultation</span>
                  <span className="pc-timer-val">{formatDuration(callDuration)}</span>
                </div>
              </div>

              {/* Panel latéral */}
              {panel !== null && (
                <div className="pc-panel">
                  <div className="pc-panel-hdr">
                    <span className="pc-panel-title">
                      <i className="fas fa-comments"></i> Chat
                    </span>
                    <button className="pc-panel-close" onClick={() => setPanel(null)}>✕</button>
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
                <button
                  className={`pc-ctrl ${isVideoEnabled ? 'on' : 'off'}`}
                  onClick={toggleVideo}
                  title={isVideoEnabled ? 'Couper caméra' : 'Activer caméra'}
                >
                  <i className={`fas fa-video${!isVideoEnabled ? '-slash' : ''}`}></i>
                </button>

                <button
                  className={`pc-ctrl ${isAudioEnabled ? 'on' : 'off'}`}
                  onClick={toggleAudio}
                  title={isAudioEnabled ? 'Couper micro' : 'Activer micro'}
                >
                  <i className={`fas fa-microphone${!isAudioEnabled ? '-slash' : ''}`}></i>
                </button>

                <div className="pc-ctrl-wrap">
                  <button
                    className={`pc-ctrl ${panel === 'chat' ? 'panel-active' : 'on'}`}
                    onClick={() => openPanel('chat')}
                    title="Chat"
                  >
                    <i className="fas fa-comments"></i>
                  </button>
                  {unread > 0 && <span className="pc-unread">{unread}</span>}
                </div>

                <button
                  className="pc-ctrl end"
                  onClick={() => _finishCall('patient')}
                  title="Terminer"
                >
                  <i className="fas fa-phone-slash"></i>
                </button>
              </div>
            </div>
          )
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