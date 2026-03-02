// communication/WebRTCReconnectionManager.js
// Module professionnel de gestion de reconnexion WebRTC
// Compatible avec votre CommunicationRoom.js existant

class WebRTCReconnectionManager {
  constructor(options = {}) {
    this.options = {
      maxReconnectAttempts: 5,
      reconnectInterval: 2000,
      backoffMultiplier: 1.5,
      enableStats: true,
      statsInterval: 5000,
      qualityThresholds: {
        excellent: { rtt: 100, packetLoss: 1 },
        good: { rtt: 200, packetLoss: 3 },
        fair: { rtt: 400, packetLoss: 5 },
        poor: { rtt: 600, packetLoss: 10 }
      },
      ...options
    };

    // État interne
    this.peers = new Map(); // peerId -> { connection, stream, reconnectAttempts, stats }
    this.statsIntervals = new Map();
    this.reconnectTimeouts = new Map();
    this.isDestroyed = false;

    // Callbacks
    this.onConnectionStateChange = options.onConnectionStateChange || (() => {});
    this.onQualityChange = options.onQualityChange || (() => {});
    this.onReconnecting = options.onReconnecting || (() => {});
    this.onReconnected = options.onReconnected || (() => {});
    this.onReconnectFailed = options.onReconnectFailed || (() => {});
    this.onStatsUpdate = options.onStatsUpdate || (() => {});

    console.log('✅ WebRTCReconnectionManager initialisé');
  }

  /**
   * Enregistrer un peer pour la surveillance
   */
  registerPeer(peerId, peerConnection, stream = null) {
    if (this.isDestroyed) return;

    // Nettoyer l'ancien peer s'il existe
    if (this.peers.has(peerId)) {
      this.unregisterPeer(peerId);
    }

    const peerData = {
      connection: peerConnection,
      stream,
      reconnectAttempts: 0,
      stats: {
        bytesReceived: 0,
        bytesSent: 0,
        packetsLost: 0,
        rtt: 0,
        jitter: 0,
        timestamp: Date.now()
      },
      lastState: peerConnection.connectionState,
      registeredAt: Date.now()
    };

    this.peers.set(peerId, peerData);
    
    // Attacher les écouteurs d'événements
    this._attachPeerListeners(peerId, peerConnection);
    
    // Démarrer la collecte de statistiques si activée
    if (this.options.enableStats) {
      this._startStatsCollection(peerId, peerConnection);
    }

    console.log(`📡 WebRTCReconnectionManager: Peer ${peerId} enregistré`);
    return peerData;
  }

  /**
   * Désenregistrer un peer
   */
  unregisterPeer(peerId) {
    // Nettoyer les intervalles et timeouts
    if (this.statsIntervals.has(peerId)) {
      clearInterval(this.statsIntervals.get(peerId));
      this.statsIntervals.delete(peerId);
    }

    if (this.reconnectTimeouts.has(peerId)) {
      clearTimeout(this.reconnectTimeouts.get(peerId));
      this.reconnectTimeouts.delete(peerId);
    }

    // Supprimer le peer
    this.peers.delete(peerId);
    console.log(`📡 WebRTCReconnectionManager: Peer ${peerId} désenregistré`);
  }

  /**
   * Attacher les écouteurs aux événements de connexion
   */
  _attachPeerListeners(peerId, peerConnection) {
    // État de la connexion
    peerConnection.onconnectionstatechange = () => {
      if (this.isDestroyed) return;
      
      const state = peerConnection.connectionState;
      const peerData = this.peers.get(peerId);
      
      if (peerData) {
        peerData.lastState = state;
      }

      console.log(`📡 [${peerId}] Connection state: ${state}`);
      this.onConnectionStateChange(peerId, state);

      // Gérer les différents états
      switch (state) {
        case 'disconnected':
        case 'failed':
          this._handleDisconnection(peerId, peerConnection);
          break;
        
        case 'connected':
          // Réinitialiser les tentatives de reconnexion
          if (peerData) {
            peerData.reconnectAttempts = 0;
          }
          this.onReconnected(peerId);
          break;
        
        case 'closed':
          this.unregisterPeer(peerId);
          break;
      }
    };

    // État ICE
    peerConnection.oniceconnectionstatechange = () => {
      const state = peerConnection.iceConnectionState;
      console.log(`📡 [${peerId}] ICE state: ${state}`);
      
      if (state === 'failed') {
        // Tentative de redémarrage ICE
        peerConnection.restartIce();
      }
    };
  }

  /**
   * Gérer une déconnexion
   */
  _handleDisconnection(peerId, peerConnection) {
    const peerData = this.peers.get(peerId);
    
    if (!peerData) return;

    peerData.reconnectAttempts++;

    if (peerData.reconnectAttempts <= this.options.maxReconnectAttempts) {
      const delay = this.options.reconnectInterval * 
                    Math.pow(this.options.backoffMultiplier, peerData.reconnectAttempts - 1);

      console.log(`🔄 Tentative de reconnexion ${peerData.reconnectAttempts}/${this.options.maxReconnectAttempts} pour ${peerId} dans ${delay}ms`);
      
      this.onReconnecting(peerId, peerData.reconnectAttempts, delay);

      // Nettoyer l'ancien timeout
      if (this.reconnectTimeouts.has(peerId)) {
        clearTimeout(this.reconnectTimeouts.get(peerId));
      }

      // Planifier la reconnexion
      const timeout = setTimeout(() => {
        this._attemptReconnection(peerId, peerConnection);
      }, delay);

      this.reconnectTimeouts.set(peerId, timeout);
    } else {
      console.error(`❌ Échec de reconnexion pour ${peerId} après ${this.options.maxReconnectAttempts} tentatives`);
      this.onReconnectFailed(peerId, 'Max attempts reached');
    }
  }

