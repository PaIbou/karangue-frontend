// DoctorCalling.js - VERSION FINALE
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

const DoctorCalling = ({ setActiveTab = null, onIncomingCall = null }) => {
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

  const [incomingCalls, setIncomingCalls] = useState([]);
  const [activeCall, setActiveCall] = useState(null);
  const [callSummary, setCallSummary] = useState(null);
  const [panel, setPanel] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [unread, setUnread] = useState(0);
  const chatEndRef = useRef(null);
  const pendingCandidatesRef = useRef([]);

  // CONSTRUCTION SIMPLE DES CANDIDATS
  const buildIceCandidate = useCallback((candidate) => {
    if (!candidate?.candidate) {
      console.warn('⚠️ Candidat sans SDP');
      return null;
    }

    try {
      console.log('🎯 Construction candidat reçu:', {
        type: candidate.type,
        address: candidate.address
      });
      
      return new RTCIceCandidate({
        candidate: candidate.candidate,
        sdpMid: candidate.sdpMid,
        sdpMLineIndex: candidate.sdpMLineIndex
      });
    } catch (e) {
      console.error('❌ Erreur construction:', e);
      return null;
    }
  }, []);

  const _finishCall = useCallback((initiator = 'doctor') => {
    const duration = endCallAndNotify({ 
      roomId: activeCall?.roomId, 
      appointmentId: activeCall?.appointmentId 
    });

    setCallSummary({
      duration,
      patientName: activeCall?.fromUser ? 
        `${activeCall.fromUser.firstname} ${activeCall.fromUser.lastname}` : 
        'Patient'
    });

    setCallStatus('ended');
    setActiveCall(null);
    setPanel(null);
  }, [activeCall, endCallAndNotify]);

  useEffect(() => {
    const socket = initSocket();

    socket.on('incoming-call', (callData) => {
      console.log('📞 Appel entrant:', callData);
      setIncomingCalls(prev => [...prev, callData]);
      if (onIncomingCall) onIncomingCall();
    });

    // RÉCEPTION SIMPLIFIÉE DES CANDIDATS
    socket.on('ice-candidate', async ({ candidate, from }) => {
      console.log('📥 CANDIDAT REÇU - Type:', candidate?.type, 'Addr:', candidate?.address);

      if (!candidate?.candidate) return;

      const pc = peerConnectionRef.current;
      if (!pc) {
        pendingCandidatesRef.current.push(candidate);
        return;
      }

      const iceCandidate = buildIceCandidate(candidate);
      if (!iceCandidate) return;

      try {
        await pc.addIceCandidate(iceCandidate);
        console.log('✅ Candidat ajouté avec succès');
      } catch (e) {
        console.log('⚠️ Erreur ajout:', e.message);
        pendingCandidatesRef.current.push(candidate);
      }
    });

    socket.on('call-ended', () => _finishCall('patient'));
    socket.on('call-error', ({ message }) => setError(message));

    return () => {
      socket.off('incoming-call');
      socket.off('ice-candidate');
      socket.off('call-ended');
      socket.off('call-error');
    };
  }, [initSocket, _finishCall, buildIceCandidate]);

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

  const acceptCall = useCallback(async (call) => {
    console.log('📞 Acceptation appel - PATIENT:', call.fromUser?.firstname);
    
    setError('');
    setCallStatus('connecting');
    setActiveCall(call);
    setIncomingCalls(prev => prev.filter(c => c.from !== call.from));
    pendingCandidatesRef.current = [];

    try {
      const stream = await getLocalStream();
      const pc = createPeerConnection(call.roomId, { isInitiator: false });

      stream.getTracks().forEach(track => pc.addTrack(track, stream));

      console.log('📋 Set remote description (offer)');
      await pc.setRemoteDescription(new RTCSessionDescription(call.offer));

      console.log('📋 Create answer');
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      console.log('✅ Answer créée');

      // Traiter les candidats en attente
      if (pendingCandidatesRef.current.length > 0) {
        console.log(`📨 Traitement de ${pendingCandidatesRef.current.length} candidats en attente`);
        for (const c of pendingCandidatesRef.current) {
          const iceCandidate = buildIceCandidate(c);
          if (iceCandidate) {
            try {
              await pc.addIceCandidate(iceCandidate);
              console.log('✅ Candidat en attente ajouté');
            } catch (e) {}
          }
        }
        pendingCandidatesRef.current = [];
      }

      socketRef.current.emit('accept-call', {
        roomId: call.roomId,
        answer: pc.localDescription,
        callerId: call.from
      });

    } catch (err) {
      console.error('❌ Erreur:', err);
      setError(err.message);
      cleanupCall();
      setCallStatus('idle');
      setActiveCall(null);
    }
  }, [getLocalStream, createPeerConnection, buildIceCandidate, socketRef, cleanupCall]);

  const rejectCall = useCallback((call) => {
    socketRef.current?.emit('reject-call', { callerId: call.from });
    setIncomingCalls(prev => prev.filter(c => c.from !== call.from));
  }, [socketRef]);

  const sendChat = useCallback(() => {
    if (!chatInput.trim()) return;
    const msg = {
      type: 'chat',
      text: chatInput.trim(),
      sender: 'doctor',
      senderLabel: 'Médecin',
      ts: Date.now()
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
  }, []);

  return (
    <div style={{ padding: '1rem', fontFamily: 'sans-serif' }}>
      {/* DEBUG BAR */}
      <div style={{ 
        background: '#1a1a1a', 
        color: '#0f0', 
        padding: '0.5rem', 
        marginBottom: '1rem',
        fontSize: '0.8rem',
        fontFamily: 'monospace'
      }}>
        <strong>🔍 DEBUG:</strong> Status: {callStatus} | 
        ICE: {iceDebug.length} candidats |
        Derniers: {iceDebug.slice(-3).map(c => `${c.type} (${c.address})`).join(', ')}
      </div>

      {error && (
        <div style={{ background: '#fee', color: '#c00', padding: '1rem', marginBottom: '1rem' }}>
          ❌ {error}
        </div>
      )}

      {/* APPELS ENTRANTS */}
      {callStatus === 'idle' && !callSummary && (
        <div>
          <h3>📞 Appels entrants ({incomingCalls.length})</h3>
          {incomingCalls.length === 0 ? (
            <p>Aucun appel</p>
          ) : (
            incomingCalls.map(call => (
              <div key={call.from} style={{
                border: '2px solid #3b82f6', borderRadius: '8px', padding: '1rem', marginBottom: '0.5rem'
              }}>
                <p><strong>{call.fromUser?.firstname} {call.fromUser?.lastname}</strong></p>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button onClick={() => acceptCall(call)} style={{ background: '#10b981', color: 'white', padding: '0.5rem 1rem' }}>
                    ✅ Accepter
                  </button>
                  <button onClick={() => rejectCall(call)} style={{ background: '#ef4444', color: 'white', padding: '0.5rem 1rem' }}>
                    ❌ Refuser
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* VIDÉO */}
      {(callStatus === 'connecting' || callStatus === 'connected') && (
        <div style={{ position: 'relative', background: '#000', minHeight: '500px', borderRadius: '8px' }}>
          {callStatus === 'connecting' && (
            <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', color: 'white' }}>
              <p>Connexion en cours...</p>
            </div>
          )}

          <video ref={remoteVideoRef} autoPlay playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          <video ref={localVideoRef} autoPlay playsInline muted style={{
            position: 'absolute', bottom: '20px', right: '20px',
            width: '200px', height: '150px', borderRadius: '8px',
            objectFit: 'cover', border: '2px solid white', transform: 'scaleX(-1)'
          }} />

          {callStatus === 'connected' && (
            <div style={{ position: 'absolute', top: '20px', left: '20px', background: 'rgba(0,0,0,0.7)', color: 'white', padding: '0.5rem 1rem', borderRadius: '20px' }}>
              ⏱️ {formatDuration(callDuration)}
            </div>
          )}

          {/* Contrôles */}
          <div style={{
            position: 'absolute', bottom: '20px', left: '50%', transform: 'translateX(-50%)',
            display: 'flex', gap: '0.5rem', background: 'rgba(0,0,0,0.7)', padding: '0.75rem', borderRadius: '50px'
          }}>
            <button onClick={toggleVideo} style={{
              width: '48px', height: '48px', borderRadius: '50%',
              background: isVideoEnabled ? '#374151' : '#6b7280', color: 'white'
            }}>📹</button>
            <button onClick={toggleAudio} style={{
              width: '48px', height: '48px', borderRadius: '50%',
              background: isAudioEnabled ? '#374151' : '#6b7280', color: 'white'
            }}>🎤</button>
            <button onClick={() => setPanel(panel === 'chat' ? null : 'chat')} style={{
              width: '48px', height: '48px', borderRadius: '50%',
              background: panel === 'chat' ? '#3b82f6' : '#374151', color: 'white',
              position: 'relative'
            }}>
              💬
              {unread > 0 && (
                <span style={{
                  position: 'absolute', top: '-5px', right: '-5px',
                  background: '#ef4444', borderRadius: '50%', width: '20px', height: '20px',
                  fontSize: '0.7rem', display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>{unread}</span>
              )}
            </button>
            <button onClick={() => _finishCall('doctor')} style={{
              width: '56px', height: '56px', borderRadius: '50%',
              background: '#ef4444', color: 'white'
            }}>📞</button>
          </div>

          {/* Chat panel */}
          {panel === 'chat' && (
            <div style={{
              position: 'absolute', right: '20px', top: '20px', bottom: '100px',
              width: '300px', background: 'rgba(20,20,30,0.95)', borderRadius: '8px',
              display: 'flex', flexDirection: 'column'
            }}>
              <div style={{ padding: '1rem', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                <span style={{ color: 'white' }}>Chat</span>
                <button onClick={() => setPanel(null)} style={{ float: 'right', background: 'none', border: 'none', color: 'white' }}>✕</button>
              </div>
              <div style={{ flex: 1, overflowY: 'auto', padding: '1rem' }}>
                {chatMessages.map((msg, i) => (
                  <div key={i} style={{
                    alignSelf: msg.sender === 'doctor' ? 'flex-end' : 'flex-start',
                    background: msg.sender === 'doctor' ? '#3b82f6' : 'rgba(255,255,255,0.1)',
                    color: 'white', padding: '0.5rem', borderRadius: '8px', marginBottom: '0.5rem'
                  }}>
                    {msg.text}
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>
              <div style={{ padding: '1rem', display: 'flex', gap: '0.5rem' }}>
                <input
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && sendChat()}
                  style={{ flex: 1, padding: '0.5rem' }}
                />
                <button onClick={sendChat} style={{ background: '#3b82f6', color: 'white', padding: '0.5rem 1rem' }}>
                  Envoyer
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* RÉSUMÉ */}
      {callStatus === 'ended' && callSummary && (
        <div style={{ background: 'white', padding: '2rem', textAlign: 'center' }}>
          <h3>Consultation terminée</h3>
          <p>Durée: {formatDuration(callSummary.duration)}</p>
          <button onClick={reset}>Fermer</button>
        </div>
      )}
    </div>
  );
};

export default DoctorCalling;