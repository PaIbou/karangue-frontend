// communication/VideoLayoutManager.js - Version PRO optimisée mobile

class VideoLayoutManager {
  constructor(options = {}) {
    this.options = {
      containerElement: null,
      defaultLayout: 'grid',
      maxGridVideos: 25,
      gap: 8,
      padding: 12,
      minVideoWidth: 120,
      minVideoHeight: 68,
      aspectRatio: 16 / 9,
      spotlightSize: 0.7,
      sidebarWidth: 280,
      sidebarPosition: 'right',
      animationDuration: 300,
      debug: false,
      ...options
    };

    this.container = options.containerElement || null;
    this.participants = new Map();
    this.screenSharer = null;
    this.activeSpeaker = null;
    this.currentLayout = this.options.defaultLayout;
    this.containerSize = { width: 0, height: 0 };
    this.resizeObserver = null;
    this.animationFrame = null;
    this.isDestroyed = false;
    this.isScrolling = false;

    this.onLayoutChange = options.onLayoutChange || (() => {});
    this.onVideoClick = options.onVideoClick || (() => {});
    this.onParticipantAdd = options.onParticipantAdd || (() => {});
    this.onParticipantRemove = options.onParticipantRemove || (() => {});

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

  addParticipant(participantId, videoElement, metadata = {}) {
    if (this.participants.has(participantId)) {
      console.warn(`⚠️ Participant ${participantId} déjà existant`);
      return;
    }

    videoElement.style.position = 'absolute';
    videoElement.style.transition = `all ${this.options.animationDuration}ms cubic-bezier(0.4, 0, 0.2, 1)`;
    videoElement.style.objectFit = 'cover';
    videoElement.style.borderRadius = '12px';
    videoElement.style.overflow = 'hidden';
    videoElement.style.willChange = 'transform, width, height, left, top';
    videoElement.style.backgroundColor = '#111827';
    videoElement.style.boxSizing = 'border-box';
    videoElement.dataset.participantId = participantId;

    if (this.container) {
      this.container.appendChild(videoElement);
    }

    this.participants.set(participantId, {
      element: videoElement,
      stream: metadata.stream || null,
      name: metadata.name || 'Participant',
      isScreenShare: metadata.isScreenShare || false,
      isLocal: metadata.isLocal || false,
      muted: metadata.muted || false,
      metadata
    });

    if (metadata.isScreenShare) {
      this.screenSharer = participantId;
    }

    this.onParticipantAdd(participantId, metadata);
    this._scheduleLayoutUpdate();

    console.log(`👤 Participant ajouté: ${participantId} (total: ${this.participants.size})`);
    return videoElement;
  }

  removeParticipant(participantId) {
    const participant = this.participants.get(participantId);
    
    if (participant) {
      if (participant.element && this.container) {
        this.container.removeChild(participant.element);
      }
      this.participants.delete(participantId);

      if (this.screenSharer === participantId) {
        this.screenSharer = null;
      }
      if (this.activeSpeaker === participantId) {
        this.activeSpeaker = null;
      }

      this.onParticipantRemove(participantId);
      this._scheduleLayoutUpdate();
      console.log(`👤 Participant retiré: ${participantId} (total: ${this.participants.size})`);
    }
  }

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

  setActiveSpeaker(participantId) {
    if (this.activeSpeaker !== participantId) {
      this.activeSpeaker = participantId;
      
      this.participants.forEach((participant, id) => {
        if (participant.element) {
          if (id === participantId) {
            participant.element.style.boxShadow = '0 0 0 3px #3B82F6, 0 0 20px rgba(59, 130, 246, 0.5)';
          } else {
            participant.element.style.boxShadow = '';
          }
        }
      });

      if (this.currentLayout === 'spotlight' && participantId) {
        this._scheduleLayoutUpdate();
      }
    }
  }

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

  _scheduleLayoutUpdate() {
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
    }
    this.animationFrame = requestAnimationFrame(() => {
      this._updateLayout();
      this.animationFrame = null;
    });
  }

  _isMobile() {
    const containerWidth = this.containerSize.width;
    if (containerWidth === 0 && typeof window !== 'undefined') {
      return window.innerWidth < 768;
    }
    return containerWidth < 768;
  }

  _isTablet() {
    const containerWidth = this.containerSize.width;
    if (containerWidth === 0 && typeof window !== 'undefined') {
      return window.innerWidth >= 768 && window.innerWidth < 1024;
    }
    return containerWidth >= 768 && containerWidth < 1024;
  }

