// Ngọc kinh nghiệm & Trứng Rồng Vàng. Người chơi gần nhất sẽ hút được.
import { angleTo, dist2, rand, TAU } from "../../shared/math.js";

export class Pickups {
  constructor(world) {
    this.world = world;
    this.items = [];
  }

  spawnXp(x, y, value) {
    const a = rand(0, TAU);
    const s = rand(60, 200);
    this.items.push({ kind: "xp", x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, value, radius: 5 + Math.min(7, value / 2), age: 0 });
  }

  /** Rải tổng `total` kinh nghiệm thành nhiều ngọc (tối đa 20 viên). */
  spawnXpBurst(x, y, total) {
    if (total <= 0) return;
    const n = Math.max(1, Math.min(20, Math.ceil(total / 4)));
    for (let i = 0; i < n; i++) this.spawnXp(x, y, total / n);
  }

  spawnTreasure(x, y) {
    this.items.push({ kind: "treasure", x, y, vx: 0, vy: 0, value: 0, radius: 16, age: 0 });
  }

  update(dt) {
    const w = this.world;
    const drag = Math.pow(0.05, dt);
    const players = [...w.players.values()].filter((p) => !p.dead);
    for (const it of this.items) {
      it.age += dt;
      it.x += it.vx * dt;
      it.y += it.vy * dt;
      it.vx *= drag;
      it.vy *= drag;
      if (it.age < 0.3) continue;

      let best = null;
      let bestD = Infinity;
      for (const p of players) {
        const d = dist2(p.x, p.y, it.x, it.y);
        const mag = it.kind === "treasure" ? 40 : p.stats.pickupRadius;
        if (d < mag * mag && d < bestD) { best = p; bestD = d; }
      }
      if (!best) continue;
      const a = angleTo(it.x, it.y, best.x, best.y);
      it.vx = Math.cos(a) * 560;
      it.vy = Math.sin(a) * 560;
      if (bestD < (best.radius + it.radius) ** 2) {
        it.dead = true;
        this.collect(best, it);
      }
    }
    // Giới hạn số ngọc tồn tại (ngọc cũ nhất biến mất)
    this.items = this.items.filter((i) => !i.dead && !(i.kind === "xp" && i.age > 60));
  }

  collect(p, it) {
    const w = this.world;
    if (it.kind === "xp") {
      if (p.addXp(it.value)) w.fx.ring(p.x, p.y, "#ffe066", 120, 0.5, 4);
    } else {
      w.fx.burst(it.x, it.y, "#ffd166", 30, 300, 5, 0.7);
      w.fx.text(it.x, it.y - 20, "TRỨNG VÀNG!", "#ffd166", 22);
      p.addXp(p.xpToNext - p.xp); // lên ngay một cấp
      p.heal(p.maxHp * 0.4);
      w.fx.banner(null, `${p.name} đoạt Trứng Rồng Vàng`, "", 2.5);
    }
  }
}
