// communication/CommunicationSync.js
// ✅ SYSTÈME DE SYNCHRONISATION EN TEMPS RÉEL COMPLET
// Gère la synchronisation automatique des sessions entre tous les clients

import { useEffect, useCallback, useRef } from 'react';
import io from 'socket.io-client';

/**
 * Hook avancé pour la synchronisation temps réel des sessions
 * 
 * Fonctionnalités:
 * - Synchronisation automatique des créations/modifications/suppressions
 * - Gestion intelligente des reconnexions
 * - Prévention des doublons
 * - Mise à jour optimiste
 * - File d'attente pour événements offline
 */
const useCommunicationSync = ({
  onSessionCreated,
  onSessionUpdated,
  onSessionDeleted,
  onParticipantCountChanged,
  onError,
  autoConnect = true,
  debug = false
} = {}) => {
  const socketRef = useRef(null);
  const isConnectedRef = useRef(false);
  const eventQueueRef = useRef([]);
  const processedEventsRef = useRef(new Set());
  const reconnectAttemptsRef = useRef(0);
  const maxReconnectAttempts = 5;

  /**
   * Logger de debug
   */
  const log = useCallback((...args) => {
    if (debug) {
      console.log('[CommunicationSync]', ...args);
    }
  }, [debug]);

  /**
   * Vérifier si un événement a déjà été traité (éviter les doublons)
   */
  const isEventProcessed = useCallback((eventType, eventId) => {
    const key = `${eventType}:${eventId}`;
    if (processedEventsRef.current.has(key)) {
      return true;
    }
    
    processedEventsRef.current.add(key);
    
    // Nettoyer l'historique après 1 minute
    setTimeout(() => {
      processedEventsRef.current.delete(key);
    }, 60000);
    
    return false;
  }, []);

  /**
   * Traiter la file d'attente d'événements
   */
  const processEventQueue = useCallback(() => {
    if (eventQueueRef.current.length === 0) return;
    
    log('Traitement de la file d\'attente:', eventQueueRef.current.length, 'événements');
    
    const queue = [...eventQueueRef.current];
    eventQueueRef.current = [];
    
    queue.forEach(event => {
      try {
        switch (event.type) {
          case 'session:created':
            if (!isEventProcessed('created', event.data.sessionId)) {
              onSessionCreated?.(event.data);
            }
            break;
            
          case 'session:updated':
            if (!isEventProcessed('updated', event.data.sessionId)) {
              onSessionUpdated?.(event.data);
            }
            break;
            
          case 'session:deleted':
            if (!isEventProcessed('deleted', event.data)) {
              onSessionDeleted?.(event.data);
            }
            break;
            
          case 'session:participant-count-updated':
            onParticipantCountChanged?.(event.data.sessionId, event.data.currentParticipants);
            break;
        }
      } catch (error) {
        console.error('Erreur traitement événement en file:', error);
      }
    });
  }, [isEventProcessed, onSessionCreated, onSessionUpdated, onSessionDeleted, onParticipantCountChanged, log]);

  /**
   * Initialiser la connexion Socket.IO
   */
  const initializeSocket = useCallback(() => {
    if (socketRef.current?.connected) {
      log('Socket déjà connecté');
      return;
    }

    log('Initialisation Socket.IO...');
    
    const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';
    
    const socket = io(`${apiUrl}/communications`, {
      transports: ['polling', 'websocket'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: maxReconnectAttempts,
      timeout: 20000,
      autoConnect: autoConnect,
      auth: {
        token: localStorage.getItem('token')
      }
    });

    socketRef.current = socket;

    // ========================================
    // ÉVÉNEMENTS DE CONNEXION
    // ========================================
    
    socket.on('connect', () => {
      log('✅ Connecté au serveur de synchronisation');
      isConnectedRef.current = true;
      reconnectAttemptsRef.current = 0;
      
      // Authentifier l'utilisateur
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      if (user.id) {
        socket.emit('auth:register', {
          userId: user.id,
          userName: `${user.firstname || ''} ${user.lastname || ''}`.trim(),
          userType: user.userType
        });
        log('Authentification envoyée:', user.id);
      }
      
      // Traiter la file d'attente des événements
      processEventQueue();
    });

    socket.on('connect_error', (error) => {
      console.error('❌ Erreur de connexion:', error.message);
      isConnectedRef.current = false;
      reconnectAttemptsRef.current++;
      
      if (reconnectAttemptsRef.current >= maxReconnectAttempts) {
        onError?.({
          type: 'CONNECTION_FAILED',
          message: 'Impossible de se connecter au serveur de synchronisation'
        });
      }
    });

    socket.on('disconnect', (reason) => {
      log('⚠️ Déconnecté:', reason);
      isConnectedRef.current = false;
      
      if (reason === 'io server disconnect') {
        // Le serveur a forcé la déconnexion, reconnecter manuellement
        socket.connect();
      }
    });

    socket.on('reconnect', (attemptNumber) => {
      log('🔄 Reconnecté après', attemptNumber, 'tentatives');
      isConnectedRef.current = true;
      reconnectAttemptsRef.current = 0;
      processEventQueue();
    });

    socket.on('reconnect_failed', () => {
      console.error('❌ Échec de reconnexion après', maxReconnectAttempts, 'tentatives');
      isConnectedRef.current = false;
      
      onError?.({
        type: 'RECONNECTION_FAILED',
        message: 'Impossible de reconnecter au serveur'
      });
    });

    // ========================================
    // ÉVÉNEMENTS DE SYNCHRONISATION
    // ========================================

    /**
     * 🔥 SESSION CRÉÉE
     */
    socket.on('session:created', ({ session }) => {
      log('🆕 Nouvelle session reçue:', session.title);
      
      // Vérifier les doublons
      if (isEventProcessed('created', session.sessionId || session.id)) {
        log('⏩ Session déjà traitée, ignorée');
        return;
      }
      
      if (isConnectedRef.current) {
        // Traitement immédiat si connecté
        try {
          onSessionCreated?.(session);
        } catch (error) {
          console.error('Erreur callback session:created:', error);
        }
      } else {
        // Mise en file d'attente si déconnecté
        eventQueueRef.current.push({
          type: 'session:created',
          data: session,
          timestamp: Date.now()
        });
      }
    });

    /**
     * 🔥 SESSION MISE À JOUR
     */
    socket.on('session:updated', ({ session }) => {
      log('🔄 Session mise à jour:', session.title);
      
      // Vérifier les doublons
      if (isEventProcessed('updated', session.sessionId || session.id)) {
        log('⏩ Mise à jour déjà traitée, ignorée');
        return;
      }
      
      if (isConnectedRef.current) {
        try {
          onSessionUpdated?.(session);
        } catch (error) {
          console.error('Erreur callback session:updated:', error);
        }
      } else {
        eventQueueRef.current.push({
          type: 'session:updated',
          data: session,
          timestamp: Date.now()
        });
      }
    });

    /**
     * 🔥 SESSION SUPPRIMÉE
     */
    socket.on('session:deleted', ({ sessionId }) => {
      log('🗑️ Session supprimée:', sessionId);
      
      // Vérifier les doublons
      if (isEventProcessed('deleted', sessionId)) {
        log('⏩ Suppression déjà traitée, ignorée');
        return;
      }
      
      if (isConnectedRef.current) {
        try {
          onSessionDeleted?.(sessionId);
        } catch (error) {
          console.error('Erreur callback session:deleted:', error);
        }
      } else {
        eventQueueRef.current.push({
          type: 'session:deleted',
          data: sessionId,
          timestamp: Date.now()
        });
      }
    });

    /**
     * 🔥 NOMBRE DE PARTICIPANTS MIS À JOUR
     */
    socket.on('session:participant-count-updated', ({ sessionId, currentParticipants }) => {
      log('👥 Participants mis à jour:', sessionId, '→', currentParticipants);
      
      if (isConnectedRef.current) {
        try {
          onParticipantCountChanged?.(sessionId, currentParticipants);
        } catch (error) {
          console.error('Erreur callback participant-count-updated:', error);
        }
      } else {
        eventQueueRef.current.push({
          type: 'session:participant-count-updated',
          data: { sessionId, currentParticipants },
          timestamp: Date.now()
        });
      }
    });

    /**
     * 🔥 SESSION DÉMARRÉE
     */
    socket.on('session:started', ({ sessionId }) => {
      log('▶️ Session démarrée:', sessionId);
      
      if (isConnectedRef.current) {
        onSessionUpdated?.({ sessionId, status: 'active' });
      }
    });

    /**
     * 🔥 SESSION TERMINÉE
     */
    socket.on('session:ended', ({ sessionId }) => {
      log('⏹️ Session terminée:', sessionId);
      
      if (isConnectedRef.current) {
        onSessionUpdated?.({ sessionId, status: 'ended' });
      }
    });

    /**
     * 🔥 ERREUR SYNCHRONISATION
     */
    socket.on('sync:error', ({ message, code }) => {
      console.error('❌ Erreur synchronisation:', message);
      
      onError?.({
        type: 'SYNC_ERROR',
        message,
        code
      });
    });

    log('Socket initialisé et événements configurés');
    
  }, [autoConnect, isEventProcessed, onSessionCreated, onSessionUpdated, onSessionDeleted, 
      onParticipantCountChanged, onError, processEventQueue, log, maxReconnectAttempts]);

  /**
   * Déconnecter proprement
   */
  const disconnect = useCallback(() => {
    if (socketRef.current) {
      log('Déconnexion...');
      socketRef.current.disconnect();
      socketRef.current = null;
      isConnectedRef.current = false;
    }
  }, [log]);

  /**
   * Reconnecter manuellement
   */
  const reconnect = useCallback(() => {
    log('Reconnexion manuelle...');
    reconnectAttemptsRef.current = 0;
    
    if (socketRef.current) {
      socketRef.current.connect();
    } else {
      initializeSocket();
    }
  }, [initializeSocket, log]);

  /**
   * Vérifier l'état de la connexion
   */
  const isConnected = useCallback(() => {
    return isConnectedRef.current && socketRef.current?.connected;
  }, []);

  /**
   * Émettre un événement personnalisé
   */
  const emit = useCallback((event, data) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit(event, data);
      log('Événement émis:', event, data);
      return true;
    } else {
      console.warn('Socket non connecté, impossible d\'émettre:', event);
      return false;
    }
  }, [log]);

  // ========================================
  // CYCLE DE VIE
  // ========================================

  useEffect(() => {
    if (autoConnect) {
      initializeSocket();
    }

    return () => {
      disconnect();
    };
  }, [autoConnect, initializeSocket, disconnect]);

  // Retourner l'API publique
  return {
    isConnected: isConnected(),
    socket: socketRef.current,
    reconnect,
    disconnect,
    emit
  };
};

export default useCommunicationSync;