  _updateLayout() {
    if (this.isDestroyed || !this.container) return;

    const count = this.participants.size;
    let width = this.containerSize.width;
    let height = this.containerSize.height;
    
    if (width === 0 || height === 0) {
      width = this.container.clientWidth;
      height = this.container.clientHeight;
    }

    if (width === 0 || height === 0 || count === 0) {
      if (this.options.debug && count > 0) {
        console.warn('⚠️ Container non mesuré, mise à jour différée');
      }
      return;
    }

    const isMobile = this._isMobile();
    const isTablet = this._isTablet();

    if (this.options.debug) {
      console.log(`🎨 Mise à jour layout: ${this.currentLayout}, participants: ${count}, taille: ${width}x${height}, mobile: ${isMobile}`);
    }

    switch (this.currentLayout) {
      case 'grid':
        this._applyGridLayout(width, height, count, isMobile, isTablet);
        break;
      case 'spotlight':
        this._applySpotlightLayout(width, height, count, isMobile, isTablet);
        break;
      case 'sidebar':
        this._applySidebarLayout(width, height, count, isMobile, isTablet);
        break;
      case 'presenter':
        this._applyPresenterLayout(width, height, count, isMobile, isTablet);
        break;
      default:
        this._applyGridLayout(width, height, count, isMobile, isTablet);
    }
  }

  /**
   * Layout mobile optimisé style TikTok Live
   * - 1 participant: plein écran
   * - 2 participants: 50/50
   * - 3+ participants: mode vedette + carrousel
   */
  _applyGridLayout(width, height, count, isMobile, isTablet) {
    if (count === 0) return;

    const gap = this.options.gap;
    const padding = this.options.padding;
    const ratio = this.options.aspectRatio;
    const usableW = width - padding * 2;
    const usableH = height - padding * 2;

    // ========== MODE MOBILE (TikTok Live) ==========
    if (isMobile) {
      // Cas 1: 1 participant → plein écran
      if (count === 1) {
        this.container.style.overflowY = 'hidden';
        const participant = this.participants.values().next().value;
        
        participant.element.style.width = `${usableW}px`;
        participant.element.style.height = `${usableH}px`;
        participant.element.style.left = `${padding}px`;
        participant.element.style.top = `${padding}px`;
        return;
      }

      // Cas 2: 2 participants → 50/50
      if (count === 2) {
        this.container.style.overflowY = 'hidden';
        const participants = Array.from(this.participants.values());
        const tileW = usableW;
        const tileH = (usableH - gap) / 2;
        
        participants.forEach((participant, index) => {
          const top = padding + index * (tileH + gap);
          participant.element.style.width = `${Math.floor(tileW)}px`;
          participant.element.style.height = `${Math.floor(tileH)}px`;
          participant.element.style.left = `${padding}px`;
          participant.element.style.top = `${Math.floor(top)}px`;
        });
        return;
      }

      // Cas 3: 3+ participants → mode vedette (orateur actif) + carrousel
      this._applyMobileCarouselLayout(width, height, count, padding, gap, usableW, usableH);
      return;
    }

    // ========== MODE TABLETTE ==========
    if (isTablet) {
      const cols = Math.min(2, count);
      const rows = Math.ceil(count / cols);
      const tileW = (usableW - gap * (cols - 1)) / cols;
      let tileH = tileW / ratio;
      
      if (tileH * rows + gap * (rows - 1) > usableH) {
        tileH = (usableH - gap * (rows - 1)) / rows;
      }
      
      const gridW = tileW * cols + gap * (cols - 1);
      const gridH = tileH * rows + gap * (rows - 1);
      const offsetX = padding + (usableW - gridW) / 2;
      const offsetY = padding + (usableH - gridH) / 2;
      
      let index = 0;
      this.participants.forEach((participant) => {
        const row = Math.floor(index / cols);
        const col = index % cols;
        const left = offsetX + col * (tileW + gap);
        const top = offsetY + row * (tileH + gap);
        
        participant.element.style.width = `${Math.floor(tileW)}px`;
        participant.element.style.height = `${Math.floor(tileH)}px`;
        participant.element.style.left = `${Math.floor(left)}px`;
        participant.element.style.top = `${Math.floor(top)}px`;
        index++;
      });
      return;
    }

    // ========== MODE DESKTOP ==========
    let bestCols = 1;
    let bestTileW = 0;
    let bestTileH = 0;
    let bestArea = 0;

    for (let testCols = 1; testCols <= Math.min(count, 5); testCols++) {
      const testRows = Math.ceil(count / testCols);
      let testTileW = (usableW - gap * (testCols - 1)) / testCols;
      let testTileH = testTileW / ratio;

      if (testTileH * testRows + gap * (testRows - 1) > usableH) {
        testTileH = (usableH - gap * (testRows - 1)) / testRows;
        testTileW = testTileH * ratio;
      }

      if (testTileW < this.options.minVideoWidth || testTileH < this.options.minVideoHeight) continue;

      const area = testTileW * testTileH;
      if (area > bestArea) {
        bestArea = area;
        bestCols = testCols;
        bestTileW = testTileW;
        bestTileH = testTileH;
      }
    }

    const cols = bestCols;
    const rows = Math.ceil(count / cols);
    const tileW = bestTileW;
    const tileH = bestTileH;
    const gridW = tileW * cols + gap * (cols - 1);
    const gridH = tileH * rows + gap * (rows - 1);
    const offsetX = padding + (usableW - gridW) / 2;
    const offsetY = padding + (usableH - gridH) / 2;

    let index = 0;
    this.participants.forEach((participant) => {
      const row = Math.floor(index / cols);
      const col = index % cols;
      const isLastRow = row === rows - 1;
      const itemsInRow = Math.min(cols, count - row * cols);
      let rowOffsetX = offsetX;
      
      if (isLastRow && itemsInRow < cols) {
        const rowWidth = tileW * itemsInRow + gap * (itemsInRow - 1);
        rowOffsetX = offsetX + (gridW - rowWidth) / 2;
      }

      const left = rowOffsetX + col * (tileW + gap);
      const top = offsetY + row * (tileH + gap);

      participant.element.style.width = `${Math.floor(tileW)}px`;
      participant.element.style.height = `${Math.floor(tileH)}px`;
      participant.element.style.left = `${Math.floor(left)}px`;
      participant.element.style.top = `${Math.floor(top)}px`;
      index++;
    });
  }

