// communication/SessionControls.js - VERSION COMPLÈTE AVEC SALLE D'ATTENTE
import React, { useState, useEffect } from 'react';

const SessionControls = ({ 
  isAudioEnabled, 
  isVideoEnabled,
  isScreenSharing,
  isRecording,
  isMutedAll,
  isFullscreen,
  isRaiseHand,
  onToggleAudio, 
  onToggleVideo,
  onToggleScreenShare,
  onToggleRecording,
  onToggleFullscreen,
  onToggleRaiseHand,
  onMuteAll,
  onUnmuteAll,
  onLeave,
  connectionQuality = 'good',
  videoQuality = 'high',
  onVideoQualityChange,
  activeSpeaker = null,
  presenterId = null,
  isInRoom = true,
  participantCount = 0,
  userRole = 'participant',
  waitingRoomCount = 0,
  onOpenWaitingRoom = null
}) => {
  // Déterminer si on est sur mobile
  const [isMobile, setIsMobile] = useState(false);
  
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    
    handleResize();
    window.addEventListener('resize', handleResize);
    
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // Styles globaux
  const globalStyles = `
    @keyframes pulse {
      0%, 100% {
        opacity: 1;
        transform: scale(1);
      }
      50% {
        opacity: 0.7;
        transform: scale(1.1);
      }
    }
    
    @keyframes pulse-slow {
      0%, 100% {
        opacity: 1;
      }
      50% {
        opacity: 0.5;
      }
    }
    
    @keyframes raiseHand {
      0% {
        transform: translateY(0) rotate(0deg);
      }
      25% {
        transform: translateY(-5px) rotate(-5deg);
      }
      50% {
        transform: translateY(-10px) rotate(0deg);
      }
      75% {
        transform: translateY(-5px) rotate(5deg);
      }
      100% {
        transform: translateY(0) rotate(0deg);
      }
    }
    
    @keyframes waitingBadge {
      0%, 100% {
        transform: scale(1);
        box-shadow: 0 0 0 0 rgba(245, 158, 11, 0.7);
      }
      50% {
        transform: scale(1.05);
        box-shadow: 0 0 0 8px rgba(245, 158, 11, 0);
      }
    }
  `;

  return (
    <div style={{
      background: 'linear-gradient(to bottom, rgba(17, 24, 39, 0.95), rgba(17, 24, 39, 1))',
      borderTop: '2px solid rgba(102, 126, 234, 0.2)',
      padding: isMobile ? '1rem' : '1.5rem',
      backdropFilter: 'blur(10px)',
      position: 'relative',
      zIndex: 100
    }}>
      <style>{globalStyles}</style>
      
      <div style={{
        maxWidth: '1200px',
        margin: '0 auto',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isMobile ? '0.5rem' : '1rem',
        flexWrap: 'wrap'
      }}>
        {/* Bouton Micro */}
        <button
          onClick={onToggleAudio}
          style={{
            width: isMobile ? '50px' : '60px',
            height: isMobile ? '50px' : '60px',
            borderRadius: '50%',
            background: isAudioEnabled 
              ? 'linear-gradient(135deg, #4B5563 0%, #374151 100%)'
              : 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)',
            border: 'none',
            color: 'white',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.3s ease',
            boxShadow: isAudioEnabled 
              ? '0 4px 12px rgba(75, 85, 99, 0.4)' 
              : '0 4px 12px rgba(239, 68, 68, 0.4)',
            position: 'relative'
          }}
          title={isAudioEnabled ? 'Couper le micro' : 'Activer le micro'}
          onMouseEnter={(e) => {
            if (!isMobile) {
              e.currentTarget.style.transform = 'scale(1.1)';
              e.currentTarget.style.boxShadow = isAudioEnabled 
                ? '0 6px 20px rgba(75, 85, 99, 0.6)' 
                : '0 6px 20px rgba(239, 68, 68, 0.6)';
            }
          }}
          onMouseLeave={(e) => {
            if (!isMobile) {
              e.currentTarget.style.transform = 'scale(1)';
              e.currentTarget.style.boxShadow = isAudioEnabled 
                ? '0 4px 12px rgba(75, 85, 99, 0.4)' 
                : '0 4px 12px rgba(239, 68, 68, 0.4)';
            }
          }}
        >
          <i className={`fas fa-${isAudioEnabled ? 'microphone' : 'microphone-slash'}`} style={{ 
            fontSize: isMobile ? '1.25rem' : '1.5rem' 
          }}></i>
          {!isAudioEnabled && (
            <div style={{
              position: 'absolute',
              top: '-3px',
              right: '-3px',
              width: '16px',
              height: '16px',
              borderRadius: '50%',
              background: '#EF4444',
              border: '2px solid #1F2937',
              zIndex: 1
            }}></div>
          )}
        </button>

        {/* Bouton Caméra */}
        <button
          onClick={onToggleVideo}
          style={{
            width: isMobile ? '50px' : '60px',
            height: isMobile ? '50px' : '60px',
            borderRadius: '50%',
            background: isVideoEnabled 
              ? 'linear-gradient(135deg, #4B5563 0%, #374151 100%)'
              : 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)',
            border: 'none',
            color: 'white',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.3s ease',
            boxShadow: isVideoEnabled 
              ? '0 4px 12px rgba(75, 85, 99, 0.4)' 
              : '0 4px 12px rgba(239, 68, 68, 0.4)',
            position: 'relative'
          }}
          title={isVideoEnabled ? 'Couper la vidéo' : 'Activer la vidéo'}
          onMouseEnter={(e) => {
            if (!isMobile) {
              e.currentTarget.style.transform = 'scale(1.1)';
              e.currentTarget.style.boxShadow = isVideoEnabled 
                ? '0 6px 20px rgba(75, 85, 99, 0.6)' 
                : '0 6px 20px rgba(239, 68, 68, 0.6)';
            }
          }}
          onMouseLeave={(e) => {
            if (!isMobile) {
              e.currentTarget.style.transform = 'scale(1)';
              e.currentTarget.style.boxShadow = isVideoEnabled 
                ? '0 4px 12px rgba(75, 85, 99, 0.4)' 
                : '0 4px 12px rgba(239, 68, 68, 0.4)';
            }
          }}
        >
          <i className={`fas fa-${isVideoEnabled ? 'video' : 'video-slash'}`} style={{ 
            fontSize: isMobile ? '1.25rem' : '1.5rem' 
          }}></i>
          {!isVideoEnabled && (
            <div style={{
              position: 'absolute',
              top: '-3px',
              right: '-3px',
              width: '16px',
              height: '16px',
              borderRadius: '50%',
              background: '#EF4444',
              border: '2px solid #1F2937',
              zIndex: 1
            }}></div>
          )}
        </button>

        {/* Bouton Partage d'écran */}
        <button
          onClick={onToggleScreenShare}
          style={{
            width: isMobile ? '50px' : '60px',
            height: isMobile ? '50px' : '60px',
            borderRadius: '50%',
            background: isScreenSharing 
              ? 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)'
              : 'linear-gradient(135deg, #4B5563 0%, #374151 100%)',
            border: 'none',
            color: 'white',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.3s ease',
            boxShadow: isScreenSharing 
              ? '0 4px 12px rgba(245, 158, 11, 0.4)' 
              : '0 4px 12px rgba(75, 85, 99, 0.4)',
            position: 'relative'
          }}
          title={isScreenSharing ? 'Arrêter le partage' : 'Partager l\'écran'}
          onMouseEnter={(e) => {
            if (!isMobile) {
              e.currentTarget.style.transform = 'scale(1.1)';
              e.currentTarget.style.boxShadow = isScreenSharing 
                ? '0 6px 20px rgba(245, 158, 11, 0.6)' 
                : '0 6px 20px rgba(75, 85, 99, 0.6)';
            }
          }}
          onMouseLeave={(e) => {
            if (!isMobile) {
              e.currentTarget.style.transform = 'scale(1)';
              e.currentTarget.style.boxShadow = isScreenSharing 
                ? '0 4px 12px rgba(245, 158, 11, 0.4)' 
                : '0 4px 12px rgba(75, 85, 99, 0.4)';
            }
          }}
        >
          <i className="fas fa-desktop" style={{ 
            fontSize: isMobile ? '1.25rem' : '1.5rem' 
          }}></i>
          {isScreenSharing && (
            <div style={{
              position: 'absolute',
              top: '-3px',
              right: '-3px',
              width: '16px',
              height: '16px',
              borderRadius: '50%',
              background: '#F59E0B',
              border: '2px solid #1F2937',
              animation: 'pulse 2s infinite',
              zIndex: 1
            }}></div>
          )}
        </button>

        {/* Bouton Enregistrement (optionnel sur mobile) */}
        {!isMobile && (
          <button
            onClick={onToggleRecording}
            style={{
              width: '60px',
              height: '60px',
              borderRadius: '50%',
              background: isRecording 
                ? 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)'
                : 'linear-gradient(135deg, #4B5563 0%, #374151 100%)',
              border: 'none',
              color: 'white',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.3s ease',
              boxShadow: isRecording 
                ? '0 4px 12px rgba(239, 68, 68, 0.4)' 
                : '0 4px 12px rgba(75, 85, 99, 0.4)'
            }}
            title={isRecording ? 'Arrêter l\'enregistrement' : 'Démarrer l\'enregistrement'}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'scale(1.1)';
              e.currentTarget.style.boxShadow = isRecording 
                ? '0 6px 20px rgba(239, 68, 68, 0.6)' 
                : '0 6px 20px rgba(75, 85, 99, 0.6)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'scale(1)';
              e.currentTarget.style.boxShadow = isRecording 
                ? '0 4px 12px rgba(239, 68, 68, 0.4)' 
                : '0 4px 12px rgba(75, 85, 99, 0.4)';
            }}
          >
            <i className={`fas fa-${isRecording ? 'stop-circle' : 'circle'}`} style={{ 
              fontSize: '1.5rem',
              animation: isRecording ? 'pulse-slow 1s infinite' : 'none'
            }}></i>
          </button>
        )}

        {/* NOUVEAU : Bouton Main levée AMÉLIORÉ */}
        <button
          onClick={onToggleRaiseHand}
          style={{
            width: isMobile ? '50px' : '60px',
            height: isMobile ? '50px' : '60px',
            borderRadius: '50%',
            background: isRaiseHand 
              ? 'linear-gradient(135deg, #8B5CF6 0%, #7C3AED 100%)'
              : 'linear-gradient(135deg, #4B5563 0%, #374151 100%)',
            border: 'none',
            color: 'white',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.3s ease',
            boxShadow: isRaiseHand 
              ? '0 4px 12px rgba(139, 92, 246, 0.4)' 
              : '0 4px 12px rgba(75, 85, 99, 0.4)',
            position: 'relative',
            overflow: 'hidden'
          }}
          title={isRaiseHand ? 'Baisser la main' : 'Lever la main pour signaler au médecin'}
          onMouseEnter={(e) => {
            if (!isMobile) {
              e.currentTarget.style.transform = 'scale(1.1)';
              e.currentTarget.style.boxShadow = isRaiseHand 
                ? '0 6px 20px rgba(139, 92, 246, 0.6)' 
                : '0 6px 20px rgba(75, 85, 99, 0.6)';
            }
          }}
          onMouseLeave={(e) => {
            if (!isMobile) {
              e.currentTarget.style.transform = 'scale(1)';
              e.currentTarget.style.boxShadow = isRaiseHand 
                ? '0 4px 12px rgba(139, 92, 246, 0.4)' 
                : '0 4px 12px rgba(75, 85, 99, 0.4)';
            }
          }}
        >
          <i 
            className={`fas fa-hand-paper ${isRaiseHand ? 'raise-hand-animation' : ''}`} 
            style={{ 
              fontSize: isMobile ? '1.25rem' : '1.5rem',
              animation: isRaiseHand ? 'raiseHand 1s infinite' : 'none',
              transformOrigin: 'bottom center'
            }}
          ></i>
          
          {/* Effet visuel pour la main levée */}
          {isRaiseHand && (
            <>
              <div style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                borderRadius: '50%',
                border: '2px solid rgba(139, 92, 246, 0.5)',
                animation: 'pulse 1s infinite',
                pointerEvents: 'none'
              }}></div>
              <div style={{
                position: 'absolute',
                top: '-2px',
                right: '-2px',
                width: '20px',
                height: '20px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #8B5CF6, #7C3AED)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                fontSize: '0.6rem',
                fontWeight: 'bold',
                border: '2px solid #1F2937',
                zIndex: 1,
                animation: 'pulse-slow 1s infinite'
              }}>
                !
              </div>
            </>
          )}
        </button>

        {/* NOUVEAU : Bouton Salle d'attente (médecin seulement) */}
        {userRole === 'host' && waitingRoomCount > 0 && onOpenWaitingRoom && !isMobile && (
          <button
            onClick={onOpenWaitingRoom}
            style={{
              width: '60px',
              height: '60px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
              border: 'none',
              color: 'white',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.3s ease',
              boxShadow: '0 4px 12px rgba(245, 158, 11, 0.4)',
              position: 'relative',
              animation: 'waitingBadge 2s infinite'
            }}
            title={`${waitingRoomCount} patient(s) en salle d'attente`}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'scale(1.1)';
              e.currentTarget.style.boxShadow = '0 6px 20px rgba(245, 158, 11, 0.6)';
              e.currentTarget.style.animation = 'none';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'scale(1)';
              e.currentTarget.style.boxShadow = '0 4px 12px rgba(245, 158, 11, 0.4)';
              e.currentTarget.style.animation = 'waitingBadge 2s infinite';
            }}
          >
            <i className="fas fa-user-clock" style={{ fontSize: '1.5rem' }}></i>
            <div style={{
              position: 'absolute',
              top: '-5px',
              right: '-5px',
              minWidth: '22px',
              height: '22px',
              borderRadius: '11px',
              background: '#EF4444',
              color: 'white',
              fontSize: '0.7rem',
              fontWeight: 'bold',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '2px solid #1F2937',
              padding: '0 4px'
            }}>
              {waitingRoomCount}
            </div>
          </button>
        )}

        {/* Sélecteur qualité vidéo (masqué sur mobile) */}
        {!isMobile && (
          <div style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}>
            <select
              value={videoQuality}
              onChange={(e) => onVideoQualityChange && onVideoQualityChange(e.target.value)}
              style={{
                padding: '0.75rem 1rem',
                background: 'rgba(255, 255, 255, 0.1)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                borderRadius: '8px',
                color: 'white',
                fontSize: '0.875rem',
                cursor: 'pointer',
                backdropFilter: 'blur(10px)',
                appearance: 'none',
                backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='white'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E")`,
                backgroundRepeat: 'no-repeat',
                backgroundPosition: 'right 0.75rem center',
                backgroundSize: '1rem',
                paddingRight: '2.5rem',
                minWidth: '120px'
              }}
              title="Qualité vidéo"
            >
              <option value="high">🎥 Haute qualité</option>
              <option value="medium">📹 Qualité moyenne</option>
              <option value="low">📷 Basse qualité</option>
            </select>
          </div>
        )}

        {/* Séparateur visuel */}
        <div style={{
          width: '2px',
          height: '40px',
          background: 'rgba(102, 126, 234, 0.2)',
          margin: '0 0.5rem',
          display: isMobile ? 'none' : 'block'
        }}></div>

        {/* Bouton Plein écran */}
        <button
          onClick={onToggleFullscreen}
          style={{
            width: isMobile ? '50px' : '60px',
            height: isMobile ? '50px' : '60px',
            borderRadius: '50%',
            background: isFullscreen 
              ? 'linear-gradient(135deg, #8B5CF6 0%, #7C3AED 100%)'
              : 'linear-gradient(135deg, #4B5563 0%, #374151 100%)',
            border: 'none',
            color: 'white',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.3s ease',
            boxShadow: isFullscreen 
              ? '0 4px 12px rgba(139, 92, 246, 0.4)' 
              : '0 4px 12px rgba(75, 85, 99, 0.4)'
          }}
          title={isFullscreen ? 'Quitter le plein écran' : 'Plein écran'}
          onMouseEnter={(e) => {
            if (!isMobile) {
              e.currentTarget.style.transform = 'scale(1.1)';
              e.currentTarget.style.boxShadow = isFullscreen 
                ? '0 6px 20px rgba(139, 92, 246, 0.6)' 
                : '0 6px 20px rgba(75, 85, 99, 0.6)';
            }
          }}
          onMouseLeave={(e) => {
            if (!isMobile) {
              e.currentTarget.style.transform = 'scale(1)';
              e.currentTarget.style.boxShadow = isFullscreen 
                ? '0 4px 12px rgba(139, 92, 246, 0.4)' 
                : '0 4px 12px rgba(75, 85, 99, 0.4)';
            }
          }}
        >
          <i className={`fas fa-${isFullscreen ? 'compress' : 'expand'}`} style={{ 
            fontSize: isMobile ? '1.25rem' : '1.5rem' 
          }}></i>
        </button>

        {/* Boutons Mute/Unmute All (pour hôte, masqué sur mobile) */}
        {isInRoom && participantCount > 1 && !isMobile && userRole === 'host' && (
          <>
            {isMutedAll ? (
              <button
                onClick={onUnmuteAll}
                style={{
                  height: '60px',
                  padding: '0 1.5rem',
                  borderRadius: '30px',
                  background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                  border: 'none',
                  color: 'white',
                  cursor: 'pointer',
                  fontWeight: '600',
                  fontSize: '0.875rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  transition: 'all 0.3s ease',
                  boxShadow: '0 4px 12px rgba(16, 185, 129, 0.4)'
                }}
                title="Activer tous les micros"
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'scale(1.05)';
                  e.currentTarget.style.boxShadow = '0 6px 20px rgba(16, 185, 129, 0.6)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'scale(1)';
                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(16, 185, 129, 0.4)';
                }}
              >
                <i className="fas fa-microphone"></i>
                <span>Activer tous</span>
              </button>
            ) : (
              <button
                onClick={onMuteAll}
                style={{
                  height: '60px',
                  padding: '0 1.5rem',
                  borderRadius: '30px',
                  background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
                  border: 'none',
                  color: 'white',
                  cursor: 'pointer',
                  fontWeight: '600',
                  fontSize: '0.875rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  transition: 'all 0.3s ease',
                  boxShadow: '0 4px 12px rgba(245, 158, 11, 0.4)'
                }}
                title="Couper tous les micros"
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'scale(1.05)';
                  e.currentTarget.style.boxShadow = '0 6px 20px rgba(245, 158, 11, 0.6)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'scale(1)';
                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(245, 158, 11, 0.4)';
                }}
              >
                <i className="fas fa-microphone-slash"></i>
                <span>Couper tous</span>
              </button>
            )}
          </>
        )}

        {/* Bouton Quitter */}
        <button
          onClick={onLeave}
          style={{
            height: isMobile ? '50px' : '60px',
            padding: isMobile ? '0 1.5rem' : '0 2.5rem',
            borderRadius: '30px',
            background: 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)',
            border: 'none',
            color: 'white',
            cursor: 'pointer',
            fontWeight: 'bold',
            fontSize: isMobile ? '0.875rem' : '1rem',
            display: 'flex',
            alignItems: 'center',
            gap: isMobile ? '0.5rem' : '0.75rem',
            transition: 'all 0.3s ease',
            boxShadow: '0 4px 12px rgba(239, 68, 68, 0.4)'
          }}
          title="Quitter la conférence"
          onMouseEnter={(e) => {
            if (!isMobile) {
              e.currentTarget.style.transform = 'scale(1.05)';
              e.currentTarget.style.boxShadow = '0 6px 20px rgba(239, 68, 68, 0.6)';
            }
          }}
          onMouseLeave={(e) => {
            if (!isMobile) {
              e.currentTarget.style.transform = 'scale(1)';
              e.currentTarget.style.boxShadow = '0 4px 12px rgba(239, 68, 68, 0.4)';
            }
          }}
        >
          <i className="fas fa-sign-out-alt" style={{ 
            fontSize: isMobile ? '1rem' : '1.25rem' 
          }}></i>
          <span>{isMobile ? 'Quitter' : 'Quitter'}</span>
        </button>
      </div>

      {/* Indicateur de statut et métriques (masqué sur mobile) */}
      {!isMobile && (
        <div style={{
          marginTop: '1rem',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          gap: '1rem',
          flexWrap: 'wrap'
        }}>
          {/* Indicateur de rôle */}
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            background: userRole === 'host' 
              ? 'rgba(234, 179, 8, 0.1)' 
              : 'rgba(59, 130, 246, 0.1)',
            border: userRole === 'host'
              ? '1px solid rgba(234, 179, 8, 0.3)'
              : '1px solid rgba(59, 130, 246, 0.3)',
            borderRadius: '20px',
            padding: '0.5rem 1rem'
          }}>
            <i className={`fas fa-${userRole === 'host' ? 'user-md' : 'user'}`} style={{
              fontSize: '0.75rem',
              color: userRole === 'host' ? '#EAB308' : '#3B82F6'
            }}></i>
            <span style={{
              color: userRole === 'host' ? '#EAB308' : '#3B82F6',
              fontSize: '0.75rem',
              fontWeight: '600'
            }}>
              {userRole === 'host' ? 'Médecin' : 'Patient'}
            </span>
          </div>
          
          {/* Indicateur de connexion */}
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            background: connectionQuality === 'good' 
              ? 'rgba(16, 185, 129, 0.1)' 
              : connectionQuality === 'fair'
              ? 'rgba(245, 158, 11, 0.1)'
              : 'rgba(239, 68, 68, 0.1)',
            border: connectionQuality === 'good'
              ? '1px solid rgba(16, 185, 129, 0.3)'
              : connectionQuality === 'fair'
              ? '1px solid rgba(245, 158, 11, 0.3)'
              : '1px solid rgba(239, 68, 68, 0.3)',
            borderRadius: '20px',
            padding: '0.5rem 1rem'
          }}>
            <i className={`fas ${
              connectionQuality === 'good' ? 'fa-wifi' :
              connectionQuality === 'fair' ? 'fa-signal' : 'fa-exclamation-triangle'
            }`} style={{
              fontSize: '0.75rem',
              color: connectionQuality === 'good' ? '#10B981' :
                     connectionQuality === 'fair' ? '#F59E0B' : '#EF4444'
            }}></i>
            <span style={{
              color: connectionQuality === 'good' ? '#10B981' :
                     connectionQuality === 'fair' ? '#F59E0B' : '#EF4444',
              fontSize: '0.75rem',
              fontWeight: '600'
            }}>
              {connectionQuality === 'good' ? 'Bonne connexion' :
               connectionQuality === 'fair' ? 'Connexion moyenne' : 'Connexion faible'}
            </span>
          </div>
          
          {/* Nombre de participants */}
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            background: 'rgba(59, 130, 246, 0.1)',
            border: '1px solid rgba(59, 130, 246, 0.3)',
            borderRadius: '20px',
            padding: '0.5rem 1rem'
          }}>
            <i className="fas fa-users" style={{
              fontSize: '0.75rem',
              color: '#3B82F6'
            }}></i>
            <span style={{
              color: '#3B82F6',
              fontSize: '0.75rem',
              fontWeight: '600'
            }}>
              {participantCount} participant(s)
            </span>
          </div>
          
          {/* Indicateur de présentateur */}
          {presenterId && (
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              background: 'rgba(245, 158, 11, 0.1)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              borderRadius: '20px',
              padding: '0.5rem 1rem'
            }}>
              <i className="fas fa-desktop" style={{
                fontSize: '0.75rem',
                color: '#F59E0B'
              }}></i>
              <span style={{
                color: '#F59E0B',
                fontSize: '0.75rem',
                fontWeight: '600'
              }}>
                Présentation active
              </span>
            </div>
          )}
          
          {/* Indicateur de parole active */}
          {activeSpeaker && (
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              background: 'rgba(59, 130, 246, 0.1)',
              border: '1px solid rgba(59, 130, 246, 0.3)',
              borderRadius: '20px',
              padding: '0.5rem 1rem',
              animation: 'pulse-slow 2s infinite'
            }}>
              <i className="fas fa-volume-up" style={{
                fontSize: '0.75rem',
                color: '#3B82F6'
              }}></i>
              <span style={{
                color: '#3B82F6',
                fontSize: '0.75rem',
                fontWeight: '600'
              }}>
                Quelqu'un parle
              </span>
            </div>
          )}
          
          {/* Indicateur d'enregistrement */}
          {isRecording && (
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: '20px',
              padding: '0.5rem 1rem',
              animation: 'pulse-slow 1s infinite'
            }}>
              <i className="fas fa-circle" style={{
                fontSize: '0.75rem',
                color: '#EF4444'
              }}></i>
              <span style={{
                color: '#EF4444',
                fontSize: '0.75rem',
                fontWeight: '600'
              }}>
                Enregistrement en cours
              </span>
            </div>
          )}
          
          {/* Indicateur de main levée (pour le médecin) */}
          {userRole === 'host' && (
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              background: 'rgba(139, 92, 246, 0.1)',
              border: '1px solid rgba(139, 92, 246, 0.3)',
              borderRadius: '20px',
              padding: '0.5rem 1rem'
            }}>
              <i className="fas fa-hand-paper" style={{
                fontSize: '0.75rem',
                color: '#8B5CF6'
              }}></i>
              <span style={{
                color: '#8B5CF6',
                fontSize: '0.75rem',
                fontWeight: '600'
              }}>
                Main levée: {isRaiseHand ? 'Oui' : 'Non'}
              </span>
            </div>
          )}
          
          {/* Indicateur de salle d'attente */}
          {userRole === 'host' && waitingRoomCount > 0 && (
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              background: 'rgba(245, 158, 11, 0.1)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              borderRadius: '20px',
              padding: '0.5rem 1rem',
              animation: waitingRoomCount > 0 ? 'pulse-slow 2s infinite' : 'none',
              cursor: 'pointer',
              onClick: onOpenWaitingRoom
            }}>
              <i className="fas fa-user-clock" style={{
                fontSize: '0.75rem',
                color: '#F59E0B'
              }}></i>
              <span style={{
                color: '#F59E0B',
                fontSize: '0.75rem',
                fontWeight: '600'
              }}>
                {waitingRoomCount} en attente
              </span>
            </div>
          )}
        </div>
      )}

      {/* Version mobile simplifiée */}
      {isMobile && (
        <div style={{
          marginTop: '0.5rem',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          gap: '0.5rem',
          flexWrap: 'wrap'
        }}>
          {/* Indicateur de statut mobile */}
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.25rem',
            background: 'rgba(16, 185, 129, 0.1)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            borderRadius: '12px',
            padding: '0.25rem 0.5rem'
          }}>
            <div style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: '#10B981',
              animation: 'pulse-slow 2s infinite'
            }}></div>
            <span style={{
              color: '#10B981',
              fontSize: '0.6rem',
              fontWeight: '600'
            }}>
              En ligne
            </span>
          </div>
          
          {/* Indicateur de connexion mobile */}
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.25rem',
            background: connectionQuality === 'good' 
              ? 'rgba(16, 185, 129, 0.1)' 
              : connectionQuality === 'fair'
              ? 'rgba(245, 158, 11, 0.1)'
              : 'rgba(239, 68, 68, 0.1)',
            border: connectionQuality === 'good'
              ? '1px solid rgba(16, 185, 129, 0.3)'
              : connectionQuality === 'fair'
              ? '1px solid rgba(245, 158, 11, 0.3)'
              : '1px solid rgba(239, 68, 68, 0.3)',
            borderRadius: '12px',
            padding: '0.25rem 0.5rem'
          }}>
            <i className={`fas ${
              connectionQuality === 'good' ? 'fa-wifi' :
              connectionQuality === 'fair' ? 'fa-signal' : 'fa-exclamation-triangle'
            }`} style={{
              fontSize: '0.5rem',
              color: connectionQuality === 'good' ? '#10B981' :
                     connectionQuality === 'fair' ? '#F59E0B' : '#EF4444'
            }}></i>
            <span style={{
              color: connectionQuality === 'good' ? '#10B981' :
                     connectionQuality === 'fair' ? '#F59E0B' : '#EF4444',
              fontSize: '0.5rem',
              fontWeight: '600'
            }}>
              {connectionQuality === 'good' ? 'Bonne' :
               connectionQuality === 'fair' ? 'Moyenne' : 'Faible'}
            </span>
          </div>
          
          {/* Participants mobile */}
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.25rem',
            background: 'rgba(59, 130, 246, 0.1)',
            border: '1px solid rgba(59, 130, 246, 0.3)',
            borderRadius: '12px',
            padding: '0.25rem 0.5rem'
          }}>
            <i className="fas fa-users" style={{
              fontSize: '0.5rem',
              color: '#3B82F6'
            }}></i>
            <span style={{
              color: '#3B82F6',
              fontSize: '0.5rem',
              fontWeight: '600'
            }}>
              {participantCount}
            </span>
          </div>
          
          {/* Indicateur de main levée mobile */}
          {isRaiseHand && (
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.25rem',
              background: 'rgba(139, 92, 246, 0.1)',
              border: '1px solid rgba(139, 92, 246, 0.3)',
              borderRadius: '12px',
              padding: '0.25rem 0.5rem',
              animation: 'pulse-slow 1s infinite'
            }}>
              <i className="fas fa-hand-paper" style={{
                fontSize: '0.5rem',
                color: '#8B5CF6'
              }}></i>
              <span style={{
                color: '#8B5CF6',
                fontSize: '0.5rem',
                fontWeight: '600'
              }}>
                Main levée
              </span>
            </div>
          )}
          
          {/* Salle d'attente mobile (médecin seulement) */}
          {userRole === 'host' && waitingRoomCount > 0 && onOpenWaitingRoom && (
            <div 
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                background: 'rgba(245, 158, 11, 0.1)',
                border: '1px solid rgba(245, 158, 11, 0.3)',
                borderRadius: '12px',
                padding: '0.25rem 0.5rem',
                animation: 'pulse-slow 2s infinite',
                cursor: 'pointer'
              }}
              onClick={onOpenWaitingRoom}
              title={`${waitingRoomCount} patient(s) en attente`}
            >
              <i className="fas fa-user-clock" style={{
                fontSize: '0.5rem',
                color: '#F59E0B'
              }}></i>
              <span style={{
                color: '#F59E0B',
                fontSize: '0.5rem',
                fontWeight: '600'
              }}>
                {waitingRoomCount}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SessionControls;