import { FireworkParticle } from './FireworkParticle.js';
import { audioEngine } from '../utils/audioEngine.js';
import { generatePersonalizedWish } from '../data/wishes.js';

const STYLES = [
  { name: 'chrysanthemum', colors: ['#FFF4D6', '#E8C77B', '#CFA049'] },
  { name: 'peony', colors: ['#F2ECFF', '#8874FF', '#B58CFF'] },
  { name: 'starburst', colors: ['#FFFFFF', '#91D8FF', '#4FA8FF'] },
  { name: 'willow', colors: ['#FFE8B5', '#E8C77B', '#BFA36A'] },
  { name: 'heart', colors: ['#FFD6E7', '#E8C77B', '#A992FF'] },
  { name: 'ring', colors: ['#E8F7FF', '#91D8FF', '#E8C77B'] },
  { name: 'multilayer', colors: ['#FFF4D6', '#8874FF', '#91D8FF', '#E8C77B'] },
];

export class FireworksEngine {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.isMobile = window.innerWidth < 768;
    this.reducedMotion = Boolean(options.reducedMotion);
    this.dpr = Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.5 : 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.maxParticles = this.isMobile ? 520 : 1100;
    this.pool = Array.from({ length: this.maxParticles }, () => new FireworkParticle());
    this.activeParticles = [];
    this.rockets = [];
    this.floatingWishes = [];
    this.visitorName = options.visitorName || '';
    this.wishesEnabled = options.wishesEnabled !== false;
    this.onExplosion = options.onExplosion || null;

    this.rafId = null;
    this.ambientIntervalMs = 0;
    this.lastAmbientTime = 0;
    this.disposed = false;
    this.styleCursor = 0;

    this.setWishesEnabled = (enabled) => {
      this.wishesEnabled = Boolean(enabled);
      if (!this.wishesEnabled) {
        this.floatingWishes.length = 0;
      }
    };

    this.resize();
    this.handleResize = () => this.resize();
    window.addEventListener('resize', this.handleResize);
    this.startLoop();
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.isMobile = this.width < 768;
    this.dpr = Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.5 : 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  acquireParticle() {
    for (let i = 0; i < this.pool.length; i++) {
      if (!this.pool[i].active) return this.pool[i];
    }
    // Reuse oldest active particle if pool is saturated
    const oldest = this.activeParticles.shift();
    if (oldest) {
      oldest.active = false;
      return oldest;
    }
    return null;
  }

  spawnParticle(cfg) {
    const p = this.acquireParticle();
    if (!p) return;
    p.init(cfg);
    this.activeParticles.push(p);
  }

  setAmbientRate(intervalMs) {
    this.ambientIntervalMs = intervalMs;
  }

  setVisitorName(name) {
    this.visitorName = (name || '').trim();
  }

  setOnExplosion(fn) {
    this.onExplosion = typeof fn === 'function' ? fn : null;
  }

  clearWishes() {
    this.floatingWishes.length = 0;
  }

  wrapWishLines(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) {
      return [text];
    }

    // Prefer natural break right after the comma (e.g., "Naresh," / "Keep Shining!")
    const commaIdx = text.indexOf(',');
    if (commaIdx > 0 && commaIdx < text.length - 2) {
      const first = text.slice(0, commaIdx + 1).trim();
      const second = text.slice(commaIdx + 1).trim();
      if (ctx.measureText(first).width <= maxWidth && ctx.measureText(second).width <= maxWidth) {
        return [first, second];
      }
    }

    // Fallback: balanced word-boundary split (never splits mid-word)
    const words = text.split(' ').filter(Boolean);
    if (words.length <= 1) return [text];