  /**
   * Tenter une reconnexion
   */
  _attemptReconnection(peerId, peerConnection) {
    if (this.isDestroyed) return;

    const peerData = this.peers.get(peerId);
    
    if (!peerData) return;

    try {
      // Restart ICE
      peerConnection.restartIce();
      
      // Créer une nouvelle offre si nécessaire
      if (peerConnection.signalingState === 'stable' && peerData.stream) {
        peerConnection.createOffer()
          .then(offer => peerConnection.setLocalDescription(offer))
          .catch(err => console.error('❌ Erreur création offre reconnexion:', err));
      }

      console.log(`🔄 Tentative de reconnexion envoyée pour ${peerId}`);
    } catch (error) {
      console.error(`❌ Erreur lors de la tentative de reconnexion pour ${peerId}:`, error);
    }
  }

  /**
   * Démarrer la collecte de statistiques
   */
  _startStatsCollection(peerId, peerConnection) {
    if (this.statsIntervals.has(peerId)) return;

    const interval = setInterval(async () => {
      if (this.isDestroyed || !this.peers.has(peerId)) {
        clearInterval(interval);
        this.statsIntervals.delete(peerId);
        return;
      }

      try {
        const stats = await peerConnection.getStats();
        this._processStats(peerId, stats);
      } catch (error) {
        console.error(`❌ Erreur collecte stats pour ${peerId}:`, error);
      }
    }, this.options.statsInterval);

    this.statsIntervals.set(peerId, interval);
  }

  /**
   * Traiter les statistiques WebRTC
   */
  _processStats(peerId, stats) {
    const peerData = this.peers.get(peerId);
    if (!peerData) return;

    let rtt = 0;
    let packetsLost = 0;
    let jitter = 0;
    let bytesReceived = 0;
    let bytesSent = 0;

    stats.forEach(report => {
      if (report.type === 'candidate-pair' && report.state === 'succeeded') {
        rtt = report.currentRoundTripTime * 1000; // Convertir en ms
      }
      
      if (report.type === 'inbound-rtp' && report.kind === 'video') {
        packetsLost = report.packetsLost || 0;
        jitter = report.jitter * 1000; // Convertir en ms
        bytesReceived = report.bytesReceived || 0;
      }
      
      if (report.type === 'outbound-rtp' && report.kind === 'video') {
        bytesSent = report.bytesSent || 0;
      }
    });

    // Mettre à jour les stats
    peerData.stats = {
      rtt: Math.round(rtt),
      packetsLost,
      jitter: Math.round(jitter),
      bytesReceived,
      bytesSent,
      timestamp: Date.now()
    };

    // Déterminer la qualité
    const quality = this._determineQuality(peerData.stats);
    
    // Notifier le changement de qualité
    this.onQualityChange(peerId, quality, peerData.stats);
    this.onStatsUpdate(peerId, peerData.stats);
  }

  /**
   * Déterminer la qualité de connexion basée sur les stats
   */
  _determineQuality(stats) {
    const { rtt, packetsLost } = stats;
    const { qualityThresholds } = this.options;

    if (rtt < qualityThresholds.excellent.rtt && packetsLost < qualityThresholds.excellent.packetLoss) {
      return 'excellent';
    } else if (rtt < qualityThresholds.good.rtt && packetsLost < qualityThresholds.good.packetLoss) {
      return 'good';
    } else if (rtt < qualityThresholds.fair.rtt && packetsLost < qualityThresholds.fair.packetLoss) {
      return 'fair';
    } else {
      return 'poor';
    }
  }

  /**
   * Obtenir les statistiques pour un peer
   */
  getPeerStats(peerId) {
    return this.peers.get(peerId)?.stats || null;
  }

  /**
   * Obtenir la qualité pour un peer
   */
  getPeerQuality(peerId) {
    const stats = this.getPeerStats(peerId);
    return stats ? this._determineQuality(stats) : 'unknown';
  }

  /**
   * Obtenir tous les peers
   */
  getAllPeers() {
    return Array.from(this.peers.entries()).map(([peerId, data]) => ({
      peerId,
      stats: data.stats,
      quality: this._determineQuality(data.stats),
      reconnectAttempts: data.reconnectAttempts,
      registeredAt: data.registeredAt
    }));
  }

  /**
   * Forcer une reconnexion pour un peer
   */
  forceReconnect(peerId) {
    const peerData = this.peers.get(peerId);
    if (peerData) {
      peerData.reconnectAttempts = 0;
      this._handleDisconnection(peerId, peerData.connection);
    }
  }

  /**
   * Nettoyer toutes les ressources
   */
  destroy() {
    this.isDestroyed = true;

    // Nettoyer tous les intervalles
    this.statsIntervals.forEach(interval => clearInterval(interval));
    this.statsIntervals.clear();

    // Nettoyer tous les timeouts
    this.reconnectTimeouts.forEach(timeout => clearTimeout(timeout));
    this.reconnectTimeouts.clear();

    // Nettoyer les références
    this.peers.clear();

    console.log('✅ WebRTCReconnectionManager détruit');
  }
}

export default WebRTCReconnectionManager;