// Điều khiển & kỹ năng của người chơi, đọc từ player.input / player.pressed do client gửi lên.
import { CONFIG } from "../../shared/config.js";
import { angleTo, dist2, normalizeAngle, rand, smoothing } from "../../shared/math.js";
import { makeProjectile } from "../entities/projectile.js";
import { damage, explode, targetsOf } from "./combat.js";

export function abilityCooldowns(p) {
  const c = CONFIG.player;
  return {
    fire: p.stats.fireCooldown,
    dash: p.stats.dashCooldown,
    sweep: c.sweep.cooldown,
    mine: c.mine.cooldown,
    roar: p.stats.roarCooldown
  };
}

export function updatePlayer(world, p, dt) {
  const s = p.stats;
  const inp = p.input;
  p.angle = inp.aim;
  p.spawnShield = Math.max(0, (p.spawnShield || 0) - dt);

  for (const k in p.cd) p.cd[k] = Math.max(0, p.cd[k] - dt);
  updateHeat(world, p, dt);

  if (p.dashTimer > 0) {
    p.dashTimer -= dt;
    if (s.dashTrail) {
      p.trailTimer -= dt;
      if (p.trailTimer <= 0) {
        p.trailTimer = 0.03;
        world.hazards.push({ kind: "fireTrail", owner: p, x: p.x, y: p.y, radius: 30, dps: 40, life: 2.5, max: 2.5, age: 0 });
      }
    }
  } else {
    let spd = s.speed * world.mods.playerSpeedMult;
    if (p.slow > 0) spd *= 0.6;
    if (p.stun > 0) spd *= 0.2;
    const len = Math.hypot(inp.ax, inp.ay);
    const ax = len > 1 ? inp.ax / len : inp.ax;
    const ay = len > 1 ? inp.ay / len : inp.ay;
    const t = smoothing(len > 0 ? 9 : 5, dt);
    p.vx += (ax * spd - p.vx) * t;
    p.vy += (ay * spd - p.vy) * t;
  }

  if (inp.fire) tryFire(world, p);
  if (p.pressed.has("dash")) tryDash(world, p);
  if (p.pressed.has("sweep")) trySweep(world, p);
  if (p.pressed.has("mine")) tryMine(world, p);
  if (p.pressed.has("roar")) tryRoar(world, p);
  p.pressed.clear();
}

/** Mọi hành động tấn công đều tắt khiên hồi sinh. */
const breakShield = (p) => { p.spawnShield = 0; };

function updateHeat(world, p, dt) {
  const h = CONFIG.player.heat;
  const mult = world.mods.heatCoolMult;
  p.sinceFire += dt;
  if (p.overheated) {
    p.heat -= h.overheatCoolPerSec * dt * mult;
    if (p.heat <= h.recoverAt) p.overheated = false;
  } else {
    p.heat -= h.coolPerSec * dt * mult * (p.sinceFire > 0.35 ? 1.6 : 0.5);
  }
  p.heat = Math.max(0, p.heat);
}

function tryFire(world, p) {
  const s = p.stats;
  if (p.overheated || p.cd.fire > 0 || p.stun > 0) return;
  breakShield(p);
  const f = CONFIG.player.fire;
  p.cd.fire = s.fireCooldown;
  p.sinceFire = 0;
  p.heat += s.heatPerShot;

  const mouthX = p.x + Math.cos(p.angle) * p.radius * 1.3;
  const mouthY = p.y + Math.sin(p.angle) * p.radius * 1.3;
  const n = s.fireCount;
  for (let i = 0; i < n; i++) {
    const offset = (i - (n - 1) / 2) * f.spread;
    world.projectiles.push(makeProjectile({
      x: mouthX, y: mouthY, angle: p.angle + offset + rand(-0.03, 0.03),
      speed: f.speed, radius: f.radius, damage: s.damage, owner: p,
      life: f.life, kind: "fire", pierce: s.pierce, chain: s.chain
    }));
  }
  p.vx -= Math.cos(p.angle) * 12;
  p.vy -= Math.sin(p.angle) * 12;

  if (p.heat >= CONFIG.player.heat.max) {
    p.heat = CONFIG.player.heat.max;
    p.overheated = true;
    world.fx.text(p.x, p.y - 40, "QUÁ NHIỆT!", "#ff4d4d", 20);
    if (s.overheatNova) explode(world, p.x, p.y, 200, s.damage * 3, { owner: p, knock: 500, stun: 0.5, color: "#ff4d4d" });
  }
}

