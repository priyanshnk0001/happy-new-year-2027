import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import IntroScreen from './components/IntroScreen';
import FireworksExperience from './components/FireworksExperience';
import SoundController from './components/SoundController';
import LoadingScreen from './components/LoadingScreen';
import { usePersonalization } from './hooks/usePersonalization';
import { useReducedMotion } from './hooks/useReducedMotion';
import { audioEngine } from './utils/audioEngine';

const ThreeScene = lazy(() => import('./components/ThreeScene'));

export default function App() {
  const { visitorName, hasEntered, setHasEntered, submitName } = usePersonalization();
  const reducedMotion = useReducedMotion();

  const [sceneMood, setSceneMood] = useState(0);
  const [pulseSignal, setPulseSignal] = useState(0);
  const [shakeSignal, setShakeSignal] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(false);

  useEffect(() => {
    let active = true;

    const cleanupUnlock = () => {
      window.removeEventListener('pointerdown', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
    };

    const handleFirstInteraction = async (e) => {
      // Ignore if the user specifically clicked the sound toggle button
      if (e?.target?.closest?.('button[aria-pressed]')) {
        cleanupUnlock();
        return;
      }
      const running = await audioEngine.tryAutoplay();
      if (!active) return;
      if (running) {
        setSoundEnabled(true);
        cleanupUnlock();
      }
    };

    // Attempt autoplay immediately on load; only mark ON if AudioContext is genuinely running
    audioEngine.tryAutoplay().then((running) => {
      if (!active) return;
      if (running) {
        setSoundEnabled(true);
      } else {
        window.addEventListener('pointerdown', handleFirstInteraction, { passive: true });
        window.addEventListener('keydown', handleFirstInteraction, { passive: true });
      }
    });

    return () => {
      active = false;
      cleanupUnlock();
      audioEngine.dispose();
    };
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      audioEngine.setEnabled(next, true);
      return next;
    });
  }, []);

  const handleIntroComplete = useCallback(() => {
    setHasEntered(true);
    setSceneMood(1);
  }, [setHasEntered]);

  const handleOrbPulse = useCallback(() => setPulseSignal((p) => p + 1), []);
  const handleCameraShake = useCallback(() => setShakeSignal((s) => s + 1), []);

  return (
    <div className="cinematic-app-lock">
      <Suspense fallback={<LoadingScreen />}>
        <ThreeScene
          sceneIndex={hasEntered ? sceneMood : 0}
          pulseSignal={pulseSignal}
          shakeSignal={shakeSignal}
        />
      </Suspense>

      <div className="cosmic-grain" aria-hidden="true" />

      <header className="floating-chrome" aria-label="Celebration controls">
        <div className="brand-mark" aria-label="A New Beginning 2027">
          <span className="brand-dot" aria-hidden="true" />
          <span>2027</span>
        </div>

        <div className="chrome-actions">
          <SoundController soundEnabled={soundEnabled} onToggle={handleToggleSound} />
        </div>
      </header>

      {!hasEntered ? (
        <IntroScreen
          initialName={visitorName}
          onSubmitName={submitName}
          onComplete={handleIntroComplete}
          reducedMotion={reducedMotion}
        />
      ) : (
        <main>
          <FireworksExperience
            visitorName={visitorName}
            onStageChange={setSceneMood}
            onOrbPulse={handleOrbPulse}
            onCameraShake={handleCameraShake}
            reducedMotion={reducedMotion}
          />
        </main>
      )}
    </div>
  );
}
