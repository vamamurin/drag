// Trung tâm điều phối: giữ trạng thái thế giới và gọi các hệ thống theo thứ tự mỗi frame.
import { CONFIG } from "./config.js";
import { Camera } from "./core/camera.js";
import { Input } from "./core/input.js";
import { TAU, rand } from "./core/math.js";
import { Player } from "./entities/player.js";
import { Renderer } from "./render/renderer.js";
import { updatePlayer } from "./systems/abilities.js";
import { updateEnemy } from "./systems/ai.js";
import { updateContacts, updateHazards, updateMines, updateProjectiles, updateSafeZone } from "./systems/combat.js";
import { Effects } from "./systems/effects.js";
import { EventManager } from "./systems/events.js";
import { Pickups } from "./systems/pickups.js";
import { integrate, resolveTerrain } from "./systems/physics.js";
import { applyUpgrade, rollUpgrades } from "./systems/upgrades.js";
import { WaveManager } from "./systems/waves.js";
import { Hud } from "./ui/hud.js";
import { Menus } from "./ui/menus.js";

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.input = new Input(canvas);
    this.camera = new Camera();
    this.renderer = new Renderer(canvas);
    this.effects = new Effects();
    this.hud = new Hud();
    this.menus = new Menus();
    this.pickups = new Pickups(this);
    this.waves = new WaveManager(this);
    this.events = new EventManager(this);

    this.state = "menu"; // menu | playing | levelup | paused | gameover
    this.reset();
    this.menus.showStart(() => this.begin());
  }

  reset() {
    this.time = 0;
    this.stats = { kills: 0, time: 0 };
    this.mods = { playerSpeedMult: 1, enemySpeedMult: 1, heatCoolMult: 1, blizzard: false };
    this.arena = { radius: CONFIG.arena.radius, safeRadius: CONFIG.arena.radius, safeTarget: CONFIG.arena.radius };

    this.player = new Player(0, 0);
    this.enemies = [];
    this.projectiles = [];
    this.mines = [];
    this.hazards = [];
    this.sweeps = [];
    this.timers = [];
    this.pendingLevelUps = 0;

    this.rocks = generateRocks(CONFIG.arena.radius, CONFIG.arena.rockCount);
    this.effects.clear();
    this.pickups.clear();
    this.waves.reset();
    this.events.cancel();
    this.hud.reset();
    this.camera.snap(0, 0);
  }

  begin() {
    this.menus.hideAll();
    this.reset();
    this.state = "playing";
  }

  /** Hẹn giờ chạy hàm sau `delay` giây (theo thời gian game, dừng khi pause). */
  later(delay, fn) {
    this.timers.push({ t: delay, fn });
  }

  onPlayerDeath() {
    const p = this.player;
    if (p.dead) return;
    p.dead = true;
    this.effects.burst(p.x, p.y, "#ff6b6b", 60, 420, 6, 1);
    this.effects.ring(p.x, p.y, "#ffb84d", 200, 0.7, 6);
    this.camera.shake(20);
    this.later(1.2, () => {
      this.state = "gameover";
      this.menus.showGameOver(this, () => this.begin());
    });
  }

  resize(w, h, dpr) {
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.camera.resize(w, h, dpr);
  }

  frame(dt) {
    this.handleGlobalKeys();
    if (this.state === "playing") this.update(dt);
    this.renderer.draw(this);
    this.input.endFrame();
  }

  handleGlobalKeys() {
    const inp = this.input;
    if (this.state === "menu" && inp.wasPressed("Enter")) this.begin();
    else if (this.state === "gameover" && inp.wasPressed("Enter")) this.begin();
    else if (inp.wasPressed("Escape", "KeyP") && (this.state === "playing" || this.state === "paused")) {
      this.state = this.state === "playing" ? "paused" : "playing";
      this.menus.setPaused(this.state === "paused");
    } else if (this.state === "levelup") {
      ["Digit1", "Digit2", "Digit3"].forEach((k, i) => inp.wasPressed(k) && this.menus.pick(i));
    }
  }

  update(dt) {
    this.time += dt;
    const p = this.player;
    if (!p.dead) this.stats.time += dt;

    // Hẹn giờ
    for (const t of this.timers) {
      t.t -= dt;
      if (t.t <= 0) t.fn();
    }
    this.timers = this.timers.filter((t) => t.t > 0);

    // Người chơi
    if (!p.dead) {
      p.tickStatus(dt);
      updatePlayer(this, dt);
      integrate(p, dt);
      resolveTerrain(this, p);
      p.updateBody(dt);
    }

    // Kẻ địch
    for (const e of this.enemies) {
      e.tickStatus(dt);
      if (!p.dead) updateEnemy(this, e, dt);
      integrate(e, dt);
      resolveTerrain(this, e);
      e.updateBody(dt);
    }

    updateProjectiles(this, dt);
    updateMines(this, dt);
    updateHazards(this, dt);
    updateContacts(this, dt);
    updateSafeZone(this, dt);
    this.enemies = this.enemies.filter((e) => !e.dead);

    this.pickups.update(dt);
    if (!p.dead) {
      this.waves.update(dt);
      this.events.update(dt);
    }

    for (const s of this.sweeps) s.life -= dt;
    this.sweeps = this.sweeps.filter((s) => s.life > 0);

    this.effects.update(dt);
    this.camera.update(dt);
    this.camera.follow(p.x, p.y, dt);
    this.hud.update(this, dt);

    if (this.pendingLevelUps > 0 && !p.dead) this.openLevelUp();
  }

  openLevelUp() {
    const choices = rollUpgrades(this.player);
    if (!choices.length) {
      this.pendingLevelUps = 0;
      return;
    }
    this.pendingLevelUps--;
    this.state = "levelup";
    this.input.mouse.left = false;
    this.menus.showUpgrades(choices, this.player.level, (u) => {
      applyUpgrade(this.player, u);
      this.effects.text(this.player.x, this.player.y - 50, u.name, "#ffe066", 20);
      this.state = "playing";
    });
  }
}

function generateRocks(arenaR, count) {
  const rocks = [];
  let tries = 0;
  while (rocks.length < count && tries++ < 500) {
    const a = rand(0, TAU);
    const r = rand(300, arenaR - 160);
    const radius = rand(40, 95);
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (rocks.some((o) => Math.hypot(o.x - x, o.y - y) < o.radius + radius + 140)) continue;
    const shape = Array.from({ length: 9 }, () => rand(0.82, 1.08));
    rocks.push({ x, y, radius, shape });
  }
  return rocks;
}