  /**
   * Layout carrousel mobile inspiré de TikTok
   * - Participant actif en vedette (grand)
   * - Autres participants en miniatures en bas (scroll horizontal)
   */
  _applyMobileCarouselLayout(width, height, count, padding, gap, usableW, usableH) {
    // Identifier l'orateur actif ou prendre le premier
    let featuredId = this.activeSpeaker;
    if (!featuredId || !this.participants.has(featuredId)) {
      featuredId = Array.from(this.participants.keys())[0];
    }

    const featured = this.participants.get(featuredId);
    const others = Array.from(this.participants.entries()).filter(([id]) => id !== featuredId);
    const otherCount = others.length;

    // Hauteur de la zone vedette (70% de l'écran)
    const featuredHeight = usableH * 0.7;
    // Hauteur de la zone miniatures (30% restant)
    const thumbHeight = usableH * 0.3;

    // Positionnement du participant vedette
    if (featured) {
      const featuredW = usableW;
      featured.element.style.width = `${Math.floor(featuredW)}px`;
      featured.element.style.height = `${Math.floor(featuredHeight - gap)}px`;
      featured.element.style.left = `${padding}px`;
      featured.element.style.top = `${padding}px`;
      featured.element.style.zIndex = '2';
    }

    // Zone des miniatures (scroll horizontal)
    if (otherCount > 0) {
      const thumbW = 120; // Largeur fixe pour les miniatures
      const totalThumbWidth = otherCount * thumbW + gap * (otherCount - 1);
      
      // Activer le scroll horizontal
      this.container.style.overflowX = 'auto';
      this.container.style.overflowY = 'hidden';
      this.container.style.whiteSpace = 'nowrap';
      
      others.forEach(([id, participant], index) => {
        const left = padding + index * (thumbW + gap);
        const top = padding + featuredHeight + gap;
        
        participant.element.style.width = `${thumbW}px`;
        participant.element.style.height = `${Math.floor(thumbHeight - gap)}px`;
        participant.element.style.left = `${Math.floor(left)}px`;
        participant.element.style.top = `${Math.floor(top)}px`;
        participant.element.style.zIndex = '1';
        
        // Ajouter un effet de réduction pour les non-actifs
        participant.element.style.transform = 'scale(0.95)';
        participant.element.style.transition = 'all 0.2s ease';
      });
    } else {
      // Si pas d'autres participants, désactiver le scroll
      this.container.style.overflowX = 'hidden';
    }
  }

  _applySpotlightLayout(width, height, count, isMobile, isTablet) {
    if (isMobile) {
      this._applyGridLayout(width, height, count, isMobile, isTablet);
      return;
    }

    const activeId = this.activeSpeaker || Array.from(this.participants.keys())[0];
    if (count <= 1 || !activeId) {
      this._applyGridLayout(width, height, count, isMobile, isTablet);
      return;
    }

    const gap = this.options.gap;
    const padding = this.options.padding;
    const usableW = width - padding * 2;
    const usableH = height - padding * 2;

    const mainWidth = usableW * this.options.spotlightSize;
    const sideWidth = usableW - mainWidth - gap;

    this.participants.forEach((participant, participantId) => {
      if (participantId === activeId) {
        participant.element.style.width = `${mainWidth}px`;
        participant.element.style.height = `${usableH}px`;
        participant.element.style.left = `${padding}px`;
        participant.element.style.top = `${padding}px`;
        participant.element.style.zIndex = '2';
      }
    });

    const others = Array.from(this.participants.entries()).filter(([id]) => id !== activeId);
    const otherCount = others.length;
    
    if (otherCount > 0) {
      const sideRows = otherCount;
      const sideTileH = (usableH - gap * (sideRows - 1)) / sideRows;
      
      others.forEach(([id, participant], index) => {
        const left = padding + mainWidth + gap;
        const top = padding + index * (sideTileH + gap);
        
        participant.element.style.width = `${sideWidth}px`;
        participant.element.style.height = `${Math.floor(sideTileH)}px`;
        participant.element.style.left = `${Math.floor(left)}px`;
        participant.element.style.top = `${Math.floor(top)}px`;
        participant.element.style.zIndex = '1';
      });
    }
  }

