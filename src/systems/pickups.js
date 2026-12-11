// Ngọc kinh nghiệm & trứng vàng (kho báu).
import { angleTo, dist2, rand, TAU } from "../core/math.js";

export class Pickups {
  constructor(game) {
    this.game = game;
    this.items = [];
  }

  clear() {
    this.items.length = 0;
  }

  spawnXp(x, y, value) {
    const a = rand(0, TAU);
    const s = rand(60, 180);
    this.items.push({ kind: "xp", x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, value, radius: 5 + Math.min(5, value), age: 0 });
  }

  spawnTreasure(x, y) {
    this.items.push({ kind: "treasure", x, y, vx: 0, vy: 0, value: 0, radius: 16, age: 0 });
  }

  update(dt) {
    const p = this.game.player;
    const drag = Math.pow(0.05, dt);
    for (const it of this.items) {
      it.age += dt;
      it.x += it.vx * dt;
      it.y += it.vy * dt;
      it.vx *= drag;
      it.vy *= drag;

      if (p.dead || it.age < 0.25) continue;
      const d2 = dist2(p.x, p.y, it.x, it.y);
      const magnet = it.kind === "treasure" ? 40 : p.stats.pickupRadius;
      if (d2 < magnet * magnet) {
        const a = angleTo(it.x, it.y, p.x, p.y);
        it.vx = Math.cos(a) * 520;
        it.vy = Math.sin(a) * 520;
      }
      if (d2 < (p.radius + it.radius) ** 2) {
        it.dead = true;
        this.collect(it);
      }
    }
    this.items = this.items.filter((i) => !i.dead);
  }

  collect(it) {
    const g = this.game;
    if (it.kind === "xp") {
      const levels = g.player.addXp(it.value);
      g.pendingLevelUps += levels;
      if (levels) g.effects.ring(g.player.x, g.player.y, "#ffe066", 120, 0.5, 4);
    } else {
      g.effects.burst(it.x, it.y, "#ffd166", 30, 300, 5, 0.7);
      g.effects.text(it.x, it.y - 20, "KHO BÁU!", "#ffd166", 22);
      g.pendingLevelUps += 1;
      g.player.heal(g.player.maxHp * 0.3);
    }
  }
}
