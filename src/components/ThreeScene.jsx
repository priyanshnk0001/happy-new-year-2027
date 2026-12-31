import { useEffect, useRef, useState } from 'react';
import { createCosmicScene } from '../three/scenes/createCosmicScene';
import { useReducedMotion } from '../hooks/useReducedMotion';
import fallbackBg from '../assets/images/cosmic-atmosphere.jpg';

export default function ThreeScene({ sceneIndex = 0, pulseSignal = 0, shakeSignal = 0 }) {
  const mountRef = useRef(null);
  const controllerRef = useRef(null);
  const [hasWebGL, setHasWebGL] = useState(true);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return undefined;

    const controller = createCosmicScene(el, { sceneIndex, reducedMotion });
    if (!controller) {
      setHasWebGL(false);
      return undefined;
    }

    controllerRef.current = controller;
    setHasWebGL(true);

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, [reducedMotion]);

  useEffect(() => {
    controllerRef.current?.setSceneIndex(sceneIndex);
  }, [sceneIndex]);

  useEffect(() => {
    if (pulseSignal > 0) controllerRef.current?.triggerPulse();
  }, [pulseSignal]);

  useEffect(() => {
    if (shakeSignal > 0) controllerRef.current?.triggerShake(0.42);
  }, [shakeSignal]);

  return (
    <div className="scene-backdrop" aria-hidden="true">
      <img
        src={fallbackBg}
        alt=""
        className={`scene-fallback-image ${hasWebGL ? 'has-webgl' : ''}`}
        decoding="async"
      />
      <div ref={mountRef} className="three-canvas-wrap" />
      <div className="scene-vignette" />
    </div>
  );
}
