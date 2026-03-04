// PatientCalling.js — VERSION DÉFINITIVE v2
// Props reçus depuis PatientDashboard :
//   setActiveTab : fonction pour naviguer vers un autre onglet
//
// Fonctionnalités :
//   ✅ Hook partagé useWebRTCCall (zéro duplication)
//   ✅ Sons dédiés via useNotificationSoundTeleconsultation
//   ✅ Chronomètre MM:SS pendant la consultation
//   ✅ Salle d'attente visuelle animée avec 3 étapes de progression
//   ✅ Barre de progression du timeout 60s
//   ✅ call-seen : affiche "Médecin averti" quand le médecin accepte réellement
//   ✅ Chat P2P via RTCDataChannel
//   ✅ Indicateur statut médecin (en ligne / en consultation / hors ligne)
//   ✅ Résumé post-consultation avec durée
//   ✅ Fenêtre d'accès élargie : -30 min / +10 min (au lieu de ±10 min serveur)
//   ✅ CORRECTION ICE v1 : reconstruction correcte du RTCIceCandidate depuis la chaîne SDP
//   ✅ CORRECTION ICE v2 : buffer pendingCandidates côté patient — les candidats ICE du
//      médecin arrivant avant setRemoteDescription(answer) sont mis en attente et traités
//      immédiatement après. CRITIQUE pour mobile (4G/5G) où la race condition est systématique.

import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { API_BASE_URL } from './config';
import useWebRTCCall from './useWebRTCCall';
import useNotificationSoundTeleconsultation from './useNotificationSoundTeleconsultation';

