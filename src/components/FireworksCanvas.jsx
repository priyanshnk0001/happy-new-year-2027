import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import { FireworksEngine } from '../fireworks/FireworksEngine';
import { generatePersonalizedWish } from '../data/wishes';

const FireworksCanvas = forwardRef(function FireworksCanvas(
  {
    visitorName = '',
    interactive = true,
    showWishes = true,
    ambientIntervalMs = 0,
    reducedMotion = false,
    onFirstTap,
    onExplosion,
  },
  ref
) {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const nameRef = useRef(visitorName);
  const showWishesRef = useRef(showWishes);
  const onExplosionRef = useRef(onExplosion);
  const lastLaunchRef = useRef({ time: 0, pointerId: null });
  nameRef.current = visitorName;
  showWishesRef.current = showWishes;
  onExplosionRef.current = onExplosion;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const engine = new FireworksEngine(canvas, {
      reducedMotion,
      visitorName,
      onExplosion: (info) => onExplosionRef.current?.(info),
    });
    engineRef.current = engine;

    const onExternalFirework = (e) => {
      const { x, y, style } = e.detail || {};
      if (typeof x === 'number' && typeof y === 'number') {
        engine.launchTo(x, y, {
          style,
          playSound: true,
          wishText: showWishesRef.current ? generatePersonalizedWish(nameRef.current) : null,
        });
      }
    };
    window.addEventListener('hny-firework-at', onExternalFirework);

    return () => {
      window.removeEventListener('hny-firework-at', onExternalFirework);
      engine.dispose();
      engineRef.current = null;
    };
  }, [reducedMotion]);

  useEffect(() => {
    engineRef.current?.setVisitorName(visitorName);
  }, [visitorName]);

  useEffect(() => {
    engineRef.current?.setAmbientRate(ambientIntervalMs);
  }, [ambientIntervalMs]);

  useEffect(() => {
    engineRef.current?.setWishesEnabled(showWishes);
    if (!showWishes) {
      engineRef.current?.clearWishes();
    }
  }, [showWishes]);

  useImperativeHandle(ref, () => ({
    launchSalvo(count = 5, playSound = true) {
      const engine = engineRef.current;
      if (!engine || reducedMotion) return;
      for (let i = 0; i < count; i++) {
        window.setTimeout(() => {
          const tx = window.innerWidth * (0.14 + Math.random() * 0.72);
          const ty = window.innerHeight * (0.14 + Math.random() * 0.38);
          engine.launchTo(tx, ty, {
            scale: 0.92 + Math.random() * 0.35,
            playSound: playSound && i < 3,
            wishText: null,
          });
        }, i * 240);
      }
    },
    launchAt(x, y, opts = {}) {
      const cleanName = typeof nameRef.current === 'string' ? nameRef.current.trim() : '';
      const wishText =
        showWishesRef.current && cleanName ? generatePersonalizedWish(cleanName) : null;
      engineRef.current?.launchTo(x, y, {
        ...opts,
        wishText,
      });
    },
    clearWishes() {
      engineRef.current?.clearWishes();
    },
  }));

  const toCanvasCoords = (clientX, clientY) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: clientX, y: clientY };
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const fireAt = (clientX, clientY, playSound = true, vibrate = true) => {
    if (!interactive || !engineRef.current) return;
    const { x, y } = toCanvasCoords(clientX, clientY);
    const cleanName = typeof nameRef.current === 'string' ? nameRef.current.trim() : '';
    const wishText =
      showWishesRef.current && cleanName ? generatePersonalizedWish(cleanName) : null;
    engineRef.current?.launchTo(x, y, {
      playSound,
      vibrate,
      isUserTriggered: true,
      wishText,
    });
    onFirstTap?.();
  };

  // Single unified pointer handler — prevents double-fires from pointerdown + touchstart + click
  const handlePointerDown = (e) => {
    if (!interactive || !engineRef.current) return;
    if (e.target.closest('button, a, input, [role="dialog"]')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const now = performance.now();
    // Deduplicate rapid duplicate events for the same tap
    if (now - lastLaunchRef.current.time < 90 && lastLaunchRef.current.pointerId === e.pointerId) {
      return;
    }
    lastLaunchRef.current = { time: now, pointerId: e.pointerId };

    fireAt(e.clientX, e.clientY, true, e.pointerType === 'touch');
  };

  return (
    <canvas
      ref={canvasRef}
      className={`fn-fireworks-canvas ${interactive ? 'is-interactive' : ''}`}
      onPointerDown={handlePointerDown}
      aria-hidden="true"
    />
  );
});

export default FireworksCanvas;
