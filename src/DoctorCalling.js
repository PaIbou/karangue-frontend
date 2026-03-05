// DoctorCalling.js
//
// Changements par rapport à la version précédente :
//
//   1. Import de PostCallSummary (remplace le bloc dc-summary inline)
//   2. callSummary stocke maintenant : reportId, patientId, patientName, duration
//   3. _finishCall : suppression de l'autosave "notes" legacy (géré par ConsultationPanel)
//                   le callDuration final est transmis à PostCallSummary qui le passe à /finalize
//   4. Section "RÉSUMÉ POST-CONSULTATION" → rendu délégué à <PostCallSummary>
//   5. onNavigate dans PostCallSummary → setActiveTab (navigation entre onglets du dashboard)
//   6. Nettoyage : suppression des states notes/notesSaved et de saveNotes
//      → tout est géré par ConsultationPanel / DiagnosticTab
//   7. Le modal quickModal (ordonnance rapide + notes in-call) est conservé comme avant
//   8. ✅ AJOUT : useEffect de réassignation des streams vidéo
//   9. ✅ AJOUT : localStreamRef, remoteStreamRef dans la déstructuration du hook
//  10. ✅ CORRECTION ICE : reconstruction correcte du RTCIceCandidate depuis la chaîne SDP
//  11. ✅ CORRECTION ICE : candidats en attente traités immédiatement dans acceptCall
//  12. ✅ CORRECTION : Déplacement de _finishCall avant son utilisation dans les effets
//
// Props :
//   selectedPatient {object}   — patient sélectionné dans le dashboard (peut être null)
//   setActiveTab    {function} — naviguer vers un autre onglet du dashboard
//   onIncomingCall  {function} — callback quand un appel entre (basculer onglet)

import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { API_BASE_URL } from './config';
import useWebRTCCall from './useWebRTCCall';
import useNotificationSoundTeleconsultation from './useNotificationSoundTeleconsultation';
import ConsultationPanel from './ConsultationPanel';
import PostCallSummary from './PostCallSummary';

