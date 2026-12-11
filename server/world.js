// Thế giới trận đấu trên server: giữ toàn bộ trạng thái, chạy mô phỏng, đóng gói snapshot cho từng client.
import { CONFIG, ENEMY_TYPES } from "../shared/config.js";
import { TAU, rand } from "../shared/math.js";
import { Player } from "./entities/player.js";
import { abilityCooldowns, updatePlayer } from "./systems/abilities.js";
import { updateEnemy } from "./systems/ai.js";
import {
  separatePlayers, updateContacts, updateHazards, updateMines, updateProjectiles, updateSafeZone
} from "./systems/combat.js";
import { EventManager } from "./systems/events.js";
import { Pickups } from "./systems/pickups.js";
import { integrate, resolveTerrain } from "./systems/physics.js";
import { Spawner } from "./systems/spawner.js";
import { applyUpgrade, findUpgrade, rollUpgrades } from "./systems/upgrades.js";

const VIEW_RANGE = 1900; // chỉ gửi thực thể trong tầm nhìn (tiết kiệm băng thông, giữ "sương mù" PvP)
const PROJ_KINDS = ["fire", "spike", "ice"];
const HAZARD_KINDS = ["lava", "fireTrail", "meteor"];
const r1 = (n) => Math.round(n);
const r2 = (n) => Math.round(n * 100) / 100;

export class World {
  constructor() {
    this.nextId = 1;
    this.time = 0;
    this.arena = { radius: CONFIG.arena.radius, safeRadius: CONFIG.arena.radius, safeTarget: CONFIG.arena.radius };
    this.rocks = generateRocks(CONFIG.arena.radius, CONFIG.arena.rockCount);
    this.mods = { playerSpeedMult: 1, enemySpeedMult: 1, heatCoolMult: 1, blizzard: false };

    this.players = new Map();
    this.enemies = [];
    this.projectiles = [];
    this.mines = [];
    this.hazards = [];
    this.timers = [];
    this.bounty = null;

    this.fx = new FxRecorder(this);
    this.pickups = new Pickups(this);
    this.spawner = new Spawner(this);
    this.events = new EventManager(this);
  }

  // ---------- Người chơi ----------

  addPlayer(name) {
    const p = new Player(this.nextId++, name);
    this.players.set(p.id, p);
    return p;
  }

  removePlayer(p) {
    this.players.delete(p.id);
    if (this.bounty === p) this.bounty = null;
    for (const m of this.mines) if (m.owner === p) m.dead = true;
    for (const h of this.hazards) if (h.owner === p) h.dead = true;
    for (const pr of this.projectiles) if (pr.owner === p) pr.dead = true;
    for (const e of this.enemies) if (e.huntTarget === p) e.huntTarget = null;
  }

  spawnPlayer(p) {
    p.resetProgress();
    const pos = this.spawner.playerSpawnPoint();
    p.x = pos.x;
    p.y = pos.y;
    p.vx = p.vy = 0;
    p.bodyAngle = p.angle = Math.atan2(-p.y, -p.x);
    p.dead = false;
    p.deathInfo = null;
    p.spawnShield = CONFIG.pvp.spawnInvuln;
    this.fx.ring(p.x, p.y, "#ffb84d", 120, 0.6, 5);
  }

  killPlayer(victim, killer) {
    if (victim.dead) return;
    const pvp = CONFIG.pvp;
    // Chết vì môi trường/quái ngay sau khi bị người khác đánh: vẫn tính cho người đó
    if (!killer && victim.lastHitBy && this.time - victim.lastHitAt < pvp.creditWindow &&
        !victim.lastHitBy.dead && this.players.has(victim.lastHitBy.id)) {
      killer = victim.lastHitBy;
    }

    victim.dead = true;
    this.fx.burst(victim.x, victim.y, "#ff6b6b", 60, 420, 6, 1);
    this.fx.ring(victim.x, victim.y, "#ffb84d", 200, 0.7, 6);
    this.fx.shakeNear(victim.x, victim.y, 14);

    const wasLeader = this.leader() === victim;
    let gained = 0;
    if (killer) {
      let mult = pvp.killXpShare;
      if (this.bounty === victim) mult *= 2;
      else if (wasLeader) mult *= 1 + pvp.leaderBonus;
      gained = Math.round(victim.totalXp * mult + pvp.killBaseXp);
      killer.addXp(gained);
      killer.kills++;
      killer.heal(killer.maxHp * 0.25);
      this.fx.text(killer.x, killer.y - 50, `+${gained} KN`, "#80ed99", 22);
      this.fx.feed(killer.name, victim.name, gained);
    } else {
      this.pickups.spawnXpBurst(victim.x, victim.y, victim.totalXp * pvp.deathDropShare);
      this.fx.feed(null, victim.name, 0);
    }
    if (this.bounty === victim) this.bounty = null;

    victim.deathInfo = { by: killer ? killer.name : "Rồng Băng / môi trường", level: victim.level, xp: Math.round(victim.totalXp), at: this.time };
  }

