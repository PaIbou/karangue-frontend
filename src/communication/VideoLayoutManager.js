// communication/VideoLayoutManager.js
// Module professionnel de gestion de layout vidéo
// Compatible avec votre CommunicationRoom.js existant

class VideoLayoutManager {
  constructor(options = {}) {
    this.options = {
      containerElement: null,
      defaultLayout: 'grid', // 'grid' | 'spotlight' | 'sidebar' | 'presenter'
      maxGridVideos: 25,
      gap: 8, // pixels entre les vidéos
      padding: 16, // padding du container
      minVideoWidth: 160,
      minVideoHeight: 90,
      aspectRatio: 16/9,
      spotlightSize: 0.7, // proportion de l'écran pour le spotlight
      sidebarWidth: 280,
      sidebarPosition: 'right', // 'left' | 'right'
      animationDuration: 300,
      debug: false,
      ...options
    };

    // État interne
    this.container = options.containerElement || null;
    this.participants = new Map(); // participantId -> { element, stream, name, metadata }
    this.screenSharer = null;
    this.activeSpeaker = null;
    this.currentLayout = this.options.defaultLayout;
    this.containerSize = { width: 0, height: 0 };
    this.videoPositions = new Map();
    this.resizeObserver = null;
    this.animationFrame = null;
    this.isDestroyed = false;

    // Callbacks
    this.onLayoutChange = options.onLayoutChange || (() => {});
    this.onVideoClick = options.onVideoClick || (() => {});
    this.onParticipantAdd = options.onParticipantAdd || (() => {});
    this.onParticipantRemove = options.onParticipantRemove || (() => {});

    // Initialiser l'observation du redimensionnement
    if (this.container && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(entries => {
        for (const entry of entries) {
          if (entry.target === this.container) {
            this.containerSize = {
              width: entry.contentRect.width,
              height: entry.contentRect.height
            };
            this._scheduleLayoutUpdate();
          }
        }
      });
      
      this.resizeObserver.observe(this.container);
      this._updateContainerSize();
    }

    console.log(`✅ VideoLayoutManager initialisé (layout: ${this.currentLayout})`);
  }

  /**
   * Ajouter un participant
   */
  addParticipant(participantId, videoElement, metadata = {}) {
    if (this.participants.has(participantId)) {
      console.warn(`⚠️ Participant ${participantId} déjà existant`);
      return;
    }

    // Configurer l'élément vidéo
    videoElement.style.position = 'absolute';
    videoElement.style.transition = `all ${this.options.animationDuration}ms cubic-bezier(0.4, 0, 0.2, 1)`;
    videoElement.style.objectFit = 'cover';
    videoElement.style.borderRadius = '8px';
    videoElement.style.overflow = 'hidden';
    videoElement.style.willChange = 'transform, width, height, left, top';

    // Ajouter des attributs data
    videoElement.dataset.participantId = participantId;

    // Ajouter au container
    if (this.container) {
      this.container.appendChild(videoElement);
    }

    // Stocker les informations
    this.participants.set(participantId, {
      element: videoElement,
      stream: metadata.stream || null,
      name: metadata.name || 'Participant',
      isScreenShare: metadata.isScreenShare || false,
      isLocal: metadata.isLocal || false,
      muted: metadata.muted || false,
      metadata
    });

    // Si c'est un partage d'écran, le définir comme screen sharer
    if (metadata.isScreenShare) {
      this.screenSharer = participantId;
    }

    this.onParticipantAdd(participantId, metadata);
    this._scheduleLayoutUpdate();

    console.log(`👤 Participant ajouté: ${participantId} (total: ${this.participants.size})`);
    return videoElement;
  }

  /**
   * Retirer un participant
   */
  removeParticipant(participantId) {
    const participant = this.participants.get(participantId);
    
    if (participant) {
      // Retirer l'élément du DOM
      if (participant.element && this.container) {
        this.container.removeChild(participant.element);
      }

      // Nettoyer les références
      this.participants.delete(participantId);

      // Mettre à jour le screen sharer
      if (this.screenSharer === participantId) {
        this.screenSharer = null;
      }

      // Mettre à jour l'active speaker
      if (this.activeSpeaker === participantId) {
        this.activeSpeaker = null;
      }

      this.onParticipantRemove(participantId);
      this._scheduleLayoutUpdate();

      console.log(`👤 Participant retiré: ${participantId} (total: ${this.participants.size})`);
    }
  }

