// PatientCalling.js - VERSION NETTOYÉE (juste la politesse)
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

// ⏰ Fenêtre de consultation : 30 min avant / 10 min après
const isAppointmentSoon = (date) => {
  const diff = (new Date(date) - new Date()) / 60000;
  return diff >= -30 && diff <= 10;
};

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

  const [appointments, setAppointments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentCall, setCurrentCall] = useState(null);
  const [callSummary, setCallSummary] = useState(null);
  const [waitStep, setWaitStep] = useState(0);
  const [timeoutPct, setTimeoutPct] = useState(100);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [unread, setUnread] = useState(0);
  const chatEndRef = useRef(null);
  const timeoutRef = useRef(null);
  const progressRef = useRef(null);
  const candidateCountRef = useRef(0);

  // 📹 Forcer l'affichage des vidéos
  useEffect(() => {
    if (callStatus === 'connected') {
      if (localStreamRef.current && localVideoRef.current && !localVideoRef.current.srcObject) {
        localVideoRef.current.srcObject = localStreamRef.current;
        localVideoRef.current.play().catch(() => {});
      }
      if (remoteStreamRef.current && remoteVideoRef.current && !remoteVideoRef.current.srcObject) {
        remoteVideoRef.current.srcObject = remoteStreamRef.current;
        remoteVideoRef.current.play().catch(() => {});
      }
    }
  }, [callStatus, localStreamRef.current, remoteStreamRef.current]);

  // 🔌 Socket listeners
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

    socket.on('call-seen', () => setWaitStep(1));

    socket.on('ice-candidate', async ({ candidate }) => {
      if (!candidate?.candidate) return;

      const pc = peerConnectionRef.current;
      if (!pc) return;

      try {
        await pc.addIceCandidate({
          candidate: candidate.candidate,
          sdpMid: candidate.sdpMid,
          sdpMLineIndex: candidate.sdpMLineIndex
        });
      } catch (e) {}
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

  // 💬 Chat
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

  // 📅 Charger les rendez-vous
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

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  // ⏱️ Gestion des timers
  const clearTimers = useCallback(() => {
    clearTimeout(timeoutRef.current);
    clearInterval(progressRef.current);
    timeoutRef.current = null;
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

  // 📞 Démarrer un appel
  const startCall = useCallback(async (doctor, appointment) => {
    setError('');
    setCallStatus('calling');
    setWaitStep(0);
    setCurrentCall({ doctor, appointment, roomId: `room_${appointment._id}` });
    candidateCountRef.current = 0;

    try {
      const stream = await getLocalStream();
      const pc = createPeerConnection(`room_${appointment._id}`, { isInitiator: true });
      
      stream.getTracks().forEach(track => pc.addTrack(track, stream));

      const offer = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true
      });

      await pc.setLocalDescription(offer);

      socketRef.current.emit('call-user', {
        doctorId: doctor._id,
        appointmentId: appointment._id,
        offer: pc.localDescription
      });

      startTimers();

    } catch (err) {
      const msg = err.name === 'NotAllowedError' ? 'Permissions caméra/micro refusées.'
                : err.name === 'NotFoundError'   ? 'Aucune caméra ou micro détecté.'
                : "Impossible de démarrer l'appel";
      setError(msg);
      clearTimers();
      cleanupCall();
      setCallStatus('idle');
      setCurrentCall(null);
    }
  }, [getLocalStream, createPeerConnection, socketRef, startTimers, clearTimers, cleanupCall]);

  // 📴 Fin d'appel
  const _finishCall = useCallback((initiator = 'patient') => {
    clearTimers();
    const duration = endCallAndNotify({
      roomId: currentCall?.roomId,
      appointmentId: currentCall?.appointment?._id
    });
    setCallSummary({ duration, doctor: currentCall?.doctor });
    setCallStatus('ended');
    setCurrentCall(null);
    setChatOpen(false);
    setUnread(0);
  }, [currentCall, clearTimers, endCallAndNotify]);

  // ❌ Annuler l'appel
  const cancelCall = useCallback(() => {
    clearTimers();
    if (currentCall?.roomId) {
      socketRef.current?.emit('end-call', { roomId: currentCall.roomId });
    }
    cleanupCall();
    setCallStatus('idle');
    setCurrentCall(null);
  }, [currentCall, clearTimers, cleanupCall, socketRef]);

  // 💬 Envoyer un message
  const sendChat = useCallback(() => {
    if (!chatInput.trim()) return;
    const msg = {
      type: 'chat',
      text: chatInput.trim(),
      sender: 'patient',
      senderLabel: 'Patient',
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

  // 🎨 Rendu
  return (
    <div style={{ padding: '1rem', fontFamily: 'sans-serif' }}>
      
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

      {/* 📋 Liste des rendez-vous */}
      {callStatus === 'idle' && !callSummary && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
            <h3>📋 Mes consultations à venir (24h)</h3>
            <button onClick={fetchAppointments}>Actualiser</button>
          </div>

          {isLoading ? (
            <p>Chargement...</p>
          ) : appointments.length === 0 ? (
            <p>Aucun rendez-vous</p>
          ) : (
            appointments.map(apt => {
              const diff = (new Date(apt.date) - new Date()) / 60000;
              const isSoon = diff >= -30 && diff <= 10;

              return (
                <div key={apt._id} style={{
                  border: `2px solid ${isSoon ? '#10b981' : '#e5e7eb'}`,
                  borderRadius: '8px',
                  padding: '1rem',
                  marginBottom: '1rem',
                  background: isSoon ? '#f0fdf4' : 'white'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.5rem' }}>
                    <div style={{
                      width: '48px',
                      height: '48px',
                      borderRadius: '50%',
                      background: '#3b82f6',
                      color: 'white',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '1.2rem',
                      fontWeight: 'bold'
                    }}>
                      {apt.doctor.firstname?.[0]}{apt.doctor.lastname?.[0]}
                    </div>
                    <div>
                      <p style={{ margin: 0, fontWeight: 'bold' }}>
                        Dr. {apt.doctor.firstname} {apt.doctor.lastname}
                      </p>
                      <p style={{ margin: 0, fontSize: '0.9rem', color: '#666' }}>
                        {apt.doctor.speciality}
                      </p>
                    </div>
                  </div>

                  <p style={{ fontSize: '0.9rem', color: '#666' }}>
                    {new Date(apt.date).toLocaleString('fr-FR', {
                      weekday: 'long', day: 'numeric', month: 'long',
                      hour: '2-digit', minute: '2-digit'
                    })}
                  </p>

                  {isSoon && (
                    <p style={{ color: '#10b981', fontSize: '0.9rem', marginBottom: '0.5rem' }}>
                      ✓ Consultation disponible maintenant
                    </p>
                  )}

                  <button
                    onClick={() => startCall(apt.doctor, apt)}
                    disabled={!isSoon}
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      background: isSoon ? '#10b981' : '#e5e7eb',
                      color: isSoon ? 'white' : '#9ca3af',
                      border: 'none',
                      borderRadius: '4px',
                      cursor: isSoon ? 'pointer' : 'not-allowed',
                      fontWeight: 'bold'
                    }}
                  >
                    {isSoon ? '📞 Démarrer la consultation' : '⏳ Pas encore disponible'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ⏳ Salle d'attente */}
      {callStatus === 'calling' && currentCall && (
        <div style={{
          background: 'linear-gradient(135deg, #0f172a, #1e3a5f)',
          borderRadius: '16px',
          padding: '2rem',
          textAlign: 'center',
          color: 'white'
        }}>
          <div style={{
            width: '96px',
            height: '96px',
            borderRadius: '50%',
            background: '#3b82f6',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '2.2rem',
            fontWeight: 'bold',
            margin: '0 auto 1rem'
          }}>
            {currentCall.doctor.firstname?.[0]}{currentCall.doctor.lastname?.[0]}
          </div>
          
          <h3>Dr. {currentCall.doctor.firstname} {currentCall.doctor.lastname}</h3>
          <p style={{ color: 'rgba(255,255,255,0.7)' }}>{currentCall.doctor.speciality}</p>

          <div style={{ margin: '2rem auto', maxWidth: '300px' }}>
            {[
              { label: 'Notification envoyée', done: waitStep >= 0 },
              { label: 'Médecin averti', done: waitStep >= 1 },
              { label: 'Connexion en cours...', done: waitStep >= 2 }
            ].map((step, i) => (
              <div key={i} style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: '0.5rem',
                borderRadius: '8px',
                marginBottom: '0.25rem',
                background: step.done ? 'rgba(16,185,129,0.2)' : 'rgba(255,255,255,0.05)',
                color: step.done ? '#a7f3d0' : 'rgba(255,255,255,0.5)'
              }}>
                <span>{step.done ? '✓' : '○'}</span>
                <span>{step.label}</span>
              </div>
            ))}
          </div>

          <div style={{ maxWidth: '300px', margin: '1rem auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'rgba(255,255,255,0.5)' }}>
              <span>Expiration</span>
              <span>{Math.round(timeoutPct * CALL_TIMEOUT_SEC / 100)}s</span>
            </div>
            <div style={{
              height: '4px',
              background: 'rgba(255,255,255,0.1)',
              borderRadius: '2px',
              overflow: 'hidden'
            }}>
              <div style={{
                height: '100%',
                width: `${timeoutPct}%`,
                background: 'linear-gradient(90deg, #10b981, #3b82f6)',
                transition: 'width 0.5s linear'
              }} />
            </div>
          </div>

          <button
            onClick={cancelCall}
            style={{
              padding: '0.75rem 1.5rem',
              background: 'rgba(239,68,68,0.2)',
              color: '#fca5a5',
              border: 'none',
              borderRadius: '50px',
              cursor: 'pointer',
              fontSize: '0.9rem'
            }}
          >
            ❌ Annuler l'appel
          </button>
        </div>
      )}

      {/* 📹 Écran vidéo */}
      {callStatus === 'connected' && (
        <div style={{ 
          position: 'relative', 
          background: '#000', 
          minHeight: '600px', 
          borderRadius: '8px',
          overflow: 'hidden'
        }}>
          <video 
            ref={remoteVideoRef} 
            autoPlay 
            playsInline 
            style={{ 
              width: '100%', 
              height: '100%', 
              minHeight: '600px',
              objectFit: 'cover',
              background: '#1a1a1a'
            }} 
          />
          
          <video 
            ref={localVideoRef} 
            autoPlay 
            playsInline 
            muted
            style={{
              position: 'absolute',
              bottom: '20px',
              right: '20px',
              width: '160px',
              height: '120px',
              borderRadius: '8px',
              objectFit: 'cover',
              border: '2px solid white',
              transform: 'scaleX(-1)',
              background: '#222',
              zIndex: 10
            }}
          />

          <div style={{ 
            position: 'absolute', 
            top: '20px', 
            left: '20px', 
            background: 'rgba(0,0,0,0.7)', 
            color: 'white', 
            padding: '0.5rem 1rem', 
            borderRadius: '20px',
            zIndex: 20
          }}>
            ⏱️ {formatDuration(callDuration)}
          </div>

          <div style={{
            position: 'absolute',
            bottom: '20px',
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            gap: '0.75rem',
            background: 'rgba(0,0,0,0.8)',
            padding: '0.75rem 1.5rem',
            borderRadius: '50px',
            zIndex: 20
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
              onClick={() => setChatOpen(!chatOpen)}
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '50%',
                border: 'none',
                background: chatOpen ? '#3b82f6' : '#374151',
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
              onClick={() => _finishCall('patient')}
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

          {chatOpen && (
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
              border: '1px solid rgba(255,255,255,0.1)',
              zIndex: 30
            }}>
              <div style={{
                padding: '1rem',
                borderBottom: '1px solid rgba(255,255,255,0.1)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <span style={{ color: 'white', fontWeight: 'bold' }}>Chat</span>
                <button 
                  onClick={() => setChatOpen(false)}
                  style={{ 
                    background: 'none', 
                    border: 'none', 
                    color: 'white', 
                    cursor: 'pointer',
                    fontSize: '1.2rem'
                  }}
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
                        alignSelf: msg.sender === 'patient' ? 'flex-end' : 'flex-start',
                        maxWidth: '80%',
                        padding: '0.5rem 0.75rem',
                        borderRadius: '8px',
                        background: msg.sender === 'patient' ? '#3b82f6' : 'rgba(255,255,255,0.1)',
                        color: 'white',
                        fontSize: '0.9rem'
                      }}
                    >
                      {msg.sender !== 'patient' && (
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
                    color: 'white',
                    outline: 'none'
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

      {/* ✅ Résumé post-consultation */}
      {callStatus === 'ended' && callSummary && (
        <div style={{
          background: 'white',
          borderRadius: '8px',
          padding: '2rem',
          textAlign: 'center',
          maxWidth: '400px',
          margin: '2rem auto'
        }}>
          <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>✅</div>
          <h3>Consultation terminée</h3>
          {callSummary.doctor && (
            <p>Avec Dr. {callSummary.doctor.firstname} {callSummary.doctor.lastname}</p>
          )}
          <p>Durée: {formatDuration(callSummary.duration)}</p>
          <button
            onClick={reset}
            style={{
              background: '#3b82f6',
              color: 'white',
              border: 'none',
              padding: '0.5rem 1rem',
              borderRadius: '4px',
              cursor: 'pointer',
              marginTop: '1rem'
            }}
          >
            Fermer
          </button>
        </div>
      )}
    </div>
  );
};

export default PatientCalling;