    let bestSplit = Math.ceil(words.length / 2);
    let bestDiff = Infinity;
    for (let i = 1; i < words.length; i++) {
      const l1 = words.slice(0, i).join(' ');
      const l2 = words.slice(i).join(' ');
      const w1 = ctx.measureText(l1).width;
      const w2 = ctx.measureText(l2).width;
      if (w1 <= maxWidth && w2 <= maxWidth) {
        const diff = Math.abs(w1 - w2);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestSplit = i;
        }
      }
    }

    const line1 = words.slice(0, bestSplit).join(' ');
    const line2 = words.slice(bestSplit).join(' ');
    return [line1, line2];
  }

  getWishRect(x, y, boxW, boxH, driftDist = 0) {
    const padX = this.isMobile ? 14 : 20;
    const padY = this.isMobile ? 12 : 16;
    return {
      left: x - boxW / 2 - padX,
      right: x + boxW / 2 + padX,
      top: y - boxH / 2 - padY - driftDist,
      bottom: y + boxH / 2 + padY,
    };
  }

  rectsOverlap(a, b) {
    return !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom);
  }

  spawnExplosionWish(x, y, text, color) {
    if (!text) return;

    // Never silently drop a user-triggered wish: evict the oldest if at visual capacity
    const maxActive = this.isMobile ? 4 : 6;
    while (this.floatingWishes.length >= maxActive) {
      this.floatingWishes.shift();
    }

    const ctx = this.ctx;
    const baseFontSize = this.isMobile ? 17 : 22;
    const safeSide = this.isMobile ? 18 : 34;
    const safeTop = this.isMobile ? 76 : 86;
    const safeBottom = this.isMobile ? 104 : 112;
    const maxLineWidth = Math.max(140, Math.min(this.width - safeSide * 2, this.isMobile ? 250 : 340));

    let fontSize = baseFontSize;
    let lines = [text];
    ctx.save();
    for (let attempt = 0; attempt < 3; attempt++) {
      ctx.font = `italic 500 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
      lines = this.wrapWishLines(ctx, text, maxLineWidth);
      const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
      if (widest <= maxLineWidth || fontSize <= 14) break;
      fontSize -= 2;
    }
    const maxTextW = Math.max(...lines.map((l) => ctx.measureText(l).width));
    ctx.restore();

    const lineHeight = Math.round(fontSize * 1.28);
    const scaleHeadroom = 1.06;
    const boxW = maxTextW * scaleHeadroom;
    const boxH = lines.length * lineHeight * scaleHeadroom;
    const life = 155;

    const minX = safeSide + boxW / 2;
    const maxX = this.width - safeSide - boxW / 2;
    const minY = safeTop + boxH / 2;
    const maxY = this.height - safeBottom - boxH / 2;

    if (minX > maxX || minY > maxY) return;

    const clampX = (cx) => Math.max(minX, Math.min(maxX, cx));
    const clampY = (cy) => Math.max(minY, Math.min(maxY, cy));

    // Anchor wish at the EXACT explosion (x, y) coordinates.
    // Only test tight local offsets around this explosion if it overlaps another visible wish.
    const candidates = [{ cx: clampX(x), cy: clampY(y) }];
    const localStepY = boxH + (this.isMobile ? 16 : 20);
    const localStepX = Math.max(boxW * 0.55, this.isMobile ? 64 : 96);
    const offsets = [
      [0, -localStepY],
      [0, localStepY],
      [-localStepX, -localStepY * 0.4],
      [localStepX, -localStepY * 0.4],
      [-localStepX, localStepY * 0.4],
      [localStepX, localStepY * 0.4],
    ];
    for (const [ox, oy] of offsets) {
      candidates.push({ cx: clampX(x + ox), cy: clampY(y + oy) });
    }

    const activeRects = this.floatingWishes.map((w) => w.reservedRect);
    let chosen = null;
    let chosenRect = null;

    for (const pt of candidates) {
      const rect = this.getWishRect(pt.cx, pt.cy, boxW, boxH, 0);
      const collides = activeRects.some((r) => this.rectsOverlap(rect, r));
      if (!collides) {
        chosen = pt;
        chosenRect = rect;
        break;
      }
    }

    // Never drop a user-triggered wish: if all local offsets overlap, place right at clamped explosion center
    if (!chosen || !chosenRect) {
      const cx = clampX(x);
      const cy = clampY(y);
      chosen = { cx, cy };
      chosenRect = this.getWishRect(cx, cy, boxW, boxH, 0);
    }

    this.floatingWishes.push({
      lines,
      x: chosen.cx,
      y: chosen.cy,
      age: 0,
      life,
      color: color || '#FFF4D6',
      fontSize,
      lineHeight,
      reservedRect: chosenRect,
    });
  }

  launchTo(targetX, targetY, opts = {}) {
    if (this.reducedMotion || this.disposed) return;

    const startX = opts.fromX ?? targetX + (Math.random() - 0.5) * 44;
    const startY = this.height + 12;
    const dx = targetX - startX;
    const dy = targetY - startY;
    const frames = Math.max(16, Math.min(28, Math.round(Math.hypot(dx, dy) / (this.isMobile ? 22 : 25))));

    const styleObj = opts.style
      ? STYLES.find((s) => s.name === opts.style) || STYLES[0]
      : STYLES[this.styleCursor++ % STYLES.length];

    this.rockets.push({
      x: startX,
      y: startY,
      targetX,
      targetY,
      vx: dx / frames,
      vy: dy / frames,
      framesLeft: frames,
      style: styleObj,
      scale: opts.scale ?? (this.isMobile ? 0.92 : 1.08),
      playSound: Boolean(opts.playSound),
      wishText: opts.wishText || null,
      isUserTriggered: Boolean(opts.isUserTriggered),
      trail: [],
    });

    if (opts.vibrate && navigator.vibrate) {
      try {
        navigator.vibrate(14);
      } catch {
        // Ignore vibration block
      }
    }
  }

  launchSalvo(count = 5, playSound = true) {
    if (this.reducedMotion || this.disposed) return;
    for (let i = 0; i < count; i++) {
      window.setTimeout(() => {
        if (this.disposed) return;
        const tx = this.width * (0.12 + Math.random() * 0.76);
        const ty = this.height * (0.12 + Math.random() * 0.36);
        this.launchTo(tx, ty, { scale: 0.95 + Math.random() * 0.35, playSound: playSound && i < 3 });
      }, i * 210);
    }
  }

  explode(x, y, styleObj, scale = 1, playSound = false, wishText = null, isUserTriggered = false) {
    if (playSound) audioEngine.playFireworkPop();
    const { name, colors } = styleObj;
    // Only spawn wish text when enabled, triggered in the initial sequence, AND
    // both a non-empty visitor name and a non-empty note exist.
    if (isUserTriggered && this.wishesEnabled) {
      const cleanName = typeof this.visitorName === 'string' ? this.visitorName.trim() : '';
      if (cleanName) {
        const resolvedWish =
          typeof wishText === 'string' && wishText.trim()
            ? wishText.trim()
            : generatePersonalizedWish(cleanName);
        if (resolvedWish) {
          this.spawnExplosionWish(x, y, resolvedWish, colors[0]);
        }
      }
    }
    if (this.onExplosion) {
      this.onExplosion({ x, y, style: name, isUserTriggered });
    }
    const base = this.isMobile ? 54 : 96;
    const count = Math.round(base * scale);

    for (let i = 0; i < count; i++) {
      let angle = Math.random() * Math.PI * 2;
      let speed = (1.6 + Math.random() * 3.8) * scale;
      let gravity = 0.036;
      let drag = 0.976;
      let decay = 0.0085 + Math.random() * 0.01;
      let radius = (1.15 + Math.random() * 1.9) * Math.min(scale, 1.2);
      let twinkle = Math.random() > 0.55;
      let hasSparkle = Math.random() > 0.88;
      let maxTrail = 6;

      if (name === 'chrysanthemum') {
        speed = (2.1 + Math.random() * 2.9) * scale;
        maxTrail = 8;
        gravity = 0.032;
      } else if (name === 'peony') {
        speed = (1.2 + Math.random() * 3.4) * scale;
        decay = 0.01 + Math.random() * 0.012;
        maxTrail = 5;
      } else if (name === 'starburst') {
        const rays = 12;
        const rayAngle = (i % rays) * ((Math.PI * 2) / rays);
        angle = rayAngle + (Math.random() - 0.5) * 0.09;
        speed = (1.8 + Math.random() * 3.6) * scale;
        maxTrail = 7;
      } else if (name === 'willow') {
        speed = (1.1 + Math.random() * 3.1) * scale;
        gravity = 0.052;
        drag = 0.968;
        decay = 0.0062 + Math.random() * 0.006;
        maxTrail = 10;
        twinkle = true;
      } else if (name === 'heart') {
        const t = (i / count) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        const mag = Math.hypot(hx, hy) || 1;
        angle = Math.atan2(hy, hx);
        speed = (mag / 6.2) * (1.75 + Math.random() * 0.28) * scale;
        gravity = 0.018;
        decay = 0.01 + Math.random() * 0.007;
        maxTrail = 5;
      } else if (name === 'ring') {
        angle = (i / count) * Math.PI * 2;
        speed = (3.35 + (Math.random() - 0.5) * 0.35) * scale;
        gravity = 0.022;
        maxTrail = 6;
      } else if (name === 'multilayer') {
        const layer = i % 3 === 0 ? 1.15 : i % 3 === 1 ? 0.72 : 0.4;
        speed = (2.8 + Math.random() * 1.6) * layer * scale;
        maxTrail = layer > 0.9 ? 8 : 5;
      }

      const color = colors[Math.floor(Math.random() * colors.length)];
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        decay,
        gravity,
        drag,
        radius,
        color,
        twinkle,
        hasSparkle,
        maxTrail,
      });
    }
  }

  startLoop() {
    const tick = (now) => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(tick);
      if (document.hidden) return;

      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      // Ambient distant fireworks
      if (this.ambientIntervalMs > 0 && !this.reducedMotion && now - this.lastAmbientTime > this.ambientIntervalMs) {
        this.lastAmbientTime = now;
        if (this.activeParticles.length < this.maxParticles * 0.65) {
          this.launchTo(
            this.width * (0.12 + Math.random() * 0.76),
            this.height * (0.12 + Math.random() * 0.34),
            { scale: 0.68 + Math.random() * 0.28, playSound: false }
          );
        }
      }

      // Rockets ascending to exact touch coordinate
      for (let i = this.rockets.length - 1; i >= 0; i--) {
        const r = this.rockets[i];
        r.trail.push(r.x, r.y);
        if (r.trail.length > 16) r.trail.splice(0, 2);

        r.x += r.vx;
        r.y += r.vy;
        r.framesLeft -= 1;

        ctx.beginPath();
        for (let j = 0; j < r.trail.length; j += 2) {
          if (j === 0) ctx.moveTo(r.trail[j], r.trail[j + 1]);
          else ctx.lineTo(r.trail[j], r.trail[j + 1]);
        }
        ctx.strokeStyle = 'rgba(255, 240, 200, 0.72)';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(r.x, r.y, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = '#FFF7DF';
        ctx.fill();

        if (r.framesLeft <= 0) {
          this.explode(r.targetX, r.targetY, r.style, r.scale, r.playSound, r.wishText, r.isUserTriggered);
          this.rockets.splice(i, 1);
        }
      }

      // Active pooled particles
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = this.activeParticles.length - 1; i >= 0; i--) {
        const p = this.activeParticles[i];
        if (!p.update()) {
          this.activeParticles.splice(i, 1);
          continue;
        }

        // Occasional secondary sparkle
        if (p.hasSparkle && p.alpha < 0.65 && Math.random() < 0.08 && this.activeParticles.length < this.maxParticles - 12) {
          p.hasSparkle = false;
          this.spawnParticle({
            x: p.x,
            y: p.y,
            vx: (Math.random() - 0.5) * 1.4,
            vy: (Math.random() - 0.5) * 1.4,
            decay: 0.045,
            gravity: 0.02,
            drag: 0.94,
            radius: 1.0,
            color: '#FFF9E8',
            twinkle: true,
            maxTrail: 2,
          });
        }

        const flicker = p.twinkle ? 0.62 + Math.random() * 0.38 : 1;
        const a = Math.max(0, p.alpha * flicker);

        if (p.trail.length >= 4) {
          ctx.beginPath();
          ctx.moveTo(p.trail[0], p.trail[1]);
          ctx.lineTo(p.x, p.y);
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = a * 0.45;
          ctx.lineWidth = p.radius * 0.9;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = a;
        ctx.fill();
      }
      ctx.restore();

      // Render glowing personalized wishes emerging inside explosions
      if (this.floatingWishes.length > 0) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let i = this.floatingWishes.length - 1; i >= 0; i--) {
          const w = this.floatingWishes[i];
          w.age += 1;

          const t = w.age / w.life;
          if (t >= 1) {
            this.floatingWishes.splice(i, 1);
            continue;
          }

          // In-place reveal: gentle scale 0.85 -> 1.0, glowing hold, smooth fade-out
          let alpha = 1;
          if (t < 0.16) alpha = t / 0.16;
          else if (t > 0.64) alpha = 1 - (t - 0.64) / 0.36;

          const scale = t < 0.22 ? 0.85 + (t / 0.22) * 0.15 : 1.0;
          ctx.save();
          ctx.translate(w.x, w.y);
          ctx.scale(scale, scale);
          ctx.font = `italic 500 ${w.fontSize}px "Cormorant Garamond", Georgia, serif`;

          const totalH = (w.lines.length - 1) * w.lineHeight;
          const startY = -totalH / 2;

          ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
          ctx.shadowColor = 'rgba(232, 199, 123, 0.85)';
          ctx.shadowBlur = 18;
          ctx.fillStyle = w.color;
          w.lines.forEach((line, idx) => {
            ctx.fillText(line, 0, startY + idx * w.lineHeight);
          });

          ctx.shadowBlur = 6;
          ctx.fillStyle = '#FFFFFF';
          ctx.globalAlpha = Math.max(0, Math.min(1, alpha * 0.85));
          w.lines.forEach((line, idx) => {
            ctx.fillText(line, 0, startY + idx * w.lineHeight);
          });

          ctx.restore();
        }
        ctx.restore();
      }
    };

    this.rafId = requestAnimationFrame(tick);
  }

  dispose() {
    this.disposed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.activeParticles.length = 0;
    this.rockets.length = 0;
    this.floatingWishes.length = 0;
  }
}