  /** Người chơi có tổng kinh nghiệm cao nhất. */
  leader() {
    let best = null;
    for (const p of this.players.values()) {
      if (!p.dead && (!best || p.totalXp > best.totalXp)) best = p;
    }
    return best && best.level >= 3 ? best : null;
  }

  handleInput(p, msg) {
    const clamp1 = (v) => (Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0);
    p.input.ax = clamp1(msg.ax);
    p.input.ay = clamp1(msg.ay);
    if (Number.isFinite(msg.aim)) p.input.aim = msg.aim;
    p.input.fire = !!msg.fire;
    if (Array.isArray(msg.act)) {
      for (const a of msg.act) if (["dash", "sweep", "mine", "roar"].includes(a)) p.pressed.add(a);
    }
  }

  pickUpgrade(p, upgradeId) {
    if (!p.choices || p.dead) return;
    const u = p.choices.find((c) => c.id === upgradeId);
    if (!u) return;
    applyUpgrade(p, findUpgrade(u.id));
    p.pendingLevelUps--;
    p.choices = null;
    this.fx.text(p.x, p.y - 50, u.name, "#ffe066", 20);
  }

  later(delay, fn) {
    this.timers.push({ t: delay, fn });
  }

  // ---------- Mô phỏng ----------

  step(dt) {
    this.time += dt;

    for (const t of this.timers) {
      t.t -= dt;
      if (t.t <= 0) t.fn();
    }
    this.timers = this.timers.filter((t) => t.t > 0);

    for (const p of this.players.values()) {
      if (p.dead) continue;
      p.tickStatus(dt);
      updatePlayer(this, p, dt);
      integrate(p, dt);
      resolveTerrain(this, p);
      p.updateFacing(dt);
      if (p.pendingLevelUps > 0 && !p.choices) p.choices = rollUpgrades(p);
    }
    separatePlayers(this);

    for (const e of this.enemies) {
      e.tickStatus(dt);
      updateEnemy(this, e, dt);
      integrate(e, dt);
      resolveTerrain(this, e);
      e.updateFacing(dt);
    }

    updateProjectiles(this, dt);
    updateMines(this, dt);
    updateHazards(this, dt);
    updateContacts(this, dt);
    updateSafeZone(this, dt);
    this.enemies = this.enemies.filter((e) => !e.dead);

    this.pickups.update(dt);
    this.spawner.update(dt);
    this.events.update(dt);
  }

  // ---------- Đóng gói gửi client ----------

  /** Phần dùng chung cho mọi client (tính một lần mỗi lần gửi). */
  buildShared() {
    const board = [...this.players.values()]
      .filter((p) => !p.dead)
      .sort((a, b) => b.totalXp - a.totalXp)
      .slice(0, 6)
      .map((p) => [p.id, p.name, p.level, p.kills]);

    // Điểm đánh dấu toàn bản đồ (hiện trên minimap của mọi người)
    const marks = [];
    for (const e of this.enemies) if (e.type === "boss") marks.push(["boss", r1(e.x), r1(e.y)]);
    for (const it of this.pickups.items) if (it.kind === "treasure") marks.push(["egg", r1(it.x), r1(it.y)]);
    if (this.bounty && !this.bounty.dead) marks.push(["bounty", r1(this.bounty.x), r1(this.bounty.y), this.bounty.id]);
    const leader = this.leader();

    return {
      t: "s",
      time: r2(this.time),
      safe: r1(this.arena.safeRadius),
      bliz: this.mods.blizzard ? 1 : 0,
      ev: this.events.status && { title: this.events.status.title, time: Math.ceil(this.events.status.time) },
      lead: leader ? leader.id : 0,
      board,
      marks,
      fx: this.fx.global
    };
  }

