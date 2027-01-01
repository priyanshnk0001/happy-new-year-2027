import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import FireworksCanvas from './FireworksCanvas';
import WelcomeScene from './WelcomeScene';
import RoseGivingScene from './RoseGivingScene';
import EmotionalMessageOverlay from './EmotionalMessageOverlay';
import SparkProgressDots from './SparkProgressDots';
import { audioEngine } from '../utils/audioEngine';

const TARGET_EXPLOSIONS = 5;
const WELCOME_AUTO_ADVANCE_MS = 2200;
const AUTO_LAUNCH_INTERVAL_MS = 1450;

// Balanced sky target coordinates (fractions of viewport width/height) so
// automatic fireworks and personalized wishes spread cleanly on mobile & desktop.
const AUTO_SHOT_TARGETS = [
  { x: 0.24, y: 0.28 },
  { x: 0.76, y: 0.24 },
  { x: 0.5, y: 0.2 },
  { x: 0.28, y: 0.38 },
  { x: 0.72, y: 0.34 },
];

export default function FireworksExperience({
  visitorName,
  onStageChange,
  onOrbPulse,
  onCameraShake,
  onOpenWishes,
  onAutoRedirectWishes,
  autoRedirectCancelled = false,
  reducedMotion = false,
}) {
  // 'welcome' -> 'fireworks' -> 'finale' (rose + emotional message start simultaneously at 5!)
  const [phase, setPhase] = useState('welcome');
  const [promptAtBottom, setPromptAtBottom] = useState(false);
  const [explosionCount, setExplosionCount] = useState(0);
  const fwRef = useRef(null);
  const stageContentRef = useRef(null);
  const explosionCountRef = useRef(0);
  const autoLaunchedRef = useRef(0);
  const manualLaunchedRef = useRef(0);
  const messageTriggeredRef = useRef(false);
  const timersRef = useRef([]);

  const clearScheduledTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const scheduleTimer = useCallback((fn, delay) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, delay);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    return () => clearScheduledTimers();
  }, [clearScheduledTimers]);

  useEffect(() => {
    const moodMap = { welcome: 1, fireworks: 2, finale: 7 };
    onStageChange?.(moodMap[phase] ?? 1);
  }, [phase, onStageChange]);

  useEffect(() => {
    if (!stageContentRef.current || phase === 'finale') return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        stageContentRef.current,
        { opacity: 0, y: 14 },
        { opacity: 1, y: 0, duration: reducedMotion ? 0.25 : 0.65, ease: 'power3.out' }
      );
    });
    return () => ctx.revert();
  }, [phase, reducedMotion]);

  // Automatically advance from welcome -> fireworks so no user tap is required
  useEffect(() => {
    if (phase !== 'welcome' || messageTriggeredRef.current) return undefined;
    const id = scheduleTimer(() => {
      if (!messageTriggeredRef.current) {
        setPromptAtBottom(false);
        setPhase((p) => (p === 'welcome' ? 'fireworks' : p));
      }
    }, reducedMotion ? 900 : WELCOME_AUTO_ADVANCE_MS);
    return () => window.clearTimeout(id);
  }, [phase, reducedMotion, scheduleTimer]);

  // Automatic 5-firework sequence with natural spacing & personalized wish notes
  useEffect(() => {
    if (phase !== 'fireworks' || messageTriggeredRef.current) return undefined;

    let cancelled = false;

    const launchNextAuto = () => {
      if (cancelled || messageTriggeredRef.current) return;

      const totalScheduled = autoLaunchedRef.current + manualLaunchedRef.current;
      if (explosionCountRef.current >= TARGET_EXPLOSIONS || totalScheduled >= TARGET_EXPLOSIONS) {
        return;
      }

      const shotIdx = autoLaunchedRef.current % AUTO_SHOT_TARGETS.length;
      const target = AUTO_SHOT_TARGETS[shotIdx];
      autoLaunchedRef.current += 1;

      const vw = window.innerWidth || 390;
      const vh = window.innerHeight || 844;
      const jitterX = (Math.random() - 0.5) * 0.06;
      const jitterY = (Math.random() - 0.5) * 0.04;

      fwRef.current?.launchAt(
        vw * Math.min(0.86, Math.max(0.14, target.x + jitterX)),
        vh * Math.min(0.44, Math.max(0.14, target.y + jitterY)),
        {
          scale: 0.96 + Math.random() * 0.24,
          playSound: true,
          vibrate: false,
          isUserTriggered: true, // Reuses exact same wish + explosion counter pipeline
        }
      );

      if (
        autoLaunchedRef.current + manualLaunchedRef.current < TARGET_EXPLOSIONS &&
        !messageTriggeredRef.current
      ) {
        scheduleTimer(launchNextAuto, reducedMotion ? 700 : AUTO_LAUNCH_INTERVAL_MS);
      }
    };

    // Launch first automatic firework promptly when entering fireworks phase
    scheduleTimer(launchNextAuto, reducedMotion ? 200 : 350);

    return () => {
      cancelled = true;
    };
  }, [phase, reducedMotion, scheduleTimer]);

  // Count EVERY completed sequence explosion ONCE — zero delay when hitting 5!
  const handleExplosion = useCallback(
    ({ isUserTriggered }) => {
      if (!isUserTriggered || messageTriggeredRef.current) return;

      explosionCountRef.current = Math.min(TARGET_EXPLOSIONS, explosionCountRef.current + 1);
      const next = explosionCountRef.current;
      setExplosionCount(next);

      if (next === TARGET_EXPLOSIONS && !messageTriggeredRef.current) {
        messageTriggeredRef.current = true;
        clearScheduledTimers();
        fwRef.current?.clearWishes();
        onOrbPulse?.();
        onCameraShake?.();
        // Start rose AND emotional message in this exact event cycle
        setPhase('finale');
        audioEngine.playChime(659.25, 0.12);
      }
    },
    [onOrbPulse, onCameraShake, clearScheduledTimers]
  );

  // Optional manual tapping remains supported without breaking or duplicating the sequence
  const handleFirstTap = useCallback(() => {
    if (messageTriggeredRef.current) return;
    manualLaunchedRef.current += 1;

    setPhase((p) => {
      if (p === 'welcome') {
        setPromptAtBottom(false);
        return 'fireworks';
      }
      if (p === 'fireworks') {
        setPromptAtBottom(true);
      }
      return p;
    });
  }, []);

  // Visual-only fireworks for short taps on the Emotional Message overlay
  const handleMessageTapFirework = useCallback((clientX, clientY) => {
    fwRef.current?.launchAt(clientX, clientY, {
      playSound: true,
      vibrate: false,
    });
  }, []);

  // Strictly ZERO ambient fireworks during the initial 5-firework sequence
  // so exactly 5 fireworks appear before transitioning to the Emotional Message.
  const ambientRate = phase === 'finale' ? 5200 : 0;

  return (
    <div className="fn-root">
      {/* Always-interactive pooled Canvas 2D Fireworks with exact-position personalized wishes */}
      <FireworksCanvas
        ref={fwRef}
        visitorName={visitorName}
        interactive={phase === 'welcome' || phase === 'fireworks' || phase === 'finale'}
        showWishes={phase !== 'finale'}
        ambientIntervalMs={ambientRate}
        reducedMotion={reducedMotion}
        onFirstTap={handleFirstTap}
        onExplosion={handleExplosion}
      />

      {/* Cinematic dim + subtle golden ambient glow during rose & emotional message */}
      <div
        className={`em-dim-backdrop ${phase === 'finale' ? 'is-active' : ''}`}
        aria-hidden="true"
      />

      {/* Single 5-step progress indicator fixed cleanly at the top */}
      {phase !== 'finale' && (
        <div className="spark-progress-top-slot">
          <SparkProgressDots count={explosionCount} total={TARGET_EXPLOSIONS} />
        </div>
      )}

      {/* Pass-through HUD so optional manual taps still launch a firework */}
      {phase !== 'finale' && (
        <div ref={stageContentRef} className="fn-stage-layer pass-through">
          {phase === 'welcome' && <WelcomeScene visitorName={visitorName} />}
        </div>
      )}

      {/* Subtle status cue — auto sequence runs even without tapping */}
      {phase === 'fireworks' && (
        <div
          className={`fn-fireworks-hud fn-fireworks-hud-fixed ${promptAtBottom ? 'is-bottom' : ''}`}
          aria-live="polite"
        >
          <p className="fn-tap-prompt">Tap anywhere to launch more fireworks</p>
        </div>
      )}

      {/* Rose scene AND emotional personalized message mount & play SIMULTANEOUSLY at 5 */}
      {phase === 'finale' && (
        <>
          <RoseGivingScene visitorName={visitorName} reducedMotion={reducedMotion} />
          <EmotionalMessageOverlay
            visitorName={visitorName}
            onOpenWishes={onOpenWishes}
            onAutoRedirectWishes={onAutoRedirectWishes}
            autoRedirectCancelled={autoRedirectCancelled}
            onTapFirework={handleMessageTapFirework}
            reducedMotion={reducedMotion}
          />
        </>
      )}
    </div>
  );
}
