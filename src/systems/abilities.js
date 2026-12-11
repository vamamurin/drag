// Điều khiển & kỹ năng của người chơi.
import { CONFIG } from "../config.js";
import { angleTo, dist2, normalizeAngle, rand, smoothing } from "../core/math.js";
import { makeProjectile } from "../entities/projectile.js";
import { damage, explode } from "./combat.js";

export const ABILITIES = [
  { id: "fire", key: "Chuột trái", name: "Phun lửa" },
  { id: "dash", key: "Space", name: "Lướt" },
  { id: "sweep", key: "Chuột phải", name: "Quét đuôi" },
  { id: "mine", key: "Q", name: "Trứng nổ" },
  { id: "roar", key: "E", name: "Gầm" }
];

export function abilityCooldown(player, id) {
  const s = player.stats;
  const c = CONFIG.player;
  switch (id) {
    case "fire": return s.fireCooldown;
    case "dash": return s.dashCooldown;
    case "sweep": return c.sweep.cooldown;
    case "mine": return c.mine.cooldown;
    case "roar": return s.roarCooldown;
  }
  return 1;
}

export function updatePlayer(game, dt) {
  const p = game.player;
  const input = game.input;
  const s = p.stats;
  if (p.dead) return;

  // Ngắm theo chuột
  const m = game.camera.screenToWorld(input.mouse.x, input.mouse.y);
  p.angle = angleTo(p.x, p.y, m.x, m.y);

  for (const k in p.cd) p.cd[k] = Math.max(0, p.cd[k] - dt);
  updateHeat(game, p, dt);

  // Di chuyển: có quán tính nhẹ
  if (p.dashTimer > 0) {
    p.dashTimer -= dt;
    if (s.dashTrail) {
      p.trailTimer -= dt;
      if (p.trailTimer <= 0) {
        p.trailTimer = 0.03;
        game.hazards.push({ kind: "fireTrail", x: p.x, y: p.y, radius: 30, dps: 40, life: 2.5 });
      }
    }
    game.effects.spark(p.x, p.y, rand(-40, 40), rand(-40, 40), "#ffb84d", 5, 0.3);
  } else {
    const ax = input.axis();
    let spd = s.speed * game.mods.playerSpeedMult;
    if (p.slow > 0) spd *= 0.6;
    if (p.stun > 0) spd *= 0.2;
    const t = smoothing(ax.active ? 9 : 5, dt);
    p.vx += (ax.x * spd - p.vx) * t;
    p.vy += (ax.y * spd - p.vy) * t;
  }

  // Hành động
  if (input.mouse.left) tryFire(game);
  if (input.wasPressed("Space", "ShiftLeft")) tryDash(game);
  if (input.wasPressed("MouseRight", "KeyR")) trySweep(game);
  if (input.wasPressed("KeyQ")) tryMine(game);
  if (input.wasPressed("KeyE")) tryRoar(game);
}

function updateHeat(game, p, dt) {
  const h = CONFIG.player.heat;
  const mult = game.mods.heatCoolMult;
  p.sinceFire += dt;
  if (p.overheated) {
    p.heat -= h.overheatCoolPerSec * dt * mult;
    if (Math.random() < 0.3) game.effects.spark(p.x, p.y - p.radius, rand(-20, 20), -80, "#999", 4, 0.6);
    if (p.heat <= h.recoverAt) p.overheated = false;
  } else {
    // Nghỉ bắn một chút thì nguội nhanh hơn
    const rest = p.sinceFire > 0.35 ? 1.6 : 0.5;
    p.heat -= h.coolPerSec * dt * mult * rest;
  }
  p.heat = Math.max(0, p.heat);
}

function tryFire(game) {
  const p = game.player;
  const s = p.stats;
  if (p.overheated || p.cd.fire > 0 || p.stun > 0) return;
  const f = CONFIG.player.fire;
  p.cd.fire = s.fireCooldown;
  p.sinceFire = 0;
  p.heat += s.heatPerShot;

  const mouthX = p.x + Math.cos(p.angle) * p.radius * 1.3;
  const mouthY = p.y + Math.sin(p.angle) * p.radius * 1.3;
  const n = s.fireCount;
  for (let i = 0; i < n; i++) {
    const offset = (i - (n - 1) / 2) * f.spread;
    game.projectiles.push(makeProjectile({
      x: mouthX, y: mouthY, angle: p.angle + offset + rand(-0.03, 0.03),
      speed: f.speed, radius: f.radius, damage: s.damage, team: "player",
      life: f.life, kind: "fire", pierce: s.pierce, chain: s.chain
    }));
  }
  p.vx -= Math.cos(p.angle) * 12;
  p.vy -= Math.sin(p.angle) * 12;

  if (p.heat >= CONFIG.player.heat.max) {
    p.heat = CONFIG.player.heat.max;
    p.overheated = true;
    game.effects.text(p.x, p.y - 40, "QUÁ NHIỆT!", "#ff4d4d", 20);
    game.camera.shake(4);
    if (s.overheatNova) explode(game, p.x, p.y, 200, s.damage * 3, { knock: 500, stun: 0.5, color: "#ff4d4d" });
  }
}

