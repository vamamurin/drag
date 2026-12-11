import { clamp, rand, smoothing } from "/shared/math.js";

export class Camera {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.zoom = 1;
    this.w = innerWidth;
    this.h = innerHeight;
    this.dpr = 1;
    this.shakeAmt = 0;
    this.ox = 0;
    this.oy = 0;
  }

  resize(w, h, dpr) {
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.zoom = clamp(Math.min(w, h) / 820, 0.6, 1.35);
  }

  follow(tx, ty, dt) {
    const t = smoothing(8, dt);
    this.x += (tx - this.x) * t;
    this.y += (ty - this.y) * t;
  }

  snap(x, y) {
    this.x = x;
    this.y = y;
  }

  shake(amount) {
    this.shakeAmt = Math.max(this.shakeAmt, amount);
  }

  update(dt) {
    this.shakeAmt = Math.max(0, this.shakeAmt - dt * 45);
    this.ox = rand(-1, 1) * this.shakeAmt;
    this.oy = rand(-1, 1) * this.shakeAmt;
  }

  apply(ctx) {
    const s = this.zoom * this.dpr;
    ctx.setTransform(
      s, 0, 0, s,
      this.dpr * (this.w / 2) - (this.x + this.ox) * s,
      this.dpr * (this.h / 2) - (this.y + this.oy) * s
    );
  }

  screenToWorld(sx, sy) {
    return {
      x: (sx - this.w / 2) / this.zoom + this.x,
      y: (sy - this.h / 2) / this.zoom + this.y
    };
  }
}
