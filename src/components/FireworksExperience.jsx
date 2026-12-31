import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import confetti from 'canvas-confetti';
import { Sparkles } from 'lucide-react';
import FireworksCanvas from './FireworksCanvas';
import WelcomeScene from './WelcomeScene';
import FinalCelebration from './FinalCelebration';
import InlineCountdown from './InlineCountdown';
import { audioEngine } from '../utils/audioEngine';

// Streamlined 3-phase flow with always-interactive fireworks and personalized explosion wishes
// 0: Welcome (tap anywhere immediately launches fireworks)
// 1: Interactive Fireworks Sky
// 2: Clean Grand Finale (2027 / Happy New Year / Replay Experience + tap anywhere continues)
export default function FireworksExperience({
  visitorName,
  onStageChange,
  onOrbPulse,
  onCameraShake,
  replaySignal,
  reducedMotion = false,
}) {
  const [stage, setStage] = useState(0);
  const [sparkCount, setSparkCount] = useState(0);
  const fwRef = useRef(null);
  const stageContentRef = useRef(null);
  const autoTimersRef = useRef([]);

  const clearTimers = useCallback(() => {
    autoTimersRef.current.forEach(clearTimeout);
    autoTimersRef.current = [];
  }, []);

  useEffect(() => {
    const moodMap = [1, 2, 6];
    onStageChange?.(moodMap[stage] ?? 1);
  }, [stage, onStageChange]);

  useEffect(() => {
    if (replaySignal > 0) {
      clearTimers();
      setStage(0);
      setSparkCount(0);
    }
  }, [replaySignal, clearTimers]);

  useEffect(() => {
    if (!stageContentRef.current) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        stageContentRef.current,
        { opacity: 0, y: 16, scale: 0.98 },
        { opacity: 1, y: 0, scale: 1, duration: reducedMotion ? 0.25 : 0.7, ease: 'power3.out' }
      );
    });
    return () => ctx.revert();
  }, [stage, reducedMotion]);

  // Automatic progression into the clean finale while fireworks stay interactive throughout
  useEffect(() => {
    clearTimers();
    const speed = reducedMotion ? 0.65 : 1;

    if (stage === 0) {
      // Gentle opening salvo so sky feels alive immediately
      fwRef.current?.launchSalvo(3, false, true);
      autoTimersRef.current.push(window.setTimeout(() => setStage(1), 5200 * speed));
    } else if (stage === 1) {
      autoTimersRef.current.push(window.setTimeout(() => setStage(2), 11500 * speed));
    } else if (stage === 2) {
      fwRef.current?.launchSalvo(7, true, true);
      onCameraShake?.();
      onOrbPulse?.();
      audioEngine.playCelebrationChord();
      if (!reducedMotion) {
        try {
          confetti({
            particleCount: 70,
            spread: 92,
            origin: { y: 0.6 },
            colors: ['#E8C77B', '#FFF4D6', '#8874FF', '#91D8FF'],
            disableForReducedMotion: true,
          });
        } catch {
          // Ignore confetti errors
        }
      }
    }

    return clearTimers;
  }, [stage, reducedMotion, clearTimers, onCameraShake, onOrbPulse]);

  const handleFirstTap = useCallback(() => {
    if (stage === 0) {
      setStage(1);
    }
  }, [stage]);

  const handleReplay = useCallback(() => {
    clearTimers();
    setStage(0);
    setSparkCount(0);
    audioEngine.playChime(523.25, 0.12);
  }, [clearTimers]);

  const ambientRate = stage === 0 ? 3200 : stage === 1 ? 2200 : 1900;

  return (
    <div className="fn-root">
      {/* Always-interactive pooled Canvas 2D Fireworks with wishes inside explosions */}
      <FireworksCanvas
        ref={fwRef}
        visitorName={visitorName}
        interactive
        ambientIntervalMs={ambientRate}
        reducedMotion={reducedMotion}
        onFirstTap={handleFirstTap}
        onLaunchCount={() => setSparkCount((c) => c + 1)}
      />

      {/* Subtle integrated countdown (auto-switches after Jan 1, 2027) */}
      <div className="stage-countdown-slot">
        <InlineCountdown />
      </div>

      {/* Pass-through overlay so every tap anywhere launches a firework */}
      <div ref={stageContentRef} className="fn-stage-layer pass-through">
        {stage === 0 && <WelcomeScene visitorName={visitorName} />}

        {stage === 1 && (
          <div className="fn-fireworks-hud">
            <p className="fn-tap-prompt">Tap anywhere to launch fireworks</p>
            <span className="fn-spark-counter">
              <Sparkles size={13} aria-hidden="true" />
              {sparkCount} {sparkCount === 1 ? 'spark' : 'sparks'} launched
            </span>
          </div>
        )}

        {stage === 2 && (
          <FinalCelebration visitorName={visitorName} onReplay={handleReplay} />
        )}
      </div>

      {/* Minimal 3-dot progress */}
      <footer className="stage-bottom-bar" aria-label="Celebration progress">
        <div className="scene-dots" aria-hidden="true">
          {[0, 1, 2].map((idx) => (
            <button
              key={idx}
              type="button"
              className={`scene-dot ${idx === stage ? 'is-active' : idx < stage ? 'is-done' : ''}`}
              onClick={() => {
                clearTimers();
                setStage(idx);
              }}
              aria-label={`Stage ${idx + 1}`}
            />
          ))}
        </div>
        <span className="footer-whisper">Tap anywhere for another spark ✨</span>
      </footer>
    </div>
  );
}
