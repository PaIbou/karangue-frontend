// communication/DebugOverlay.js
// Overlay de debug pour mobile

import React, { useState } from 'react';

const DebugOverlay = ({ 
  enabled = true,
  layoutInfo = {},
  containerSize = { width: 0, height: 0 },
  participantsCount = 0,
  isMobile = false,
  activeLayout = 'unknown',
  reconnectionStatus = 'connected'
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  
  if (!enabled) return null;
  
  return (
    <div style={{
      position: 'fixed',
      bottom: '10px',
      left: '10px',
      right: '10px',
      zIndex: 99999,
      background: 'rgba(0,0,0,0.9)',
      backdropFilter: 'blur(10px)',
      borderRadius: '12px',
      borderLeft: `4px solid ${layoutInfo.type === 'symmetric' && layoutInfo.cols === 2 ? '#10B981' : '#3B82F6'}`,
      fontFamily: 'monospace',
      fontSize: '11px',
      pointerEvents: 'auto',
      boxShadow: '0 4px 20px rgba(0,0,0,0.5)'
    }}>
      {/* Barre d'en-tête */}
      <div 
        onClick={() => setIsExpanded(!isExpanded)}
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '10px 12px',
          background: 'rgba(59,130,246,0.2)',
          borderRadius: '12px 12px 0 0',
          cursor: 'pointer'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ 
            display: 'inline-block', 
            width: '10px', 
            height: '10px', 
            borderRadius: '50%',
            background: '#10B981',
            boxShadow: '0 0 5px #10B981'
          }}></span>
          <span style={{ fontWeight: 'bold', color: '#fff' }}>
            🔍 DEBUG MODE
          </span>
        </div>
        <span style={{ color: '#9CA3AF', fontSize: '14px' }}>
          {isExpanded ? '▼' : '▲'}
        </span>
      </div>
      
      {/* Contenu détaillé */}
      {isExpanded && (
        <div style={{ padding: '12px', color: '#E5E7EB', lineHeight: '1.6' }}>
          
          {/* Ligne 1: Layout Info */}
          <div style={{ marginBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#60A5FA' }}>🎨 Layout type:</span>
              <span style={{ fontWeight: 'bold', color: '#FCD34D' }}>{layoutInfo.type || '?'}</span>
            </div>
            {layoutInfo.cols && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
                <span style={{ color: '#60A5FA' }}>📊 Colonnes x lignes:</span>
                <span style={{ fontWeight: 'bold', color: '#FCD34D' }}>{layoutInfo.cols} × {layoutInfo.rows || '?'}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
              <span style={{ color: '#60A5FA' }}>⚙️ Layout actif:</span>
              <span style={{ fontWeight: 'bold', color: '#FCD34D' }}>{activeLayout}</span>
            </div>
          </div>
          
          {/* Ligne 2: Participants */}
          <div style={{ marginBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#60A5FA' }}>👥 Participants:</span>
              <span style={{ fontWeight: 'bold', color: '#FCD34D' }}>{participantsCount}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
              <span style={{ color: '#60A5FA' }}>📱 Mode mobile:</span>
              <span style={{ fontWeight: 'bold', color: isMobile ? '#10B981' : '#F59E0B' }}>
                {isMobile ? '✅ OUI' : '❌ NON'}
              </span>
            </div>
          </div>
          
          {/* Ligne 3: Container Size */}
          <div style={{ marginBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#60A5FA' }}>📦 Container:</span>
              <span style={{ fontWeight: 'bold', color: '#FCD34D' }}>
                {Math.round(containerSize.width)} × {Math.round(containerSize.height)} px
              </span>
            </div>
          </div>
          
          {/* Ligne 4: Décision finale */}
          <div style={{ marginBottom: '4px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#60A5FA' }}>✅ Résultat:</span>
              <span style={{ 
                fontWeight: 'bold', 
                color: (layoutInfo.type === 'symmetric' && layoutInfo.cols === 2) ? '#10B981' : '#EF4444'
              }}>
                {(layoutInfo.type === 'symmetric' && layoutInfo.cols === 2) ? '2 vidéos côte à côte' : '1 seule vidéo visible'}
              </span>
            </div>
          </div>
          
          {/* Note */}
          <div style={{ 
            marginTop: '8px', 
            paddingTop: '6px', 
            borderTop: '1px solid rgba(255,255,255,0.1)',
            fontSize: '9px',
            color: '#6B7280',
            textAlign: 'center'
          }}>
            Appuyez sur la barre bleue pour réduire
          </div>
        </div>
      )}
    </div>
  );
};

export default DebugOverlay;