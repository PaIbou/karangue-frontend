// communication/DebugOverlay.js
//
// ─── CORRECTIONS V2 ──────────────────────────────────────────────────────────
//
//  ✅ FIX 1 : N'est JAMAIS rendu en production (process.env guard).
//             Cela évite tout impact sur le layout en prod.
//
//  ✅ FIX 2 : Deux modes d'affichage :
//             - `floating` (défaut) : position:fixed comme avant, utile
//               pour voir la valeur même si le container est écrasé.
//               ⚠️ Cache ~120px en bas — penser à le désactiver pour
//               mesurer la vraie hauteur vidéo.
//             - `inline` : s'insère dans le flux normal (position:relative),
//               ne fausse pas la perception de la hauteur vidéo.
//               Utiliser pour vérifier que les vidéos occupent bien l'espace.
//
//  Prop `mode` : 'floating' | 'inline' (défaut: 'floating')
//
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState } from 'react';

const DebugOverlay = ({
  enabled = true,
  layoutInfo = {},
  containerSize = { width: 0, height: 0 },
  participantsCount = 0,
  isMobile = false,
  activeLayout = 'unknown',
  reconnectionStatus = 'connected',
  mode = 'floating',   // ✅ NOUVEAU : 'floating' | 'inline'
}) => {
  const [isExpanded, setIsExpanded] = useState(true);

  // ✅ FIX 1 : Jamais en production
  if (!enabled || process.env.NODE_ENV === 'production') return null;

  const isGood = layoutInfo.type === 'symmetric' && layoutInfo.cols === 2;
  const accentColor = isGood ? '#10B981' : '#3B82F6';

  // ✅ FIX 2 : Style selon le mode
  const containerStyle = mode === 'inline'
    ? {
        // Mode inline : dans le flux, ne cache pas les vidéos
        position: 'relative',
        width: '100%',
        zIndex: 50,
        background: 'rgba(0,0,0,0.9)',
        backdropFilter: 'blur(10px)',
        borderRadius: '0',
        borderLeft: `4px solid ${accentColor}`,
        fontFamily: 'monospace',
        fontSize: '11px',
        flexShrink: 0,
      }
    : {
        // Mode floating : position fixed (utile mais fausse la hauteur perçue)
        position: 'fixed',
        bottom: '10px',
        left: '10px',
        right: '10px',
        zIndex: 99999,
        background: 'rgba(0,0,0,0.9)',
        backdropFilter: 'blur(10px)',
        borderRadius: '12px',
        borderLeft: `4px solid ${accentColor}`,
        fontFamily: 'monospace',
        fontSize: '11px',
        pointerEvents: 'auto',
        boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
      };

  return (
    <div style={containerStyle}>
      {/* En-tête cliquable */}
      <div
        onClick={() => setIsExpanded(!isExpanded)}
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '10px 12px',
          background: 'rgba(59,130,246,0.2)',
          borderRadius: mode === 'inline' ? '0' : '12px 12px 0 0',
          cursor: 'pointer',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{
            display: 'inline-block',
            width: '10px', height: '10px',
            borderRadius: '50%',
            background: '#10B981',
            boxShadow: '0 0 5px #10B981',
          }} />
          <span style={{ fontWeight: 'bold', color: '#fff' }}>
            🔍 DEBUG MODE
            {mode === 'inline' && (
              <span style={{ fontSize: '9px', color: '#6B7280', marginLeft: '8px' }}>
                (inline — ne fausse pas la hauteur)
              </span>
            )}
          </span>
        </div>
        <span style={{ color: '#9CA3AF', fontSize: '14px' }}>
          {isExpanded ? '▼' : '▲'}
        </span>
      </div>

      {/* Contenu */}
      {isExpanded && (
        <div style={{ padding: '12px', color: '#E5E7EB', lineHeight: '1.6' }}>

          {/* Layout */}
          <div style={{ marginBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#60A5FA' }}>🎨 Layout type:</span>
              <span style={{ fontWeight: 'bold', color: '#FCD34D' }}>{layoutInfo.type || '?'}</span>
            </div>
            {layoutInfo.cols && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
                <span style={{ color: '#60A5FA' }}>📊 Colonnes × lignes:</span>
                <span style={{ fontWeight: 'bold', color: '#FCD34D' }}>{layoutInfo.cols} × {layoutInfo.rows || '?'}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
              <span style={{ color: '#60A5FA' }}>⚙️ Layout actif:</span>
              <span style={{ fontWeight: 'bold', color: '#FCD34D' }}>{activeLayout}</span>
            </div>
          </div>

          {/* Participants / Mobile */}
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

          {/* Taille container */}
          <div style={{ marginBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#60A5FA' }}>📦 Container:</span>
              <span style={{ fontWeight: 'bold', color: '#FCD34D' }}>
                {Math.round(containerSize.width)} × {Math.round(containerSize.height)} px
              </span>
            </div>
            {/* ✅ Avertissement si hauteur trop faible */}
            {containerSize.height < 200 && containerSize.height > 0 && (
              <div style={{ color: '#EF4444', fontSize: '9px', marginTop: '4px' }}>
                ⚠️ Hauteur très faible — vérifier min-height:0 dans la chaîne flex parente
              </div>
            )}
          </div>

          {/* Résultat */}
          <div style={{ marginBottom: '4px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#60A5FA' }}>✅ Résultat:</span>
              <span style={{ fontWeight: 'bold', color: isGood ? '#10B981' : '#EF4444' }}>
                {isGood ? '2 vidéos côte à côte' : '1 seule vidéo visible'}
              </span>
            </div>
          </div>

          {/* Note sur le mode floating */}
          {mode === 'floating' && (
            <div style={{
              marginTop: '8px',
              paddingTop: '6px',
              borderTop: '1px solid rgba(255,255,255,0.1)',
              fontSize: '9px',
              color: '#6B7280',
              textAlign: 'center',
            }}>
              ⚠️ position:fixed — cache ~120px des vidéos. Utiliser mode="inline" pour mesurer la vraie hauteur.
            </div>
          )}

          <div style={{
            marginTop: '6px',
            fontSize: '9px',
            color: '#6B7280',
            textAlign: 'center',
          }}>
            Appuyez sur la barre bleue pour réduire
          </div>
        </div>
      )}
    </div>
  );
};

export default DebugOverlay;