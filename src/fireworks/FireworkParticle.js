// Reusable pooled particle for high-FPS Canvas 2D fireworks simulation

export class FireworkParticle {
  constructor() {
    this.active = false;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.alpha = 0;
    this.decay = 0.012;
    this.gravity = 0.04;
    this.drag = 0.98;
    this.radius = 2;
    this.color = '#E8C77B';
    this.twinkle = false;
    this.hasSparkle = false;
    this.sparkleTimer = 0;
    this.trail = [];
    this.maxTrail = 6;
  }

  init({ x, y, vx, vy, decay, gravity, drag, radius, color, twinkle = false, hasSparkle = false, maxTrail = 6 }) {
    this.active = true;
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.alpha = 1;
    this.decay = decay;
    this.gravity = gravity;
    this.drag = drag;
    this.radius = radius;
    this.color = color;
    this.twinkle = twinkle;
    this.hasSparkle = hasSparkle;
    this.sparkleTimer = 0;
    this.maxTrail = maxTrail;
    this.trail.length = 0;
    this.trail.push(x, y);
  }

  update() {
    if (!this.active) return false;

    this.vx *= this.drag;
    this.vy *= this.drag;
    this.vy += this.gravity;
    this.x += this.vx;
    this.y += this.vy;
    this.alpha -= this.decay;

    this.trail.push(this.x, this.y);
    if (this.trail.length > this.maxTrail * 2) {
      this.trail.splice(0, 2);
    }

    if (this.alpha <= 0.01) {
      this.active = false;
      return false;
    }
    return true;
  }
}
