// src/communication/MeetingRoom.js — VERSION FINALE CORRIGÉE
//
// BUGS CORRIGÉS :
// ❌ BUG 1 : identity = nom d'affichage → LiveKit kicke les doublons de nom
//    ✅ FIX  : identity = userId (unique et stable)
//
// ❌ BUG 2 : roomName = session?.sessionId → peut être undefined → tout le monde
//             dans "default-room" au lieu de la vraie salle
//    ✅ FIX  : roomName = session.sessionId || session.id || session._id (fallbacks)
//              + log de debug pour détecter le problème immédiatement
//
// ❌ BUG 3 : Si deux personnes ont le même prénom+nom, LiveKit les traite comme
//             un seul participant et déconnecte l'un d'eux
//    ✅ FIX  : identity = userId, name = nom affiché (deux champs distincts dans LiveKit)

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { LiveKitRoom, VideoConference, RoomAudioRenderer } from '@livekit/components-react';
import { VideoPresets } from 'livekit-client';
import '@livekit/components-styles';

const API_URL     = process.env.REACT_APP_API_URL     || 'http://localhost:5000/api';
const LIVEKIT_URL = process.env.REACT_APP_LIVEKIT_URL || 'ws://localhost:7880';

const MeetingRoom = ({ session, user, onLeave }) => {
  const [token,     setToken]     = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error,     setError]     = useState(null);
  const [debugInfo, setDebugInfo] = useState(null);

  // ✅ Options LiveKit — simulcast + qualité optimisée pour télémédecine
  const roomOptions = useMemo(() => ({
    publishDefaults: {
      simulcast: true,
      videoSimulcastLayers: [
        VideoPresets.h180.resolution,
        VideoPresets.h360.resolution,
        VideoPresets.h720.resolution,
      ],
      videoCodec: 'vp9',
      videoEncoding: {
        maxBitrate: 2_500_000,
        maxFramerate: 30,
      },
      audioBitrate: 64_000,
      dtx: true,
      red: true,
    },
    dynacast: true,
    adaptiveStream: true,
  }), []);

  // ✅ FIX BUG 2 : roomName avec tous les fallbacks possibles
  // L'API retourne { id: ObjectId, sessionId: "comm_xxx_yyy" }
  const roomName = session?.sessionId
    || session?.id
    || session?._id
    || null;

  // ✅ FIX BUG 1 & 3 : identity = ID unique, name = nom affiché
  // LiveKit distingue "identity" (identifiant technique unique) et "name" (affiché)
  const userId   = user?._id?.toString()
    || user?.id?.toString()
    || null;

  const displayName = user
    ? `${user.firstname || ''} ${user.lastname || ''}`.trim()
    : 'Participant';

  const authToken = localStorage.getItem('token');

  const fetchToken = useCallback(async () => {
    // ── Validation avant toute requête ──────────────────────────────────────
    if (!roomName) {
      const msg = `❌ roomName introuvable dans l'objet session reçu : ${JSON.stringify(session)}`;
      console.error(msg);
      setError(`Impossible de déterminer la salle. Objet session invalide.`);
      setDebugInfo({ session, roomName: null, userId });
      setIsLoading(false);
      return;
    }

    if (!userId) {
      console.error('❌ userId introuvable dans user:', user);
      setError('Utilisateur non identifié. Reconnectez-vous.');
      setIsLoading(false);
      return;
    }

    // ── Log de debug (à supprimer en production) ────────────────────────────
    console.log('🔑 MeetingRoom — Demande de token LiveKit', {
      roomName,
      userId,
      displayName,
      sessionObject: session,
    });

    try {
      setIsLoading(true);
      setError(null);

      const response = await axios.post(
        `${API_URL}/livekit/token`,
        {
          roomName,
          // ✅ On envoie userId ET displayName séparément
          // Le backend utilisera userId comme identity et displayName comme name
          participantId:   userId,
          participantName: displayName,
        },
        { headers: { Authorization: `Bearer ${authToken}` } }
      );

      if (response.data.success) {
        console.log('✅ Token LiveKit reçu pour room:', response.data.roomName);
        setToken(response.data.token);
      } else {
        setError(`Erreur serveur : ${response.data.message}`);
      }
    } catch (err) {
      console.error('❌ Erreur fetchToken LiveKit:', err);
      const serverMsg = err.response?.data?.message || '';
      setError(
        `Impossible de rejoindre la réunion.\n${serverMsg || 'Vérifiez que le serveur LiveKit est démarré.'}`
      );
    } finally {
      setIsLoading(false);
    }
  }, [roomName, userId, displayName, authToken]);

  useEffect(() => {
    fetchToken();
  }, [fetchToken]);

  const handleDisconnect = useCallback(() => {
    console.log('📞 Déconnexion de la room LiveKit:', roomName);
    if (onLeave) onLeave();
  }, [onLeave, roomName]);

  // ── États de chargement ────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'center', height: '100vh',
        background: '#0f0f1a', color: '#fff', gap: 20,
      }}>
        <div style={{
          width: 50, height: 50,
          border: '4px solid #2a2a4a',
          borderTop: '4px solid #667eea',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite',
        }} />
        <p style={{ color: '#a0a0c0', fontSize: 16, margin: 0 }}>
          Connexion à la réunion...
        </p>
        <p style={{ color: '#50508a', fontSize: 13, margin: 0 }}>
          Salle : <strong style={{ color: '#8080c0' }}>
            {session?.title || roomName || 'Chargement...'}
          </strong>
        </p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'center', height: '100vh',
        background: '#0f0f1a', color: '#fff', gap: 16, padding: 24,
      }}>
        <span style={{ fontSize: 48 }}>❌</span>
        <h3 style={{ margin: 0, textAlign: 'center' }}>Impossible de rejoindre</h3>
        <p style={{
          color: '#a0a0c0', textAlign: 'center',
          maxWidth: 420, whiteSpace: 'pre-line', margin: 0,
        }}>
          {error}
        </p>

        {/* Bloc de debug visible en développement */}
        {process.env.NODE_ENV !== 'production' && debugInfo && (
          <div style={{
            background: '#1a1a2e', border: '1px solid #e53935',
            borderRadius: 8, padding: 12, maxWidth: 500,
            fontSize: 11, color: '#ff8080', textAlign: 'left',
            fontFamily: 'monospace', whiteSpace: 'pre-wrap',
          }}>
            <strong>DEBUG — session reçue :</strong>{'\n'}
            {JSON.stringify(debugInfo, null, 2)}
          </div>
        )}

        <p style={{ color: '#50506a', fontSize: 12, margin: 0, textAlign: 'center' }}>
          Serveur LiveKit attendu sur :{' '}
          <code style={{ color: '#8080c0' }}>{LIVEKIT_URL}</code>
        </p>

        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={fetchToken}
            style={{
              padding: '10px 24px', background: '#667eea', color: '#fff',
              border: 'none', borderRadius: 8, cursor: 'pointer',
              fontSize: 14, fontWeight: 600,
            }}
          >
            🔄 Réessayer
          </button>
          <button
            onClick={onLeave}
            style={{
              padding: '10px 24px', background: '#e53935', color: '#fff',
              border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 14,
            }}
          >
            ← Retour
          </button>
        </div>
      </div>
    );
  }

  // ── Rendu principal ────────────────────────────────────────────────────────
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#0f0f1a' }}>

      {/* Bandeau titre */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 20px', background: '#1a1a2e', color: '#fff',
        borderBottom: '1px solid #2a2a4a', flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 17, fontWeight: 700 }}>
            📹 {session?.title || 'Réunion en cours'}
          </span>
          <span style={{
            background: '#4CAF50', borderRadius: 12,
            padding: '2px 10px', fontSize: 12, fontWeight: 600,
          }}>
            🔴 En direct
          </span>
          {/* Debug : room ID en dev */}
          {process.env.NODE_ENV !== 'production' && (
            <span style={{ color: '#404070', fontSize: 11 }}>
              room: {roomName}
            </span>
          )}
        </div>
        <button
          onClick={handleDisconnect}
          style={{
            padding: '6px 16px', background: '#e53935', color: '#fff',
            border: 'none', borderRadius: 8, cursor: 'pointer',
            fontSize: 13, fontWeight: 600,
          }}
        >
          ✕ Quitter
        </button>
      </div>

      {/* Salle LiveKit */}
      <LiveKitRoom
        serverUrl={LIVEKIT_URL}
        token={token}
        connect={true}
        video={true}
        audio={true}
        options={roomOptions}
        onDisconnected={handleDisconnect}
        style={{ flex: 1 }}
      >
        <VideoConference />
        <RoomAudioRenderer />
      </LiveKitRoom>
    </div>
  );
};

export default MeetingRoom;