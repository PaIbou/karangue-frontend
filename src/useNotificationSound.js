// useNotificationSound.js - Hook de gestion des sons de notification
import { useRef, useCallback, useEffect, useState } from 'react';

// Génération de sons via Web Audio API (aucune dépendance externe requise)
const createAudioContext = () => {
  try {
    return new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) {
    console.warn('Web Audio API non disponible:', e);
    return null;
  }
};

// Son d'envoi: bip court et vif style WhatsApp
const playSentTone = (ctx) => {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.connect(g);
  g.connect(ctx.destination);
  o.type = 'sine';
  o.frequency.setValueAtTime(880, ctx.currentTime);
  o.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.1);
  g.gain.setValueAtTime(0.15, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
  o.start(ctx.currentTime);
  o.stop(ctx.currentTime + 0.15);
};

// Son de réception: deux bips montants style iMessage
const playReceivedTone = (ctx) => {
  if (!ctx) return;
  const playBip = (freq, startTime, duration) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g);
    g.connect(ctx.destination);
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, startTime);
    g.gain.setValueAtTime(0.0, startTime);
    g.gain.linearRampToValueAtTime(0.18, startTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    o.start(startTime);
    o.stop(startTime + duration);
  };
  playBip(440, ctx.currentTime, 0.12);
  playBip(660, ctx.currentTime + 0.14, 0.15);
};

// Son d'erreur: bip descendant
const playErrorTone = (ctx) => {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.connect(g);
  g.connect(ctx.destination);
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(300, ctx.currentTime);
  o.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.3);
  g.gain.setValueAtTime(0.1, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
  o.start(ctx.currentTime);
  o.stop(ctx.currentTime + 0.3);
};

// Son de suppression: bip neutre court
const playDeleteTone = (ctx) => {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.connect(g);
  g.connect(ctx.destination);
  o.type = 'sine';
  o.frequency.setValueAtTime(500, ctx.currentTime);
  o.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + 0.2);
  g.gain.setValueAtTime(0.08, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
  o.start(ctx.currentTime);
  o.stop(ctx.currentTime + 0.2);
};

export const useNotificationSound = () => {
  const audioContextRef = useRef(null);
  const [isMuted, setIsMuted] = useState(() => {
    try {
      return localStorage.getItem('messaging_muted') === 'true';
    } catch {
      return false;
    }
  });
  const [volume, setVolumeState] = useState(() => {
    try {
      return parseFloat(localStorage.getItem('messaging_volume') || '1.0');
    } catch {
      return 1.0;
    }
  });

  // Initialiser le contexte audio à la première interaction utilisateur
  const ensureAudioContext = useCallback(() => {
    if (!audioContextRef.current) {
      audioContextRef.current = createAudioContext();
    }
    if (audioContextRef.current?.state === 'suspended') {
      audioContextRef.current.resume();
    }
    return audioContextRef.current;
  }, []);

  useEffect(() => {
    // Nettoyage à la destruction
    return () => {
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => {});
      }
    };
  }, []);

  const playSentSound = useCallback(() => {
    if (isMuted) return;
    const ctx = ensureAudioContext();
    try {
      playSentTone(ctx);
    } catch (e) {
      console.warn('Erreur son envoi:', e);
    }
  }, [isMuted, ensureAudioContext]);

  const playReceivedSound = useCallback(() => {
    if (isMuted) return;
    const ctx = ensureAudioContext();
    try {
      playReceivedTone(ctx);
    } catch (e) {
      console.warn('Erreur son réception:', e);
    }
  }, [isMuted, ensureAudioContext]);

  const playErrorSound = useCallback(() => {
    if (isMuted) return;
    const ctx = ensureAudioContext();
    try {
      playErrorTone(ctx);
    } catch (e) {
      console.warn('Erreur son erreur:', e);
    }
  }, [isMuted, ensureAudioContext]);

  const playDeleteSound = useCallback(() => {
    if (isMuted) return;
    const ctx = ensureAudioContext();
    try {
      playDeleteTone(ctx);
    } catch (e) {
      console.warn('Erreur son suppression:', e);
    }
  }, [isMuted, ensureAudioContext]);

  const toggleMute = useCallback(() => {
    setIsMuted(prev => {
      const next = !prev;
      try {
        localStorage.setItem('messaging_muted', String(next));
      } catch {}
      return next;
    });
  }, []);

  const setVolume = useCallback((val) => {
    const clamped = Math.max(0, Math.min(1, val));
    setVolumeState(clamped);
    try {
      localStorage.setItem('messaging_volume', String(clamped));
    } catch {}
  }, []);

  return {
    playSentSound,
    playReceivedSound,
    playErrorSound,
    playDeleteSound,
    toggleMute,
    setVolume,
    isMuted,
    volume,
  };
};