import { useEffect, useRef } from 'react';
import { audioEngine } from '../utils/audioEngine';

const PALETTES = [
  ['#FFF2CC', '#E8C77B', '#D4A54B'],
  ['#FFFFFF', '#91D8FF', '#8874FF'],
  ['#FFE8B8', '#E8C77B', '#FF9EC6'],
  ['#E8F4FF', '#91D8FF', '#E8C77B'],
  ['#E4DEFF', '#8874FF', '#F7E4B2'],
];

export default function Fireworks({ burstSignal, autoAmbient = true, reducedMotion = false }) {
  const canvasRef = useRef(null);
  const apiRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const ctx = canvas.getContext('2d');
    const isMobile = window.innerWidth < 768;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = null;
    let ambientTimer = null;

    const rockets = [];
    const particles = [];

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const explode = (x, y, scale = 1, playSound = false) => {
      const palette = PALETTES[Math.floor(Math.random() * PALETTES.length)];
      const pattern = Math.random();
      const baseCount = isMobile ? 42 : 76;
      const count = Math.floor(baseCount * scale);

      if (playSound) {
        audioEngine.playFireworkPop();
      }

      for (let i = 0; i < count; i++) {
        let angle;
        let speed;

        if (pattern < 0.32) {
          // Symmetrical ring burst
          angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
          speed = (2.6 + Math.random() * 1.1) * scale;
        } else if (pattern < 0.64) {
          // Double chrysanthemum burst
          angle = Math.random() * Math.PI * 2;
          const layer = i % 2 === 0 ? 1.0 : 0.55;
          speed = (1.6 + Math.random() * 3.1) * layer * scale;
        } else {
          // Golden willow cascade
          angle = Math.random() * Math.PI * 2;
          speed = (1.2 + Math.random() * 3.6) * scale;
        }

        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 1,
          decay: 0.0085 + Math.random() * 0.011,
          gravity: pattern >= 0.64 ? 0.048 : 0.032,
          radius: (1.1 + Math.random() * 1.8) * Math.min(scale, 1.25),
          color: palette[Math.floor(Math.random() * palette.length)],
          trail: [],
          twinkle: Math.random() > 0.65,
        });
      }
    };

    const launchRocket = (targetX = null, targetY = null, scale = 1, playSound = false) => {
      if (reducedMotion) return;
      const x = targetX ?? width * (0.14 + Math.random() * 0.72);
      const destY = targetY ?? height * (0.14 + Math.random() * 0.34);
      rockets.push({
        x,
        y: height + 10,
        vx: (Math.random() - 0.5) * 1.4,
        vy: -(8.2 + Math.random() * 3.4),
        destY,
        scale,
        playSound,
        color: '#f7e4b2',
        trail: [],
      });
    };

    const triggerSequence = (count = 5) => {
      if (reducedMotion) return;
      for (let i = 0; i < count; i++) {
        window.setTimeout(() => {
          launchRocket(
            width * (0.15 + Math.random() * 0.7),
            height * (0.14 + Math.random() * 0.36),
            0.95 + Math.random() * 0.45,
            i < 3
          );
        }, i * 240);
      }
    };

    apiRef.current = { triggerSequence, launchRocket, explode };

    const handleTapFirework = (e) => {
      if (reducedMotion || !e?.detail) return;
      const { x, y } = e.detail;
      if (typeof x === 'number' && typeof y === 'number') {
        explode(x, y, 0.85 + Math.random() * 0.3, true);
      }
    };
    window.addEventListener('hny-firework-at', handleTapFirework);

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      if (document.hidden) return;

      ctx.clearRect(0, 0, width, height);

      // Update rockets
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 8) r.trail.shift();

        r.x += r.vx;
        r.y += r.vy;
        r.vy += 0.08;

        ctx.beginPath();
        r.trail.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.strokeStyle = 'rgba(247, 228, 178, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        if (r.y <= r.destY || r.vy >= -0.6) {
          explode(r.x, r.y, r.scale, r.playSound);
          rockets.splice(i, 1);
        }
      }

      // Update particles
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 5) p.trail.shift();

        p.vx *= 0.986;
        p.vy *= 0.986;
        p.vy += p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;

        if (p.alpha <= 0.01) {
          particles.splice(i, 1);
          continue;
        }

        const flicker = p.twinkle ? 0.65 + Math.random() * 0.35 : 1;
        const a = Math.max(0, p.alpha * flicker);

        if (p.trail.length > 1) {
          ctx.beginPath();
          ctx.moveTo(p.trail[0].x, p.trail[0].y);
          ctx.lineTo(p.x, p.y);
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = a * 0.42;
          ctx.lineWidth = p.radius * 0.85;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = a;
        ctx.fill();
      }
      ctx.restore();
    };

    tick();

    // Gentle distant ambient fireworks occasionally
    if (autoAmbient && !reducedMotion) {
      ambientTimer = window.setInterval(() => {
        if (document.hidden) return;
        if (particles.length < (isMobile ? 90 : 180)) {
          launchRocket(null, null, 0.72 + Math.random() * 0.25, false);
        }
      }, isMobile ? 3800 : 2800);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (ambientTimer) clearInterval(ambientTimer);
      window.removeEventListener('resize', resize);
      window.removeEventListener('hny-firework-at', handleTapFirework);
      apiRef.current = null;
    };
  }, [autoAmbient, reducedMotion]);

  useEffect(() => {
    if (burstSignal > 0 && apiRef.current) {
      apiRef.current.triggerSequence(6);
    }
  }, [burstSignal]);

  return <canvas ref={canvasRef} className="fireworks-canvas" aria-hidden="true" />;
}
