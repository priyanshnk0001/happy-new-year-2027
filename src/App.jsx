import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { UserPen } from 'lucide-react';
import IntroScreen from './components/IntroScreen';
import FireworksExperience from './components/FireworksExperience';
import SoundController from './components/SoundController';
import LoadingScreen from './components/LoadingScreen';
import { usePersonalization } from './hooks/usePersonalization';
import { useReducedMotion } from './hooks/useReducedMotion';
import { audioEngine } from './utils/audioEngine';

const ThreeScene = lazy(() => import('./components/ThreeScene'));

export default function App() {
  const { visitorName, hasEntered, setHasEntered, submitName, resetName } = usePersonalization();
  const reducedMotion = useReducedMotion();

  const [sceneMood, setSceneMood] = useState(0);
  const [pulseSignal, setPulseSignal] = useState(0);
  const [shakeSignal, setShakeSignal] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(false);

  useEffect(() => {
    return () => audioEngine.dispose();
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      audioEngine.setEnabled(next);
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
          {hasEntered && (
            <button
              type="button"
              className="btn-ghost-icon"
              onClick={resetName}
              aria-label="Change visitor name"
              title="Change name"
            >
              <UserPen size={16} aria-hidden="true" />
              <span className="chrome-label">Name</span>
            </button>
          )}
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
