import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { RefreshCw, Share2, Sparkles, FastForward, RotateCcw } from 'lucide-react';
import { SCENES, TOTAL_AUTO_DURATION_MS } from '../data/scenes';
import { pickRandomWish } from '../data/wishes';
import MagicEnvelope from './MagicEnvelope';
import ConstellationScene from './ConstellationScene';
import TouchStarsLayer from './TouchStarsLayer';
import InlineCountdown from './InlineCountdown';
import { audioEngine } from '../utils/audioEngine';

export default function CinematicJourney({
  visitorName,
  sceneIndex,
  setSceneIndex,
  replayKey,
  onReplay,
  onCelebrate,
  onOpenShare,
  onOrbPulse,
  onCameraShake,
  reducedMotion,
}) {
  const stageRef = useRef(null);
  const progressBarRef = useRef(null);
  const timersRef = useRef([]);
  const progressTweenRef = useRef(null);
  const [currentWish, setCurrentWish] = useState(() => pickRandomWish());
  const [wishFlashKey, setWishFlashKey] = useState(0);
  const [orbWaveKey, setOrbWaveKey] = useState(0);
  const [orbToast, setOrbToast] = useState('');

  const nameChars = useMemo(() => Array.from(visitorName || ''), [visitorName]);

  const clearAutoSchedule = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    progressTweenRef.current?.kill();
    progressTweenRef.current = null;
  }, []);

  // Automatic scene progression timeline (pauses on Scene 7 Finale)
  useEffect(() => {
    clearAutoSchedule();
    let elapsed = 0;

    setSceneIndex(0);
    setCurrentWish(pickRandomWish());

    const speedFactor = reducedMotion ? 0.55 : 1;

    SCENES.forEach((scene, idx) => {
      if (idx === 0) return;
      elapsed += SCENES[idx - 1].durationMs * speedFactor;
      const t = window.setTimeout(() => {
        setSceneIndex(idx);
      }, elapsed);
      timersRef.current.push(t);
    });

    if (progressBarRef.current) {
      progressTweenRef.current = gsap.fromTo(
        progressBarRef.current,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: (TOTAL_AUTO_DURATION_MS * speedFactor) / 1000,
          ease: 'none',
        }
      );
    }

    return clearAutoSchedule;
  }, [replayKey, reducedMotion, setSceneIndex, clearAutoSchedule]);

  // Scene-specific GSAP entrances & celebration cues
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.scene-content-active',
        { opacity: 0, y: 20, scale: 0.97, filter: 'blur(6px)' },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          filter: 'blur(0px)',
          duration: reducedMotion ? 0.3 : 0.78,
          ease: 'power3.out',
          clearProps: 'filter',
        }
      );

      if (sceneIndex === 1 && !reducedMotion) {
        gsap.from('.name-char', {
          opacity: 0,
          y: 26,
          scale: 0.85,
          stagger: 0.06,
          duration: 0.7,
          ease: 'power3.out',
          delay: 0.25,
        });
      }

      if (sceneIndex === 2 && !reducedMotion) {
        gsap.fromTo(
          '.grand-2027-num',
          { scale: 0.72, opacity: 0, letterSpacing: '0.18em' },
          { scale: 1, opacity: 1, letterSpacing: '-0.05em', duration: 1.25, ease: 'expo.out', delay: 0.22 }
        );
      }

      if (sceneIndex === 6 && !reducedMotion) {
        gsap.fromTo(
          '.celeb-ring',
          { scale: 0.25, opacity: 0.9 },
          { scale: 2.35, opacity: 0, duration: 1.7, stagger: 0.3, ease: 'power2.out' }
        );
      }
    }, el);

    // Scene 04: automatically reveal a second short wish smoothly halfway through
    let autoWishTimer = null;
    if (sceneIndex === 3) {
      autoWishTimer = window.setTimeout(() => {
        setCurrentWish((prev) => pickRandomWish(prev.id));
        setWishFlashKey((k) => k + 1);
      }, reducedMotion ? 1900 : 3050);
    }

    // Side effects aligned with cinematic moments
    if (sceneIndex === 2) {
      onCelebrate?.(4);
      onOrbPulse?.();
    } else if (sceneIndex === 6) {
      onCelebrate?.(8);
      onCameraShake?.();
      onOrbPulse?.();
      audioEngine.playCelebrationChord();
    } else if (sceneIndex === 7) {
      onCelebrate?.(4);
    }

    return () => {
      if (autoWishTimer) clearTimeout(autoWishTimer);
      ctx.revert();
    };
  }, [sceneIndex, reducedMotion, onCelebrate, onOrbPulse, onCameraShake]);

  // Optional Shake-to-Celebrate gesture (no unnecessary permissions requested)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.DeviceMotionEvent) return undefined;
    // Skip on iOS devices that require explicit requestPermission()
    if (typeof window.DeviceMotionEvent.requestPermission === 'function') return undefined;

    let lastTrigger = 0;
    const handleMotion = (event) => {
      const acc = event.accelerationIncludingGravity;
      if (!acc) return;
      const total = Math.abs(acc.x || 0) + Math.abs(acc.y || 0) + Math.abs(acc.z || 0);
      const now = Date.now();
      if (total > 34 && now - lastTrigger > 2200) {
        lastTrigger = now;
        onCelebrate?.(5);
        onOrbPulse?.();
        onCameraShake?.();
      }
    };

    window.addEventListener('devicemotion', handleMotion, { passive: true });
    return () => window.removeEventListener('devicemotion', handleMotion);
  }, [onCelebrate, onOrbPulse, onCameraShake]);

  const handleOneMoreWish = useCallback(() => {
    audioEngine.playChime(783.99, 0.14);
    onOrbPulse?.();
    setCurrentWish((prev) => pickRandomWish(prev.id));
    setWishFlashKey((k) => k + 1);
  }, [onOrbPulse]);

  const handleJumpScene = useCallback(
    (idx) => {
      clearAutoSchedule();
      setSceneIndex(idx);
      if (progressBarRef.current) {
        gsap.to(progressBarRef.current, {
          scaleX: (idx + 1) / SCENES.length,
          duration: 0.4,
          ease: 'power2.out',
        });
      }
    },
    [clearAutoSchedule, setSceneIndex]
  );

  const handleSkipToCelebration = useCallback(() => {
    audioEngine.playChime(659.25, 0.12);
    handleJumpScene(6);
    const finaleTimer = window.setTimeout(() => {
      setSceneIndex(7);
      if (progressBarRef.current) {
        gsap.to(progressBarRef.current, { scaleX: 1, duration: 0.4 });
      }
    }, SCENES[6].durationMs);
    timersRef.current.push(finaleTimer);
  }, [handleJumpScene, setSceneIndex]);

  const handleEnvelopeOpen = useCallback(() => {
    onOrbPulse?.();
  }, [onOrbPulse]);

  const handleStageTap = useCallback(
    (e) => {
      // Only trigger tap-anywhere fireworks when clicking open cosmic space (not buttons/inputs)
      if (e.target.closest('button, a, input, [role="dialog"]')) return;
      if (reducedMotion || sceneIndex === 0) return;
      window.dispatchEvent(
        new CustomEvent('hny-firework-at', {
          detail: { x: e.clientX, y: e.clientY },
        })
      );
      onOrbPulse?.();
    },
    [onOrbPulse, reducedMotion, sceneIndex]
  );

  const handleMagicOrbTap = useCallback(
    (e) => {
      e.stopPropagation();
      audioEngine.playChime(587.33, 0.14);
      onOrbPulse?.();
      setOrbWaveKey((k) => k + 1);
      const next = pickRandomWish();
      setOrbToast(next.text(visitorName));
      window.dispatchEvent(
        new CustomEvent('hny-firework-at', {
          detail: { x: window.innerWidth / 2, y: window.innerHeight / 2 },
        })
      );
      window.clearTimeout(window.__orbToastTimer);
      window.__orbToastTimer = window.setTimeout(() => setOrbToast(''), 3000);
    },
    [onOrbPulse, visitorName]
  );

  const showSkip = sceneIndex < 6;
  const showInteractiveStars = sceneIndex >= 1 && sceneIndex !== 5;

  return (
    <div ref={stageRef} className="cinematic-stage" onClick={handleStageTap}>
      {/* Subtle integrated countdown (only secondary, auto-switches after midnight) */}
      <div className="stage-countdown-slot">
        <InlineCountdown />
      </div>

      {/* Expanding Magic Orb wave ring + short wish toast */}
      {orbWaveKey > 0 && <span key={orbWaveKey} className="orb-ripple-wave" aria-hidden="true" />}
      {orbToast && (
        <div className="star-pop-toast orb-wish-toast" role="status" aria-live="polite">
          {orbToast}
        </div>
      )}

      {/* Optional Magic Touch hit zone on central orb */}
      {(sceneIndex === 0 || sceneIndex === 1 || sceneIndex === 3 || sceneIndex === 7) && (
        <button
          type="button"
          className="orb-magic-hitbox"
          onClick={handleMagicOrbTap}
          aria-label="Touch the glowing orb for a light wave and wish"
        />
      )}

      {/* Optional Touch the Stars & Hidden Golden Star */}
      {showInteractiveStars && (
        <TouchStarsLayer onPulse={onOrbPulse} onFirework={() => onCelebrate?.(3)} />
      )}

      {/* Active Scene Content — Strictly 1 full-screen viewport, zero scrolling */}
      <div className="scene-viewport" key={`scene-${sceneIndex}-${replayKey}`}>
        {sceneIndex === 0 && (
          <div className="scene-content-active scene-center">
            <p className="scene-prelude">Something beautiful is about to begin...</p>
          </div>
        )}

        {sceneIndex === 1 && (
          <div className="scene-content-active scene-center">
            <p className="scene-eyebrow">This moment is for you</p>
            <h1 className="reveal-hero-name gold-text" aria-label={visitorName}>
              {nameChars.map((ch, i) => (
                <span key={`${ch}-${i}`} className="name-char">
                  {ch === ' ' ? '\u00A0' : ch}
                </span>
              ))}
            </h1>
            <p className="subtle-touch-hint">Touch a star...</p>
          </div>
        )}

        {sceneIndex === 2 && (
          <div className="scene-content-active scene-center">
            <p className="grand-kicker">Happy New Year</p>
            <h1 className="grand-2027-num gold-text">2027</h1>
            <p className="grand-sub">
              Here&apos;s to you, <em>{visitorName}</em>.
            </p>
          </div>
        )}

        {sceneIndex === 3 && (
          <div className="scene-content-active scene-center scene-narrow">
            <p className="scene-eyebrow">{currentWish.category}</p>
            <p key={wishFlashKey} className="single-wish-text">
              &ldquo;{currentWish.text(visitorName)}&rdquo;
            </p>
            <button type="button" className="btn-ghost-pill" onClick={handleOneMoreWish}>
              <RefreshCw size={14} aria-hidden="true" />
              <span>One More Wish</span>
            </button>
          </div>
        )}

        {sceneIndex === 4 && (
          <div className="scene-content-active scene-center">
            <MagicEnvelope onOpen={handleEnvelopeOpen} />
          </div>
        )}

        {sceneIndex === 5 && (
          <div className="scene-content-active scene-center">
            <ConstellationScene />
          </div>
        )}

        {sceneIndex === 6 && (
          <div className="scene-content-active scene-center">
            <span className="celeb-ring r1" aria-hidden="true" />
            <span className="celeb-ring r2" aria-hidden="true" />
            <span className="celeb-ring r3" aria-hidden="true" />
            <p className="scene-eyebrow">Celebrate</p>
            <h2 className="celebration-title">
              Let&apos;s Make <span className="gold-text">2027</span> Unforgettable!
            </h2>
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                onCelebrate?.(7);
                onCameraShake?.();
                audioEngine.playCelebrationChord();
              }}
            >
              <Sparkles size={16} aria-hidden="true" />
              <span>More Fireworks</span>
            </button>
          </div>
        )}

        {sceneIndex === 7 && (
          <div className="scene-content-active scene-center scene-narrow">
            <p className="finale-year-mini gold-text">2027</p>
            <h2 className="finale-headline">
              <em>{visitorName}</em>, here&apos;s to everything beautiful that lies ahead.
            </h2>
            <p className="finale-sub">Happy New Year 2027!</p>

            <div className="finale-actions">
              <button type="button" className="btn-primary" onClick={onOpenShare}>
                <Share2 size={16} aria-hidden="true" />
                <span>Share Happiness</span>
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  onCelebrate?.(7);
                  onCameraShake?.();
                  audioEngine.playCelebrationChord();
                }}
              >
                <Sparkles size={15} aria-hidden="true" />
                <span>Trigger Fireworks</span>
              </button>
            </div>

            <div className="finale-mini-dock" role="toolbar" aria-label="Celebration controls">
              <button type="button" className="btn-ghost-pill" onClick={handleOneMoreWish}>
                <RefreshCw size={13} aria-hidden="true" />
                <span>Discover Another Wish</span>
              </button>
              <button type="button" className="btn-ghost-pill" onClick={onReplay}>
                <RotateCcw size={13} aria-hidden="true" />
                <span>Replay</span>
              </button>
            </div>

            {wishFlashKey > 0 && (
              <p key={wishFlashKey} className="finale-bonus-wish" role="status" aria-live="polite">
                &ldquo;{currentWish.text(visitorName)}&rdquo;
              </p>
            )}
          </div>
        )}
      </div>

      {/* Bottom Cinematic Progress + Skip Control */}
      <footer className="stage-bottom-bar" aria-label="Journey progress">
        <div className="scene-dots" aria-hidden="true">
          {SCENES.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              tabIndex={-1}
              className={`scene-dot ${idx === sceneIndex ? 'is-active' : idx < sceneIndex ? 'is-done' : ''}`}
              onClick={() => handleJumpScene(idx)}
              aria-label={`Go to ${s.label}`}
            />
          ))}
        </div>

        <div className="progress-track" aria-hidden="true">
          <div ref={progressBarRef} className="progress-fill" />
        </div>

        <div className="stage-bottom-actions">
          {showSkip ? (
            <button type="button" className="skip-btn" onClick={handleSkipToCelebration}>
              <span>Skip Intro</span>
              <FastForward size={13} aria-hidden="true" />
            </button>
          ) : (
            <span className="footer-whisper">Created with good wishes for everyone. ✨</span>
          )}
        </div>
      </footer>
    </div>
  );
}