const api = axios.create({ baseURL: `${API_BASE_URL}` });
api.interceptors.request.use(cfg => {
  const token = localStorage.getItem('token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

const CALL_TIMEOUT_SEC = 60;

// Fenêtre client élargie : -30 min avant / +5 min après l'heure du RDV
const isAppointmentSoon = (date) => {
  const diff = (new Date(date) - new Date()) / 60000;
  return diff >= -30 && diff <= 10;
};

const getDoctorStatusCfg = (status) => {
  const cfg = {
    online:   { color: '#10B981', label: 'En ligne',        dot: '●' },
    'in-call':{ color: '#F59E0B', label: 'En consultation', dot: '●' },
    offline:  { color: '#9CA3AF', label: 'Hors ligne',      dot: '●' },
  };
  return cfg[status] || { color: '#D1D5DB', label: '', dot: '' };
};

// ─────────────────────────────────────────────────────────────────────────────
const PatientCalling = ({ setActiveTab = null }) => {

  const hook = useWebRTCCall();
  const {
    callStatus, setCallStatus,
    isVideoEnabled, isAudioEnabled,
    networkQuality, error, setError,
    callDuration,
    localVideoRef, remoteVideoRef,
    socketRef, peerConnectionRef,
    localStreamRef, remoteStreamRef,
    onMessageRef,
    initSocket, getLocalStream,
    createPeerConnection, sendMessage,
    toggleVideo, toggleAudio,
    cleanupCall, endCallAndNotify, formatDuration,
    getDurationSeconds,
  } = hook;

  const sounds = useNotificationSoundTeleconsultation({ volume: 0.6 });

  // ── États locaux ──────────────────────────────────────────────────────────
  const [appointments,    setAppointments]   = useState([]);
  const [isLoading,       setIsLoading]      = useState(true);
  const [currentCall,     setCurrentCall]    = useState(null);
  const [callSummary,     setCallSummary]    = useState(null);
  const [doctorStatus,    setDoctorStatus]   = useState({});

  // Salle d'attente
  const [waitStep,        setWaitStep]       = useState(0);
  const [timeoutPct,      setTimeoutPct]     = useState(100);

  // Chat
  const [chatOpen,        setChatOpen]       = useState(false);
  const [chatMessages,    setChatMessages]   = useState([]);
  const [chatInput,       setChatInput]      = useState('');
  const [unread,          setUnread]         = useState(0);
  const chatEndRef = useRef(null);

  // Timers
  const timeoutRef  = useRef(null);
  const progressRef = useRef(null);

  // ✅ CORRECTION ICE v2 : buffer pour les candidats ICE du médecin arrivant
  // avant que setRemoteDescription(answer) soit appelé (race condition mobile)
  const pendingCandidatesRef = useRef([]);

  // ─────────────────────────────────────────────────────────────────────────
  // HELPER : construire un RTCIceCandidate depuis l'objet reçu du serveur
  // ─────────────────────────────────────────────────────────────────────────
  const buildIceCandidate = useCallback((candidate) => {
    if (!candidate?.candidate) {
      console.warn('⚠️ Candidat sans chaîne SDP — ignoré', candidate);
      return null;
    }
    return new RTCIceCandidate({
      candidate:        candidate.candidate,
      sdpMid:           candidate.sdpMid,
      sdpMLineIndex:    candidate.sdpMLineIndex,
      usernameFragment: candidate.usernameFragment ?? null,
    });
  }, []);

  // ─────────────────────────────────────────────────────────────────────────
  // INIT SOCKET + LISTENERS PATIENT
  // ─────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    const socket = initSocket();

    const onCallAccepted = async (data) => {
      clearTimers();
      setWaitStep(2);
      try {
        if (!peerConnectionRef.current) return;
        await peerConnectionRef.current.setRemoteDescription(
          new RTCSessionDescription(data.answer)
        );

        // ✅ CORRECTION ICE v2 : vider le buffer APRÈS setRemoteDescription
        // Les candidats ICE du médecin arrivés avant l'answer peuvent maintenant être ajoutés
        if (pendingCandidatesRef.current.length > 0) {
          console.log(`📨 Traitement de ${pendingCandidatesRef.current.length} candidat(s) en attente (patient)`);
          for (const c of pendingCandidatesRef.current) {
            const ice = buildIceCandidate(c);
            if (ice) {
              try {
                await peerConnectionRef.current.addIceCandidate(ice);
                console.log('✅ Candidat en attente ajouté (patient)');
              } catch (e) {
                console.warn('❌ Candidat en attente échoué (patient):', e.message);
              }
            }
          }
          pendingCandidatesRef.current = [];
        }

        sounds.playAccepted();
        // setCallStatus('connected') déclenché par onconnectionstatechange dans le hook
      } catch (_) {
        setError('Erreur lors de la connexion avec le médecin.');
        cleanupCall();
        setCallStatus('idle');
        setCurrentCall(null);
      }
    };

    const onCallRejected = (data) => {
      clearTimers();
      sounds.playRejected();
      setError(data.message || 'Le médecin a refusé ou est indisponible.');
      cleanupCall();
      setCallStatus('idle');
      setCurrentCall(null);
    };

    const onCallSeen = () => setWaitStep(1);

    // ✅ CORRECTION ICE v2 : buffer si remoteDescription pas encore settée
    // Sur mobile (4G/5G), les candidats ICE du médecin arrivent souvent
    // AVANT que le patient ait reçu et traité le 'call-accepted' (answer).
    // Sans buffer → addIceCandidate échoue silencieusement → ICE bloqué.
    const onIceCandidate = async ({ candidate }) => {
      if (!candidate?.candidate) {
        console.warn('⚠️ Candidat ICE ignoré : chaîne SDP manquante');
        return;
      }

      const pc = peerConnectionRef.current;

      // Pas encore de PeerConnection → mettre en attente
      if (!pc || pc.signalingState === 'closed') {
        console.log('⏳ PC absente — candidat mis en attente');
        pendingCandidatesRef.current.push(candidate);
        return;
      }

      // remoteDescription pas encore settée → mettre en attente
      if (!pc.remoteDescription) {
        console.log('⏳ remoteDescription absente — candidat mis en attente');
        pendingCandidatesRef.current.push(candidate);
        return;
      }

      const iceCandidate = buildIceCandidate(candidate);
      if (!iceCandidate) return;

      try {
        await pc.addIceCandidate(iceCandidate);
      } catch (e) {
        console.warn('❌ addIceCandidate (patient):', e.message);
        // En cas d'erreur de timing résiduelle, remettre en attente
        pendingCandidatesRef.current.push(candidate);
      }
    };

    const onCallEnded = () => _finishCall('doctor');

    const onCallError = (data) => {
      clearTimers();
      sounds.playRejected();
      setError(data.message || 'Erreur réseau');
      cleanupCall();
      setCallStatus('idle');
      setCurrentCall(null);
    };

    const onDoctorStatus = ({ doctorId, status }) => {
      setDoctorStatus(prev => ({ ...prev, [doctorId]: status }));
    };

    socket.on('call-accepted',   onCallAccepted);
    socket.on('call-rejected',   onCallRejected);
    socket.on('call-seen',       onCallSeen);
    socket.on('ice-candidate',   onIceCandidate);
    socket.on('call-ended',      onCallEnded);
    socket.on('call-error',      onCallError);
    socket.on('doctor-status',   onDoctorStatus);

    return () => {
      socket.off('call-accepted',  onCallAccepted);
      socket.off('call-rejected',  onCallRejected);
      socket.off('call-seen',      onCallSeen);
      socket.off('ice-candidate',  onIceCandidate);
      socket.off('call-ended',     onCallEnded);
      socket.off('call-error',     onCallError);
      socket.off('doctor-status',  onDoctorStatus);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initSocket]);

  // ── DataChannel messages ──────────────────────────────────────────────────
  useEffect(() => {
    onMessageRef.current = (msg) => {
      if (msg.type === 'chat') {
        setChatMessages(prev => [...prev, msg]);
        if (!chatOpen) setUnread(n => n + 1);
      }
    };
  }, [chatOpen, onMessageRef]);

  // ── Scroll chat ──────────────────────────────────────────────────────────
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // ── Re-assigner les streams quand les éléments vidéo montent ─────────────
  useEffect(() => {
    if (callStatus === 'connected') {
      if (localVideoRef.current && localStreamRef.current && !localVideoRef.current.srcObject) {
        localVideoRef.current.srcObject = localStreamRef.current;
        // ✅ Pas de .play() forcé → autoPlay + playsInline dans le JSX gère ça (iOS Safari)
      }
      if (remoteVideoRef.current && remoteStreamRef.current && !remoteVideoRef.current.srcObject) {
        remoteVideoRef.current.srcObject = remoteStreamRef.current;
        // ✅ Pas de .play() forcé → autoPlay + playsInline dans le JSX gère ça (iOS Safari)
      }
    }
  }, [callStatus, localVideoRef, remoteVideoRef, localStreamRef, remoteStreamRef]);

  // ── Son réseau dégradé ────────────────────────────────────────────────────
  const prevQualityRef = useRef('good');
  useEffect(() => {
    if (callStatus !== 'connected') return;
    if (networkQuality !== 'good' && prevQualityRef.current === 'good') {
      sounds.playWarning();
    }
    prevQualityRef.current = networkQuality;
  }, [networkQuality, callStatus, sounds]);

  // ─────────────────────────────────────────────────────────────────────────
  // CHARGEMENT DES RDV
  // ─────────────────────────────────────────────────────────────────────────
  const fetchAppointments = useCallback(async () => {
    setIsLoading(true);
    try {
      const res   = await api.get('/appointments/patient-appointments');
      const now   = new Date();
      const h24   = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      const upcoming = res.data.filter(apt => {
        const d = new Date(apt.date);
        return d > new Date(now.getTime() - 30 * 60 * 1000) && d < h24;
      });
      setAppointments(upcoming);

      upcoming.forEach(apt => {
        socketRef.current?.emit('subscribe-doctor-status', { doctorId: apt.doctor._id });
      });
    } catch (_) {
      setError('Impossible de charger vos rendez-vous.');
    } finally {
      setIsLoading(false);
    }
  // socketRef exclue intentionnellement (ref stable)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setError]);

  useEffect(() => { fetchAppointments(); }, [fetchAppointments]);

  // ─────────────────────────────────────────────────────────────────────────
  // TIMERS TIMEOUT + BARRE DE PROGRESSION
  // ─────────────────────────────────────────────────────────────────────────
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
      setError("Le médecin n'a pas répondu. Veuillez réessayer.");
      cleanupCall();
      setCallStatus('idle');
      setCurrentCall(null);
    }, CALL_TIMEOUT_SEC * 1000);
  }, [clearTimers, cleanupCall, setError, setCallStatus]);

  // ─────────────────────────────────────────────────────────────────────────
  // DÉMARRER UN APPEL
  // ─────────────────────────────────────────────────────────────────────────
  const startCall = useCallback(async (doctor, appointment) => {
    setError('');
    setCallStatus('calling');
    setWaitStep(0);
    setChatMessages([]);
    setCurrentCall({ doctor, appointment, roomId: `room_${appointment._id}` });
    pendingCandidatesRef.current = []; // Vider le buffer au démarrage d'un nouvel appel

    try {
      const stream = await getLocalStream();
      const roomId = `room_${appointment._id}`;
      const pc     = createPeerConnection(roomId, { isInitiator: true });
      stream.getTracks().forEach(track => pc.addTrack(track, stream));

      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
      await pc.setLocalDescription(offer);

      socketRef.current.emit('call-user', {
        doctorId:      doctor._id,
        appointmentId: appointment._id,
        offer:         pc.localDescription,
      });

      startTimers();
    } catch (err) {
      clearTimers();
      const msg = err.name === 'NotAllowedError'  ? 'Permissions caméra/micro refusées.'
                : err.name === 'NotFoundError'    ? 'Aucune caméra ou micro détecté.'
                : "Impossible d'accéder à la caméra/micro.";
      setError(msg);
      cleanupCall();
      setCallStatus('idle');
      setCurrentCall(null);
    }
  }, [getLocalStream, createPeerConnection, startTimers, clearTimers, cleanupCall, setError, setCallStatus, socketRef]);

  // ─────────────────────────────────────────────────────────────────────────
  // FIN D'APPEL
  // ─────────────────────────────────────────────────────────────────────────
  const _finishCall = useCallback((initiator = 'patient') => {
    clearTimers();
    sounds.playEnded();
    pendingCandidatesRef.current = [];

    const duration = initiator === 'patient'
      ? endCallAndNotify({ roomId: currentCall?.roomId, appointmentId: currentCall?.appointment?._id })
      : (() => { const d = getDurationSeconds(); cleanupCall(); return d; })();

    setCallSummary({
      duration,
      doctor:      currentCall?.doctor,
      appointment: currentCall?.appointment,
    });
    setCallStatus('ended');
    setCurrentCall(null);
    setChatOpen(false);
    setUnread(0);
  }, [currentCall, clearTimers, sounds, endCallAndNotify, getDurationSeconds, cleanupCall, setCallStatus]);

  const cancelCall = useCallback(() => {
    clearTimers();
    pendingCandidatesRef.current = [];
    if (currentCall?.roomId) {
      socketRef.current?.emit('end-call', { roomId: currentCall.roomId });
    }
    cleanupCall();
    setCallStatus('idle');
    setCurrentCall(null);
  }, [currentCall, clearTimers, cleanupCall, setCallStatus, socketRef]);

  // ─────────────────────────────────────────────────────────────────────────
  // CHAT
  // ─────────────────────────────────────────────────────────────────────────
  const sendChat = useCallback(() => {
    if (!chatInput.trim()) return;
    const msg = {
      type: 'chat', text: chatInput.trim(),
      sender: 'patient', senderLabel: 'Patient', ts: Date.now(),
    };
    if (sendMessage(msg)) {
      setChatMessages(prev => [...prev, msg]);
      setChatInput('');
    }
  }, [chatInput, sendMessage]);

  const reset = useCallback(() => {
    setCallSummary(null);
    setCallStatus('idle');
    setChatMessages([]);
  }, [setCallStatus]);

  const qualityColor = { good:'#10B981', poor:'#F59E0B', bad:'#EF4444' }[networkQuality] || '#10B981';

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <>
      <style>{`
        .pc-root { min-height:500px; font-family:'Inter',-apple-system,sans-serif; }

        .pc-error { background:#FEF2F2; color:#DC2626; padding:.875rem 1rem;
          border-radius:10px; margin-bottom:1rem; font-size:.875rem;
          border-left:4px solid #EF4444; display:flex; align-items:center; gap:.5rem; }

        /* Header */
        .pc-header { display:flex; justify-content:space-between; align-items:center; margin-bottom:1.25rem; }
        .pc-header h4 { margin:0; font-size:1.05rem; font-weight:700; color:#111827; }
        .pc-refresh { background:none; border:1px solid #E5E7EB; border-radius:8px;
          padding:.35rem .7rem; cursor:pointer; font-size:.78rem; color:#6B7280;
          transition:all .2s; }
        .pc-refresh:hover { background:#F9FAFB; }

        /* Grille RDV */
        .pc-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(280px,1fr)); gap:1.25rem; }
        .pc-card { background:white; border:2px solid #E5E7EB; border-radius:14px;
          padding:1.25rem; transition:all .3s; box-shadow:0 2px 8px rgba(0,0,0,.05); }
        .pc-card.soon { border-color:#10B981; background:linear-gradient(135deg,#F0FDF4,#ECFDF5); }
        .pc-card:not(.soon) { opacity:.72; }

        .pc-doc-row { display:flex; align-items:center; gap:1rem; margin-bottom:1rem; }
        .pc-doc-avatar { width:56px; height:56px; border-radius:50%;
          background:linear-gradient(135deg,#3B82F6,#1D4ED8); color:white;
          display:flex; align-items:center; justify-content:center;
          font-weight:700; font-size:1.4rem; flex-shrink:0; }
        .pc-doc-name   { margin:0; font-weight:700; font-size:.95rem; color:#111827; }
        .pc-doc-spec   { margin:.15rem 0 0; font-size:.78rem; color:#6B7280; }
        .pc-status-pill { display:inline-flex; align-items:center; gap:.3rem;
          font-size:.68rem; font-weight:700; margin-top:.3rem; }
        .pc-apt-time   { display:flex; align-items:center; gap:.5rem;
          font-size:.8rem; color:#6B7280; margin-bottom:.75rem; }
        .pc-soon-badge { background:#ECFDF5; color:#065F46; border-radius:8px;
          padding:.4rem .7rem; font-size:.78rem; font-weight:600; margin-bottom:.75rem; }
        .pc-incall-badge { background:#FFFBEB; color:#92400E; border-radius:8px;
          padding:.4rem .7rem; font-size:.78rem; font-weight:600; margin-bottom:.75rem; }

        .pc-btn-call { width:100%; padding:.75rem; border-radius:10px; border:none;
          font-weight:600; cursor:pointer; font-size:.875rem; transition:all .2s;
          display:flex; align-items:center; justify-content:center; gap:.5rem; }
        .pc-btn-call.available { background:linear-gradient(135deg,#10B981,#059669); color:white; }
        .pc-btn-call.available:hover { transform:translateY(-2px); box-shadow:0 4px 14px rgba(16,185,129,.4); }
        .pc-btn-call:disabled { background:#E5E7EB; color:#9CA3AF; cursor:not-allowed; }

        /* Empty / loading */
        .pc-empty { text-align:center; padding:3.5rem 1rem; color:#9CA3AF; }
        .pc-empty-icon { font-size:2.5rem; margin-bottom:.75rem; }
        .pc-spinner { width:28px; height:28px; border:3px solid rgba(0,0,0,.1);
          border-top-color:#3B82F6; border-radius:50%; animation:pcSpin 1s linear infinite; margin:0 auto .75rem; }
        @keyframes pcSpin { to{transform:rotate(360deg)} }

        /* Salle d'attente */
        .pc-waiting-wrap { background:linear-gradient(135deg,#0F172A,#1E3A5F);
          border-radius:16px; height:500px; display:flex; align-items:center;
          justify-content:center; margin-top:1rem; }
        .pc-waiting { display:flex; flex-direction:column; align-items:center;
          gap:1.25rem; padding:2rem; text-align:center; }
        .pc-waiting-avatar { width:96px; height:96px; border-radius:50%;
          background:linear-gradient(135deg,#3B82F6,#1D4ED8); color:white;
          display:flex; align-items:center; justify-content:center;
          font-weight:700; font-size:2.2rem;
          animation:pcPulse 2s infinite; }
        @keyframes pcPulse {
          0%   { box-shadow:0 0 0 0 rgba(59,130,246,.6); }
          70%  { box-shadow:0 0 0 20px rgba(59,130,246,0); }
          100% { box-shadow:0 0 0 0 rgba(59,130,246,0); }
        }
        .pc-steps { display:flex; flex-direction:column; gap:.5rem; width:100%; max-width:260px; }
        .pc-step { display:flex; align-items:center; gap:.75rem; padding:.55rem .75rem;
          border-radius:8px; font-size:.8rem; font-weight:500; }
        .pc-step.done    { background:rgba(16,185,129,.18); color:#A7F3D0; }
        .pc-step.active  { background:rgba(59,130,246,.2); color:#BFDBFE; animation:pcBlink 1.5s infinite; }
        .pc-step.pending { background:rgba(255,255,255,.06); color:rgba(255,255,255,.35); }
        @keyframes pcBlink { 0%,100%{opacity:1} 50%{opacity:.55} }
        .pc-timeout-label { display:flex; justify-content:space-between;
          width:100%; max-width:260px; font-size:.7rem; color:rgba(255,255,255,.4); margin-bottom:.3rem; }
        .pc-timeout-bar { width:100%; max-width:260px; height:5px;
          background:rgba(255,255,255,.12); border-radius:3px; overflow:hidden; }
        .pc-timeout-fill { height:100%; border-radius:3px; transition:width .5s linear;
          background:linear-gradient(90deg,#10B981,#3B82F6); }
        .pc-cancel-btn { padding:.55rem 1.5rem; border-radius:50px; border:none;
          background:rgba(239,68,68,.2); color:#FCA5A5; cursor:pointer;
          font-size:.82rem; font-weight:600; transition:all .2s; }
        .pc-cancel-btn:hover { background:rgba(239,68,68,.35); }

        /* Vidéo */
        .pc-video-wrapper { position:relative; background:#0a0a0f; border-radius:16px;
          overflow:hidden; height:600px; margin-top:1rem; }
        .pc-remote-video { width:100%; height:100%; object-fit:cover; background:#111827; }
        .pc-local-video  { position:absolute; bottom:100px; right:20px;
          width:190px; height:140px; border-radius:10px; object-fit:cover;
          border:3px solid rgba(255,255,255,.8); box-shadow:0 4px 16px rgba(0,0,0,.4);
          background:#1F2937; z-index:10; transform:scaleX(-1); }
        .pc-status-badge { position:absolute; top:16px; left:16px; z-index:20;
          background:rgba(0,0,0,.75); color:white; padding:.55rem 1rem;
          border-radius:50px; font-weight:600; font-size:.82rem;
          backdrop-filter:blur(10px); display:flex; align-items:center; gap:.5rem; }
        .pc-dot { width:9px; height:9px; border-radius:50%; flex-shrink:0; }
        .pc-timer { background:rgba(255,255,255,.15); padding:.15rem .5rem;
          border-radius:20px; font-variant-numeric:tabular-nums; }

        /* Bannière réseau */
        .pc-net-banner { position:absolute; left:50%; transform:translateX(-50%);
          z-index:25; padding:.55rem 1.1rem; border-radius:8px; font-size:.78rem;
          font-weight:600; color:white; backdrop-filter:blur(10px);
          display:flex; align-items:center; gap:.5rem;
          border:1px solid rgba(255,255,255,.2); }

        /* Contrôles */
        .pc-controls { position:absolute; bottom:20px; left:50%; transform:translateX(-50%);
          display:flex; gap:.75rem; background:rgba(0,0,0,.8); padding:.85rem 1.5rem;
          border-radius:50px; backdrop-filter:blur(12px); z-index:20; align-items:center; }
        .pc-ctrl { width:48px; height:48px; border-radius:50%; border:none; cursor:pointer;
          display:flex; align-items:center; justify-content:center;
          font-size:1.1rem; transition:all .2s; }
        .pc-ctrl:hover { transform:scale(1.1); }
        .pc-ctrl.on          { background:#374151; color:white; }
        .pc-ctrl.off         { background:#6B7280; color:white; }
        .pc-ctrl.end         { background:#EF4444; color:white; width:56px; height:56px; font-size:1.2rem; }
        .pc-ctrl.chat-active { background:#3B82F6; color:white; }
        .pc-ctrl-wrap { position:relative; }
        .pc-unread { position:absolute; top:-4px; right:-4px; background:#EF4444; color:white;
          border-radius:50%; width:17px; height:17px; font-size:.62rem;
          display:flex; align-items:center; justify-content:center; font-weight:700; }

        /* Panel chat */
        .pc-chat-panel { position:absolute; right:0; top:0; bottom:0; width:270px;
          background:rgba(12,12,22,.96); backdrop-filter:blur(16px);
          border-left:1px solid rgba(255,255,255,.1); z-index:15;
          display:flex; flex-direction:column; }
        .pc-chat-hdr { padding:.85rem 1rem; border-bottom:1px solid rgba(255,255,255,.1);
          display:flex; justify-content:space-between; align-items:center; flex-shrink:0; }
        .pc-chat-title { color:white; font-weight:600; font-size:.82rem; }
        .pc-chat-close { background:none; border:none; color:rgba(255,255,255,.45); cursor:pointer; font-size:1rem; }
        .pc-chat-msgs { flex:1; overflow-y:auto; padding:.75rem;
          display:flex; flex-direction:column; gap:.5rem; }
        .pc-msg { max-width:85%; padding:.5rem .7rem; border-radius:10px; font-size:.78rem; }
        .pc-msg.mine   { align-self:flex-end; background:#3B82F6; color:white; border-bottom-right-radius:3px; }
        .pc-msg.theirs { align-self:flex-start; background:rgba(255,255,255,.1); color:white; border-bottom-left-radius:3px; }
        .pc-msg-sender { font-size:.65rem; opacity:.65; margin-bottom:.2rem; font-weight:600; }
        .pc-chat-footer { display:flex; gap:.5rem; padding:.7rem;
          border-top:1px solid rgba(255,255,255,.1); flex-shrink:0; }
        .pc-chat-input { flex:1; background:rgba(255,255,255,.1);
          border:1px solid rgba(255,255,255,.2); border-radius:8px;
          padding:.45rem .7rem; color:white; font-size:.78rem; outline:none; }
        .pc-chat-input::placeholder { color:rgba(255,255,255,.35); }
        .pc-chat-send { background:#3B82F6; border:none; border-radius:8px;
          padding:.45rem .7rem; color:white; cursor:pointer; font-size:.82rem; }

        /* Résumé */
        .pc-summary { background:white; border-radius:16px; padding:2rem;
          max-width:520px; margin:2rem auto; box-shadow:0 8px 32px rgba(0,0,0,.1); }
        .pc-sum-head { text-align:center; margin-bottom:1.5rem; }
        .pc-sum-icon { font-size:3rem; margin-bottom:.5rem; }
        .pc-sum-grid { display:grid; grid-template-columns:1fr 1fr; gap:1rem; margin-bottom:1.25rem; }
        .pc-sum-card { background:#F8FAFC; border-radius:10px; padding:1rem; text-align:center; }
        .pc-sum-card .lbl { font-size:.72rem; color:#6B7280; font-weight:600; text-transform:uppercase; }
        .pc-sum-card .val { font-size:1.2rem; font-weight:700; color:#111827; margin-top:.25rem; }
        .pc-info-box { background:#F0F9FF; border-radius:10px; padding:.875rem 1rem;
          margin-bottom:1.25rem; font-size:.82rem; color:#0C4A6E; }
        .pc-sum-actions { display:flex; gap:.75rem; justify-content:center; flex-wrap:wrap; }
        .pc-sum-btn { padding:.65rem 1.2rem; border-radius:10px; border:none; cursor:pointer;
          font-weight:600; font-size:.875rem; transition:all .2s; }
        .pc-sum-btn.primary   { background:linear-gradient(135deg,#3B82F6,#1D4ED8); color:white; }
        .pc-sum-btn.secondary { background:#F3F4F6; color:#374151; }
        .pc-sum-btn:hover { transform:translateY(-1px); box-shadow:0 4px 12px rgba(0,0,0,.12); }
      `}</style>

      <div className="pc-root">

        {error && (
          <div className="pc-error">
            <i className="fas fa-exclamation-triangle"></i> {error}
          </div>
        )}

        {/* ════ IDLE — liste RDV ════ */}
        {callStatus === 'idle' && !callSummary && (
          <>
            <div className="pc-header">
              <h4>
                <i className="fas fa-calendar-check" style={{ color:'#3B82F6', marginRight:'.5rem' }}></i>
                Mes consultations à venir (24h)
              </h4>
              <button className="pc-refresh" onClick={fetchAppointments}>
                <i className="fas fa-sync-alt"></i> Actualiser
              </button>
            </div>

            {isLoading ? (
              <div style={{ textAlign:'center', padding:'3rem' }}>
                <div className="pc-spinner"></div>
                <p style={{ color:'#9CA3AF', margin:0, fontSize:'.875rem' }}>Chargement...</p>
              </div>
            ) : appointments.length === 0 ? (
              <div className="pc-empty">
                <div className="pc-empty-icon">📅</div>
                <p style={{ margin:0, fontSize:'.9rem' }}>Aucun rendez-vous dans les prochaines 24h</p>
                <p style={{ margin:'.4rem 0 0', fontSize:'.78rem', color:'#D1D5DB' }}>
                  Prenez un rendez-vous pour accéder à la téléconsultation.
                </p>
              </div>
            ) : (
              <div className="pc-grid">
                {appointments.map(apt => {
                  const soon    = isAppointmentSoon(apt.date);
                  const cfg     = getDoctorStatusCfg(doctorStatus[apt.doctor._id]);
                  const inCall  = doctorStatus[apt.doctor._id] === 'in-call';
                  const canCall = soon && !inCall;

                  return (
                    <div key={apt._id} className={`pc-card ${soon ? 'soon' : ''}`}>
                      <div className="pc-doc-row">
                        <div className="pc-doc-avatar">
                          {apt.doctor.firstname?.[0]}{apt.doctor.lastname?.[0]}
                        </div>
                        <div>
                          <p className="pc-doc-name">
                            Dr. {apt.doctor.firstname} {apt.doctor.lastname}
                          </p>
                          <p className="pc-doc-spec">{apt.doctor.speciality}</p>
                          {cfg.label && (
                            <div className="pc-status-pill" style={{ color: cfg.color }}>
                              {cfg.dot} {cfg.label}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="pc-apt-time">
                        <i className="fas fa-clock"></i>
                        {new Date(apt.date).toLocaleString('fr-FR', {
                          weekday:'long', day:'numeric', month:'long',
                          hour:'2-digit', minute:'2-digit',
                        })}
                      </div>

                      {soon && !inCall && (
                        <div className="pc-soon-badge">
                          <i className="fas fa-check-circle"></i> Consultation disponible maintenant
                        </div>
                      )}
                      {soon && inCall && (
                        <div className="pc-incall-badge">
                          <i className="fas fa-phone"></i> Médecin en consultation — patientez
                        </div>
                      )}

                      <button
                        className={`pc-btn-call ${canCall ? 'available' : ''}`}
                        onClick={() => startCall(apt.doctor, apt)}
                        disabled={!canCall}
                      >
                        <i className="fas fa-video"></i>
                        {!soon   ? 'Pas encore disponible'    :
                         inCall  ? 'Médecin en consultation'  :
                                   'Démarrer la consultation'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* ════ SALLE D'ATTENTE ════ */}
        {callStatus === 'calling' && currentCall && (
          <div className="pc-waiting-wrap">
            <div className="pc-waiting">
              <div className="pc-waiting-avatar">
                {currentCall.doctor.firstname?.[0]}{currentCall.doctor.lastname?.[0]}
              </div>
              <div>
                <p style={{ color:'white', fontWeight:700, fontSize:'1.1rem', margin:0 }}>
                  Dr. {currentCall.doctor.firstname} {currentCall.doctor.lastname}
                </p>
                <p style={{ color:'rgba(255,255,255,.6)', fontSize:'.82rem', margin:'.25rem 0 0' }}>
                  {currentCall.doctor.speciality}
                </p>
              </div>

              <div className="pc-steps">
                {[
                  { label:'Notification envoyée', done: waitStep >= 0, active: waitStep === 0 },
                  { label:'Médecin averti',        done: waitStep >= 1, active: waitStep === 1 },
                  { label:'Connexion en cours...', done: waitStep >= 2, active: waitStep === 2 },
                ].map((step, i) => (
                  <div
                    key={i}
                    className={`pc-step ${
                      step.done && !step.active ? 'done'
                      : step.active ? 'active'
                      : 'pending'
                    }`}
                  >
                    <i className={`fas ${
                      step.done && !step.active ? 'fa-check-circle'
                      : step.active ? 'fa-spinner fa-spin'
                      : 'fa-clock'
                    }`}></i>
                    {step.label}
                  </div>
                ))}
              </div>

              <div style={{ width:'100%', maxWidth:'260px' }}>
                <div className="pc-timeout-label">
                  <span>Expiration de l'appel</span>
                  <span>{Math.round(timeoutPct * CALL_TIMEOUT_SEC / 100)}s</span>
                </div>
                <div className="pc-timeout-bar">
                  <div className="pc-timeout-fill" style={{ width:`${timeoutPct}%` }}></div>
                </div>
              </div>

              <button className="pc-cancel-btn" onClick={cancelCall}>
                <i className="fas fa-phone-slash"></i> Annuler l'appel
              </button>
            </div>
          </div>
        )}

        {/* ════ APPEL EN COURS ════ */}
        {callStatus === 'connected' && (
          <div className="pc-video-wrapper">
            <video ref={remoteVideoRef} autoPlay playsInline className="pc-remote-video" />
            <video ref={localVideoRef}  autoPlay playsInline muted className="pc-local-video" />

            <div className="pc-status-badge">
              <div className="pc-dot" style={{ background: qualityColor }}></div>
              <span>En consultation</span>
              <span className="pc-timer">{formatDuration(callDuration)}</span>
            </div>

            {networkQuality === 'bad' && (
              <div className="pc-net-banner" style={{ top:16, background:'rgba(239,68,68,.88)' }}>
                <i className="fas fa-exclamation-triangle"></i>
                Connexion très faible — vidéo réduite
              </div>
            )}
            {networkQuality === 'poor' && (
              <div className="pc-net-banner" style={{ top:16, background:'rgba(245,158,11,.88)' }}>
                <i className="fas fa-wifi"></i>
                Connexion instable. Utilisez le chat si l'audio est difficile.
              </div>
            )}

            {/* Panel chat */}
            {chatOpen && (
              <div className="pc-chat-panel">
                <div className="pc-chat-hdr">
                  <span className="pc-chat-title">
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
                      {msg.sender !== 'patient' && (
                        <div className="pc-msg-sender">{msg.senderLabel}</div>
                      )}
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
                  className={`pc-ctrl ${chatOpen ? 'chat-active' : 'on'}`}
                  onClick={() => { setChatOpen(!chatOpen); setUnread(0); }}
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

        {/* ════ RÉSUMÉ POST-CONSULTATION ════ */}
        {callStatus === 'ended' && callSummary && (
          <div className="pc-summary">
            <div className="pc-sum-head">
              <div className="pc-sum-icon">✅</div>
              <h3 style={{ margin:0, fontSize:'1.25rem', color:'#111827' }}>
                Consultation terminée
              </h3>
              {callSummary.doctor && (
                <p style={{ color:'#6B7280', margin:'.25rem 0 0', fontSize:'.88rem' }}>
                  avec Dr. {callSummary.doctor.firstname} {callSummary.doctor.lastname}
                </p>
              )}
            </div>

            <div className="pc-sum-grid">
              <div className="pc-sum-card">
                <div className="lbl">Durée</div>
                <div className="val">{formatDuration(callSummary.duration)}</div>
              </div>
              <div className="pc-sum-card">
                <div className="lbl">Spécialité</div>
                <div className="val" style={{ fontSize:'.88rem' }}>
                  {callSummary.doctor?.speciality || '—'}
                </div>
              </div>
            </div>

            <div className="pc-info-box">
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
                <button className="pc-sum-btn secondary" onClick={() => { reset(); setActiveTab('prescriptions'); }}>
                  <i className="fas fa-prescription"></i> Mes ordonnances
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