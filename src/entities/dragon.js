// Lớp cơ sở cho mọi con rồng: vị trí, máu, trạng thái, đuôi ngắn bám theo thân.
import { TAU, turnTowards } from "../core/math.js";

const TAIL_SEGMENTS = 6;

export class Dragon {
  constructor({ x, y, radius, maxHp, team, palette }) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.radius = radius;
    this.maxHp = maxHp;
    this.hp = maxHp;
    this.team = team;
    this.palette = palette;

    this.angle = 0;      // hướng đầu nhìn (ngắm)
    this.bodyAngle = 0;  // hướng thân (theo chuyển động)
    this.wingPhase = Math.random() * TAU;

    this.invuln = 0;
    this.hitFlash = 0;
    this.stun = 0;
    this.slow = 0;
    this.dead = false;

    this.tail = Array.from({ length: TAIL_SEGMENTS }, () => ({ x, y }));
  }

  get isPlayer() {
    return this.team === "player";
  }

  tickStatus(dt) {
    this.invuln = Math.max(0, this.invuln - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.stun = Math.max(0, this.stun - dt);
    this.slow = Math.max(0, this.slow - dt);
  }

  /** Cập nhật hình dáng: góc thân, nhịp vỗ cánh, đuôi bám theo. */
  updateBody(dt) {
    const speed = Math.hypot(this.vx, this.vy);
    if (speed > 20) {
      this.bodyAngle = turnTowards(this.bodyAngle, Math.atan2(this.vy, this.vx), 9 * dt);
    } else {
      this.bodyAngle = turnTowards(this.bodyAngle, this.angle, 3 * dt);
    }
    this.wingPhase += dt * (7 + speed / 55);

    const spacing = this.radius * 0.5;
    let prev = {
      x: this.x - Math.cos(this.bodyAngle) * this.radius * 0.7,
      y: this.y - Math.sin(this.bodyAngle) * this.radius * 0.7
    };
    for (const seg of this.tail) {
      const a = Math.atan2(seg.y - prev.y, seg.x - prev.x);
      seg.x = prev.x + Math.cos(a) * spacing;
      seg.y = prev.y + Math.sin(a) * spacing;
      prev = seg;
    }
  }

  /** Đặt lại đuôi thẳng phía sau (dùng khi spawn / dịch chuyển). */
  resetTail() {
    this.tail.forEach((seg, i) => {
      seg.x = this.x - Math.cos(this.bodyAngle) * this.radius * (0.7 + i * 0.5);
      seg.y = this.y - Math.sin(this.bodyAngle) * this.radius * (0.7 + i * 0.5);
    });
  }
}
