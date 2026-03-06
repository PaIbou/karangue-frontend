// DoctorCalling.js - VERSION SIMPLIFIÉE AVEC LOGS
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

  // États
  const [incomingCalls, setIncomingCalls] = useState([]);
  const [activeCall, setActiveCall] = useState(null);
  const [callSummary, setCallSummary] = useState(null);
  const [panel, setPanel] = useState(null);
  
  // Chat
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [unread, setUnread] = useState(0);
  const chatEndRef = useRef(null);

  // Candidats en attente
  const pendingCandidatesRef = useRef([]);

  // =====================================================
  // BUILD ICE CANDIDATE (ULTRA SIMPLE)
  // =====================================================
  const buildIceCandidate = useCallback((candidate) => {
    if (!candidate?.candidate) {
      console.warn('⚠️ Candidat sans chaîne SDP');
      return null;
    }

    try {
      const iceCandidate = new RTCIceCandidate({
        candidate: candidate.candidate,
        sdpMid: candidate.sdpMid,
        sdpMLineIndex: candidate.sdpMLineIndex
      });
      
      console.log('✅ Candidat construit:', {
        type: candidate.type,
        address: candidate.address,
        protocol: candidate.protocol
      });
      
      return iceCandidate;
    } catch (e) {
      console.error('❌ Erreur construction candidat:', e);
      return null;
    }
  }, []);

  // =====================================================
  // FIN D'APPEL
  // =====================================================
  const _finishCall = useCallback((initiator = 'doctor') => {
    console.log(`📞 Fin d'appel - Initiateur: ${initiator}`);
    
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
  }, [activeCall, endCallAndNotify, setCallStatus]);

  // =====================================================
  // INIT SOCKET
  // =====================================================
  useEffect(() => {
    console.log('🔄 Initialisation socket...');
    const socket = initSocket();

    // Appel entrant
    socket.on('incoming-call', (callData) => {
      console.log('📞 Appel entrant reçu:', callData);
      setIncomingCalls(prev => [...prev, callData]);
      if (onIncomingCall) onIncomingCall();
    });

    // Candidat ICE reçu
    socket.on('ice-candidate', async ({ candidate, from }) => {
      console.log('📨 Candidat ICE reçu du patient:', {
        type: candidate?.type,
        address: candidate?.address,
        protocol: candidate?.protocol,
        from
      });

      if (!candidate?.candidate) {
        console.warn('⚠️ Candidat sans SDP');
        return;
      }

      const pc = peerConnectionRef.current;
      
      if (!pc) {
        console.log('⏳ Mise en attente du candidat');
        pendingCandidatesRef.current.push(candidate);
        return;
      }

      const iceCandidate = buildIceCandidate(candidate);
      if (!iceCandidate) return;

      try {
        await pc.addIceCandidate(iceCandidate);
        console.log('✅ Candidat ajouté à la PeerConnection');
      } catch (e) {
        console.error('❌ Erreur ajout candidat:', {
          error: e.message,
          signalingState: pc?.signalingState
        });
        pendingCandidatesRef.current.push(candidate);
      }
    });

    // Appel accepté
    socket.on('call-accepted', (data) => {
      console.log('✅ Appel accepté par le médecin:', data);
    });

    // Appel rejeté
    socket.on('call-rejected', (data) => {
      console.log('❌ Appel rejeté:', data);
    });

    // Appel terminé
    socket.on('call-ended', () => {
      console.log('📞 Appel terminé par le patient');
      _finishCall('patient');
    });

    socket.on('call-error', ({ message }) => {
      console.error('❌ Erreur appel:', message);
      setError(message);
    });

    return () => {
      socket.off('incoming-call');
      socket.off('ice-candidate');
      socket.off('call-accepted');
      socket.off('call-rejected');
      socket.off('call-ended');
      socket.off('call-error');
    };
  }, [initSocket, _finishCall, buildIceCandidate, setError, onIncomingCall]);

  // =====================================================
  // DATA CHANNEL MESSAGES
  // =====================================================
  useEffect(() => {
    onMessageRef.current = (msg) => {
      console.log('💬 Message reçu:', msg);
      if (msg.type === 'chat') {
        setChatMessages(prev => [...prev, msg]);
        if (panel !== 'chat') setUnread(n => n + 1);
      }
    };
  }, [panel, onMessageRef]);

  // Scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // =====================================================
  // ACCEPTER UN APPEL
  // =====================================================
  const acceptCall = useCallback(async (call) => {
    console.log('📞 Acceptation appel:', call);
    
    setError('');
    setCallStatus('connecting');
    setActiveCall(call);
    setIncomingCalls(prev => prev.filter(c => c.from !== call.from));
    setChatMessages([]);
    pendingCandidatesRef.current = [];

    try {
      // 1. Obtenir le flux local
      console.log('📹 Étape 1: Obtention flux local');
      const stream = await getLocalStream();

      // 2. Créer PeerConnection
      console.log('🔧 Étape 2: Création PeerConnection');
      const pc = createPeerConnection(call.roomId, { isInitiator: false });

      // 3. Ajouter les tracks
      console.log('📹 Étape 3: Ajout des tracks');
      stream.getTracks().forEach(track => {
        console.log(`   - Track ${track.kind} ajoutée`);
        pc.addTrack(track, stream);
      });

      // 4. Set remote description (offer du patient)
      console.log('📋 Étape 4: SetRemoteDescription');
      await pc.setRemoteDescription(new RTCSessionDescription(call.offer));
      console.log('   ✅ Remote description set');

      // 5. Créer answer
      console.log('📋 Étape 5: Création answer');
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      console.log('   ✅ Answer créée et set');

      // 6. Traiter les candidats en attente
      if (pendingCandidatesRef.current.length > 0) {
        console.log(`📨 Étape 6: Traitement de ${pendingCandidatesRef.current.length} candidats en attente`);
        for (const c of pendingCandidatesRef.current) {
          const iceCandidate = buildIceCandidate(c);
          if (iceCandidate) {
            try {
              await pc.addIceCandidate(iceCandidate);
              console.log('   ✅ Candidat en attente ajouté');
            } catch (e) {
              console.warn('   ❌ Erreur ajout candidat en attente:', e.message);
            }
          }
        }
        pendingCandidatesRef.current = [];
      }

      // 7. Envoyer l'answer au patient
      console.log('📤 Étape 7: Envoi answer au patient');
      socketRef.current.emit('accept-call', {
        roomId: call.roomId,
        answer: pc.localDescription,
        callerId: call.from
      });

      console.log('🎉 Appel accepté, en attente de connexion...');

    } catch (err) {
      console.error('❌ Erreur acceptation appel:', err);
      setError(err.message || "Impossible d'accepter l'appel");
      cleanupCall();
      setCallStatus('idle');
      setActiveCall(null);
    }
  }, [getLocalStream, createPeerConnection, buildIceCandidate, socketRef, setError, cleanupCall]);

  // =====================================================
  // REFUSER UN APPEL
  // =====================================================
  const rejectCall = useCallback((call) => {
    console.log('📞 Refus appel:', call);
    socketRef.current?.emit('reject-call', { callerId: call.from });
    setIncomingCalls(prev => prev.filter(c => c.from !== call.from));
  }, [socketRef]);

  // =====================================================
  // ENVOYER MESSAGE CHAT
  // =====================================================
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

  // =====================================================
  // RÉINITIALISATION
  // =====================================================
  const reset = useCallback(() => {
    console.log('🔄 Réinitialisation');
    setCallSummary(null);
    setCallStatus('idle');
    setChatMessages([]);
  }, [setCallStatus]);

  // =====================================================
  // RENDER
  // =====================================================
  return (
    <div style={{ padding: '1rem', fontFamily: 'sans-serif' }}>
      {/* Barre de debug */}
      <div style={{ 
        background: '#1a1a1a', 
        color: '#0f0', 
        padding: '0.5rem', 
        marginBottom: '1rem',
        fontSize: '0.8rem',
        fontFamily: 'monospace',
        maxHeight: '150px',
        overflow: 'auto'
      }}>
        <div><strong>🔍 DEBUG:</strong></div>
        <div>Status: {callStatus}</div>
        <div>ICE Debug: {iceDebug.length} candidats</div>
        <div>Derniers candidats: {iceDebug.slice(-3).map(c => `${c.type} (${c.address})`).join(', ')}</div>
      </div>

      {/* Messages d'erreur */}
      {error && (
        <div style={{ 
          background: '#fee', 
          color: '#c00', 
          padding: '1rem',
          marginBottom: '1rem',
          borderRadius: '4px'
        }}>
          ❌ {error}
        </div>
      )}

      {/* Appels entrants */}
      {callStatus === 'idle' && !callSummary && (
        <div>
          <h3>📞 Appels entrants ({incomingCalls.length})</h3>
          {incomingCalls.length === 0 ? (
            <p>Aucun appel entrant</p>
          ) : (
            incomingCalls.map(call => (
              <div key={call.from} style={{
                border: '2px solid #3b82f6',
                borderRadius: '8px',
                padding: '1rem',
                marginBottom: '0.5rem',
                background: '#f0f9ff'
              }}>
                <p><strong>{call.fromUser?.firstname} {call.fromUser?.lastname}</strong></p>
                <p>Appel vidéo entrant...</p>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button onClick={() => acceptCall(call)} style={{
                    background: '#10b981',
                    color: 'white',
                    border: 'none',
                    padding: '0.5rem 1rem',
                    borderRadius: '4px',
                    cursor: 'pointer'
                  }}>
                    ✅ Accepter
                  </button>
                  <button onClick={() => rejectCall(call)} style={{
                    background: '#ef4444',
                    color: 'white',
                    border: 'none',
                    padding: '0.5rem 1rem',
                    borderRadius: '4px',
                    cursor: 'pointer'
                  }}>
                    ❌ Refuser
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Écran vidéo */}
      {(callStatus === 'connecting' || callStatus === 'connected') && (
        <div style={{ position: 'relative', background: '#000', minHeight: '500px', borderRadius: '8px', overflow: 'hidden' }}>
          {callStatus === 'connecting' && (
            <div style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              color: 'white',
              textAlign: 'center'
            }}>
              <div style={{ fontSize: '2rem', marginBottom: '1rem' }}>🔄</div>
              <p>Connexion en cours...</p>
            </div>
          )}

          {/* Vidéo distante */}
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              background: '#111'
            }}
          />

          {/* Vidéo locale (picture-in-picture) */}
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            style={{
              position: 'absolute',
              bottom: '20px',
              right: '20px',
              width: '200px',
              height: '150px',
              borderRadius: '8px',
              objectFit: 'cover',
              border: '2px solid white',
              transform: 'scaleX(-1)',
              background: '#222'
            }}
          />

          {/* Timer */}
          {callStatus === 'connected' && (
            <div style={{
              position: 'absolute',
              top: '20px',
              left: '20px',
              background: 'rgba(0,0,0,0.7)',
              color: 'white',
              padding: '0.5rem 1rem',
              borderRadius: '20px'
            }}>
              ⏱️ {formatDuration(callDuration)}
            </div>
          )}

          {/* Contrôles */}
          <div style={{
            position: 'absolute',
            bottom: '20px',
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            gap: '0.5rem',
            background: 'rgba(0,0,0,0.7)',
            padding: '0.75rem',
            borderRadius: '50px'
          }}>
            <button
              onClick={toggleVideo}
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '50%',
                border: 'none',
                background: isVideoEnabled ? '#374151' : '#6b7280',
                color: 'white',
                cursor: 'pointer',
                fontSize: '1.2rem'
              }}
            >
              📹
            </button>
            <button
              onClick={toggleAudio}
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '50%',
                border: 'none',
                background: isAudioEnabled ? '#374151' : '#6b7280',
                color: 'white',
                cursor: 'pointer',
                fontSize: '1.2rem'
              }}
            >
              🎤
            </button>
            <button
              onClick={() => setPanel(panel === 'chat' ? null : 'chat')}
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '50%',
                border: 'none',
                background: panel === 'chat' ? '#3b82f6' : '#374151',
                color: 'white',
                cursor: 'pointer',
                fontSize: '1.2rem',
                position: 'relative'
              }}
            >
              💬
              {unread > 0 && (
                <span style={{
                  position: 'absolute',
                  top: '-5px',
                  right: '-5px',
                  background: '#ef4444',
                  color: 'white',
                  borderRadius: '50%',
                  width: '20px',
                  height: '20px',
                  fontSize: '0.7rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  {unread}
                </span>
              )}
            </button>
            <button
              onClick={() => _finishCall('doctor')}
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                border: 'none',
                background: '#ef4444',
                color: 'white',
                cursor: 'pointer',
                fontSize: '1.2rem'
              }}
            >
              📞
            </button>
          </div>

          {/* Panneau chat */}
          {panel === 'chat' && (
            <div style={{
              position: 'absolute',
              right: '20px',
              top: '20px',
              bottom: '100px',
              width: '300px',
              background: 'rgba(20,20,30,0.95)',
              borderRadius: '8px',
              display: 'flex',
              flexDirection: 'column',
              border: '1px solid rgba(255,255,255,0.1)'
            }}>
              <div style={{
                padding: '1rem',
                borderBottom: '1px solid rgba(255,255,255,0.1)',
                display: 'flex',
                justifyContent: 'space-between'
              }}>
                <span style={{ color: 'white', fontWeight: 'bold' }}>Chat</span>
                <button
                  onClick={() => setPanel(null)}
                  style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer' }}
                >
                  ✕
                </button>
              </div>
              <div style={{
                flex: 1,
                overflowY: 'auto',
                padding: '1rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem'
              }}>
                {chatMessages.length === 0 ? (
                  <p style={{ color: 'rgba(255,255,255,0.5)', textAlign: 'center' }}>
                    Aucun message
                  </p>
                ) : (
                  chatMessages.map((msg, i) => (
                    <div
                      key={i}
                      style={{
                        alignSelf: msg.sender === 'doctor' ? 'flex-end' : 'flex-start',
                        maxWidth: '80%',
                        padding: '0.5rem 0.75rem',
                        borderRadius: '8px',
                        background: msg.sender === 'doctor' ? '#3b82f6' : 'rgba(255,255,255,0.1)',
                        color: 'white',
                        fontSize: '0.9rem'
                      }}
                    >
                      {msg.sender !== 'doctor' && (
                        <div style={{ fontSize: '0.7rem', opacity: 0.7, marginBottom: '0.2rem' }}>
                          {msg.senderLabel}
                        </div>
                      )}
                      {msg.text}
                    </div>
                  ))
                )}
                <div ref={chatEndRef} />
              </div>
              <div style={{
                padding: '1rem',
                borderTop: '1px solid rgba(255,255,255,0.1)',
                display: 'flex',
                gap: '0.5rem'
              }}>
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendChat()}
                  placeholder="Écrire un message..."
                  style={{
                    flex: 1,
                    padding: '0.5rem',
                    borderRadius: '4px',
                    border: '1px solid rgba(255,255,255,0.2)',
                    background: 'rgba(255,255,255,0.1)',
                    color: 'white'
                  }}
                />
                <button
                  onClick={sendChat}
                  style={{
                    padding: '0.5rem 1rem',
                    background: '#3b82f6',
                    border: 'none',
                    borderRadius: '4px',
                    color: 'white',
                    cursor: 'pointer'
                  }}
                >
                  Envoyer
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Résumé */}
      {callStatus === 'ended' && callSummary && (
        <div style={{
          background: 'white',
          borderRadius: '8px',
          padding: '2rem',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>✅</div>
          <h3>Consultation terminée</h3>
          <p>Durée: {formatDuration(callSummary.duration)}</p>
          <button
            onClick={reset}
            style={{
              background: '#3b82f6',
              color: 'white',
              border: 'none',
              padding: '0.5rem 1rem',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
          >
            Fermer
          </button>
        </div>
      )}
    </div>
  );
};

export default DoctorCalling;