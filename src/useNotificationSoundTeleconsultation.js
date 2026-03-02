// src/useNotificationSoundTeleconsultation.js
// Sons 100% Web Audio API — aucune dépendance externe, aucun fichier audio requis
//
// Sons disponibles :
//   playIncoming()   — sonnerie boucle appel entrant (stopper avec stopIncoming)
//   stopIncoming()   — arrêter la sonnerie
//   playAccepted()   — appel accepté (accord majeur montant)
//   playRejected()   — appel refusé (descente sourde)
//   playEnded()      — fin de consultation (double bip discret)
//   playWarning()    — alerte réseau dégradé (3 bips urgents)
//   playMilestone()  — alerte durée 15/20/30 min (accord ascendant)

import { useRef, useCallback, useEffect } from 'react';

const useNotificationSoundTeleconsultation = ({ volume = 0.6, enabled = true } = {}) => {

  const audioCtxRef     = useRef(null);
  const loopIntervalRef = useRef(null);
  const isRingingRef    = useRef(false);

  const _ctx = useCallback(() => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  }, []);

  const _tone = useCallback((ctx, {
    freq = 440, type = 'sine', duration = 0.25,
    startOffset = 0, peak = 0.4, attack = 0.015, release = 0.08,
  }) => {
    const t    = ctx.currentTime + startOffset;
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(peak * volume, t + attack);
    gain.gain.setValueAtTime(peak * volume, t + duration - release);
    gain.gain.linearRampToValueAtTime(0, t + duration);
    osc.start(t);
    osc.stop(t + duration + 0.01);
  }, [volume]);

  const playIncoming = useCallback(() => {
    if (!enabled || isRingingRef.current) return;
    isRingingRef.current = true;
    const ring = () => {
      try {
        const ctx = _ctx();
        _tone(ctx, { freq: 880, duration: 0.22, startOffset: 0,    peak: 0.38 });
        _tone(ctx, { freq: 988, duration: 0.22, startOffset: 0.28, peak: 0.38 });
        _tone(ctx, { freq: 880, duration: 0.22, startOffset: 0.72, peak: 0.38 });
        _tone(ctx, { freq: 988, duration: 0.22, startOffset: 1.00, peak: 0.38 });
      } catch (_) {}
    };
    ring();
    loopIntervalRef.current = setInterval(ring, 2800);
  }, [enabled, _ctx, _tone]);

  const stopIncoming = useCallback(() => {
    clearInterval(loopIntervalRef.current);
    loopIntervalRef.current = null;
    isRingingRef.current    = false;
  }, []);

  const playAccepted = useCallback(() => {
    if (!enabled) return;
    try {
      const ctx = _ctx();
      _tone(ctx, { freq: 523, duration: 0.14, startOffset: 0,    peak: 0.32 });
      _tone(ctx, { freq: 659, duration: 0.14, startOffset: 0.12, peak: 0.32 });
      _tone(ctx, { freq: 784, duration: 0.28, startOffset: 0.24, peak: 0.36 });
    } catch (_) {}
  }, [enabled, _ctx, _tone]);

  const playRejected = useCallback(() => {
    if (!enabled) return;
    try {
      const ctx = _ctx();
      _tone(ctx, { freq: 420, type: 'triangle', duration: 0.18, startOffset: 0,    peak: 0.32 });
      _tone(ctx, { freq: 320, type: 'triangle', duration: 0.18, startOffset: 0.22, peak: 0.30 });
      _tone(ctx, { freq: 220, type: 'triangle', duration: 0.30, startOffset: 0.44, peak: 0.26, release: 0.25 });
    } catch (_) {}
  }, [enabled, _ctx, _tone]);

  const playEnded = useCallback(() => {
    if (!enabled) return;
    try {
      const ctx = _ctx();
      _tone(ctx, { freq: 440, duration: 0.14, startOffset: 0,    peak: 0.22, release: 0.12 });
      _tone(ctx, { freq: 440, duration: 0.14, startOffset: 0.22, peak: 0.22, release: 0.12 });
    } catch (_) {}
  }, [enabled, _ctx, _tone]);

  const playWarning = useCallback(() => {
    if (!enabled) return;
    try {
      const ctx = _ctx();
      [0, 0.26, 0.52].forEach(offset => {
        _tone(ctx, { freq: 660, type: 'square', duration: 0.18, startOffset: offset, peak: 0.25 });
      });
    } catch (_) {}
  }, [enabled, _ctx, _tone]);

  const playMilestone = useCallback(() => {
    if (!enabled) return;
    try {
      const ctx = _ctx();
      _tone(ctx, { freq: 698, duration: 0.18, startOffset: 0,    peak: 0.28 });
      _tone(ctx, { freq: 784, duration: 0.18, startOffset: 0.20, peak: 0.28 });
      _tone(ctx, { freq: 880, duration: 0.32, startOffset: 0.40, peak: 0.30 });
    } catch (_) {}
  }, [enabled, _ctx, _tone]);

  useEffect(() => {
    return () => {
      stopIncoming();
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [stopIncoming]);

  return { playIncoming, stopIncoming, playAccepted, playRejected, playEnded, playWarning, playMilestone };
};

export default useNotificationSoundTeleconsultation;