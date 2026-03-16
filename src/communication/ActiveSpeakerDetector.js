// communication/ActiveSpeakerDetector.js
// Module professionnel de détection de l'orateur actif
// Compatible avec votre CommunicationRoom.js existant

class ActiveSpeakerDetector {
  constructor(options = {}) {
    this.options = {
      volumeThreshold: 0.02,          // Seuil pour considérer que quelqu'un parle
      analysisInterval: 100,           // Intervalle d'analyse en ms
      speakerChangeCooldown: 500,      // Délai avant de changer d'orateur
      minSpeakingTime: 300,            // Temps minimum pour être considéré comme orateur
      maxSilenceTime: 1000,             // Temps maximum de silence avant de reset
      useAudioContext: true,            // Utiliser Web Audio API si disponible
      fallbackToGetStats: true,         // Fallback sur getStats sinon
      debug: false,
      ...options
    };

    // État interne
    this.peers = new Map(); // peerId -> { analyser, speakingHistory, lastSpeakingTime, ... }
    this.audioContexts = new Map();
    this.analysers = new Map();
    this.speakingTimers = new Map();
    this.activeSpeaker = null;
    this.lastChangeTime = 0;
    this.isRunning = false;
    this.animationFrame = null;
    this.speakingStatus = new Map(); // peerId -> boolean

    // Callbacks
    this.onActiveSpeakerChange = options.onActiveSpeakerChange || (() => {});
    this.onSpeakingStatusChange = options.onSpeakingStatusChange || (() => {});

    // Métriques
    this.metrics = {
      totalAnalyses: 0,
      speakerChanges: 0,
      averageVolume: 0,
      peakVolume: 0
    };

    console.log('✅ ActiveSpeakerDetector initialisé');
  }

  /**
   * Enregistrer un peer pour la détection
   */
  registerPeer(peerId, peerConnection, stream = null) {
    if (this.peers.has(peerId)) {
      console.warn(`⚠️ Peer ${peerId} déjà enregistré`);
      return this.peers.get(peerId);
    }

    const peerData = {
      peerId,
      connection: peerConnection,
      stream,
      volume: 0,
      smoothedVolume: 0,
      isSpeaking: false,
      lastSpeakingTime: 0,
      speakingDuration: 0,
      speakingHistory: [],
      analyser: null,
      audioContext: null,
      source: null,
      registeredAt: Date.now()
    };

    // Essayer d'utiliser Web Audio API
    if (this.options.useAudioContext && stream) {
      this._setupAudioAnalysis(peerId, stream);
    } 
    // Fallback sur getStats
    else if (this.options.fallbackToGetStats && peerConnection) {
      this._setupStatsAnalysis(peerId, peerConnection);
    }

    this.peers.set(peerId, peerData);

    console.log(`🎤 ActiveSpeakerDetector: Peer ${peerId} enregistré`);
    
    // Démarrer l'analyse si pas déjà en cours
    if (!this.isRunning) {
      this.start();
    }

    return peerData;
  }

