// communication/DebugOverlay.js
// ─────────────────────────────────────────────────────────────────────────────
// VERSION PROPRE — zéro état debug dans le composant parent
//
// CHANGEMENTS vs version précédente :
//   ✅ Le ResizeObserver est INTERNE — plus besoin de debugVideoContainerRef
//      ni des useEffect de debug dans CommunicationRoom
//   ✅ isMobile est calculé en interne depuis la largeur du container
//      (plus fiable que window.innerWidth qui peut menter au premier render)
//   ✅ Rendu conditionnel sur process.env.NODE_ENV — aucun import à retirer en prod
//   ✅ Props alignées sur les données déjà disponibles dans CommunicationRoom
//
// UTILISATION dans CommunicationRoom (remplace l'ancien usage) :
//
//   {process.env.NODE_ENV !== 'production' && (
//     <DebugOverlay
//       containerRef={videoContainerRef}          // ref déjà existante
//       layoutInfo={debugLayoutInfo}              // depuis onLayoutCalculated
//       participantsCount={participantCount}      // useMemo déjà existant
//       activeLayout={currentLayout}              // state déjà existant
//     />
//   )}
//
// ÉTATS À SUPPRIMER de CommunicationRoom :
//   - debugContainerSize, debugIsMobile, debugActiveLayout
//   - debugVideoContainerRef
//   - useEffect "Observer la taille du container" (lignes ~160-179)
//   - useEffect "Détecter le mode mobile pour debug" (lignes ~186-197)
//   - useEffect "Mettre à jour le layout actif pour debug" (lignes ~199-202)
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect, useRef } from 'react';

// Garde de sécurité : en production, le composant disparaît entièrement
// sans avoir à modifier les imports ou les usages dans le parent.
if (process.env.NODE_ENV === 'production') {
  const DebugOverlay = () => null;
  export default DebugOverlay;
  // eslint-disable-next-line no-unreachable
  throw new Error('unreachable'); // satisfait le parser
}

const DebugOverlay = ({
  containerRef,                          // React ref du container vidéo (videoContainerRef)
  layoutInfo = {},                       // objet retourné par onLayoutCalculated de TikTokVideoGrid
  participantsCount = 0,                 // participantCount (useMemo dans CommunicationRoom)
  activeLayout = 'grid',                 // currentLayout (state dans CommunicationRoom)
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });

  // ── Observer interne — plus de ResizeObserver dans CommunicationRoom ──────
  useEffect(() => {
    const el = containerRef?.current;
    if (!el) return;

    const update = () =>
      setContainerSize({ width: el.clientWidth, height: el.clientHeight });

    update(); // mesure initiale

    if (typeof ResizeObserver === 'undefined') {
      // Fallback pour très vieux navigateurs
      window.addEventListener('resize', update, { passive: true });
      return () => window.removeEventListener('resize', update);
    }

    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [containerRef]);

  // isMobile calculé depuis la taille réelle du container (plus fiable)
  const isMobile = containerSize.width > 0
    ? containerSize.width < 768
    : typeof window !== 'undefined' && window.innerWidth < 768;

  const is2ColSide = layoutInfo.type === 'symmetric' && layoutInfo.cols === 2;
  const accentColor = is2ColSide ? '#10B981' : '#3B82F6';

  return (
    <div style={{
      position: 'fixed',
      bottom: 10,
      left: 10,
      right: 10,
      zIndex: 99999,
      background: 'rgba(0,0,0,0.92)',
      backdropFilter: 'blur(10px)',
      borderRadius: 12,
      borderLeft: `4px solid ${accentColor}`,
      fontFamily: 'monospace',
      fontSize: 11,
      pointerEvents: 'auto',
      boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
    }}>

      {/* ── En-tête cliquable ─────────────────────────────────────────────── */}
      <div
        onClick={() => setIsExpanded(x => !x)}
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '10px 12px',
          background: 'rgba(59,130,246,0.18)',
          borderRadius: isExpanded ? '12px 12px 0 0' : 12,
          cursor: 'pointer',
          userSelect: 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{
            display: 'inline-block', width: 10, height: 10, borderRadius: '50%',
            background: '#10B981', boxShadow: '0 0 5px #10B981',
          }} />
          <span style={{ fontWeight: 'bold', color: '#fff' }}>DEBUG MODE</span>
        </div>
        <span style={{ color: '#9CA3AF', fontSize: 14 }}>
          {isExpanded ? '▼' : '▲'}
        </span>
      </div>

      {/* ── Corps ────────────────────────────────────────────────────────── */}
      {isExpanded && (
        <div style={{ padding: 12, color: '#E5E7EB', lineHeight: 1.7 }}>

          <Row label="Layout type"    value={layoutInfo.type || '?'}  color="#FCD34D" />
          {layoutInfo.cols != null && (
            <Row
              label="Colonnes × lignes"
              value={`${layoutInfo.cols} × ${layoutInfo.rows ?? '?'}`}
              color="#FCD34D"
            />
          )}
          <Row label="Layout actif"   value={activeLayout}            color="#FCD34D" />

          <Divider />

          <Row label="Participants"   value={participantsCount}        color="#FCD34D" />
          <Row
            label="Mode mobile"
            value={isMobile ? '✅ OUI' : '❌ NON'}
            color={isMobile ? '#10B981' : '#F59E0B'}
          />

          <Divider />

          <Row
            label="Container"
            value={`${Math.round(containerSize.width)} × ${Math.round(containerSize.height)} px`}
            color="#FCD34D"
          />

          <Divider />

          <Row
            label="Résultat"
            value={is2ColSide ? '2 vidéos côte à côte' : '1 seule vidéo visible'}
            color={is2ColSide ? '#10B981' : '#EF4444'}
          />

          <div style={{
            marginTop: 8, paddingTop: 6,
            borderTop: '1px solid rgba(255,255,255,0.08)',
            fontSize: 9, color: '#6B7280', textAlign: 'center',
          }}>
            Appuyez sur la barre bleue pour réduire
          </div>
        </div>
      )}
    </div>
  );
};

// ── Sous-composants minimalistes ───────────────────────────────────────────

const Row = ({ label, value, color }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2 }}>
    <span style={{ color: '#60A5FA' }}>{label} :</span>
    <span style={{ fontWeight: 'bold', color }}>{value}</span>
  </div>
);

const Divider = () => (
  <div style={{
    margin: '6px 0',
    borderBottom: '1px solid rgba(255,255,255,0.08)',
  }} />
);

export default DebugOverlay;