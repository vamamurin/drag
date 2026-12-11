// Sinh quái liên tục theo dân số mục tiêu. Gần tâm đấu trường: quái cấp cao, nhiều tinh anh.
// Boss Băng Vương xuất hiện định kỳ ở tâm.
import { CONFIG } from "../../shared/config.js";
import { TAU, clamp, rand, randInt, weightedPick } from "../../shared/math.js";
import { Enemy } from "../entities/enemy.js";
import { isBlocked } from "./physics.js";

export class Spawner {
  constructor(world) {
    this.world = world;
    this.timer = 0;
    this.bossTimer = CONFIG.monsters.bossFirstAt;
  }

  targetPopulation() {
    const m = CONFIG.monsters;
    const n = [...this.world.players.values()].filter((p) => !p.dead).length;
    return Math.min(m.max, m.base + n * m.perPlayer);
  }

  /** 0 ở mép, 1 ở tâm. */
  centerness(x, y) {
    return clamp(1 - Math.hypot(x, y) / this.world.arena.radius, 0, 1);
  }

  levelAt(x, y) {
    const m = CONFIG.monsters;
    return clamp(1 + Math.floor(this.centerness(x, y) * (m.maxLevel - 1) + rand(0, 1.5)), 1, m.maxLevel);
  }

  update(dt) {
    const w = this.world;
    const m = CONFIG.monsters;

    this.timer -= dt;
    if (this.timer <= 0 && w.enemies.length < this.targetPopulation()) {
      this.timer = m.spawnInterval;
      this.spawnPack();
    }

    this.bossTimer -= dt;
    if (this.bossTimer <= 0) {
      this.bossTimer = m.bossInterval;
      if (!w.enemies.some((e) => e.type === "boss") && w.players.size > 0) this.spawnBoss();
    }
  }

  spawnPack() {
    const pos = this.findSpawnPoint(CONFIG.monsters.minSpawnDistFromPlayer);
    const level = this.levelAt(pos.x, pos.y);
    const c = this.centerness(pos.x, pos.y);
    const m = CONFIG.monsters;
    const eliteChance = m.eliteChanceEdge + (m.eliteChanceCenter - m.eliteChanceEdge) * c;

    const table = [["grunt", 6], ["sniper", 2 + c * 3], ["charger", 1 + c * 4]];
    const size = randInt(...m.packSize);
    for (let i = 0; i < size; i++) {
      const a = rand(0, TAU);
      const x = pos.x + Math.cos(a) * rand(0, 90);
      const y = pos.y + Math.sin(a) * rand(0, 90);
      if (isBlocked(this.world, x, y, 30)) continue;
      const e = this.spawnEnemy(weightedPick(table), x, y, level, { silent: true });
      if (Math.random() < eliteChance) e.makeElite(level >= 7 && Math.random() < 0.35 ? 2 : 1);
    }
  }

  spawnBoss() {
    const w = this.world;
    const level = CONFIG.monsters.maxLevel;
    const e = this.spawnEnemy("boss", 0, 0, level);
    e.maxHp = e.hp = Math.round(e.maxHp * (1 + Math.max(0, w.players.size - 1) * 0.35));
    w.fx.banner(null, "BĂNG VƯƠNG XUẤT HIỆN", "Ở tâm đấu trường: hạ nó để nhận Trứng Rồng Vàng", 4);
  }

  /** Điểm trống, cách mọi người chơi ít nhất minDist. */
  findSpawnPoint(minDist, avoidEnemies = false) {
    const w = this.world;
    const R = w.arena.radius - 80;
    for (let i = 0; i < 40; i++) {
      const a = rand(0, TAU);
      const r = Math.sqrt(Math.random()) * R;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (isBlocked(w, x, y, 60)) continue;
      let ok = true;
      for (const p of w.players.values()) {
        if (!p.dead && Math.hypot(p.x - x, p.y - y) < minDist) { ok = false; break; }
      }
      if (ok && avoidEnemies) ok = !w.enemies.some((e) => Math.hypot(e.x - x, e.y - y) < 350);
      if (ok) return { x, y };
    }
    const a = rand(0, TAU);
    return { x: Math.cos(a) * R * 0.92, y: Math.sin(a) * R * 0.92 };
  }

  /** Vị trí hồi sinh người chơi: vùng ngoài (an toàn hơn), tránh người khác và quái. */
  playerSpawnPoint() {
    const w = this.world;
    const R = w.arena.radius;
    for (let i = 0; i < 60; i++) {
      const a = rand(0, TAU);
      const r = rand(R * 0.6, R - 120);
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (isBlocked(w, x, y, 60)) continue;
      if ([...w.players.values()].some((p) => !p.dead && Math.hypot(p.x - x, p.y - y) < 700)) continue;
      if (w.enemies.some((e) => Math.hypot(e.x - x, e.y - y) < 350)) continue;
      return { x, y };
    }
    return this.findSpawnPoint(500);
  }

  spawnEnemy(type, x, y, level, { silent = false, noXp = false } = {}) {
    const w = this.world;
    const e = new Enemy(w.nextId++, type, x, y, level);
    if (noXp) e.xpValue = 0.5;
    e.bodyAngle = e.angle = rand(0, TAU);
    w.enemies.push(e);
    if (!silent) w.fx.ring(x, y, "#7dd3fc", e.radius * 3, 0.5, 3);
    return e;
  }
}