  /**
   * Définir le partageur d'écran
   */
  setScreenSharer(participantId) {
    if (this.screenSharer !== participantId) {
      this.screenSharer = participantId;
      this._scheduleLayoutUpdate();
      
      if (participantId) {
        console.log(`🖥️ Screen sharer: ${participantId}`);
      } else {
        console.log('🖥️ Screen sharing arrêté');
      }
    }
  }

  /**
   * Définir l'orateur actif
   */
  setActiveSpeaker(participantId) {
    if (this.activeSpeaker !== participantId) {
      this.activeSpeaker = participantId;
      
      // Mettre à jour les styles visuels
      this.participants.forEach((participant, id) => {
        if (participant.element) {
          if (id === participantId) {
            participant.element.style.boxShadow = '0 0 0 3px #3B82F6, 0 0 20px rgba(59, 130, 246, 0.5)';
          } else {
            participant.element.style.boxShadow = '';
          }
        }
      });

      // Adapter le layout si nécessaire
      if (this.currentLayout === 'spotlight' && participantId) {
        this._scheduleLayoutUpdate();
      }
    }
  }

  /**
   * Changer de layout
   */
  setLayout(layout) {
    if (layout === this.currentLayout) return;

    const validLayouts = ['grid', 'spotlight', 'sidebar', 'presenter'];
    if (!validLayouts.includes(layout)) {
      console.error(`❌ Layout invalide: ${layout}`);
      return;
    }

    const previousLayout = this.currentLayout;
    this.currentLayout = layout;
    
    console.log(`🎨 Layout changé: ${previousLayout} → ${layout}`);
    this.onLayoutChange(layout, previousLayout);
    this._scheduleLayoutUpdate();
  }

  /**
   * Basculer en mode plein écran pour un participant
   */
  setFullscreen(participantId) {
    const participant = this.participants.get(participantId);
    if (!participant || !participant.element) return;

    if (!document.fullscreenElement) {
      participant.element.requestFullscreen()
        .then(() => console.log(`📺 Plein écran activé pour ${participantId}`))
        .catch(err => console.error('❌ Erreur plein écran:', err));
    } else {
      document.exitFullscreen();
    }
  }

  /**
   * Mettre à jour les métadonnées d'un participant
   */
  updateParticipantMetadata(participantId, metadata) {
    const participant = this.participants.get(participantId);
    if (participant) {
      Object.assign(participant.metadata, metadata);
      if (metadata.name) participant.name = metadata.name;
      if (metadata.muted !== undefined) participant.muted = metadata.muted;
      this._scheduleLayoutUpdate();
    }
  }

  /**
   * Planifier une mise à jour du layout
   */
  _scheduleLayoutUpdate() {
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
    }

