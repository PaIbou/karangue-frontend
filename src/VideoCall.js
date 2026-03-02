import React, { useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';

const VideoCall = ({ appointmentId, userType, onEndCall }) => {
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [isCallActive, setIsCallActive] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('Initialisation...');
  
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const peerConnectionRef = useRef(null);
  const socketRef = useRef(null);

  const servers = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ]
  };

  useEffect(() => {
    // Connexion au serveur Socket.IO
    socketRef.current = io('http://localhost:5000');
    
    socketRef.current.emit('join-room', appointmentId);
    setConnectionStatus('En attente de connexion...');

    // Écouter les événements Socket.IO
    socketRef.current.on('user-connected', () => {
      setConnectionStatus('Utilisateur connecté, préparation de l\'appel...');
      if (userType === 'medecin') {
        initiateCall();
      }
    });

    socketRef.current.on('offer', handleReceiveOffer);
    socketRef.current.on('answer', handleReceiveAnswer);
    socketRef.current.on('ice-candidate', handleNewICECandidateMsg);
    socketRef.current.on('user-disconnected', handleUserDisconnected);

    return () => {
      cleanupCall();
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, [appointmentId]);

  const startLocalStream = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user'
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      
      setLocalStream(stream);
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      setConnectionStatus('Caméra et microphone activés');
      return stream;
    } catch (error) {
      console.error('Erreur d\'accès aux médias:', error);
      setConnectionStatus('Erreur: Impossible d\'accéder à la caméra/micro');
      alert('Veuillez autoriser l\'accès à votre caméra et microphone');
      return null;
    }
  };

  const createPeerConnection = () => {
    const peerConnection = new RTCPeerConnection(servers);

    peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        socketRef.current.emit('ice-candidate', {
          candidate: event.candidate,
          room: appointmentId
        });
      }
    };

    peerConnection.ontrack = (event) => {
      setRemoteStream(event.streams[0]);
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = event.streams[0];
      }
      setConnectionStatus('Connecté');
      setIsCallActive(true);
    };

    peerConnection.onconnectionstatechange = () => {
      console.log('Connection state:', peerConnection.connectionState);
      if (peerConnection.connectionState === 'connected') {
        setConnectionStatus('Connecté');
      } else if (peerConnection.connectionState === 'disconnected') {
        setConnectionStatus('Déconnecté');
      } else if (peerConnection.connectionState === 'failed') {
        setConnectionStatus('Échec de connexion');
      }
    };

    return peerConnection;
  };

  const initiateCall = async () => {
    const stream = await startLocalStream();
    if (!stream) return;

    peerConnectionRef.current = createPeerConnection();

    stream.getTracks().forEach(track => {
      peerConnectionRef.current.addTrack(track, stream);
    });

    const offer = await peerConnectionRef.current.createOffer();
    await peerConnectionRef.current.setLocalDescription(offer);

    socketRef.current.emit('offer', {
      offer: offer,
      room: appointmentId
    });
  };

  const handleReceiveOffer = async ({ offer }) => {
    const stream = await startLocalStream();
    if (!stream) return;

    peerConnectionRef.current = createPeerConnection();

    stream.getTracks().forEach(track => {
      peerConnectionRef.current.addTrack(track, stream);
    });

    await peerConnectionRef.current.setRemoteDescription(new RTCSessionDescription(offer));
    const answer = await peerConnectionRef.current.createAnswer();
    await peerConnectionRef.current.setLocalDescription(answer);

    socketRef.current.emit('answer', {
      answer: answer,
      room: appointmentId
    });
  };

  const handleReceiveAnswer = async ({ answer }) => {
    await peerConnectionRef.current.setRemoteDescription(new RTCSessionDescription(answer));
  };

  const handleNewICECandidateMsg = async ({ candidate }) => {
    try {
      await peerConnectionRef.current.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (error) {
      console.error('Erreur lors de l\'ajout du candidat ICE:', error);
    }
  };

  const handleUserDisconnected = () => {
    setConnectionStatus('L\'autre participant s\'est déconnecté');
    setIsCallActive(false);
  };

  const toggleMute = () => {
    if (localStream) {
      localStream.getAudioTracks().forEach(track => {
        track.enabled = !track.enabled;
      });
      setIsMuted(!isMuted);
    }
  };

  const toggleVideo = () => {
    if (localStream) {
      localStream.getVideoTracks().forEach(track => {
        track.enabled = !track.enabled;
      });
      setIsVideoOff(!isVideoOff);
    }
  };

  const cleanupCall = () => {
    if (localStream) {
      localStream.getTracks().forEach(track => track.stop());
    }
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
    }
    setLocalStream(null);
    setRemoteStream(null);
    setIsCallActive(false);
  };

  const handleEndCall = () => {
    cleanupCall();
    socketRef.current.emit('end-call', appointmentId);
    if (onEndCall) onEndCall();
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: '#1F2937',
      zIndex: 9999,
      display: 'flex',
      flexDirection: 'column'
    }}>
      {/* En-tête */}
      <div style={{
        padding: '1rem 2rem',
        backgroundColor: '#111827',
        color: 'white',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        boxShadow: '0 2px 4px rgba(0,0,0,0.3)'
      }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '600' }}>
            <i className="fas fa-video" style={{ marginRight: '0.5rem' }}></i>
            Consultation Vidéo
          </h3>
          <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.875rem', color: '#9CA3AF' }}>
            {connectionStatus}
          </p>
        </div>
        <div style={{
          padding: '0.5rem 1rem',
          backgroundColor: isCallActive ? '#10B981' : '#F59E0B',
          borderRadius: '20px',
          fontSize: '0.875rem',
          fontWeight: '600'
        }}>
          {isCallActive ? '● En ligne' : '○ En attente'}
        </div>
      </div>

      {/* Zone vidéo */}
      <div style={{
        flex: 1,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '1rem',
        gap: '1rem',
        position: 'relative'
      }}>
        {/* Vidéo distante (principale) */}
        <div style={{
          flex: 1,
          height: '100%',
          backgroundColor: '#374151',
          borderRadius: '12px',
          overflow: 'hidden',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}>
          {remoteStream ? (
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover'
              }}
            />
          ) : (
            <div style={{
              textAlign: 'center',
              color: '#9CA3AF'
            }}>
              <i className="fas fa-user-circle" style={{ fontSize: '4rem', marginBottom: '1rem' }}></i>
              <p>En attente du participant...</p>
            </div>
          )}
        </div>

        {/* Vidéo locale (miniature) */}
        <div style={{
          position: 'absolute',
          bottom: '2rem',
          right: '2rem',
          width: '300px',
          height: '225px',
          backgroundColor: '#374151',
          borderRadius: '12px',
          overflow: 'hidden',
          border: '3px solid #10B981',
          boxShadow: '0 4px 6px rgba(0,0,0,0.3)'
        }}>
          {localStream ? (
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                transform: 'scaleX(-1)' // Effet miroir
              }}
            />
          ) : (
            <div style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#9CA3AF'
            }}>
              <i className="fas fa-video-slash" style={{ fontSize: '2rem' }}></i>
            </div>
          )}
          {isVideoOff && (
            <div style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: '#1F2937',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white'
            }}>
              <i className="fas fa-video-slash" style={{ fontSize: '2rem' }}></i>
            </div>
          )}
          <div style={{
            position: 'absolute',
            bottom: '0.5rem',
            left: '0.5rem',
            backgroundColor: 'rgba(0,0,0,0.7)',
            color: 'white',
            padding: '0.25rem 0.75rem',
            borderRadius: '4px',
            fontSize: '0.75rem',
            fontWeight: '600'
          }}>
            Vous
          </div>
        </div>
      </div>

      {/* Contrôles */}
      <div style={{
        padding: '1.5rem 2rem',
        backgroundColor: '#111827',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        gap: '1rem',
        boxShadow: '0 -2px 4px rgba(0,0,0,0.3)'
      }}>
        <button
          onClick={toggleMute}
          style={{
            width: '60px',
            height: '60px',
            borderRadius: '50%',
            border: 'none',
            backgroundColor: isMuted ? '#EF4444' : '#374151',
            color: 'white',
            cursor: 'pointer',
            fontSize: '1.5rem',
            transition: 'all 0.2s ease',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
          title={isMuted ? 'Activer le micro' : 'Couper le micro'}
        >
          <i className={`fas fa-microphone${isMuted ? '-slash' : ''}`}></i>
        </button>

        <button
          onClick={toggleVideo}
          style={{
            width: '60px',
            height: '60px',
            borderRadius: '50%',
            border: 'none',
            backgroundColor: isVideoOff ? '#EF4444' : '#374151',
            color: 'white',
            cursor: 'pointer',
            fontSize: '1.5rem',
            transition: 'all 0.2s ease',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
          title={isVideoOff ? 'Activer la caméra' : 'Désactiver la caméra'}
        >
          <i className={`fas fa-video${isVideoOff ? '-slash' : ''}`}></i>
        </button>

        <button
          onClick={handleEndCall}
          style={{
            width: '70px',
            height: '70px',
            borderRadius: '50%',
            border: 'none',
            backgroundColor: '#DC2626',
            color: 'white',
            cursor: 'pointer',
            fontSize: '1.75rem',
            transition: 'all 0.2s ease',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 'bold'
          }}
          title="Terminer l'appel"
        >
          <i className="fas fa-phone-slash"></i>
        </button>
      </div>

      <style>{`
        @import url('https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css');
        
        button:hover {
          transform: scale(1.05);
          box-shadow: 0 4px 8px rgba(0,0,0,0.3);
        }
        
        button:active {
          transform: scale(0.95);
        }
      `}</style>
    </div>
  );
};

export default VideoCall;