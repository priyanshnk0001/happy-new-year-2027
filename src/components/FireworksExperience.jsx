import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Sparkles } from 'lucide-react';
import FireworksCanvas from './FireworksCanvas';
import WelcomeScene from './WelcomeScene';
import EmotionalMessageOverlay from './EmotionalMessageOverlay';
import { audioEngine } from '../utils/audioEngine';

const TARGET_EXPLOSIONS = 7;

export default function FireworksExperience({
  visitorName,
  onStageChange,
  onOrbPulse,
  onCameraShake,
  reducedMotion = false,
}) {
  // 'welcome' -> 'fireworks' -> 'transition' -> 'message'
  const [phase, setPhase] = useState('welcome');
  const [explosionCount, setExplosionCount] = useState(0);
  const fwRef = useRef(null);
  const stageContentRef = useRef(null);
  const messageTriggeredRef = useRef(false);
  const transitionTimerRef = useRef(null);

  const clearTransitionTimer = useCallback(() => {
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const moodMap = { welcome: 1, fireworks: 2, transition: 3, message: 7 };
    onStageChange?.(moodMap[phase] ?? 1);
  }, [phase, onStageChange]);

  useEffect(() => {
    if (!stageContentRef.current || phase === 'message') return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        stageContentRef.current,
        { opacity: 0, y: 14 },
        { opacity: 1, y: 0, duration: reducedMotion ? 0.25 : 0.65, ease: 'power3.out' }
      );
    });
    return () => ctx.revert();
  }, [phase, reducedMotion]);

  // Subtle opening ambient salvo (does NOT count toward the 7 user explosions)
  useEffect(() => {
    if (phase === 'welcome') {
      fwRef.current?.launchSalvo(2, false);
    }
  }, [phase]);

  useEffect(() => clearTransitionTimer, [clearTransitionTimer]);

  // Count EVERY completed firework explosion — never on launch!
  const handleExplosion = useCallback(
    ({ isUserTriggered }) => {
      if (!isUserTriggered || messageTriggeredRef.current) return;

      setExplosionCount((prev) => {
        const next = prev + 1;
        if (next >= TARGET_EXPLOSIONS && !messageTriggeredRef.current) {
          messageTriggeredRef.current = true;
          setPhase('transition');
          onOrbPulse?.();
          onCameraShake?.();
          // Allow the 7th explosion's sparkling animation to complete, then clear wishes & show message
          transitionTimerRef.current = window.setTimeout(() => {
            fwRef.current?.clearWishes();
            setPhase('message');
            audioEngine.playChime(523.25, 0.12);
          }, reducedMotion ? 600 : 1950);
        }
        return next;
      });
    },
    [onOrbPulse, onCameraShake, reducedMotion]
  );

  const handleFirstTap = useCallback(() => {
    setPhase((p) => (p === 'welcome' ? 'fireworks' : p));
  }, []);

  const handleReplay = useCallback(() => {
    clearTransitionTimer();
    fwRef.current?.clearWishes();
    messageTriggeredRef.current = false;
    setExplosionCount(0);
    setPhase('welcome');
    audioEngine.softResetForReplay();
  }, [clearTransitionTimer]);

  const ambientRate =
    phase === 'welcome' ? 3600 : phase === 'fireworks' ? 2800 : phase === 'transition' ? 6500 : 5200;

  return (
    <div className="fn-root">
      {/* Always-interactive pooled Canvas 2D Fireworks with exact-position personalized wishes */}
      <FireworksCanvas
        ref={fwRef}
        visitorName={visitorName}
        interactive
        ambientIntervalMs={ambientRate}
        reducedMotion={reducedMotion}
        onFirstTap={handleFirstTap}
        onExplosion={handleExplosion}
      />

      {/* Cinematic dim + subtle golden ambient glow during transition & emotional message */}
      <div
        className={`em-dim-backdrop ${phase === 'transition' || phase === 'message' ? 'is-active' : ''}`}
        aria-hidden="true"
      />

      {/* Pass-through HUD so every tap launches a firework */}
      {phase !== 'message' && (
        <div ref={stageContentRef} className="fn-stage-layer pass-through">
          {phase === 'welcome' && <WelcomeScene visitorName={visitorName} />}

          {phase === 'fireworks' && (
            <div className="fn-fireworks-hud">
              <p className="fn-tap-prompt">Tap anywhere to launch fireworks</p>
              <span className="fn-spark-counter">
                <Sparkles size={13} aria-hidden="true" />
                {Math.min(explosionCount, TARGET_EXPLOSIONS)} / {TARGET_EXPLOSIONS} sparks
              </span>
            </div>
          )}

          {phase === 'transition' && (
            <div className="fn-fireworks-hud">
              <p className="fn-tap-prompt">A little note for you, {visitorName}...</p>
            </div>
          )}
        </div>
      )}

      {/* Emotional personalized message revealed after exactly 7 completed explosions */}
      {phase === 'message' && (
        <EmotionalMessageOverlay
          visitorName={visitorName}
          onReplay={handleReplay}
          reducedMotion={reducedMotion}
        />
      )}

      {/* Minimal footer hint (hidden on welcome so personalized tap prompt stays unique) */}
      {phase === 'fireworks' && (
        <footer className="stage-bottom-bar" aria-label="Interaction hint">
          <span className="footer-whisper">Tap anywhere to light up the sky ✨</span>
        </footer>
      )}
      {phase === 'transition' && (
        <footer className="stage-bottom-bar" aria-label="Transition status">
          <span className="footer-whisper">Hold on to this moment...</span>
        </footer>
      )}
    </div>
  );
}
