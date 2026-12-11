// Quản lý đợt quái: nghỉ → sinh quái → dọn sạch → nghỉ. Boss mỗi N đợt.
import { CONFIG } from "../config.js";
import { TAU, rand, weightedPick } from "../core/math.js";
import { Enemy } from "../entities/enemy.js";
import { isBlocked } from "./physics.js";

export class WaveManager {
  constructor(game) {
    this.game = game;
    this.reset();
  }

  reset() {
    this.wave = 0;
    this.state = "break";
    this.timer = 2;
    this.queue = [];
    this.spawnTimer = 0;
  }

  get isBossWave() {
    return this.wave > 0 && this.wave % CONFIG.waves.bossEvery === 0;
  }

  update(dt) {
    const g = this.game;
    if (this.state === "break") {
      this.timer -= dt;
      if (this.timer <= 0) this.startNext();
      return;
    }

    this.spawnTimer -= dt;
    if (this.queue.length && this.spawnTimer <= 0 && g.enemies.length < CONFIG.waves.maxEnemies) {
      this.spawnTimer = CONFIG.waves.spawnInterval;
      const entry = this.queue.shift();
      const pos = this.findSpawnPoint(entry.type === "boss" ? 600 : 520);
      const e = this.spawnEnemy(entry.type, pos.x, pos.y);
      if (e && entry.elite) e.makeElite(entry.elite);
    }

    if (!this.queue.length && g.enemies.length === 0) this.finishWave();
  }

  startNext() {
    this.wave++;
    this.state = "active";
    this.queue = this.buildQueue();
    const g = this.game;
    if (this.isBossWave) g.hud.banner(`Đợt ${this.wave}: BĂNG VƯƠNG`, "Boss xuất hiện!", 3);
    else g.hud.banner(`Đợt ${this.wave}`, `${this.queue.length} Rồng Băng đang tới`, 2);
  }

  finishWave() {
    const g = this.game;
    this.state = "break";
    this.timer = CONFIG.waves.breakTime;
    g.player.heal(g.player.maxHp * CONFIG.waves.healOnClear);
    g.hud.banner(`Hoàn thành đợt ${this.wave}`, "Hồi phục một ít máu", 2);
  }

  /** Tỉ lệ tinh anh tăng theo đợt, và tăng thêm nếu người chơi vượt cấp quá xa (chống snowball). */
  eliteChance() {
    const p = this.game.player;
    const overLevel = Math.max(0, p.level - this.wave * 1.3);
    return Math.min(0.6, 0.03 * this.wave + overLevel * 0.05);
  }

  buildQueue() {
    const w = this.wave;
    const q = [];
    if (this.isBossWave) {
      q.push({ type: "boss", elite: w >= 10 ? 1 : 0 });
      for (let i = 0; i < w; i++) q.push({ type: "grunt" });
      return q;
    }

    const count = Math.min(40, 4 + Math.floor(w * 2.2));
    const table = [["grunt", 6]];
    if (w >= 2) table.push(["sniper", 3]);
    if (w >= 3) table.push(["charger", 2 + w * 0.1]);
    const chance = this.eliteChance();
    for (let i = 0; i < count; i++) {
      const elite = Math.random() < chance ? (w >= 8 && Math.random() < 0.3 ? 2 : 1) : 0;
      q.push({ type: weightedPick(table), elite });
    }
    return q;
  }

  findSpawnPoint(minDistFromPlayer) {
    const g = this.game;
    const p = g.player;
    const R = g.arena.radius - 80;
    for (let i = 0; i < 30; i++) {
      const a = rand(0, TAU);
      const r = Math.sqrt(Math.random()) * R;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (Math.hypot(x - p.x, y - p.y) < minDistFromPlayer) continue;
      if (isBlocked(g, x, y, 50)) continue;
      return { x, y };
    }
    const a = angleAway(p);
    return { x: Math.cos(a) * R * 0.9, y: Math.sin(a) * R * 0.9 };
  }

  spawnEnemy(type, x, y, { silent = false } = {}) {
    const g = this.game;
    const e = new Enemy(type, x, y, Math.max(1, this.wave));
    e.bodyAngle = e.angle = Math.atan2(g.player.y - y, g.player.x - x);
    e.resetTail();
    g.enemies.push(e);
    if (!silent) g.effects.ring(x, y, "#7dd3fc", e.radius * 3, 0.5, 3);
    return e;
  }
}

const angleAway = (p) => Math.atan2(-p.y, -p.x) + rand(-0.6, 0.6);
