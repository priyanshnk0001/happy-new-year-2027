import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import NameInput from './NameInput';

function launchDissolveParticles(canvas, reducedMotion) {
  if (!canvas || reducedMotion) return () => {};
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const colors = ['#FFF4D6', '#E8C77B', '#BFA36A', '#91D8FF', '#8874FF'];
  const count = w < 768 ? 90 : 170;
  const particles = Array.from({ length: count }, () => {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.6 + Math.random() * 5.8;
    return {
      x: w / 2 + (Math.random() - 0.5) * 240,
      y: h / 2 + (Math.random() - 0.5) * 140,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - Math.random() * 1.6,
      r: 1.2 + Math.random() * 2.8,
      alpha: 0.95,
      decay: 0.009 + Math.random() * 0.012,
      color: colors[Math.floor(Math.random() * colors.length)],
    };
  });

  let rafId = null;
  const step = () => {
    ctx.clearRect(0, 0, w, h);
    let alive = 0;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of particles) {
      if (p.alpha <= 0.01) continue;
      alive++;
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.985;
      p.vy *= 0.985;
      p.alpha -= p.decay;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.fill();
    }
    ctx.restore();
    if (alive > 0) rafId = requestAnimationFrame(step);
  };
  step();

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
    ctx.clearRect(0, 0, w, h);
  };
}

export default function IntroScreen({ initialName = '', onSubmitName, onComplete, reducedMotion = false }) {
  const screenRef = useRef(null);
  const innerRef = useRef(null);
  const dissolveRef = useRef(null);
  const revealRef = useRef(null);
  const submittingRef = useRef(false);
  const [transitioning, setTransitioning] = useState(false);
  const [revealName, setRevealName] = useState('');

  useEffect(() => {
    if (!innerRef.current || reducedMotion) return;
    const ctx = gsap.context(() => {
      gsap.from('.intro-stagger', {
        y: 26,
        opacity: 0,
        duration: 0.95,
        stagger: 0.14,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, screenRef);
    return () => ctx.revert();
  }, [reducedMotion]);

  const handleNameSubmit = (raw) => {
    if (submittingRef.current) return { ok: true, name: revealName };
    const res = onSubmitName(raw);
    if (!res.ok) return res;

    submittingRef.current = true;
    setTransitioning(true);
    setRevealName(res.name);

    const stopParticles = launchDissolveParticles(dissolveRef.current, reducedMotion);

    if (reducedMotion) {
      window.setTimeout(() => {
        stopParticles();
        onComplete(res.name);
      }, 300);
      return res;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        stopParticles();
        onComplete(res.name);
      },
    });

    tl.to(innerRef.current, {
      opacity: 0,
      scale: 0.94,
      filter: 'blur(8px)',
      duration: 0.42,
      ease: 'power2.in',
    }).to({}, { duration: 1.15 });

    return res;
  };

  useEffect(() => {
    if (!revealName || !revealRef.current || reducedMotion) return;
    gsap.fromTo(
      revealRef.current,
      { opacity: 0 },
      { opacity: 1, duration: 0.45, ease: 'power2.out' }
    );
    gsap.fromTo(
      '.reveal-name-display',
      { opacity: 0, y: 24, scale: 0.94 },
      { opacity: 1, y: 0, scale: 1, duration: 0.9, ease: 'power3.out', delay: 0.15 }
    );
    gsap.to(revealRef.current, {
      opacity: 0,
      duration: 0.45,
      ease: 'power2.inOut',
      delay: 1.05,
    });
  }, [revealName, reducedMotion]);

  return (
    <>
      <canvas ref={dissolveRef} className="dissolve-canvas" aria-hidden="true" />

      <div ref={screenRef} className="intro-screen">
        <div className="intro-rays" aria-hidden="true" />
        <div className="intro-orb-glow" aria-hidden="true" />

        <div ref={innerRef} className="intro-inner">
          <div className="intro-orb-ring intro-stagger" aria-hidden="true" />
          <p className="intro-prelude intro-stagger">A little something special for you...</p>
          <h1 className="intro-question intro-stagger">Before we begin, what should we call you?</h1>

          <div className="intro-stagger" style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
            <NameInput initialValue={initialName} onSubmit={handleNameSubmit} disabled={transitioning} />
          </div>
        </div>
      </div>

      {revealName && (
        <div ref={revealRef} className="name-reveal-burst" aria-hidden="true">
          <span className="reveal-for-label">Crafted for</span>
          <div className="reveal-name-display gold-text">{revealName}</div>
        </div>
      )}
    </>
  );
}