  snapshotFor(p, shared) {
    // Người chết vẫn xem quanh chỗ mình gục
    const cx = p.x;
    const cy = p.y;
    const near = (o, pad = 0) => Math.abs(o.x - cx) < VIEW_RANGE + pad && Math.abs(o.y - cy) < VIEW_RANGE + pad;

    const P = [];
    for (const o of this.players.values()) {
      if (o.dead || !near(o)) continue;
      const flags = (o.dashTimer > 0 ? 1 : 0) | (o.invuln > 0 || o.spawnShield > 0 ? 2 : 0) | (o.stun > 0 ? 4 : 0) | (o.overheated ? 8 : 0);
      P.push([o.id, r1(o.x), r1(o.y), r2(o.angle), r2(o.bodyAngle), r1(o.hp), r1(o.maxHp), r1(o.radius), o.level, o.palette, flags, o.name, r1(o.vx), r1(o.vy)]);
    }

    const E = [];
    for (const e of this.enemies) {
      if (!near(e, 100)) continue;
      const flags = (e.state === "windup" ? 1 : 0) | (e.state === "dash" ? 2 : 0) | (e.stun > 0 ? 4 : 0) |
        (e.isHunter ? 8 : 0) | (e.frostAura ? 16 : 0);
      E.push([e.id, ENEMY_TYPES.indexOf(e.type), r1(e.x), r1(e.y), r2(e.angle), r2(e.bodyAngle), r1(e.hp), r1(e.maxHp),
        r1(e.radius), e.level, flags, r2(e.lockedAngle), e.modifiers.join(",")]);
    }

    const B = [];
    for (const pr of this.projectiles) {
      if (!near(pr)) continue;
      B.push([r1(pr.x), r1(pr.y), r1(pr.vx), r1(pr.vy), PROJ_KINDS.indexOf(pr.kind), pr.owner ? pr.owner.id : 0, r1(pr.radius)]);
    }
    const M = this.mines.filter((m) => near(m)).map((m) => [r1(m.x), r1(m.y), m.owner.id, r2(m.age)]);
    const H = this.hazards.filter((h) => near(h, 200)).map((h) => [HAZARD_KINDS.indexOf(h.kind), r1(h.x), r1(h.y), r1(h.radius), r2(h.life), r2(h.max), r2(h.age)]);
    const I = this.pickups.items.filter((i) => near(i)).map((i) => [i.kind === "xp" ? 0 : 1, r1(i.x), r1(i.y), r1(i.radius)]);

    const cds = abilityCooldowns(p);
    const you = {
      id: p.id,
      dead: p.dead,
      x: r1(p.x), y: r1(p.y),
      hp: r1(p.hp), maxHp: r1(p.maxHp),
      heat: r1(p.heat), oh: p.overheated,
      xp: r1(p.xp), xpN: p.xpToNext, lvl: p.level, kills: p.kills,
      cd: Object.keys(p.cd).map((k) => r2(p.cd[k] / cds[k])),
      choices: p.choices && p.choices.map(({ id, name, icon, desc }) => ({ id, name, icon, desc })),
      death: p.deathInfo,
      fx: this.fx.forPlayer(p.id)
    };

    return { ...shared, P, E, B, M, H, I, you };
  }

  welcomeFor(p) {
    return { t: "welcome", id: p.id, arena: this.arena.radius, rocks: this.rocks };
  }
}

/** Ghi lại các hiệu ứng hình ảnh để gửi cho client (server không vẽ gì). */
class FxRecorder {
  constructor(world) {
    this.world = world;
    this.global = [];
    this.personal = new Map();
  }

  flush() {
    this.global = [];
    this.personal.clear();
  }

  forPlayer(id) {
    return this.personal.get(id) || [];
  }

  push(playerOrNull, ev) {
    if (!playerOrNull) {
      this.global.push(ev);
      return;
    }
    if (!this.personal.has(playerOrNull.id)) this.personal.set(playerOrNull.id, []);
    this.personal.get(playerOrNull.id).push(ev);
  }

  burst(x, y, color, count, speed, size, life) { this.push(null, ["burst", r1(x), r1(y), color, count, r1(speed), size, life]); }
  ring(x, y, color, maxR, life, width) { this.push(null, ["ring", r1(x), r1(y), color, r1(maxR), life, width]); }
  text(x, y, str, color, size) { this.push(null, ["text", r1(x), r1(y), String(str), color, size]); }
  sweep(x, y, angle, arc, radius) { this.push(null, ["sweep", r1(x), r1(y), r2(angle), arc, radius]); }
  hit(target) { this.push(null, ["hit", target.id]); }
  feed(killer, victim, xp) { this.push(null, ["feed", killer, victim, xp]); }
  shake(player, amount) { this.push(player, ["shake", amount]); }
  shakeNear(x, y, amount) {
    for (const p of this.world.players.values()) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < 900) this.shake(p, amount * (1 - d / 900));
    }
  }
  banner(player, title, sub = "", duration = 2, warn = false) { this.push(player, ["banner", title, sub, duration, warn]); }
}

function generateRocks(arenaR, count) {
  const rocks = [];
  let tries = 0;
  while (rocks.length < count && tries++ < 800) {
    const a = rand(0, TAU);
    const r = rand(300, arenaR - 160);
    const radius = rand(40, 100);
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (rocks.some((o) => Math.hypot(o.x - x, o.y - y) < o.radius + radius + 150)) continue;
    rocks.push({ x: r1(x), y: r1(y), radius: r1(radius), shape: Array.from({ length: 9 }, () => r2(rand(0.82, 1.08))) });
  }
  return rocks;
}