function tryDash(game) {
  const p = game.player;
  if (p.cd.dash > 0 || p.stun > 0) return;
  const c = CONFIG.player.dash;
  p.cd.dash = p.stats.dashCooldown;
  const ax = game.input.axis();
  const a = ax.active ? Math.atan2(ax.y, ax.x) : p.angle;
  p.vx = Math.cos(a) * c.speed;
  p.vy = Math.sin(a) * c.speed;
  p.dashTimer = c.duration;
  p.invuln = Math.max(p.invuln, c.invuln);
  game.effects.ring(p.x, p.y, "#ffb84d", 60, 0.25, 3);
}

function trySweep(game) {
  const p = game.player;
  if (p.cd.sweep > 0 || p.stun > 0) return;
  const c = CONFIG.player.sweep;
  p.cd.sweep = c.cooldown;

  // Quét vòng cung phía sau lưng (hướng ngược với đầu)
  const back = p.angle + Math.PI;
  game.sweeps.push({ x: p.x, y: p.y, angle: back, arc: c.arc, radius: c.radius, life: 0.22, max: 0.22 });

  for (const e of game.enemies) {
    if (e.dead) continue;
    if (dist2(p.x, p.y, e.x, e.y) > (c.radius + e.radius) ** 2) continue;
    const diff = Math.abs(normalizeAngle(angleTo(p.x, p.y, e.x, e.y) - back));
    if (diff <= c.arc / 2) {
      damage(game, e, c.damage + p.stats.damage, { knock: c.knock, stun: 0.5, fromX: p.x, fromY: p.y });
    }
  }
  // Quét đuôi cũng đánh bật đạn băng
  for (const pr of game.projectiles) {
    if (pr.team === "enemy" && dist2(p.x, p.y, pr.x, pr.y) < c.radius ** 2) {
      pr.dead = true;
      game.effects.burst(pr.x, pr.y, "#bfe6ff", 5, 120, 3, 0.2);
    }
  }

  if (p.stats.sweepSpikes) {
    for (let i = 0; i < 6; i++) {
      const a = back + (i - 2.5) * 0.28;
      game.projectiles.push(makeProjectile({
        x: p.x, y: p.y, angle: a, speed: 640, radius: 6, damage: p.stats.damage * 0.9,
        team: "player", life: 0.55, kind: "spike", pierce: 1
      }));
    }
  }
  game.camera.shake(3);
}

function tryMine(game) {
  const p = game.player;
  if (p.cd.mine > 0) return;
  p.cd.mine = CONFIG.player.mine.cooldown;
  const bx = p.x - Math.cos(p.bodyAngle) * p.radius * 1.5;
  const by = p.y - Math.sin(p.bodyAngle) * p.radius * 1.5;
  game.mines.push({ x: bx, y: by, radius: 11, age: 0 });
}

function tryRoar(game) {
  const p = game.player;
  if (p.cd.roar > 0) return;
  const c = CONFIG.player.roar;
  const R = p.stats.roarRadius;
  p.cd.roar = p.stats.roarCooldown;

  game.effects.ring(p.x, p.y, "#00f5d4", R, 0.5, 6);
  game.effects.ring(p.x, p.y, "#ffffff", R * 0.75, 0.4, 3);
  game.camera.shake(8);

  for (const pr of game.projectiles) {
    if (pr.team === "enemy" && dist2(p.x, p.y, pr.x, pr.y) < R * R) pr.dead = true;
  }
  for (const e of game.enemies) {
    if (e.dead || dist2(p.x, p.y, e.x, e.y) > R * R) continue;
    damage(game, e, c.damage, { knock: c.push, stun: c.stun, fromX: p.x, fromY: p.y });
  }
}

