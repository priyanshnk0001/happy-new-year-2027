import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import FireworksCanvas from './FireworksCanvas';
import WelcomeScene from './WelcomeScene';
import RoseGivingScene from './RoseGivingScene';
import EmotionalMessageOverlay from './EmotionalMessageOverlay';
import SparkProgressDots from './SparkProgressDots';
import { audioEngine } from '../utils/audioEngine';

const TARGET_EXPLOSIONS = 5;

export default function FireworksExperience({
  visitorName,
  onStageChange,
  onOrbPulse,
  onCameraShake,
  onOpenWishes,
  reducedMotion = false,
}) {
  // 'welcome' -> 'fireworks' -> 'finale' (rose + emotional message start simultaneously at 5!)
  const [phase, setPhase] = useState('welcome');
  const [promptAtBottom, setPromptAtBottom] = useState(false);
  const [explosionCount, setExplosionCount] = useState(0);
  const fwRef = useRef(null);
  const stageContentRef = useRef(null);
  const explosionCountRef = useRef(0);
  const messageTriggeredRef = useRef(false);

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

  // Subtle opening ambient salvo (does NOT count toward the 5 user explosions or spawn wishes)
  useEffect(() => {
    if (phase === 'welcome') {
      fwRef.current?.launchSalvo(2, false);
    }
  }, [phase]);

  // Count EVERY completed user-triggered explosion ONCE — zero delay when hitting 5!
  const handleExplosion = useCallback(
    ({ isUserTriggered }) => {
      if (!isUserTriggered || messageTriggeredRef.current) return;

      explosionCountRef.current += 1;
      const next = explosionCountRef.current;
      setExplosionCount(next);

      if (next === TARGET_EXPLOSIONS && !messageTriggeredRef.current) {
        messageTriggeredRef.current = true;
        onOrbPulse?.();
        onCameraShake?.();
        // Zero setTimeout: start rose AND emotional message in this exact event cycle
        setPhase('finale');
        audioEngine.playChime(659.25, 0.12);
      }
    },
    [onOrbPulse, onCameraShake]
  );

  const handleFirstTap = useCallback(() => {
    setPhase((p) => {
      if (p === 'welcome') {
        // First welcome tap enters fireworks screen with prompt still centered
        setPromptAtBottom(false);
        return 'fireworks';
      }
      if (p === 'fireworks') {
        // First tap ON the fireworks screen smoothly moves prompt to bottom
        setPromptAtBottom(true);
      }
      return p;
    });
  }, []);

  const handleReplay = useCallback(() => {
    fwRef.current?.clearWishes();
    explosionCountRef.current = 0;
    messageTriggeredRef.current = false;
    setExplosionCount(0);
    setPromptAtBottom(false);
    setPhase('welcome');
    audioEngine.softResetForReplay();
  }, []);

  const ambientRate = phase === 'welcome' ? 3600 : phase === 'fireworks' ? 2800 : 5200;

  return (
    <div className="fn-root">
      {/* Always-interactive pooled Canvas 2D Fireworks with exact-position personalized wishes */}
      <FireworksCanvas
        ref={fwRef}
        visitorName={visitorName}
        interactive={phase === 'welcome' || phase === 'fireworks' || phase === 'finale'}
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

      {/* Pass-through HUD so every tap launches a firework */}
      {phase !== 'finale' && (
        <div ref={stageContentRef} className="fn-stage-layer pass-through">
          {phase === 'welcome' && <WelcomeScene visitorName={visitorName} />}
        </div>
      )}

      {/* Single tap instruction — stays centered on entering fireworks, slides to bottom on first fireworks tap */}
      {phase === 'fireworks' && (
        <div
          className={`fn-fireworks-hud fn-fireworks-hud-fixed ${promptAtBottom ? 'is-bottom' : ''}`}
          aria-live="polite"
        >
          <p className="fn-tap-prompt">Tap anywhere to launch fireworks</p>
        </div>
      )}

      {/* Rose scene AND emotional personalized message mount & play SIMULTANEOUSLY at 5 */}
      {phase === 'finale' && (
        <>
          <RoseGivingScene visitorName={visitorName} reducedMotion={reducedMotion} />
          <EmotionalMessageOverlay
            visitorName={visitorName}
            onOpenWishes={onOpenWishes}
            reducedMotion={reducedMotion}
          />
        </>
      )}
    </div>
  );
}