  _applyPresenterLayout(width, height, count, isMobile, isTablet) {
    if (!this.screenSharer) {
      this._applyGridLayout(width, height, count, isMobile, isTablet);
      return;
    }

    const presenter = this.participants.get(this.screenSharer);
    if (!presenter) {
      this._applyGridLayout(width, height, count, isMobile, isTablet);
      return;
    }

    const gap = this.options.gap;
    const padding = this.options.padding;
    const usableW = width - padding * 2;
    const usableH = height - padding * 2;

    if (isMobile) {
      const presenterHeight = usableH * 0.7;
      const galleryHeight = usableH - presenterHeight - gap;

      presenter.element.style.width = `${usableW}px`;
      presenter.element.style.height = `${presenterHeight}px`;
      presenter.element.style.left = `${padding}px`;
      presenter.element.style.top = `${padding}px`;
      presenter.element.style.zIndex = '2';

      const others = Array.from(this.participants.entries()).filter(([id]) => id !== this.screenSharer);
      const otherCount = others.length;
      
      if (otherCount > 0) {
        const thumbW = (usableW - gap * (otherCount - 1)) / otherCount;
        
        others.forEach(([id, participant], index) => {
          const left = padding + index * (thumbW + gap);
          const top = padding + presenterHeight + gap;
          
          participant.element.style.width = `${Math.floor(thumbW)}px`;
          participant.element.style.height = `${Math.floor(galleryHeight)}px`;
          participant.element.style.left = `${Math.floor(left)}px`;
          participant.element.style.top = `${Math.floor(top)}px`;
          participant.element.style.zIndex = '1';
        });
      }
    } else {
      const presenterWidth = usableW * 0.7;
      const galleryWidth = usableW - presenterWidth - gap;

      presenter.element.style.width = `${presenterWidth}px`;
      presenter.element.style.height = `${usableH}px`;
      presenter.element.style.left = `${padding}px`;
      presenter.element.style.top = `${padding}px`;
      presenter.element.style.zIndex = '2';

      const others = Array.from(this.participants.entries()).filter(([id]) => id !== this.screenSharer);
      const otherCount = others.length;
      
      if (otherCount > 0) {
        const galleryRows = otherCount;
        const galleryTileH = (usableH - gap * (galleryRows - 1)) / galleryRows;
        
        others.forEach(([id, participant], index) => {
          const left = padding + presenterWidth + gap;
          const top = padding + index * (galleryTileH + gap);
          
          participant.element.style.width = `${galleryWidth}px`;
          participant.element.style.height = `${Math.floor(galleryTileH)}px`;
          participant.element.style.left = `${Math.floor(left)}px`;
          participant.element.style.top = `${Math.floor(top)}px`;
          participant.element.style.zIndex = '1';
        });
      }
    }
  }

  _applySidebarLayout(width, height, count, isMobile, isTablet) {
    if (isMobile) {
      this._applyGridLayout(width, height, count, isMobile, isTablet);
      return;
    }
    this._applySpotlightLayout(width, height, count, isMobile, isTablet);
  }

  _updateContainerSize() {
    if (this.container) {
      this.containerSize = {
        width: this.container.clientWidth,
        height: this.container.clientHeight
      };
    }
  }

  getCurrentLayout() {
    return this.currentLayout;
  }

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

  getParticipantCount() {
    return this.participants.size;
  }

  hasParticipant(participantId) {
    return this.participants.has(participantId);
  }

  destroy() {
    this.isDestroyed = true;

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }

    if (this.container) {
      this.participants.forEach(participant => {
        if (participant.element && this.container.contains(participant.element)) {
          this.container.removeChild(participant.element);
        }
      });
      this.container.style.overflowX = 'hidden';
      this.container.style.overflowY = 'hidden';
    }

    this.participants.clear();
    this.container = null;
    this.screenSharer = null;
    this.activeSpeaker = null;

    console.log('✅ VideoLayoutManager détruit');
  }
}

export default VideoLayoutManager;