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

import React, { useEffect, useRef } from 'react';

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
  connectionQuality = 'good',   // 'good' | 'medium' | 'poor'
  role             = 'participant',
  isPresenter      = false,
  isSpeaking       = false,
  isHandRaised     = false,
  isCompact        = false,
  style            = {},
}) => {
  const internalVideoRef = useRef(null);
  const audioRef         = useRef(null);

  // ── Résolution de la ref vidéo selon le mode ─────────────────────────────
  const effectiveVideoRef = (isLocal && videoRef) ? videoRef : internalVideoRef;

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

  // ── Qualité connexion ─────────────────────────────────────────────────────
  const qualityConfig = {
    good:   { color: '#10B981', label: 'Connexion excellente', opacities: [1, 1, 1],      animation: 'none' },
    medium: { color: '#F59E0B', label: 'Connexion moyenne',    opacities: [1, 1, 0.3],    animation: 'none' },
    poor:   { color: '#EF4444', label: 'Connexion faible',     opacities: [1, 0.3, 0.3],  animation: 'pulse 1.5s infinite' },
  }[connectionQuality] || { color: '#10B981', label: 'Connexion excellente', opacities: [1, 1, 1], animation: 'none' };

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
        ? '0 0 0 3px #3B82F6, 0 0 20px rgba(59, 130, 246, 0.5)'
        : '0 8px 20px rgba(0,0,0,0.3)',
      border: isScreenSharing ? '3px solid #F59E0B'
            : isPresenter     ? '2px solid #F59E0B'
            :                   '2px solid rgba(102, 126, 234, 0.2)',
      transition: 'all 0.3s ease',
      ...style,
    }}>

      {/* ── Indicateur qualité réseau ────────────────────────────────────── */}
      <div className="quality-indicator-container" style={{
        position: 'absolute', top: '1rem', left: '1rem', zIndex: 20,
        display: 'flex', flexDirection: 'column', alignItems: 'flex-start',
      }}>
        <div className="quality-bars" style={{
          display: 'flex', alignItems: 'flex-end', gap: '4px',
          padding: '6px 10px', background: 'rgba(0,0,0,0.7)', borderRadius: '8px',
          backdropFilter: 'blur(10px)', border: `1px solid ${qualityConfig.color}`,
          transition: 'all 0.3s ease',
        }}>
          {[0, 1, 2].map(i => (
            <div key={i} style={{
              width: '5px',
              height: i === 0 ? '10px' : i === 1 ? '14px' : '18px',
              background: qualityConfig.color,
              opacity: qualityConfig.opacities[i],
              borderRadius: '2px',
              transition: 'all 0.3s ease',
              animation: i === 0 ? qualityConfig.animation : 'none',
            }} />
          ))}
        </div>
        <div className="quality-tooltip" style={{
          position: 'absolute', top: '100%', left: 0, marginTop: '8px',
          padding: '8px 12px', background: 'rgba(0,0,0,0.95)', color: 'white',
          fontSize: '0.75rem', borderRadius: '6px', whiteSpace: 'nowrap',
          opacity: 0, transform: 'translateY(-5px) scale(0.95)',
          transition: 'opacity 0.2s ease, transform 0.2s ease',
          pointerEvents: 'none', zIndex: 30,
          border: `1px solid ${qualityConfig.color}`,
          boxShadow: '0 4px 20px rgba(0,0,0,0.4)',
        }}>
          {qualityConfig.label}
          <div style={{
            position: 'absolute', bottom: '100%', left: '12px',
            width: 0, height: 0,
            borderLeft: '6px solid transparent', borderRight: '6px solid transparent',
            borderBottom: `6px solid ${qualityConfig.color}`,
          }} />
        </div>
      </div>

      {/* ── BADGE MAIN LEVÉE (visible par TOUS) ───────────────────────────── */}
      {isHandRaised && (
        <div style={{
          position: 'absolute', top: '1rem', right: '1rem',
          background: 'linear-gradient(135deg, #8B5CF6, #7C3AED)',
          color: 'white',
          padding: '0.5rem 1rem',
          borderRadius: '8px',
          fontSize: '0.75rem',
          fontWeight: 'bold',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          zIndex: 10,
          boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(255,255,255,0.2)',
          animation: 'raiseHand 1s infinite',
        }}>
          <i className="fas fa-hand-paper" /> Main levée
        </div>
      )}

      {/* ── BADGE MICRO DÉSACTIVÉ (visible par TOUS) ─────────────────────── */}
      {!isAudioEnabled && !isScreenSharing && (
        <div style={{
          position: 'absolute',
          top: isHandRaised ? '4rem' : '1rem',
          right: '1rem',
          background: 'rgba(239, 68, 68, 0.95)',
          color: 'white',
          padding: '0.5rem 1rem',
          borderRadius: '8px',
          fontSize: '0.75rem',
          fontWeight: 'bold',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          zIndex: 10,
          boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(255,255,255,0.2)',
        }}>
          <i className="fas fa-microphone-slash" /> Micro coupé
        </div>
      )}

      {/* ── BADGE PARTAGE D'ÉCRAN ────────────────────────────────────────── */}
      {isScreenSharing && (
        <div style={{
          position: 'absolute', top: '1rem', right: '1rem',
          background: 'rgba(245,158,11,0.95)', color: 'white',
          padding: '0.5rem 1rem', borderRadius: '8px', fontSize: '0.75rem',
          fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.5rem',
          zIndex: 10, boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
          backdropFilter: 'blur(10px)', border: '1px solid rgba(255,255,255,0.2)',
        }}>
          <i className="fas fa-desktop" /> Partage d'écran
        </div>
      )}

      {/* ── BADGE PRÉSENTATEUR ───────────────────────────────────────────── */}
      {isPresenter && !isScreenSharing && (
        <div style={{
          position: 'absolute', top: '1rem', right: '1rem',
          background: 'rgba(245,158,11,0.95)', color: 'white',
          padding: '0.5rem 1rem', borderRadius: '8px', fontSize: '0.75rem',
          fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.5rem',
          zIndex: 10, boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
          backdropFilter: 'blur(10px)', border: '1px solid rgba(255,255,255,0.2)',
        }}>
          <i className="fas fa-crown" /> Présentateur
        </div>
      )}

      {/* ── BADGE RÔLE HÔTE ──────────────────────────────────────────────── */}
      {role === 'host' && !isCompact && (
        <div style={{
          position: 'absolute',
          top: (isScreenSharing || isPresenter || isHandRaised || !isAudioEnabled) ? '4rem' : '1rem',
          right: '1rem',
          background: 'rgba(59,130,246,0.95)', color: 'white',
          padding: '0.5rem 1rem', borderRadius: '8px', fontSize: '0.75rem',
          fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.5rem',
          zIndex: 10, boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
          backdropFilter: 'blur(10px)', border: '1px solid rgba(255,255,255,0.2)',
        }}>
          <i className="fas fa-user-shield" /> Hôte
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
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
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
        </div>
      )}

      {/* ── Barre du bas : nom + indicateurs ─────────────────────────────── */}
      <div style={{
        position: 'absolute', bottom: 0, left: 0, right: 0,
        background: 'linear-gradient(to top, rgba(0,0,0,0.8) 0%, transparent 100%)',
        padding: isCompact ? '0.75rem 0.5rem 0.5rem' : '1.5rem 1rem 1rem',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', zIndex: 5,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{
            width: isCompact ? '24px' : '32px', height: isCompact ? '24px' : '32px',
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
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
            {/* Indicateur micro désactivé dans le nom (compact) */}
            {!isAudioEnabled && isCompact && (
              <span style={{ marginLeft: '4px', color: '#EF4444' }}>
                <i className="fas fa-microphone-slash"></i>
              </span>
            )}
          </p>
        </div>

        {/* Indicateurs audio / vidéo (icônes en bas à droite) */}
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {/* Indicateur MICRO */}
          <div style={{
            width: isCompact ? '22px' : '28px', height: isCompact ? '22px' : '28px',
            borderRadius: '50%',
            background: isAudioEnabled ? 'rgba(16,185,129,0.2)' : 'rgba(239,68,68,0.2)',
            border: `2px solid ${isAudioEnabled ? '#10B981' : '#EF4444'}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            backdropFilter: 'blur(10px)',
          }}>
            <i className={`fas fa-${isAudioEnabled ? 'microphone' : 'microphone-slash'}`} style={{
              fontSize: isCompact ? '0.65rem' : '0.75rem',
              color: isAudioEnabled ? '#10B981' : '#EF4444',
            }} />
          </div>

          {/* Indicateur VIDEO */}
          <div style={{
            width: isCompact ? '22px' : '28px', height: isCompact ? '22px' : '28px',
            borderRadius: '50%',
            background: isVideoEnabled ? 'rgba(16,185,129,0.2)' : 'rgba(239,68,68,0.2)',
            border: `2px solid ${isVideoEnabled ? '#10B981' : '#EF4444'}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            backdropFilter: 'blur(10px)',
          }}>
            <i className={`fas fa-${isVideoEnabled ? 'video' : 'video-slash'}`} style={{
              fontSize: isCompact ? '0.65rem' : '0.75rem',
              color: isVideoEnabled ? '#10B981' : '#EF4444',
            }} />
          </div>
        </div>
      </div>

      {/* ── Animation orateur actif ───────────────────────────────────────── */}
      {isSpeaking && (
        <div style={{
          position: 'absolute', top: '50%', left: '50%',
          transform: 'translate(-50%, -50%)',
          width: '20px', height: '20px', borderRadius: '50%',
          background: 'rgba(59,130,246,0.3)', animation: 'speaking 2s infinite', zIndex: 1,
        }} />
      )}

      {/* ── Styles CSS ───────────────────────────────────────────────────── */}
      <style>{`
        @keyframes pulse       { 0%,100%{opacity:1} 50%{opacity:.5} }
        @keyframes speaking    { 0%{box-shadow:0 0 0 0 rgba(59,130,246,.7)} 70%{box-shadow:0 0 0 10px rgba(59,130,246,0)} 100%{box-shadow:0 0 0 0 rgba(59,130,246,0)} }
        @keyframes raiseHand   { 0%{transform:translateY(0)} 50%{transform:translateY(-5px)} 100%{transform:translateY(0)} }
        .quality-indicator-container:hover .quality-tooltip { opacity:1; transform:translateY(0) scale(1); }
        .quality-indicator-container:hover .quality-bars    { background:rgba(0,0,0,.85); }
        @media(hover:none) { .quality-indicator-container .quality-tooltip { display:none; } }
        @media(max-width:768px) { .quality-bars{padding:4px 8px} .quality-bar{width:4px !important} }
      `}</style>
    </div>
  );
};

export default ParticipantVideo;