    this.animationFrame = requestAnimationFrame(() => {
      this._updateLayout();
      this.animationFrame = null;
    });
  }

  /**
   * Mettre à jour le layout
   */
  _updateLayout() {
    if (this.isDestroyed || !this.container) return;

    const count = this.participants.size;
    const width = this.containerSize.width || this.container.clientWidth;
    const height = this.containerSize.height || this.container.clientHeight;

    if (width === 0 || height === 0 || count === 0) return;

    if (this.options.debug) {
      console.log(`🎨 Mise à jour layout: ${this.currentLayout}, participants: ${count}, taille: ${width}x${height}`);
    }

    // Appliquer le layout approprié
    switch (this.currentLayout) {
      case 'grid':
        this._applyGridLayout(width, height, count);
        break;
      case 'spotlight':
        this._applySpotlightLayout(width, height, count);
        break;
      case 'sidebar':
        this._applySidebarLayout(width, height, count);
        break;
      case 'presenter':
        this._applyPresenterLayout(width, height, count);
        break;
      default:
        this._applyGridLayout(width, height, count);
    }
  }

  /**
   * Layout en grille — algorithme Pixel-Perfect (Google Meet / Zoom)
   *
   * Principe : on teste toutes les configurations de colonnes possibles
   * et on retient celle qui maximise la surface de chaque tuile vidéo
   * en respectant le ratio 16:9, sans déborder du container.
   */
  _applyGridLayout(width, height, count) {
    if (count === 0) return;

    const gap     = this.options.gap;
    const padding = this.options.padding;
    // ✅ FIX : sur mobile portrait, les caméras envoient du 9/16 → on accepte les deux
    // On utilise le ratio qui maximise la surface selon l'orientation du container
    const isMobile = width <= 768;
    const isPortrait = height > width;
    // Ratio effectif : portrait sur mobile, 16/9 en paysage/desktop
    const ratio = (isMobile && isPortrait) ? (9 / 16) : this.options.aspectRatio;

    // ✅ FIX : sur mobile, le seuil minimal est abaissé pour éviter que l'algo abandonne
    const minW = isMobile ? 80 : this.options.minVideoWidth;
    const minH = isMobile ? 60 : this.options.minVideoHeight;

    // Zone utilisable (padding global)
    const usableW = width  - padding * 2;
    const usableH = height - padding * 2;

    // ─── Algorithme pixel-perfect ────────────────────────────────────
    let bestCols      = 1;
    let bestTileW     = 0;
    let bestTileH     = 0;
    let bestArea      = 0;

    for (let cols = 1; cols <= count; cols++) {
      const rows = Math.ceil(count / cols);

      // Taille si on remplit en largeur
      let tileW = (usableW - gap * (cols - 1)) / cols;
      let tileH = tileW / ratio;

      // Si ça déborde en hauteur, on recalcule depuis la hauteur
      if (tileH * rows + gap * (rows - 1) > usableH) {
        tileH = (usableH - gap * (rows - 1)) / rows;
        tileW = tileH * ratio;
      }

      // Contraintes minimales adaptées au device
      if (tileW < minW || tileH < minH) continue;

      const area = tileW * tileH;
      if (area > bestArea) {
        bestArea  = area;
        bestCols  = cols;
        bestTileW = tileW;
        bestTileH = tileH;
      }
    }

    // ✅ FIX : si l'algo n'a rien trouvé (container trop petit), forcer 1 colonne
    if (bestArea === 0) {
      bestCols  = 1;
      const rows = count;
      bestTileH = Math.max(minH, (usableH - gap * (rows - 1)) / rows);
      bestTileW = Math.min(usableW, bestTileH * ratio);
    }

    // Sur mobile, max 2 colonnes (portrait) ou 1 colonne (très étroit)
    if (isMobile && bestCols > 2) {
      bestCols  = 2;
      const rows = Math.ceil(count / bestCols);
      bestTileW = (usableW - gap * (bestCols - 1)) / bestCols;
      bestTileH = bestTileW / ratio;
      if (bestTileH * rows + gap * (rows - 1) > usableH) {
        bestTileH = (usableH - gap * (rows - 1)) / rows;
        bestTileW = bestTileH * ratio;
      }
    }

    const bestRows = Math.ceil(count / bestCols);

    // Centrage de la grille dans le container
    const gridW = bestTileW * bestCols + gap * (bestCols - 1);
    const gridH = bestTileH * bestRows + gap * (bestRows - 1);
    const offsetX = padding + (usableW - gridW) / 2;
    const offsetY = padding + (usableH - gridH) / 2;

    if (this.options.debug) {
      console.log(`🎨 Pixel-perfect grid: ${bestCols}×${bestRows}, tuile ${Math.round(bestTileW)}×${Math.round(bestTileH)}px`);
    }

    // ─── Positionnement ───────────────────────────────────────────────
    let index = 0;
    this.participants.forEach((participant) => {
      const row = Math.floor(index / bestCols);
      const col = index % bestCols;

      // Centrage de la dernière ligne incomplète
      const isLastRow  = row === bestRows - 1;
      const itemsInRow = isLastRow ? count - row * bestCols : bestCols;
      const rowOffsetX = isLastRow
        ? offsetX + (gridW - (bestTileW * itemsInRow + gap * (itemsInRow - 1))) / 2
        : offsetX;

      const left = rowOffsetX + col * (bestTileW + gap);
      const top  = offsetY   + row * (bestTileH + gap);

      participant.element.style.width   = `${Math.floor(bestTileW)}px`;
      participant.element.style.height  = `${Math.floor(bestTileH)}px`;
      participant.element.style.left    = `${Math.floor(left)}px`;
      participant.element.style.top     = `${Math.floor(top)}px`;
      participant.element.style.zIndex  = '1';

      index++;
    });
  }

  /**
   * Layout avec orateur en vedette
   */
  _applySpotlightLayout(width, height, count) {
    const activeId = this.activeSpeaker || Array.from(this.participants.keys())[0];
    
    if (count <= 1 || !activeId) {
      this._applyGridLayout(width, height, count);
      return;
    }

    // Zone principale (70%)
    const mainWidth = width * this.options.spotlightSize;
    const mainHeight = height;

    // Zone secondaire (30%)
    const sideWidth = width - mainWidth;
    const sideHeight = height;

    // Positionner l'orateur actif dans la zone principale
    this.participants.forEach((participant, participantId) => {
      if (participantId === activeId) {
        participant.element.style.width = `${mainWidth - this.options.gap}px`;
        participant.element.style.height = `${mainHeight - this.options.gap}px`;
        participant.element.style.left = '0px';
        participant.element.style.top = `${this.options.gap / 2}px`;
        participant.element.style.zIndex = '2';
      }
    });

    // Les autres dans la zone secondaire (en grille)
    const otherParticipants = Array.from(this.participants.entries())
      .filter(([id]) => id !== activeId);
    
    const otherCount = otherParticipants.length;
    const sideCols = Math.min(2, otherCount);
    const sideRows = Math.ceil(otherCount / sideCols);
    
    const cellWidth = sideWidth / sideCols;
    const cellHeight = sideHeight / sideRows;

    otherParticipants.forEach(([id, participant], index) => {
      const col = index % sideCols;
      const row = Math.floor(index / sideCols);
      
      const left = mainWidth + col * cellWidth + this.options.gap / 2;
      const top = row * cellHeight + this.options.gap / 2;

      participant.element.style.width = `${cellWidth - this.options.gap}px`;
      participant.element.style.height = `${cellHeight - this.options.gap}px`;
      participant.element.style.left = `${left}px`;
      participant.element.style.top = `${top}px`;
      participant.element.style.zIndex = '1';
    });
  }

  /**
   * Layout avec barre latérale
   */
  _applySidebarLayout(width, height, count) {
    const sidebarWidth = this.options.sidebarWidth;
    const mainWidth = width - sidebarWidth - this.options.gap;

    if (this.options.sidebarPosition === 'left') {
      this._applySidebarLayoutLeft(mainWidth, sidebarWidth, height, count);
    } else {
      this._applySidebarLayoutRight(mainWidth, sidebarWidth, height, count);
    }
  }

  _applySidebarLayoutRight(mainWidth, sidebarWidth, height, count) {
    // Zone principale (grille)
    const mainCols = Math.min(2, Math.floor(mainWidth / 320));
    const mainRows = Math.ceil(count / mainCols);
    
    const cellWidth = mainWidth / mainCols;
    const cellHeight = height / mainRows;

    // Barre latérale (verticale)
    const sideCellHeight = (height - (this.options.gap * (count - 1))) / count;

    let mainIndex = 0;
    let sideIndex = 0;

    this.participants.forEach((participant, participantId) => {
      if (this.screenSharer === participantId || this.activeSpeaker === participantId) {
        // Mettre dans la zone principale
        const col = mainIndex % mainCols;
        const row = Math.floor(mainIndex / mainCols);
        
        participant.element.style.width = `${cellWidth - this.options.gap}px`;
        participant.element.style.height = `${cellHeight - this.options.gap}px`;
        participant.element.style.left = `${col * cellWidth + this.options.gap / 2}px`;
        participant.element.style.top = `${row * cellHeight + this.options.gap / 2}px`;
        participant.element.style.zIndex = '2';
        
        mainIndex++;
      } else {
        // Mettre dans la barre latérale
        participant.element.style.width = `${sidebarWidth - this.options.gap}px`;
        participant.element.style.height = `${sideCellHeight - this.options.gap}px`;
        participant.element.style.left = `${mainWidth + this.options.gap}px`;
        participant.element.style.top = `${sideIndex * sideCellHeight + this.options.gap / 2}px`;
        participant.element.style.zIndex = '1';
        
        sideIndex++;
      }
    });
  }

  _applySidebarLayoutLeft(mainWidth, sidebarWidth, height, count) {
    // À implémenter si nécessaire
    this._applySidebarLayoutRight(mainWidth, sidebarWidth, height, count);
  }

  /**
   * Layout présentateur (pour partage d'écran)
   */
  _applyPresenterLayout(width, height, count) {
    if (!this.screenSharer) {
      this._applyGridLayout(width, height, count);
      return;
    }

    const presenter = this.participants.get(this.screenSharer);
    if (!presenter) {
      this._applyGridLayout(width, height, count);
      return;
    }

    // Zone présentateur (grande)
    const presenterHeight = height * 0.7;
    const presenterWidth = width;

    // Galerie en bas
    const galleryHeight = height - presenterHeight - this.options.gap;
    const galleryWidth = width;

    // Positionner le présentateur
    presenter.element.style.width = `${presenterWidth - this.options.gap}px`;
    presenter.element.style.height = `${presenterHeight - this.options.gap}px`;
    presenter.element.style.left = `${this.options.gap / 2}px`;
    presenter.element.style.top = '0px';
    presenter.element.style.zIndex = '2';

    // Les autres dans la galerie
    const others = Array.from(this.participants.entries())
      .filter(([id]) => id !== this.screenSharer);
    
    const galleryCount = others.length;
    const galleryCols = Math.min(4, galleryCount);
    const galleryRows = Math.ceil(galleryCount / galleryCols);
    
    const cellWidth = galleryWidth / galleryCols;
    const cellHeight = galleryHeight / galleryRows;

    others.forEach(([id, participant], index) => {
      const col = index % galleryCols;
      const row = Math.floor(index / galleryCols);
      
      participant.element.style.width = `${cellWidth - this.options.gap}px`;
      participant.element.style.height = `${cellHeight - this.options.gap}px`;
      participant.element.style.left = `${col * cellWidth + this.options.gap / 2}px`;
      participant.element.style.top = `${presenterHeight + row * cellHeight + this.options.gap / 2}px`;
      participant.element.style.zIndex = '1';
    });
  }

  /**
   * ✅ FIX : Forcer un recalcul immédiat (utile après mount ou resize externe)
   */
  forceRefresh() {
    this._updateContainerSize();
    this._scheduleLayoutUpdate();
  }

  /**
   * Mettre à jour la taille du container
   */
  _updateContainerSize() {
    if (this.container) {
      this.containerSize = {
        width: this.container.clientWidth,
        height: this.container.clientHeight
      };
    }
  }

  /**
   * Obtenir le layout actuel
   */
  getCurrentLayout() {
    return this.currentLayout;
  }

  /**
   * Obtenir tous les participants
   */
  getAllParticipants() {
    return Array.from(this.participants.entries()).map(([id, data]) => ({
      id,
      name: data.name,
      isScreenShare: data.isScreenShare,
      isLocal: data.isLocal,
      muted: data.muted,
      ...data.metadata
    }));
  }

  /**
   * Obtenir le nombre de participants
   */
  getParticipantCount() {
    return this.participants.size;
  }

  /**
   * Vérifier si un participant est présent
   */
  hasParticipant(participantId) {
    return this.participants.has(participantId);
  }

  /**
   * Nettoyer toutes les ressources
   */
  destroy() {
    this.isDestroyed = true;

    // Arrêter l'observation
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    // Annuler l'animation
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }

    // Retirer tous les éléments du DOM
    if (this.container) {
      this.participants.forEach(participant => {
        if (participant.element && this.container.contains(participant.element)) {
          this.container.removeChild(participant.element);
        }
      });
    }

    // Nettoyer les références
    this.participants.clear();
    this.container = null;
    this.screenSharer = null;
    this.activeSpeaker = null;

    console.log('✅ VideoLayoutManager détruit');
  }
}

export default VideoLayoutManager;