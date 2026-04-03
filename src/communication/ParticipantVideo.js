// communication/ParticipantVideo.js
//
// ─── COMPATIBILITÉ DOUBLE MODE ───────────────────────────────────────────────
//
//  Mode P2P  (DoctorCalling / PatientCalling) :
//    → passer prop  stream={MediaStream}
//    → comportement IDENTIQUE à l'ancienne version — rien ne casse
//
//  Mode SFU  (CommunicationRoom / LiveKit) :
//    → passer prop  videoTrack={RemoteVideoTrack | LocalVideoTrack}
//                   audioTrack={RemoteAudioTrack | LocalAudioTrack}   (optionnel)
//    → le composant attache les tracks LiveKit sur l'élément <video>/<audio>
//
// ─────────────────────────────────────────────────────────────────────────────

import React, { useEffect, useRef, useState } from 'react';

const ParticipantVideo = ({
  // ── Mode P2P ──────────────────────────────────────────────────────────────
  stream,        // MediaStream  (DoctorCalling / PatientCalling)
  videoRef,      // ref externe pour le participant local en mode P2P
  isLocal,       // true = participant local (miroir + muted)

  // ── Mode LiveKit SFU ──────────────────────────────────────────────────────
  videoTrack,    // LiveKit VideoTrack
  audioTrack,    // LiveKit AudioTrack

  // ── Props communes ────────────────────────────────────────────────────────
  name             = 'Participant',
  isVideoEnabled   = true,
  isAudioEnabled   = true,
  isScreenSharing  = false,
  connectionQuality = 'good',   // 'excellent' | 'good' | 'fair' | 'poor'
  role             = 'participant',
  isPresenter      = false,
  isSpeaking       = false,
  isHandRaised     = false,
  isCompact        = false,
  style            = {},
}) => {
  const internalVideoRef = useRef(null);
  const audioRef         = useRef(null);
  const [showSpeakingBadge, setShowSpeakingBadge] = useState(false);
  const speakingTimeoutRef = useRef(null);

  // ── Résolution de la ref vidéo selon le mode ─────────────────────────────
  const effectiveVideoRef = (isLocal && videoRef) ? videoRef : internalVideoRef;

  // ── Gestion du badge speaking avec délai ─────────────────────────────────
  useEffect(() => {
    if (isSpeaking) {
      setShowSpeakingBadge(true);
      if (speakingTimeoutRef.current) clearTimeout(speakingTimeoutRef.current);
    } else {
      // Garder le badge 1 seconde après la fin de la parole
      speakingTimeoutRef.current = setTimeout(() => {
        setShowSpeakingBadge(false);
      }, 1000);
    }
    
    return () => {
      if (speakingTimeoutRef.current) clearTimeout(speakingTimeoutRef.current);
    };
  }, [isSpeaking]);

  // ══════════════════════════════════════════════════════════════════════════
  // EFFET MODE P2P — attache le MediaStream sur <video>
  // ══════════════════════════════════════════════════════════════════════════
  useEffect(() => {
    if (!stream) return;
    const el = effectiveVideoRef.current;
    if (!el) return;
    el.srcObject = stream;
    el.play().catch(() => {});
  }, [stream, effectiveVideoRef]);

  // ══════════════════════════════════════════════════════════════════════════
  // EFFET MODE LIVEKIT — attache les tracks LiveKit
  // ══════════════════════════════════════════════════════════════════════════
  useEffect(() => {
    if (!videoTrack) return;
    const el = effectiveVideoRef.current;
    if (!el) return;

    videoTrack.attach(el);
    return () => { videoTrack.detach(el); };
  }, [videoTrack, effectiveVideoRef]);

  useEffect(() => {
    if (!audioTrack) return;
    const el = audioRef.current;
    if (!el) return;

    // En mode local, on ne joue pas l'audio (écho)
    if (isLocal) return;

    audioTrack.attach(el);
    return () => { audioTrack.detach(el); };
  }, [audioTrack, isLocal]);

  // ── Configuration qualité connexion améliorée ────────────────────────────
  const qualityConfig = {
    excellent: { 
      color: '#10B981', 
      label: '📶 Connexion excellente', 
      opacities: [1, 1, 1], 
      bars: 4,
      animation: 'none',
      icon: 'fa-wifi'
    },
    good: { 
      color: '#3B82F6', 
      label: '📶 Bonne connexion', 
      opacities: [1, 1, 0.7], 
      bars: 3,
      animation: 'none',
      icon: 'fa-signal'
    },
    fair: { 
      color: '#F59E0B', 
      label: '⚠️ Connexion moyenne', 
      opacities: [1, 0.7, 0.4], 
      bars: 2,
      animation: 'pulse-slow 2s infinite',
      icon: 'fa-exclamation-triangle'
    },
    poor: { 
      color: '#EF4444', 
      label: '❌ Connexion faible', 
      opacities: [1, 0.4, 0.2], 
      bars: 1,
      animation: 'pulse 1s infinite',
      icon: 'fa-bolt'
    },
  }[connectionQuality] || { 
    color: '#10B981', 
    label: '📶 Connexion excellente', 
    opacities: [1, 1, 1], 
    bars: 3,
    animation: 'none',
    icon: 'fa-wifi'
  };

  // ── Déterminer si on affiche le badge rôle ───────────────────────────────
  const showRoleBadge = role === 'host' && !isCompact && !isScreenSharing;
  const showPresenterBadge = isPresenter && !isScreenSharing && !isCompact;
  const showScreenShareBadge = isScreenSharing;
  const showHandBadge = isHandRaised;
  const showMuteBadge = !isAudioEnabled && !isScreenSharing;
  
  // Position des badges en fonction des autres badges présents
  const getBadgeTopPosition = (index) => {
    const baseTop = 12;
    const offset = 44;
    return `${baseTop + (index * offset)}px`;
  };

  // ─────────────────────────────────────────────────────────────────────────
  // RENDU
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div style={{
      position: 'relative',
      background: '#111827',
      borderRadius: '12px',
      overflow: 'hidden',
      aspectRatio: isCompact ? '16/9' : undefined,
      height: isCompact ? '100%' : undefined,
      boxShadow: isSpeaking
        ? '0 0 0 3px #22C55E, 0 0 20px rgba(34, 197, 94, 0.5)'
        : role === 'host' 
          ? '0 0 0 2px #3B82F6, 0 8px 20px rgba(0,0,0,0.3)'
          : '0 8px 20px rgba(0,0,0,0.3)',
      border: isScreenSharing ? '3px solid #F59E0B'
            : isPresenter     ? '2px solid #F59E0B'
            : role === 'host' ? '2px solid rgba(59, 130, 246, 0.4)'
            :                   '2px solid rgba(102, 126, 234, 0.2)',
      transition: 'all 0.3s ease',
      ...style,
    }}>

      {/* ── BADGE SPEAKING (ORATEUR ACTIF) ────────────────────────────────── */}
      {showSpeakingBadge && (
        <div style={{
          position: 'absolute',
          top: '12px',
          left: '12px',
          background: 'linear-gradient(135deg, #22C55E, #16A34A)',
          color: 'white',
          padding: '6px 12px',
          borderRadius: '20px',
          fontSize: '11px',
          fontWeight: 'bold',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          zIndex: 25,
          boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
          backdropFilter: 'blur(4px)',
          animation: 'speakingPulse 0.8s ease-in-out infinite',
        }}>
          <i className="fas fa-volume-up" style={{ fontSize: '10px' }}></i>
          <span>PARLE</span>
          <div style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            background: '#fff',
            animation: 'speakingDot 0.8s ease-in-out infinite',
          }} />
        </div>
      )}

      {/* ── INDICATEUR QUALITÉ RÉSEAU (AMÉLIORÉ) ──────────────────────────── */}
      <div className="quality-indicator-container" style={{
        position: 'absolute', top: '12px', right: '12px', zIndex: 20,
        display: 'flex', flexDirection: 'column', alignItems: 'flex-end',
      }}>
        <div className="quality-bars" style={{
          display: 'flex', alignItems: 'flex-end', gap: '3px',
          padding: '6px 10px', background: 'rgba(0,0,0,0.75)',
          borderRadius: '20px', backdropFilter: 'blur(10px)',
          border: `1px solid ${qualityConfig.color}`,
          transition: 'all 0.3s ease',
          cursor: 'pointer',
        }}>
          <i className={`fas ${qualityConfig.icon}`} style={{
            fontSize: '10px',
            color: qualityConfig.color,
            marginRight: '4px',
          }} />
          {[0, 1, 2].map(i => (
            <div key={i} style={{
              width: '4px',
              height: i === 0 ? '8px' : i === 1 ? '12px' : '16px',
              background: qualityConfig.color,
              opacity: qualityConfig.opacities[i],
              borderRadius: '2px',
              transition: 'all 0.3s ease',
              animation: i === 0 ? qualityConfig.animation : 'none',
            }} />
          ))}
        </div>
        <div className="quality-tooltip" style={{
          position: 'absolute', top: '100%', right: 0, marginTop: '8px',
          padding: '8px 12px', background: 'rgba(0,0,0,0.95)', color: 'white',
          fontSize: '0.7rem', borderRadius: '8px', whiteSpace: 'nowrap',
          opacity: 0, transform: 'translateY(-5px) scale(0.95)',
          transition: 'opacity 0.2s ease, transform 0.2s ease',
          pointerEvents: 'none', zIndex: 30,
          border: `1px solid ${qualityConfig.color}`,
          boxShadow: '0 4px 20px rgba(0,0,0,0.4)',
        }}>
          {qualityConfig.label}
          <div style={{
            position: 'absolute', bottom: '100%', right: '12px',
            width: 0, height: 0,
            borderLeft: '6px solid transparent', borderRight: '6px solid transparent',
            borderBottom: `6px solid ${qualityConfig.color}`,
          }} />
        </div>
      </div>

      {/* ── BADGE MAIN LEVÉE ──────────────────────────────────────────────── */}
      {showHandBadge && (
        <div style={{
          position: 'absolute',
          top: getBadgeTopPosition(0),
          right: '12px',
          background: 'linear-gradient(135deg, #8B5CF6, #7C3AED)',
          color: 'white',
          padding: '6px 12px',
          borderRadius: '20px',
          fontSize: '11px',
          fontWeight: 'bold',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          zIndex: 15,
          boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(255,255,255,0.2)',
          animation: 'raiseHand 1s infinite',
        }}>
          <i className="fas fa-hand-paper" style={{ fontSize: '10px' }} />
          Main levée
        </div>
      )}

      {/* ── BADGE MICRO DÉSACTIVÉ ─────────────────────────────────────────── */}
      {showMuteBadge && (
        <div style={{
          position: 'absolute',
          top: showHandBadge ? getBadgeTopPosition(1) : getBadgeTopPosition(0),
          right: '12px',
          background: 'rgba(239, 68, 68, 0.95)',
          color: 'white',
          padding: '6px 12px',
          borderRadius: '20px',
          fontSize: '11px',
          fontWeight: 'bold',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          zIndex: 15,
          boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(255,255,255,0.2)',
        }}>
          <i className="fas fa-microphone-slash" style={{ fontSize: '10px' }} />
          Micro coupé
        </div>
      )}

      {/* ── BADGE PARTAGE D'ÉCRAN ─────────────────────────────────────────── */}
      {showScreenShareBadge && (
        <div style={{
          position: 'absolute',
          top: '12px',
          right: '12px',
          background: 'linear-gradient(135deg, #F59E0B, #D97706)',
          color: 'white',
          padding: '6px 12px',
          borderRadius: '20px',
          fontSize: '11px',
          fontWeight: 'bold',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          zIndex: 15,
          boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(255,255,255,0.2)',
          animation: 'pulse-slow 2s infinite',
        }}>
          <i className="fas fa-desktop" style={{ fontSize: '10px' }} />
          Partage d'écran
        </div>
      )}

      {/* ── BADGE PRÉSENTATEUR ────────────────────────────────────────────── */}
      {showPresenterBadge && (
        <div style={{
          position: 'absolute',
          top: '12px',
          right: '12px',
          background: 'linear-gradient(135deg, #F59E0B, #D97706)',
          color: 'white',
          padding: '6px 12px',
          borderRadius: '20px',
          fontSize: '11px',
          fontWeight: 'bold',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          zIndex: 15,
          boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(255,255,255,0.2)',
        }}>
          <i className="fas fa-crown" style={{ fontSize: '10px' }} />
          Présentateur
        </div>
      )}

      {/* ── BADGE RÔLE HÔTE (MÉDECIN) ─────────────────────────────────────── */}
      {showRoleBadge && (
        <div style={{
          position: 'absolute',
          bottom: '60px',
          left: '12px',
          background: 'linear-gradient(135deg, #3B82F6, #1D4ED8)',
          color: 'white',
          padding: '4px 10px',
          borderRadius: '20px',
          fontSize: '10px',
          fontWeight: 'bold',
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
          zIndex: 15,
          boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
          backdropFilter: 'blur(4px)',
        }}>
          <i className="fas fa-user-md" style={{ fontSize: '9px' }} />
          Médecin
        </div>
      )}

      {/* ── Élément vidéo ────────────────────────────────────────────────── */}
      <video
        ref={effectiveVideoRef}
        autoPlay
        playsInline
        muted={isLocal}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: 'center',
          transform: isLocal && !isScreenSharing ? 'scaleX(-1)' : 'none',
        }}
      />

      {/* ── Élément audio LiveKit (séparé de la vidéo) ───────────────────── */}
      {audioTrack && !isLocal && (
        <audio ref={audioRef} autoPlay playsInline style={{ display: 'none' }} />
      )}

      {/* ── Avatar quand vidéo désactivée ────────────────────────────────── */}
      {!isVideoEnabled && !isScreenSharing && (
        <div style={{
          position: 'absolute', inset: 0, display: 'flex',
          alignItems: 'center', justifyContent: 'center',
          background: role === 'host' 
            ? 'linear-gradient(135deg, #1E3A5F, #0F172A)'
            : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        }}>
          <div style={{
            width: isCompact ? '60px' : '100px', height: isCompact ? '60px' : '100px',
            borderRadius: '50%', background: 'rgba(255,255,255,0.2)',
            border: isCompact ? '3px solid rgba(255,255,255,0.5)' : '4px solid rgba(255,255,255,0.5)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: isCompact ? '1.5rem' : '2.5rem', fontWeight: 'bold',
            color: 'white', backdropFilter: 'blur(10px)',
          }}>
            {name[0]?.toUpperCase() || 'P'}
          </div>
          {role === 'host' && !isCompact && (
            <div style={{
              position: 'absolute',
              bottom: '20px',
              background: 'rgba(59, 130, 246, 0.9)',
              padding: '4px 12px',
              borderRadius: '20px',
              fontSize: '11px',
              fontWeight: 'bold',
              color: 'white',
            }}>
              👨‍⚕️ Médecin
            </div>
          )}
        </div>
      )}

      {/* ── Barre du bas : nom + indicateurs ─────────────────────────────── */}
      <div style={{
        position: 'absolute', bottom: 0, left: 0, right: 0,
        background: 'linear-gradient(to top, rgba(0,0,0,0.85) 0%, transparent 100%)',
        padding: isCompact ? '0.75rem 0.5rem 0.5rem' : '1.5rem 1rem 1rem',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', zIndex: 10,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{
            width: isCompact ? '24px' : '32px', height: isCompact ? '24px' : '32px',
            borderRadius: '50%',
            background: role === 'host'
              ? 'linear-gradient(135deg, #3B82F6, #1D4ED8)'
              : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: isCompact ? '0.75rem' : '0.875rem', fontWeight: 'bold',
            color: 'white', border: '2px solid rgba(255,255,255,0.3)',
          }}>
            {name[0]?.toUpperCase() || 'P'}
          </div>
          <p style={{
            color: 'white', fontSize: isCompact ? '0.75rem' : '0.875rem',
            fontWeight: '600', margin: 0, textShadow: '0 2px 4px rgba(0,0,0,0.5)',
          }}>
            {isCompact ? (name.length > 12 ? `${name.substring(0, 10)}…` : name) : name}
            {role === 'host' && isCompact && (
              <span style={{ marginLeft: '4px', color: '#3B82F6' }}>
                <i className="fas fa-user-md"></i>
              </span>
            )}
            {!isAudioEnabled && isCompact && (
              <span style={{ marginLeft: '4px', color: '#EF4444' }}>
                <i className="fas fa-microphone-slash"></i>
              </span>
            )}
          </p>
        </div>

        {/* Indicateurs audio / vidéo (icônes en bas à droite) */}
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {/* Indicateur MICRO avec effet visuel amélioré */}
          <div style={{
            width: isCompact ? '22px' : '28px', height: isCompact ? '22px' : '28px',
            borderRadius: '50%',
            background: isAudioEnabled ? 'rgba(16,185,129,0.2)' : 'rgba(239,68,68,0.2)',
            border: `2px solid ${isAudioEnabled ? '#10B981' : '#EF4444'}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            backdropFilter: 'blur(10px)',
            transition: 'all 0.2s ease',
          }}>
            <i className={`fas fa-${isAudioEnabled ? 'microphone' : 'microphone-slash'}`} style={{
              fontSize: isCompact ? '0.65rem' : '0.75rem',
              color: isAudioEnabled ? '#10B981' : '#EF4444',
            }} />
          </div>

          {/* Indicateur VIDEO avec effet visuel amélioré */}
          <div style={{
            width: isCompact ? '22px' : '28px', height: isCompact ? '22px' : '28px',
            borderRadius: '50%',
            background: isVideoEnabled ? 'rgba(16,185,129,0.2)' : 'rgba(239,68,68,0.2)',
            border: `2px solid ${isVideoEnabled ? '#10B981' : '#EF4444'}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            backdropFilter: 'blur(10px)',
            transition: 'all 0.2s ease',
          }}>
            <i className={`fas fa-${isVideoEnabled ? 'video' : 'video-slash'}`} style={{
              fontSize: isCompact ? '0.65rem' : '0.75rem',
              color: isVideoEnabled ? '#10B981' : '#EF4444',
            }} />
          </div>

          {/* Indicateur de qualité supplémentaire pour mode compact */}
          {isCompact && connectionQuality !== 'good' && connectionQuality !== 'excellent' && (
            <div style={{
              width: isCompact ? '22px' : '28px', height: isCompact ? '22px' : '28px',
              borderRadius: '50%',
              background: `rgba(${connectionQuality === 'fair' ? '245,158,11' : '239,68,68'},0.2)`,
              border: `2px solid ${connectionQuality === 'fair' ? '#F59E0B' : '#EF4444'}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              backdropFilter: 'blur(10px)',
            }}>
              <i className={`fas fa-${connectionQuality === 'fair' ? 'exclamation-triangle' : 'bolt'}`} style={{
                fontSize: isCompact ? '0.65rem' : '0.75rem',
                color: connectionQuality === 'fair' ? '#F59E0B' : '#EF4444',
              }} />
            </div>
          )}
        </div>
      </div>

      {/* ── Animation orateur actif (onde sonore) ────────────────────────── */}
      {isSpeaking && (
        <>
          <div style={{
            position: 'absolute', top: '50%', left: '50%',
            transform: 'translate(-50%, -50%)',
            width: '30px', height: '30px', borderRadius: '50%',
            background: 'rgba(34, 197, 94, 0.3)',
            animation: 'speakingWave 1.5s ease-out infinite',
            zIndex: 5,
            pointerEvents: 'none',
          }} />
          <div style={{
            position: 'absolute', top: '50%', left: '50%',
            transform: 'translate(-50%, -50%)',
            width: '60px', height: '60px', borderRadius: '50%',
            background: 'rgba(34, 197, 94, 0.15)',
            animation: 'speakingWave 1.5s ease-out infinite 0.5s',
            zIndex: 5,
            pointerEvents: 'none',
          }} />
        </>
      )}

      {/* ── Styles CSS ───────────────────────────────────────────────────── */}
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(1.05); }
        }
        @keyframes pulse-slow {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.6; }
        }
        @keyframes speakingWave {
          0% {
            opacity: 0.8;
            transform: translate(-50%, -50%) scale(0.5);
          }
          100% {
            opacity: 0;
            transform: translate(-50%, -50%) scale(2);
          }
        }
        @keyframes speakingPulse {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.02); opacity: 0.9; }
        }
        @keyframes speakingDot {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.3; transform: scale(0.8); }
        }
        @keyframes raiseHand {
          0% { transform: translateY(0) rotate(0deg); }
          25% { transform: translateY(-3px) rotate(-3deg); }
          50% { transform: translateY(-6px) rotate(0deg); }
          75% { transform: translateY(-3px) rotate(3deg); }
          100% { transform: translateY(0) rotate(0deg); }
        }
        .quality-indicator-container:hover .quality-tooltip {
          opacity: 1;
          transform: translateY(0) scale(1);
        }
        .quality-indicator-container:hover .quality-bars {
          background: rgba(0,0,0,0.9);
        }
        @media (hover: none) {
          .quality-indicator-container .quality-tooltip {
            display: none;
          }
        }
        @media (max-width: 768px) {
          .quality-bars {
            padding: 4px 8px;
          }
          .quality-bars .fa-wifi,
          .quality-bars .fa-signal,
          .quality-bars .fa-exclamation-triangle,
          .quality-bars .fa-bolt {
            font-size: 8px;
          }
        }
      `}</style>
    </div>
  );
};

export default ParticipantVideo;