import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import IntroScreen from './components/IntroScreen';
import FireworksExperience from './components/FireworksExperience';
import SoundController from './components/SoundController';
import LoadingScreen from './components/LoadingScreen';
import { usePersonalization } from './hooks/usePersonalization';
import { useReducedMotion } from './hooks/useReducedMotion';
import { audioEngine } from './utils/audioEngine';

const ThreeScene = lazy(() => import('./components/ThreeScene'));
const FloatingWishesScene = lazy(() => import('./components/FloatingWishes/FloatingWishesScene'));

export default function App() {
  const { visitorName, hasEntered, setHasEntered, submitName } = usePersonalization();
  const reducedMotion = useReducedMotion();

  const [sceneMood, setSceneMood] = useState(0);
  const [pulseSignal, setPulseSignal] = useState(0);
  const [shakeSignal, setShakeSignal] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [showWishes, setShowWishes] = useState(
    () => typeof window !== 'undefined' && window.location.hash.startsWith('#/wishes')
  );
  const [wishesAutoOpenModal, setWishesAutoOpenModal] = useState(false);

  const openWishesRoute = useCallback((autoOpenModal = false) => {
    setWishesAutoOpenModal(Boolean(autoOpenModal));
    setShowWishes(true);
    if (typeof window !== 'undefined' && !window.location.hash.startsWith('#/wishes')) {
      window.location.hash = '#/wishes';
    }
  }, []);

  const handleOpenWishesFromMessage = useCallback(() => {
    openWishesRoute(true);
  }, [openWishesRoute]);

  const handleCloseWishes = useCallback(() => {
    setShowWishes(false);
    setWishesAutoOpenModal(false);
    if (typeof window !== 'undefined' && window.location.hash.startsWith('#/wishes')) {
      const nextUrl = `${window.location.pathname}${window.location.search}`;
      window.history.replaceState(null, '', nextUrl);
    }
  }, []);

  // Keep Your Wishes view synchronized with browser Back/Forward & direct hash URLs
  useEffect(() => {
    const syncFromHash = () => {
      const isWishesHash = window.location.hash.startsWith('#/wishes');
      setShowWishes(isWishesHash);
      if (!isWishesHash) {
        setWishesAutoOpenModal(false);
      }
    };
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  useEffect(() => {
    let active = true;
    const events = ['pointerdown', 'touchend', 'click', 'keydown'];

    audioEngine.setStateListener((running) => {
      if (active) setSoundEnabled(running);
    });

    const cleanupUnlock = () => {
      events.forEach((evt) => window.removeEventListener(evt, handleFirstInteraction, true));
    };

    const handleFirstInteraction = (e) => {
      // Respect manual toggle button clicks directly
      if (e?.target?.closest?.('button[aria-pressed]')) {
        return;
      }
      // If user previously saved OFF, do not auto-start
      if (!audioEngine.getPreferredEnabled()) {
        cleanupUnlock();
        return;
      }
      // Synchronous unlock inside genuine user gesture (works on iOS Safari & GitHub Pages HTTPS)
      audioEngine.unlockFromGesture();
      if (audioEngine.isActuallyRunning()) {
        setSoundEnabled(true);
        cleanupUnlock();
      }
    };

    // Only attempt autoplay / gesture unlock when saved preference is ON (default for first-time visitors)
    if (audioEngine.getPreferredEnabled()) {
      audioEngine.tryAutoplay().then((running) => {
        if (!active) return;
        if (running) {
          setSoundEnabled(true);
        } else {
          events.forEach((evt) =>
            window.addEventListener(evt, handleFirstInteraction, { capture: true, passive: true })
          );
        }
      });
    } else {
      setSoundEnabled(false);
    }

    return () => {
      active = false;
      cleanupUnlock();
      audioEngine.setStateListener(null);
      // Do NOT close the singleton AudioContext here (prevents React StrictMode double-mount from killing audio)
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
        <button
          type="button"
          className="wishes-trigger-pill"
          onClick={() => openWishesRoute(false)}
          aria-label="Open Your Wishes"
        >
          <span>Your Wishes</span>
        </button>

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
            onOpenWishes={handleOpenWishesFromMessage}
            reducedMotion={reducedMotion}
          />
        </main>
      )}

      {showWishes && (
        <Suspense fallback={null}>
          <FloatingWishesScene
            visitorName={visitorName}
            autoOpenModal={wishesAutoOpenModal}
            onClose={handleCloseWishes}
            reducedMotion={reducedMotion}
          />
        </Suspense>
      )}
    </div>
  );
}
