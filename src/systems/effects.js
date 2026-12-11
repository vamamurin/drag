// Hiệu ứng thuần hình ảnh: hạt, vòng sóng, chữ sát thương. Không ảnh hưởng gameplay.
import { TAU, rand } from "../core/math.js";

const MAX_PARTICLES = 700;

export class Effects {
  constructor() {
    this.particles = [];
    this.rings = [];
    this.texts = [];
  }

  clear() {
    this.particles.length = 0;
    this.rings.length = 0;
    this.texts.length = 0;
  }

  burst(x, y, color, count = 10, speed = 200, size = 4, life = 0.5) {
    for (let i = 0; i < count && this.particles.length < MAX_PARTICLES; i++) {
      const a = rand(0, TAU);
      const s = rand(0.3, 1) * speed;
      const l = rand(0.6, 1) * life;
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size, life: l, max: l, color });
    }
  }

  spark(x, y, vx, vy, color, size = 3, life = 0.3) {
    if (this.particles.length >= MAX_PARTICLES) return;
    this.particles.push({ x, y, vx, vy, size, life, max: life, color });
  }

  ring(x, y, color, maxR = 80, life = 0.4, width = 3) {
    this.rings.push({ x, y, r: 0, maxR, life, max: life, color, width });
  }

  text(x, y, str, color = "#fff", size = 16) {
    this.texts.push({ x: x + rand(-8, 8), y, str, color, size, life: 0.8, max: 0.8 });
  }

  update(dt) {
    const drag = Math.pow(0.04, dt);
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= drag;
      p.vy *= drag;
      p.life -= dt;
    }
    for (const r of this.rings) {
      r.life -= dt;
      r.r = r.maxR * (1 - r.life / r.max);
    }
    for (const t of this.texts) {
      t.life -= dt;
      t.y -= 45 * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    this.rings = this.rings.filter((r) => r.life > 0);
    this.texts = this.texts.filter((t) => t.life > 0);
  }
}