function tryDash(world, p) {
  if (p.cd.dash > 0 || p.stun > 0) return;
  const c = CONFIG.player.dash;
  p.cd.dash = p.stats.dashCooldown;
  const moving = Math.hypot(p.input.ax, p.input.ay) > 0.1;
  const a = moving ? Math.atan2(p.input.ay, p.input.ax) : p.angle;
  p.vx = Math.cos(a) * c.speed;
  p.vy = Math.sin(a) * c.speed;
  p.dashTimer = c.duration;
  p.invuln = Math.max(p.invuln, c.invuln);
  world.fx.ring(p.x, p.y, "#ffb84d", 60, 0.25, 3);
}

function trySweep(world, p) {
  if (p.cd.sweep > 0 || p.stun > 0) return;
  breakShield(p);
  const c = CONFIG.player.sweep;
  p.cd.sweep = c.cooldown;

  const back = p.angle + Math.PI;
  world.fx.sweep(p.x, p.y, back, c.arc, c.radius);

  for (const t of targetsOf(world, p)) {
    if (dist2(p.x, p.y, t.x, t.y) > (c.radius + t.radius) ** 2) continue;
    if (Math.abs(normalizeAngle(angleTo(p.x, p.y, t.x, t.y) - back)) <= c.arc / 2) {
      damage(world, t, c.damage + p.stats.damage, { source: p, knock: c.knock, stun: 0.5, fromX: p.x, fromY: p.y });
    }
  }
  // Quét đuôi đánh bật mọi đạn (của quái và người khác) phía sau
  for (const pr of world.projectiles) {
    if (pr.owner !== p && dist2(p.x, p.y, pr.x, pr.y) < c.radius ** 2) {
      pr.dead = true;
      world.fx.burst(pr.x, pr.y, "#bfe6ff", 5, 120, 3, 0.2);
    }
  }
  if (p.stats.sweepSpikes) {
    for (let i = 0; i < 6; i++) {
      world.projectiles.push(makeProjectile({
        x: p.x, y: p.y, angle: back + (i - 2.5) * 0.28, speed: 640, radius: 6, damage: p.stats.damage * 0.9,
        owner: p, life: 0.55, kind: "spike", pierce: 1
      }));
    }
  }
}

function tryMine(world, p) {
  if (p.cd.mine > 0) return;
  breakShield(p);
  p.cd.mine = CONFIG.player.mine.cooldown;
  world.mines.push({
    owner: p,
    x: p.x - Math.cos(p.bodyAngle) * p.radius * 1.5,
    y: p.y - Math.sin(p.bodyAngle) * p.radius * 1.5,
    radius: 11,
    age: 0
  });
}

function tryRoar(world, p) {
  if (p.cd.roar > 0) return;
  breakShield(p);
  const c = CONFIG.player.roar;
  const R = p.stats.roarRadius;
  p.cd.roar = p.stats.roarCooldown;

  world.fx.ring(p.x, p.y, "#00f5d4", R, 0.5, 6);
  world.fx.ring(p.x, p.y, "#ffffff", R * 0.75, 0.4, 3);
  world.fx.shakeNear(p.x, p.y, 8);

  for (const pr of world.projectiles) {
    if (pr.owner !== p && dist2(p.x, p.y, pr.x, pr.y) < R * R) pr.dead = true;
  }
  for (const t of targetsOf(world, p)) {
    if (dist2(p.x, p.y, t.x, t.y) > R * R) continue;
    damage(world, t, c.damage, { source: p, knock: c.push, stun: c.stun, fromX: p.x, fromY: p.y });
  }
}