  /**
   * Configurer l'analyse audio avec Web Audio API
   */
  _setupAudioAnalysis(peerId, stream) {
    try {
      // Vérifier que le stream a des pistes audio
      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) {
        console.log(`🎤 Peer ${peerId}: pas de piste audio`);
        return;
      }

      // Créer AudioContext
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      
      // Créer source et analyser
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.3;
      
      source.connect(analyser);
      
      // Stocker les références
      this.audioContexts.set(peerId, audioContext);
      this.analysers.set(peerId, analyser);

      // Mettre à jour les données du peer
      const peerData = this.peers.get(peerId);
      if (peerData) {
        peerData.analyser = analyser;
        peerData.audioContext = audioContext;
        peerData.source = source;
        peerData.analysisMethod = 'webaudio';
      }

      console.log(`🎤 Peer ${peerId}: analyse Web Audio configurée`);
    } catch (error) {
      console.error(`❌ Erreur configuration Web Audio pour ${peerId}:`, error);
    }
  }

  /**
   * Configurer l'analyse basée sur getStats (fallback)
   */
  _setupStatsAnalysis(peerId, peerConnection) {
    const peerData = this.peers.get(peerId);
    if (peerData) {
      peerData.analysisMethod = 'stats';
    }

    console.log(`🎤 Peer ${peerId}: analyse stats configurée (fallback)`);
  }

  /**
   * Démarrer la détection
   */
  start() {
    if (this.isRunning) return;

    this.isRunning = true;
    this._detectionLoop();

    console.log('▶️ ActiveSpeakerDetector démarré');
  }

  /**
   * Arrêter la détection
   */
  stop() {
    this.isRunning = false;
    
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }

    console.log('⏹️ ActiveSpeakerDetector arrêté');
  }

  /**
   * Boucle principale de détection
   */
  _detectionLoop = () => {
    if (!this.isRunning) return;

    try {
      this._analyzePeers();
    } catch (error) {
      console.error('❌ Erreur dans la boucle de détection:', error);
    }

    this.animationFrame = requestAnimationFrame(this._detectionLoop);
  };

  /**
   * Analyser tous les peers
   */
  _analyzePeers() {
    const now = Date.now();
    let maxVolume = -Infinity;
    let potentialSpeaker = null;
    let totalVolume = 0;
    let activePeers = 0;

    this.peers.forEach((peerData, peerId) => {
      let volume = 0;

      // Analyser selon la méthode disponible
      if (peerData.analysisMethod === 'webaudio') {
        volume = this._analyzeWithWebAudio(peerId);
      } else if (peerData.analysisMethod === 'stats') {
        volume = this._analyzeWithStats(peerId);
      }

      // Lisser le volume
      peerData.smoothedVolume = peerData.smoothedVolume * 0.7 + volume * 0.3;
      
      // Détecter la parole
      const isSpeakingNow = peerData.smoothedVolume > this.options.volumeThreshold;
      
      // Mettre à jour l'état de parole
      if (isSpeakingNow !== peerData.isSpeaking) {
        peerData.isSpeaking = isSpeakingNow;
        
        if (isSpeakingNow) {
          peerData.lastSpeakingTime = now;
          peerData.speakingDuration = 0;
        } else {
          // Calculer la durée de parole
          if (peerData.lastSpeakingTime > 0) {
            peerData.speakingDuration = now - peerData.lastSpeakingTime;
          }
        }

        // Notifier du changement
        this.speakingStatus.set(peerId, isSpeakingNow);
        this.onSpeakingStatusChange(peerId, isSpeakingNow, peerData.smoothedVolume);
      } else if (isSpeakingNow) {
        // Toujours en train de parler
        peerData.speakingDuration = now - peerData.lastSpeakingTime;
      }

      // Ajouter à l'historique
      peerData.speakingHistory.push({
        volume: peerData.smoothedVolume,
        isSpeaking: isSpeakingNow,
        timestamp: now
      });

      // Limiter la taille de l'historique
      if (peerData.speakingHistory.length > 100) {
        peerData.speakingHistory.shift();
      }

      // Mettre à jour le volume max
      if (isSpeakingNow && peerData.smoothedVolume > maxVolume) {
        maxVolume = peerData.smoothedVolume;
        potentialSpeaker = peerId;
      }

      // Métriques
      if (isSpeakingNow) {
        totalVolume += peerData.smoothedVolume;
        activePeers++;
      }
    });

    // Mettre à jour les métriques
    this.metrics.totalAnalyses++;
    if (activePeers > 0) {
      this.metrics.averageVolume = this.metrics.averageVolume * 0.9 + (totalVolume / activePeers) * 0.1;
    }
    if (maxVolume > this.metrics.peakVolume) {
      this.metrics.peakVolume = maxVolume;
    }

    // Déterminer l'orateur actif
    this._updateActiveSpeaker(potentialSpeaker, now);
  }

  /**
   * Analyser avec Web Audio
   */
  _analyzeWithWebAudio(peerId) {
    const analyser = this.analysers.get(peerId);
    if (!analyser) return 0;

    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(dataArray);

    // Calculer le volume moyen
    let sum = 0;
    for (let i = 0; i < dataArray.length; i++) {
      sum += dataArray[i];
    }
    
    // Normaliser entre 0 et 1
    const average = sum / dataArray.length / 255;
    
    return average;
  }

  /**
   * Analyser avec getStats
   */
  _analyzeWithStats(peerId) {
    // Version simplifiée - dans la vraie vie, utiliser audioLevel
    // Retourne une valeur simulée pour l'exemple
    return Math.random() * 0.1;
  }

  /**
   * Mettre à jour l'orateur actif
   */
  _updateActiveSpeaker(potentialSpeaker, now) {
    // Vérifier le cooldown
    if (now - this.lastChangeTime < this.options.speakerChangeCooldown) {
      return;
    }

    // Si pas de potentiel orateur, ne rien faire
    if (!potentialSpeaker) {
      if (this.activeSpeaker) {
        const previousSpeaker = this.activeSpeaker; // ✅ capturer avant reset
        this.activeSpeaker = null;
        this.lastChangeTime = now;
        this.onActiveSpeakerChange(null, previousSpeaker); // ✅ ordre correct : (nouveau=null, ancien)
        this.metrics.speakerChanges++;
      }
      return;
    }

    // Vérifier que le potentiel orateur parle depuis assez longtemps
    const peerData = this.peers.get(potentialSpeaker);
    if (peerData && peerData.speakingDuration < this.options.minSpeakingTime) {
      return;
    }

    // Changer d'orateur si différent
    if (potentialSpeaker !== this.activeSpeaker) {
      if (this.options.debug) {
        console.log(`🎤 Orateur actif: ${potentialSpeaker} (volume: ${peerData.smoothedVolume.toFixed(3)})`);
      }
      
      const previousSpeaker = this.activeSpeaker; // ✅ capturé AVANT la mise à jour
      this.activeSpeaker = potentialSpeaker;       // ✅ mis à jour APRÈS
      this.lastChangeTime = now;
      
      this.onActiveSpeakerChange(this.activeSpeaker, previousSpeaker); // ✅ correct
      this.metrics.speakerChanges++;
    }
  }

  /**
   * Désenregistrer un peer
   */
  unregisterPeer(peerId) {
    // Nettoyer les ressources Web Audio
    if (this.audioContexts.has(peerId)) {
      const audioContext = this.audioContexts.get(peerId);
      audioContext.close().catch(console.error);
      this.audioContexts.delete(peerId);
    }

    if (this.analysers.has(peerId)) {
      this.analysers.delete(peerId);
    }

    if (this.speakingTimers.has(peerId)) {
      clearTimeout(this.speakingTimers.get(peerId));
      this.speakingTimers.delete(peerId);
    }

    // Supprimer le peer
    this.peers.delete(peerId);
    this.speakingStatus.delete(peerId);

    // Réinitialiser l'orateur actif si nécessaire
    if (this.activeSpeaker === peerId) {
      this.activeSpeaker = null;
      this.onActiveSpeakerChange(null, peerId);
    }

    console.log(`🎤 Peer ${peerId} désenregistré`);
  }

  /**
   * Obtenir l'orateur actif
   */
  getActiveSpeaker() {
    return this.activeSpeaker;
  }

  /**
   * Vérifier si un peer parle
   */
  isSpeaking(peerId) {
    return this.speakingStatus.get(peerId) || false;
  }

  /**
   * Obtenir le volume d'un peer
   */
  getPeerVolume(peerId) {
    return this.peers.get(peerId)?.smoothedVolume || 0;
  }

  /**
   * Obtenir tous les peers
   */
  getAllPeers() {
    return Array.from(this.peers.entries()).map(([peerId, data]) => ({
      peerId,
      isSpeaking: data.isSpeaking,
      volume: data.smoothedVolume,
      speakingDuration: data.speakingDuration,
      analysisMethod: data.analysisMethod
    }));
  }

  /**
   * Obtenir les métriques
   */
  getMetrics() {
    return { ...this.metrics };
  }

  /**
   * Forcer un orateur actif
   */
  setActiveSpeaker(peerId) {
    if (this.activeSpeaker !== peerId) {
      const previousSpeaker = this.activeSpeaker;
      this.activeSpeaker = peerId;
      this.lastChangeTime = Date.now();
      this.onActiveSpeakerChange(peerId, previousSpeaker);
      this.metrics.speakerChanges++;
    }
  }

  /**
   * Nettoyer toutes les ressources
   */
  destroy() {
    this.stop();

    // Nettoyer tous les AudioContexts
    this.audioContexts.forEach(context => {
      context.close().catch(console.error);
    });
    this.audioContexts.clear();

    // Nettoyer tous les timeouts
    this.speakingTimers.forEach(timeout => clearTimeout(timeout));
    this.speakingTimers.clear();

    // Nettoyer les références
    this.peers.clear();
    this.analysers.clear();
    this.speakingStatus.clear();
    this.activeSpeaker = null;

    console.log('✅ ActiveSpeakerDetector détruit');
  }
}

export default ActiveSpeakerDetector;