const api = axios.create({ baseURL: `${API_BASE_URL}` });
api.interceptors.request.use(cfg => {
  const token = localStorage.getItem('token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

const QUALITY_COLOR = { good: '#10B981', poor: '#F59E0B', bad: '#EF4444' };
const QUALITY_LABEL = { good: 'Connexion bonne', poor: 'Connexion instable', bad: 'Connexion très faible' };
const MILESTONES    = [15 * 60, 20 * 60, 30 * 60];

// ─────────────────────────────────────────────────────────────────────────────
const DoctorCalling = ({ selectedPatient = null, setActiveTab = null, onIncomingCall = null }) => {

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
    iceDebug,
  } = hook;

  const sounds = useNotificationSoundTeleconsultation({ volume: 0.65 });

  // ── États ─────────────────────────────────────────────────────────────────
  const [incomingCalls, setIncomingCalls] = useState([]);
  const [activeCall,    setActiveCall]    = useState(null);
  const [callSummary,   setCallSummary]   = useState(null);
  const [panel,         setPanel]         = useState(null);  // null | 'chat' | 'notes'
  const [quickModal,    setQuickModal]    = useState(null);  // conservé pour compatibilité

  // Chat
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput,    setChatInput]    = useState('');
  const [unread,       setUnread]       = useState(0);
  const chatEndRef = useRef(null);

  // Milestone durée
  const milestonesFiredRef = useRef(new Set());

  // Référence vers les données du formulaire diagnostic (ConsultationPanel)
  const diagnosticFormRef = useRef(null);

  // ✅ Stockage des candidats en attente (arrivés avant l'initialisation de la PC)
  const pendingCandidatesRef = useRef([]);

  // ─────────────────────────────────────────────────────────────────────────
  // HELPER : construire un RTCIceCandidate depuis l'objet reçu du serveur
  // ─────────────────────────────────────────────────────────────────────────
  // On utilise UNIQUEMENT les 4 champs fondamentaux reconnus par le constructeur.
  // Les autres champs (type, address, etc.) sont dérivés par le navigateur
  // à partir de la chaîne SDP — inutile (et parfois problématique) de les passer.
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
  // FIN D'APPEL - DÉFINIE AVANT SON UTILISATION DANS LES EFFETS
  // ─────────────────────────────────────────────────────────────────────────
  const _finishCall = useCallback(async (initiator = 'doctor') => {
    console.log(`📞 Fin d'appel initiée par: ${initiator}`);
    sounds.playEnded();

    const duration = initiator === 'doctor'
      ? endCallAndNotify({ roomId: activeCall?.roomId, appointmentId: activeCall?.appointmentId })
      : (() => { cleanupCall(); return callDuration; })();

    const patientName = activeCall?.fromUser
      ? `${activeCall.fromUser.firstname} ${activeCall.fromUser.lastname}`
      : 'Patient';

    const formData = diagnosticFormRef.current;
    if (activeCall?.reportId && formData) {
      try {
        await api.put(`/consultation-reports/${activeCall.reportId}/autosave`, {
          ...formData,
          callDuration: duration || callDuration,
        });
        console.log('✅ Rapport sauvegardé automatiquement');
      } catch (_) {
        console.warn('⚠️ Échec sauvegarde rapport');
      }
    }

    setCallSummary({
      reportId:    activeCall?.reportId  || null,
      patientId:   activeCall?.from      || null,
      patientName,
      duration:    duration || callDuration,
    });

    setCallStatus('ended');
    setActiveCall(null);
    setPanel(null);
    setQuickModal(null);
    setUnread(0);
    pendingCandidatesRef.current = [];

    console.log(`📞 Appel terminé - Durée: ${duration || callDuration}s`);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCall, callDuration, sounds, endCallAndNotify, cleanupCall, setCallStatus]);

  // ── Init socket ────────────────────────────────────────────────────────────
  useEffect(() => {
    const socket = initSocket();

    const onIncoming = (callData) => {
      // ✅ FIX CRITIQUE : rejoindre la room DÈS réception de l appel
      // Le patient envoie ses ICE candidates immédiatement après call-user.
      // Si le médecin attend acceptCall pour rejoindre la room, il rate
      // tous les candidats envoyés pendant la sonnerie → ICE bloqué.
      if (callData.roomId) {
        socket.emit('join-call-room', { roomId: callData.roomId });
        console.log(`📞 Médecin pré-rejoint la room dès réception: ${callData.roomId}`);
      }
      setIncomingCalls(prev => {
        if (prev.find(c => c.from === callData.from)) return prev;
        sounds.playIncoming();
        if (onIncomingCall) onIncomingCall();
        return [...prev, callData];
      });
    };

    // ✅ CORRECTION ICE : Handler reçoit le candidat sérialisé (objet plain)
    // et reconstruit un vrai RTCIceCandidate à partir de la chaîne SDP.
    const onIceCandidate = async ({ candidate, from }) => {
      // Log de diagnostic avec les vraies valeurs (maintenant visibles)
      console.log('📨 Candidat reçu:', {
        type:     candidate?.type,
        protocol: candidate?.protocol,
        address:  candidate?.address,
        hasSDP:   !!candidate?.candidate,
        from:     from || 'patient',
      });

      if (!candidate?.candidate) {
        // Candidat sans chaîne SDP = inutilisable, on ignore
        console.warn('⚠️ Candidat ignoré : chaîne SDP manquante');
        return;
      }

      const pc = peerConnectionRef.current;

      // ✅ CORRECTION MOBILE : buffer si PC absente OU remoteDescription pas encore settée
      // Les candidats arrivant PENDANT acceptCall (entre createPeerConnection et
      // setRemoteDescription) étaient ajoutés alors que remoteDescription = null
      // → addIceCandidate échouait silencieusement → ICE bloqué à "checking"
      if (!pc || pc.signalingState === 'closed' || !pc.remoteDescription) {
        console.log('⏳ Candidat mis en attente (PC absente ou remoteDescription null)');
        pendingCandidatesRef.current.push(candidate);
        return;
      }

      const iceCandidate = buildIceCandidate(candidate);
      if (!iceCandidate) return;

      let typeEmoji = '🏠';
      if (candidate.type === 'srflx') typeEmoji = '🌐';
      if (candidate.type === 'relay') typeEmoji = '🔄';
      console.log(`${typeEmoji} Candidat ${candidate.type || '?'} reçu du patient`);

      try {
        await pc.addIceCandidate(iceCandidate);
        console.log('✅ Candidat ajouté avec succès');
      } catch (e) {
        console.warn('❌ Erreur addIceCandidate:', {
          error:              e.message,
          signalingState:     pc?.signalingState,
          iceConnectionState: pc?.iceConnectionState,
        });
        // En cas d'erreur de timing, on tente de mettre en attente
        pendingCandidatesRef.current.push(candidate);
      }
    };

    const onCallEnded = () => _finishCall('patient');
    const onCallError = ({ message }) => setError(message || 'Erreur réseau');

    socket.on('incoming-call', onIncoming);
    socket.on('ice-candidate', onIceCandidate);
    socket.on('call-ended',   onCallEnded);
    socket.on('call-error',   onCallError);

    return () => {
      socket.off('incoming-call', onIncoming);
      socket.off('ice-candidate', onIceCandidate);
      socket.off('call-ended',   onCallEnded);
      socket.off('call-error',   onCallError);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initSocket, _finishCall]);

  // ── DataChannel messages ──────────────────────────────────────────────────
  useEffect(() => {
    onMessageRef.current = (msg) => {
      if (msg.type === 'chat') {
        setChatMessages(prev => [...prev, msg]);
        if (panel !== 'chat') setUnread(n => n + 1);
      }
    };
  }, [panel, onMessageRef]);

  // ── Scroll chat ──────────────────────────────────────────────────────────
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // ── RÉASSIGNER LES STREAMS QUAND LES ÉLÉMENTS VIDÉO MONTENT ──────────────
  useEffect(() => {
    if (callStatus === 'connected') {
      if (localVideoRef.current && localStreamRef.current && !localVideoRef.current.srcObject) {
        localVideoRef.current.srcObject = localStreamRef.current;
        localVideoRef.current.play().catch(() => {});
        console.log('📹 Flux local réassigné');
      }
      if (remoteVideoRef.current && remoteStreamRef.current && !remoteVideoRef.current.srcObject) {
        remoteVideoRef.current.srcObject = remoteStreamRef.current;
        remoteVideoRef.current.play().catch(() => {});
        console.log('📹 Flux distant réassigné');
      }
    }
  }, [callStatus, localVideoRef, remoteVideoRef, localStreamRef, remoteStreamRef]);

  // ── Milestones durée ─────────────────────────────────────────────────────
  useEffect(() => {
    if (callStatus !== 'connected') return;
    MILESTONES.forEach(m => {
      if (callDuration >= m && !milestonesFiredRef.current.has(m)) {
        milestonesFiredRef.current.add(m);
        sounds.playMilestone();
        console.log(`⏰ Milestone atteint: ${Math.floor(m/60)} minutes`);
      }
    });
  }, [callDuration, callStatus, sounds]);

  // ── Alertes prochain rendez-vous ──────────────────────────────────────────
  const [nextAppointments,  setNextAppointments]  = useState([]);
  const [nextApptAlert,     setNextApptAlert]     = useState(null);
  const alertFiredRef = useRef(new Set());

  const loadNextAppointments = useCallback(async () => {
    try {
      const res = await api.get('/appointments/doctor-appointments?all=true');
      const now  = new Date();
      const upcoming = (res.data || [])
        .filter(a => a.patient && new Date(a.date) > now)
        .sort((a, b) => new Date(a.date) - new Date(b.date));
      setNextAppointments(upcoming);
      console.log(`📅 ${upcoming.length} rendez-vous à venir chargés`);
    } catch (_) {}
  }, []);

  useEffect(() => {
    if (callStatus !== 'connected' || nextAppointments.length === 0) return;

    const now  = new Date();
    const next = nextAppointments.find(a => a._id !== activeCall?.appointmentId);
    if (!next) return;

    const minutesLeft = Math.floor((new Date(next.date) - now) / 60000);
    const patientName = next.patient
      ? `${next.patient.firstname} ${next.patient.lastname}`
      : 'un patient';

    if (minutesLeft <= 25 && minutesLeft > 15 && !alertFiredRef.current.has('25')) {
      alertFiredRef.current.add('25');
      sounds.playWarning?.();
      setNextApptAlert({
        level: 'warning',
        minutesLeft,
        label: `Prochain rendez-vous avec ${patientName} dans ${minutesLeft} minutes`,
      });
      console.log(`⚠️ Alerte: ${minutesLeft} min avant prochain RDV`);
    }

    if (minutesLeft <= 15 && minutesLeft > 0 && !alertFiredRef.current.has('15')) {
      alertFiredRef.current.add('15');
      sounds.playWarning?.();
      setNextApptAlert({
        level: 'urgent',
        minutesLeft,
        label: `⚠️ Rappel — ${patientName} dans ${minutesLeft} minutes`,
      });
      console.log(`🔴 URGENT: ${minutesLeft} min avant prochain RDV`);
    }

    if (minutesLeft <= 0) {
      setNextApptAlert(null);
    }
  }, [callDuration, callStatus, nextAppointments, activeCall?.appointmentId, sounds]);

  // ── Alerte réseau dégradé ─────────────────────────────────────────────────
  const prevQualityRef = useRef('good');
  useEffect(() => {
    if (callStatus !== 'connected') return;
    if (networkQuality !== 'good' && prevQualityRef.current === 'good') {
      sounds.playWarning();
      console.log(`⚠️ Qualité réseau dégradée: ${networkQuality}`);
    }
    prevQualityRef.current = networkQuality;
  }, [networkQuality, callStatus, sounds]);

  // ─────────────────────────────────────────────────────────────────────────
  // INITIALISER LE RAPPORT
  // ─────────────────────────────────────────────────────────────────────────
  const initReport = useCallback(async (appointmentId) => {
    try {
      const res = await api.post(`/consultation-reports/init/${appointmentId}`);
      const reportId = res.data.data._id;
      setActiveCall(prev => ({ ...prev, reportId }));
      console.log(`📋 Rapport initialisé: ${reportId}`);
      return reportId;
    } catch (err) {
      console.warn('⚠️ Rapport non initialisé (appel continue):', err.message);
      return null;
    }
  }, []);

  // ─────────────────────────────────────────────────────────────────────────
  // ACCEPTER UN APPEL
  // ─────────────────────────────────────────────────────────────────────────
  const acceptCall = useCallback(async (call) => {
    sounds.stopIncoming();
    setError('');
    setCallStatus('connecting');
    setActiveCall(call);
    setIncomingCalls(prev => prev.filter(c => c.from !== call.from));
    setChatMessages([]);
    milestonesFiredRef.current.clear();
    setPanel(null);
    setUnread(0);
    pendingCandidatesRef.current = []; // Vider les candidats en attente

    console.log('📞 Acceptation de l\'appel:', call);
    socketRef.current?.emit('call-seen', { callerId: call.from });

    try {
      const stream = await getLocalStream();
      const pc     = createPeerConnection(call.roomId, { isInitiator: false });
      stream.getTracks().forEach(track => pc.addTrack(track, stream));
      await pc.setRemoteDescription(new RTCSessionDescription(call.offer));
      const answer = await pc.createAnswer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
      await pc.setLocalDescription(answer);

      // ✅ CORRECTION MOBILE : flush APRÈS setRemoteDescription + setLocalDescription
      // Les candidats bufferisés (arrivés pendant acceptCall avant que remoteDescription
      // soit settée) peuvent maintenant être traités correctement.
      if (pendingCandidatesRef.current.length > 0) {
        console.log(`📨 Flush de ${pendingCandidatesRef.current.length} candidat(s) en attente`);
        for (const c of pendingCandidatesRef.current) {
          const iceCandidate = buildIceCandidate(c);
          if (!iceCandidate) continue;
          try {
            await pc.addIceCandidate(iceCandidate);
            console.log('✅ Candidat en attente ajouté');
          } catch (e) {
            console.warn('❌ Erreur candidat en attente:', e.message);
          }
        }
        pendingCandidatesRef.current = [];
      }

      socketRef.current.emit('accept-call', {
        roomId:   call.roomId,
        answer:   pc.localDescription,
        callerId: call.from,
      });

      if (call.appointmentId) {
        await initReport(call.appointmentId);
      }
      await loadNextAppointments();
      // ✅ NE PAS forcer 'connected' ici — c'est onconnectionstatechange dans le hook
      // qui le fera au bon moment (quand ICE est vraiment établi)
    } catch (err) {
      const msg = err.name === 'NotAllowedError' ? 'Permissions caméra/micro refusées.'
                : err.name === 'NotFoundError'   ? 'Aucune caméra ou micro détecté.'
                : "Impossible d'accéder à la caméra/micro.";
      setError(msg);
      cleanupCall();
      setCallStatus('idle');
      setActiveCall(null);
      console.error('❌ Erreur acceptation appel:', err);
    }
  }, [sounds, getLocalStream, createPeerConnection, buildIceCandidate, cleanupCall, setError, setCallStatus, socketRef, initReport, loadNextAppointments]);

  // ─────────────────────────────────────────────────────────────────────────
  // REFUSER UN APPEL
  // ─────────────────────────────────────────────────────────────────────────
  const rejectCall = useCallback((call) => {
    sounds.stopIncoming();
    sounds.playRejected();
    socketRef.current?.emit('reject-call', { callerId: call.from });
    setIncomingCalls(prev => prev.filter(c => c.from !== call.from));
    console.log('📞 Appel refusé:', call.from);
  }, [sounds, socketRef]);

  // ─────────────────────────────────────────────────────────────────────────
  // CHAT
  // ─────────────────────────────────────────────────────────────────────────
  const sendChat = useCallback(() => {
    if (!chatInput.trim()) return;
    const msg = {
      type: 'chat', text: chatInput.trim(),
      sender: 'doctor', senderLabel: 'Médecin', ts: Date.now(),
    };
    if (sendMessage(msg)) {
      setChatMessages(prev => [...prev, msg]);
      setChatInput('');
      console.log('💬 Message envoyé');
    }
  }, [chatInput, sendMessage]);

  // ─────────────────────────────────────────────────────────────────────────
  // NAVIGATION
  // ─────────────────────────────────────────────────────────────────────────
  const goTo = useCallback((tab) => {
    if (callStatus === 'connected') {
      setQuickModal(tab);
    } else {
      if (setActiveTab) setActiveTab(tab);
    }
  }, [callStatus, setActiveTab]);

  const handleNavigate = useCallback((path) => {
    const TAB_MAP = {
      '/doctor/prescriptions':       'prescriptions',
      '/doctor/patients/treatments': 'medical-record',
      '/doctor/documents':           'documents',
      '/doctor/calendar':            'calendar',
    };
    const pathWithoutQuery = path.split('?')[0];
    const tab = TAB_MAP[pathWithoutQuery];
    if (tab && setActiveTab) {
      setActiveTab(tab);
      console.log(`🧭 Navigation vers: ${tab}`);
    }
    reset();
  }, [setActiveTab]);

  const openPanel = useCallback((p) => {
    setPanel(prev => prev === p ? null : p);
    if (p === 'chat') setUnread(0);
    console.log(`📂 Panneau ouvert: ${p}`);
  }, []);

  const reset = useCallback(() => {
    setCallSummary(null);
    setCallStatus('idle');
    setChatMessages([]);
    milestonesFiredRef.current.clear();
    alertFiredRef.current.clear();
    setNextApptAlert(null);
    setNextAppointments([]);
    pendingCandidatesRef.current = [];
    console.log('🔄 Réinitialisation du composant');
  }, [setCallStatus]);

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────
  const qColor = QUALITY_COLOR[networkQuality] || '#10B981';
  const qLabel = QUALITY_LABEL[networkQuality] || '';

  return (
    <>
      <style>{`
        .dc-root { min-height:500px; font-family:'Inter',-apple-system,sans-serif; }

        .dc-error { background:#FEF2F2; color:#DC2626; padding:.875rem 1rem;
          border-radius:10px; margin-bottom:1rem; font-size:.875rem;
          border-left:4px solid #EF4444; display:flex; align-items:center; gap:.5rem; }

        .dc-title { display:flex; align-items:center; gap:.75rem; margin-bottom:1.25rem; }
        .dc-title h4 { margin:0; font-size:1.05rem; font-weight:700; color:#111827; }
        .dc-badge { background:#EF4444; color:white; border-radius:50px;
          padding:.15rem .55rem; font-size:.72rem; font-weight:700; }

        .dc-call-item { background:white; border:2px solid #E5E7EB; border-radius:14px;
          padding:1.25rem 1.5rem; display:flex; justify-content:space-between;
          align-items:center; margin-bottom:.75rem;
          box-shadow:0 2px 8px rgba(0,0,0,.05); animation:dcSlide .3s ease; }
        .dc-call-item.ringing { border-color:#3B82F6;
          animation:dcSlide .3s ease, dcRing 1.5s infinite; }
        @keyframes dcSlide { from{transform:translateX(-16px);opacity:0} to{transform:none;opacity:1} }
        @keyframes dcRing  { 0%,100%{box-shadow:0 0 0 4px rgba(59,130,246,.15)}
                             50%{box-shadow:0 0 0 10px rgba(59,130,246,.04)} }
        .dc-avatar { width:52px; height:52px; border-radius:50%;
          background:linear-gradient(135deg,#3B82F6,#1D4ED8); color:white;
          display:flex; align-items:center; justify-content:center;
          font-weight:700; font-size:1.3rem; flex-shrink:0; }
        .dc-patient-info { display:flex; align-items:center; gap:1rem; }
        .dc-patient-name { margin:0; font-weight:700; font-size:.95rem; color:#111827; }
        .dc-patient-sub  { margin:.2rem 0 0; font-size:.8rem; color:#6B7280; }
        .dc-call-btns { display:flex; gap:.5rem; }
        .dc-btn-accept { padding:.6rem 1.25rem; border-radius:50px; border:none;
          background:linear-gradient(135deg,#10B981,#059669); color:white;
          font-weight:600; cursor:pointer; font-size:.875rem; transition:all .2s; }
        .dc-btn-accept:hover { transform:scale(1.05); box-shadow:0 4px 12px rgba(16,185,129,.4); }
        .dc-btn-reject { padding:.6rem 1.25rem; border-radius:50px; border:none;
          background:linear-gradient(135deg,#EF4444,#DC2626); color:white;
          font-weight:600; cursor:pointer; font-size:.875rem; transition:all .2s; }
        .dc-btn-reject:hover { transform:scale(1.05); box-shadow:0 4px 12px rgba(239,68,68,.4); }

        .dc-empty { text-align:center; padding:3.5rem 1rem; color:#9CA3AF; }
        .dc-empty-icon { font-size:2.5rem; margin-bottom:.75rem; }

        .dc-postcall-wrapper {
          height: 100%;
          min-height: 500px;
        }

        .dc-video-wrapper { position:relative; background:#0a0a0f; border-radius:16px;
          overflow:hidden; height:600px; margin-top:1rem; }
        .dc-remote-video { width:100%; height:100%; object-fit:cover; background:#111827; }
        .dc-local-video  { position:absolute; bottom:100px; right:20px;
          width:190px; height:140px; border-radius:10px; object-fit:cover;
          border:3px solid rgba(255,255,255,.8); box-shadow:0 4px 16px rgba(0,0,0,.4);
          background:#1F2937; z-index:10; transform:scaleX(-1); }

        .dc-status-bar { position:absolute; top:16px; left:16px; z-index:20;
          display:flex; align-items:center; gap:.5rem; flex-wrap:wrap; }
        .dc-pill { background:rgba(0,0,0,.75); color:white; padding:.5rem .9rem;
          border-radius:50px; font-weight:600; font-size:.8rem;
          backdrop-filter:blur(10px); display:flex; align-items:center; gap:.4rem;
          border:1px solid rgba(255,255,255,.12); }
        .dc-dot { width:9px; height:9px; border-radius:50%; flex-shrink:0; }
        .dc-timer-val { background:rgba(255,255,255,.15); padding:.15rem .5rem;
          border-radius:20px; font-variant-numeric:tabular-nums; }
        .dc-timer-warn { color:#FCD34D; }
        .dc-timer-urg  { color:#FCA5A5; animation:dcBlink 1s ease infinite; }
        @keyframes dcBlink { 0%,100%{opacity:1} 50%{opacity:.4} }

        .dc-net-banner { position:absolute; top:16px; left:50%; transform:translateX(-50%);
          z-index:25; padding:.55rem 1.1rem; border-radius:8px; font-size:.78rem;
          font-weight:600; color:white; backdrop-filter:blur(10px);
          display:flex; align-items:center; gap:.5rem;
          border:1px solid rgba(255,255,255,.2);
          animation:dcSlide .3s ease; }

        .dc-connecting { position:absolute; inset:0; display:flex; flex-direction:column;
          align-items:center; justify-content:center; background:rgba(10,10,15,.85);
          color:white; gap:1rem; z-index:8; }
        .dc-spinner { width:44px; height:44px; border:4px solid rgba(255,255,255,.2);
          border-top-color:#3B82F6; border-radius:50%; animation:dcSpin 1s linear infinite; }
        @keyframes dcSpin { to{transform:rotate(360deg)} }

        .dc-quick { position:absolute; top:16px; right:16px; z-index:20;
          display:flex; gap:.5rem; }
        .dc-quick-btn { background:rgba(0,0,0,.75); color:white;
          border:1px solid rgba(255,255,255,.2); border-radius:8px;
          padding:.45rem .75rem; cursor:pointer; font-size:.75rem; font-weight:600;
          backdrop-filter:blur(10px); transition:all .2s;
          display:flex; align-items:center; gap:.35rem; }
        .dc-quick-btn:hover { background:rgba(59,130,246,.8); border-color:#3B82F6; }

        .dc-controls { position:absolute; bottom:20px; left:50%; transform:translateX(-50%);
          display:flex; gap:.75rem; background:rgba(0,0,0,.8); padding:.85rem 1.5rem;
          border-radius:50px; backdrop-filter:blur(12px); z-index:20; align-items:center; }
        .dc-ctrl { width:48px; height:48px; border-radius:50%; border:none; cursor:pointer;
          display:flex; align-items:center; justify-content:center;
          font-size:1.1rem; transition:all .2s; }
        .dc-ctrl:hover { transform:scale(1.1); }
        .dc-ctrl.on           { background:#374151; color:white; }
        .dc-ctrl.off          { background:#6B7280; color:white; }
        .dc-ctrl.end          { background:#EF4444; color:white; width:56px; height:56px; font-size:1.2rem; }
        .dc-ctrl.panel-active { background:#3B82F6; color:white; }
        .dc-ctrl-wrap { position:relative; }
        .dc-unread { position:absolute; top:-4px; right:-4px; background:#EF4444; color:white;
          border-radius:50%; width:17px; height:17px; font-size:.62rem;
          display:flex; align-items:center; justify-content:center; font-weight:700; }

        .dc-panel { position:absolute; right:0; top:0; bottom:0; width:290px;
          background:rgba(12,12,22,.96); backdrop-filter:blur(16px);
          border-left:1px solid rgba(255,255,255,.1); z-index:15;
          display:flex; flex-direction:column; }
        .dc-panel-tabs { display:flex; border-bottom:1px solid rgba(255,255,255,.1); flex-shrink:0; }
        .dc-panel-tab { flex:1; padding:.7rem .5rem; background:none; border:none;
          color:rgba(255,255,255,.45); cursor:pointer; font-size:.78rem; font-weight:600;
          transition:all .2s; border-bottom:2px solid transparent; }
        .dc-panel-tab.active { color:white; border-bottom-color:#3B82F6; }
        .dc-panel-close { background:none; border:none; color:rgba(255,255,255,.4);
          cursor:pointer; padding:.7rem .75rem; font-size:1rem; }

        .dc-chat-msgs { flex:1; overflow-y:auto; padding:.75rem;
          display:flex; flex-direction:column; gap:.5rem; }
        .dc-msg { max-width:85%; padding:.5rem .7rem; border-radius:10px; font-size:.78rem; }
        .dc-msg.mine   { align-self:flex-end; background:#3B82F6; color:white; border-bottom-right-radius:3px; }
        .dc-msg.theirs { align-self:flex-start; background:rgba(255,255,255,.1); color:white; border-bottom-left-radius:3px; }
        .dc-msg-sender { font-size:.65rem; opacity:.65; margin-bottom:.2rem; font-weight:600; }
        .dc-chat-footer { display:flex; gap:.5rem; padding:.7rem;
          border-top:1px solid rgba(255,255,255,.1); flex-shrink:0; }
        .dc-chat-input { flex:1; background:rgba(255,255,255,.1);
          border:1px solid rgba(255,255,255,.2); border-radius:8px;
          padding:.45rem .7rem; color:white; font-size:.78rem; outline:none; }
        .dc-chat-input::placeholder { color:rgba(255,255,255,.35); }
        .dc-chat-send { background:#3B82F6; border:none; border-radius:8px;
          padding:.45rem .7rem; color:white; cursor:pointer; font-size:.82rem; }

        .dc-quick-modal-backdrop { position:absolute; inset:0; background:rgba(0,0,0,.75);
          z-index:50; display:flex; flex-direction:column; }
        .dc-quick-modal-header { display:flex; justify-content:space-between; align-items:center;
          padding:.9rem 1.25rem; background:rgba(17,24,39,.95); border-bottom:1px solid rgba(255,255,255,.1); }
        .dc-quick-modal-title { color:white; font-weight:700; font-size:.95rem;
          display:flex; align-items:center; gap:.5rem; }
        .dc-quick-modal-close { background:rgba(255,255,255,.1); border:1px solid rgba(255,255,255,.2);
          color:white; border-radius:8px; padding:.4rem .8rem; cursor:pointer; font-size:.8rem;
          transition:all .2s; }
        .dc-quick-modal-close:hover { background:rgba(239,68,68,.4); }
        .dc-quick-modal-body { flex:1; overflow-y:auto; padding:1.5rem;
          background:rgba(17,24,39,.92); }
        .dc-quick-modal-info { background:rgba(59,130,246,.15); border:1px solid rgba(59,130,246,.3);
          border-radius:10px; padding:.875rem 1rem; color:#BFDBFE; font-size:.82rem;
          margin-bottom:1.25rem; display:flex; align-items:center; gap:.5rem; }
        .dc-quick-modal-form-group { margin-bottom:1rem; }
        .dc-quick-modal-label { color:rgba(255,255,255,.6); font-size:.72rem; font-weight:700;
          text-transform:uppercase; letter-spacing:.05em; margin-bottom:.35rem; display:block; }
        .dc-quick-modal-ta { width:100%; background:rgba(255,255,255,.07);
          border:1px solid rgba(255,255,255,.15); border-radius:8px;
          padding:.6rem .8rem; color:white; font-size:.82rem;
          resize:vertical; outline:none; font-family:inherit; box-sizing:border-box; min-height:80px; }
        .dc-quick-modal-ta:focus { border-color:#3B82F6; }
        .dc-quick-modal-footer { padding:.9rem 1.25rem; background:rgba(17,24,39,.95);
          border-top:1px solid rgba(255,255,255,.1); display:flex; gap:.75rem; justify-content:flex-end; }
        .dc-qm-btn { padding:.55rem 1.1rem; border-radius:8px; border:none; cursor:pointer;
          font-weight:600; font-size:.82rem; transition:all .2s; }
        .dc-qm-btn.primary { background:linear-gradient(135deg,#3B82F6,#1D4ED8); color:white; }
        .dc-qm-btn.secondary { background:rgba(255,255,255,.1); color:rgba(255,255,255,.7); }
        .dc-qm-btn:hover { opacity:.88; }
      `}</style>

      <div className="dc-root">

        {error && (
          <div className="dc-error">
            <i className="fas fa-exclamation-triangle"></i> {error}
          </div>
        )}

        {/* ════ IDLE — appels entrants ════ */}
        {callStatus === 'idle' && !callSummary && (
          <>
            <div className="dc-title">
              <h4>
                <i className="fas fa-phone-alt" style={{ color:'#3B82F6', marginRight:'.5rem' }}></i>
                Appels entrants
              </h4>
              {incomingCalls.length > 0 && (
                <span className="dc-badge">{incomingCalls.length}</span>
              )}
            </div>

            {incomingCalls.length === 0 ? (
              <div className="dc-empty">
                <div className="dc-empty-icon">📵</div>
                <p style={{ margin:0, fontSize:'.9rem' }}>Aucun appel entrant</p>
                <p style={{ margin:'.4rem 0 0', fontSize:'.78rem', color:'#D1D5DB' }}>
                  En attente de vos patients...
                </p>
              </div>
            ) : (
              incomingCalls.map(call => (
                <div key={call.from} className="dc-call-item ringing">
                  <div className="dc-patient-info">
                    <div className="dc-avatar">
                      {call.fromUser?.firstname?.[0]}{call.fromUser?.lastname?.[0]}
                    </div>
                    <div>
                      <p className="dc-patient-name">
                        {call.fromUser?.firstname} {call.fromUser?.lastname}
                      </p>
                      <p className="dc-patient-sub">
                        <i className="fas fa-video" style={{ marginRight:'.3rem', color:'#3B82F6' }}></i>
                        Appel vidéo entrant...
                      </p>
                    </div>
                  </div>
                  <div className="dc-call-btns">
                    <button className="dc-btn-accept" onClick={() => acceptCall(call)}>
                      <i className="fas fa-phone"></i> Accepter
                    </button>
                    <button className="dc-btn-reject" onClick={() => rejectCall(call)}>
                      <i className="fas fa-phone-slash"></i> Refuser
                    </button>
                  </div>
                </div>
              ))
            )}
          </>
        )}

        {/* ════ FICHE DE SORTIE — PostCallSummary ════ */}
        {callStatus === 'ended' && callSummary && (
          <div className="dc-postcall-wrapper">
            <PostCallSummary
              reportId={callSummary.reportId}
              patientId={callSummary.patientId}
              patientName={callSummary.patientName}
              callDuration={callSummary.duration}
              onNavigate={handleNavigate}
              onDone={reset}
            />
          </div>
        )}

        {/* ════ APPEL EN COURS ════ */}
        {(callStatus === 'connecting' || callStatus === 'connected') && (
          <div className="dc-video-wrapper">

            {callStatus === 'connecting' && (
              <div className="dc-connecting">
                <div className="dc-spinner"></div>
                <p style={{ margin:0, fontWeight:600 }}>Connexion en cours...</p>
              </div>
            )}

            <video ref={remoteVideoRef} autoPlay playsInline className="dc-remote-video" />
            <video ref={localVideoRef}  autoPlay playsInline muted className="dc-local-video" />

            {/* Barre statut haut gauche */}
            {callStatus === 'connected' && (
              <div className="dc-status-bar">
                <div className="dc-pill">
                  <div className="dc-dot" style={{ background: qColor }}></div>
                  <span>En consultation</span>
                  <span className={`dc-timer-val ${callDuration >= 20*60 ? 'dc-timer-urg' : callDuration >= 15*60 ? 'dc-timer-warn' : ''}`}>
                    {formatDuration(callDuration)}
                  </span>
                </div>
                <div className="dc-pill" style={{ fontSize:'.72rem' }}>
                  {qLabel}
                </div>
              </div>
            )}

            {/* Bannières réseau dégradé */}
            {callStatus === 'connected' && networkQuality === 'bad' && (
              <div className="dc-net-banner" style={{ background:'rgba(239,68,68,.88)' }}>
                <i className="fas fa-exclamation-triangle"></i>
                Connexion très faible — vidéo automatiquement réduite
              </div>
            )}
            {callStatus === 'connected' && networkQuality === 'poor' && (
              <div className="dc-net-banner" style={{ background:'rgba(245,158,11,.88)', top:56 }}>
                <i className="fas fa-wifi"></i>
                Connexion instable — qualité réduite
              </div>
            )}

            {/* Panel latéral : chat + diagnostic (ConsultationPanel) */}
            {callStatus === 'connected' && panel !== null && (
              <div className="dc-panel">
                <div className="dc-panel-tabs">
                  <button
                    className={`dc-panel-tab ${panel === 'chat' ? 'active' : ''}`}
                    onClick={() => { setPanel('chat'); setUnread(0); }}
                  >
                    <i className="fas fa-comments"></i> Chat
                  </button>
                  <button
                    className={`dc-panel-tab ${panel === 'notes' ? 'active' : ''}`}
                    onClick={() => setPanel('notes')}
                  >
                    <i className="fas fa-notes-medical"></i> Diagnostic
                  </button>
                  <button className="dc-panel-close" onClick={() => setPanel(null)}>✕</button>
                </div>

                {panel === 'chat' && (
                  <>
                    <div className="dc-chat-msgs">
                      {chatMessages.length === 0 && (
                        <p style={{ color:'rgba(255,255,255,.3)', fontSize:'.78rem', textAlign:'center', marginTop:'2rem' }}>
                          Chat peer-to-peer chiffré. Visible uniquement par vous et le patient.
                        </p>
                      )}
                      {chatMessages.map((msg, i) => (
                        <div key={i} className={`dc-msg ${msg.sender === 'doctor' ? 'mine' : 'theirs'}`}>
                          {msg.sender !== 'doctor' && (
                            <div className="dc-msg-sender">{msg.senderLabel}</div>
                          )}
                          {msg.text}
                        </div>
                      ))}
                      <div ref={chatEndRef} />
                    </div>
                    <div className="dc-chat-footer">
                      <input
                        className="dc-chat-input"
                        value={chatInput}
                        onChange={e => setChatInput(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && sendChat()}
                        placeholder="Écrire un message..."
                      />
                      <button className="dc-chat-send" onClick={sendChat}>
                        <i className="fas fa-paper-plane"></i>
                      </button>
                    </div>
                  </>
                )}

                {panel === 'notes' && activeCall && (
                  <ConsultationPanel
                    appointmentId={activeCall?.appointmentId}
                    patientId={activeCall?.from}
                    reportId={activeCall?.reportId}
                    callDuration={callDuration}
                    patientName={
                      activeCall?.fromUser
                        ? `${activeCall.fromUser.firstname} ${activeCall.fromUser.lastname}`
                        : 'Patient'
                    }
                    onClose={() => setPanel(null)}
                    formDataRef={diagnosticFormRef}
                  />
                )}
              </div>
            )}

            {/* ── Alerte prochain rendez-vous ── */}
            {callStatus === 'connected' && nextApptAlert && (
              <div style={{
                position: 'absolute', bottom: 90, left: '50%',
                transform: 'translateX(-50%)', zIndex: 30,
                display: 'flex', alignItems: 'center', gap: '0.75rem',
                padding: '0.75rem 1.25rem',
                background: nextApptAlert.level === 'urgent'
                  ? 'rgba(239,68,68,0.95)'
                  : 'rgba(245,158,11,0.95)',
                borderRadius: '12px',
                backdropFilter: 'blur(12px)',
                border: `1px solid ${nextApptAlert.level === 'urgent' ? 'rgba(254,202,202,0.5)' : 'rgba(253,230,138,0.5)'}`,
                boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
                color: 'white',
                fontSize: '0.85rem',
                fontWeight: '600',
                maxWidth: '480px',
                animation: 'dcSlide .3s ease',
              }}>
                <span style={{ fontSize: '1.1rem' }}>
                  {nextApptAlert.level === 'urgent' ? '🔴' : '🟡'}
                </span>
                <span style={{ flex: 1 }}>{nextApptAlert.label}</span>
                <button
                  onClick={() => setNextApptAlert(null)}
                  style={{
                    background: 'rgba(255,255,255,0.2)',
                    border: '1px solid rgba(255,255,255,0.3)',
                    color: 'white', borderRadius: '6px',
                    padding: '0.2rem 0.6rem',
                    cursor: 'pointer', fontSize: '0.75rem',
                    fontWeight: '600', flexShrink: 0,
                  }}
                >
                  Ignorer
                </button>
              </div>
            )}

            {/* Barre de contrôles */}
            <div className="dc-controls">
              <button
                className={`dc-ctrl ${isVideoEnabled ? 'on' : 'off'}`}
                onClick={toggleVideo}
                title={isVideoEnabled ? 'Couper caméra' : 'Activer caméra'}
              >
                <i className={`fas fa-video${!isVideoEnabled ? '-slash' : ''}`}></i>
              </button>

              <button
                className={`dc-ctrl ${isAudioEnabled ? 'on' : 'off'}`}
                onClick={toggleAudio}
                title={isAudioEnabled ? 'Couper micro' : 'Activer micro'}
              >
                <i className={`fas fa-microphone${!isAudioEnabled ? '-slash' : ''}`}></i>
              </button>

              {callStatus === 'connected' && (
                <>
                  <div className="dc-ctrl-wrap">
                    <button
                      className={`dc-ctrl ${panel === 'chat' ? 'panel-active' : 'on'}`}
                      onClick={() => openPanel('chat')}
                      title="Chat"
                    >
                      <i className="fas fa-comments"></i>
                    </button>
                    {unread > 0 && <span className="dc-unread">{unread}</span>}
                  </div>

                  <button
                    className={`dc-ctrl ${panel === 'notes' ? 'panel-active' : 'on'}`}
                    onClick={() => openPanel('notes')}
                    title="Diagnostic"
                  >
                    <i className="fas fa-notes-medical"></i>
                  </button>
                </>
              )}

              <button
                className="dc-ctrl end"
                onClick={() => _finishCall('doctor')}
                title="Terminer la consultation"
              >
                <i className="fas fa-phone-slash"></i>
              </button>
            </div>

            {/* Modal in-call (notes rapides pendant l'appel) */}
            {quickModal && (
              <div className="dc-quick-modal-backdrop">
                <div className="dc-quick-modal-header">
                  <div className="dc-quick-modal-title">
                    {quickModal === 'prescriptions'
                      ? <><i className="fas fa-prescription"></i> Ordonnance rapide</>
                      : <><i className="fas fa-folder-medical"></i> Notes dossier patient</>
                    }
                  </div>
                  <button className="dc-quick-modal-close" onClick={() => setQuickModal(null)}>
                    ✕ Retour à l'appel
                  </button>
                </div>
                <div className="dc-quick-modal-body">
                  <div className="dc-quick-modal-info">
                    <i className="fas fa-info-circle"></i>
                    L'appel reste actif. Pour le module complet, terminez d'abord la consultation.
                  </div>
                  <div className="dc-quick-modal-form-group">
                    <label className="dc-quick-modal-label">Notes libres</label>
                    <textarea
                      className="dc-quick-modal-ta"
                      rows={6}
                      placeholder="Notes rapides — à compléter dans le module après la consultation..."
                    />
                  </div>
                </div>
                <div className="dc-quick-modal-footer">
                  <button className="dc-qm-btn secondary" onClick={() => setQuickModal(null)}>
                    <i className="fas fa-arrow-left"></i> Retour à l'appel
                  </button>
                </div>
              </div>
            )}

          </div>
        )}
      </div>
    </>
  );
};

export default DoctorCalling;