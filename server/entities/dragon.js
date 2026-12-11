// Lớp cơ sở cho mọi con rồng trên server: vị trí, máu, trạng thái. (Đuôi/cánh chỉ vẽ ở client.)
import { turnTowards } from "../../shared/math.js";

export class Dragon {
  constructor({ id, x, y, radius, maxHp, kind }) {
    this.id = id;
    this.kind = kind; // "player" | "enemy"
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.radius = radius;
    this.maxHp = maxHp;
    this.hp = maxHp;

    this.angle = 0;     // hướng đầu (ngắm)
    this.bodyAngle = 0; // hướng thân

    this.invuln = 0;
    this.stun = 0;
    this.slow = 0;
    this.dead = false;
  }

  get isPlayer() {
    return this.kind === "player";
  }

  tickStatus(dt) {
    this.invuln = Math.max(0, this.invuln - dt);
    this.stun = Math.max(0, this.stun - dt);
    this.slow = Math.max(0, this.slow - dt);
  }

  updateFacing(dt) {
    const speed = Math.hypot(this.vx, this.vy);
    const target = speed > 20 ? Math.atan2(this.vy, this.vx) : this.angle;
    this.bodyAngle = turnTowards(this.bodyAngle, target, (speed > 20 ? 9 : 3) * dt);
  }
}
