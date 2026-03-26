// communication/TikTokVideoGrid.js
import React, { useMemo, useRef, useEffect, useCallback } from 'react';
import useMobileDetection from './useMobileDetection';

const TikTokVideoGrid = ({
  participants = [],
  localParticipant = null,
  activeSpeaker = null,
  isFullscreen = false,
  renderParticipant,
}) => {
  const { isMobile, orientation } = useMobileDetection();
  const thumbnailsRef = useRef(null);

  // Liste complète des participants (local en premier)
  const allParticipants = useMemo(() => {
    const list = [];
    if (localParticipant) list.push(localParticipant);
    list.push(...participants);
    return list;
  }, [localParticipant, participants]);

  // Participant actif (celui qui parle ou le premier)
  const activeParticipant = useMemo(() => {
    if (activeSpeaker) {
      const speaker = allParticipants.find(p => p.id === activeSpeaker);
      if (speaker) return speaker;
    }
    return allParticipants[0];
  }, [allParticipants, activeSpeaker]);

  // Les autres participants (miniatures)
  const otherParticipants = useMemo(() => {
    if (!activeParticipant) return [];
    return allParticipants.filter(p => p.id !== activeParticipant.id);
  }, [allParticipants, activeParticipant]);

  // Scroll automatique vers celui qui parle
  useEffect(() => {
    if (!isMobile || !activeSpeaker || !thumbnailsRef.current) return;
    
    const el = thumbnailsRef.current.querySelector(`[data-id="${activeSpeaker}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [activeSpeaker, isMobile]);

  // Rendu d'une miniature
  const renderThumbnail = useCallback((participant) => {
    const isSpeaking = activeSpeaker === participant.id;
    
    return (
      <div
        key={participant.id}
        data-id={participant.id}
        style={{
          width: '120px',
          flexShrink: 0,
          aspectRatio: '16/9',
          borderRadius: '8px',
          overflow: 'hidden',
          background: '#1f2937',
          position: 'relative',
          cursor: 'pointer',
          border: isSpeaking ? '2px solid #3b82f6' : '2px solid transparent',
          opacity: participant.isAudioEnabled ? 1 : 0.7
        }}
      >
        {renderParticipant(participant, { width: '100%', height: '100%', isCompact: true })}
        
        {/* Nom du participant */}
        <div style={{
          position: 'absolute',
          bottom: '4px',
          left: '4px',
          background: 'rgba(0,0,0,0.7)',
          padding: '2px 6px',
          borderRadius: '4px',
          fontSize: '10px',
          color: 'white',
          zIndex: 2
        }}>
          {participant.name?.length > 12 ? `${participant.name.substring(0, 10)}...` : participant.name}
        </div>
        
        {/* Badge "parle" */}
        {isSpeaking && (
          <div style={{
            position: 'absolute',
            top: '4px',
            right: '4px',
            background: '#3b82f6',
            borderRadius: '4px',
            padding: '2px 4px',
            fontSize: '8px',
            color: 'white',
            zIndex: 2
          }}>
            <i className="fas fa-volume-up"></i>
          </div>
        )}
      </div>
    );
  }, [activeSpeaker, renderParticipant]);

  // MODE MOBILE : vidéo principale + miniatures horizontales
  if (isMobile) {
    if (!activeParticipant) return null;
    
    return (
      <div style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        background: '#000',
        display: 'flex',
        flexDirection: 'column'
      }}>
        {/* Vidéo principale */}
        <div style={{ flex: 1, position: 'relative', minHeight: 0 }}>
          {renderParticipant(activeParticipant, { width: '100%', height: '100%' })}
          
          {/* Indicateur qui parle */}
          {activeSpeaker === activeParticipant.id && (
            <div style={{
              position: 'absolute',
              bottom: '16px',
              left: '16px',
              background: '#3b82f6',
              padding: '6px 12px',
              borderRadius: '20px',
              fontSize: '12px',
              color: 'white',
              zIndex: 10
            }}>
              <i className="fas fa-volume-up"></i> {activeParticipant.name} parle
            </div>
          )}
        </div>
        
        {/* Miniatures horizontales */}
        {otherParticipants.length > 0 && (
          <div
            ref={thumbnailsRef}
            style={{
              background: 'linear-gradient(to top, rgba(0,0,0,0.8), transparent)',
              padding: '12px',
              display: 'flex',
              gap: '8px',
              overflowX: 'auto',
              overflowY: 'hidden',
              flexShrink: 0,
              scrollbarWidth: 'thin'
            }}
          >
            {otherParticipants.map(renderThumbnail)}
          </div>
        )}
      </div>
    );
  }

  // MODE DESKTOP/TABLETTE : grille classique
  const count = allParticipants.length;
  let cols = 1;
  if (count === 2) cols = 2;
  else if (count <= 4) cols = 2;
  else if (count <= 6) cols = 3;
  else if (count <= 9) cols = 3;
  else cols = 4;
  
  const rows = Math.ceil(count / cols);

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: `repeat(${cols}, 1fr)`,
      gridTemplateRows: `repeat(${rows}, 1fr)`,
      gap: '2px',
      width: '100%',
      height: '100%',
      background: '#000'
    }}>
      {allParticipants.map((participant) => (
        <div
          key={participant.id}
          style={{
            position: 'relative',
            overflow: 'hidden',
            background: '#111',
            outline: activeSpeaker === participant.id ? '2px solid #22c55e' : 'none',
            outlineOffset: '-2px'
          }}
        >
          {renderParticipant(participant, { width: '100%', height: '100%' })}
        </div>
      ))}
    </div>
  );
};

export default TikTokVideoGrid;