// Hành vi quái (Rồng Băng). Quái trung lập: đi lang thang quanh ổ, tấn công người chơi đến gần.
import { CONFIG } from "../../shared/config.js";
import { TAU, angleTo, dist, pick, rand, smoothing } from "../../shared/math.js";
import { makeProjectile } from "../entities/projectile.js";

export function updateEnemy(world, e, dt) {
  e.attackTimer -= dt;
  e.stateTimer -= dt;
  if (e.regen) e.hp = Math.min(e.maxHp, e.hp + e.regen * dt);

  const target = pickTarget(world, e);
  e.target = target;

  if (e.stun > 0) {
    const t = smoothing(4, dt);
    e.vx -= e.vx * t;
    e.vy -= e.vy * t;
    if (e.state === "windup" || e.state === "dash") enterState(e, "recover", 0.4);
    return;
  }

  const speed = e.speed * world.mods.enemySpeedMult * (e.slow > 0 ? 0.55 : 1);
  let want;
  let steerRate = 6;

  if (!target) {
    want = wander(e, speed * 0.45);
    steerRate = 3;
    if (e.state !== "approach") enterState(e, "approach", 0);
  } else {
    const d = dist(e.x, e.y, target.x, target.y);
    const toT = angleTo(e.x, e.y, target.x, target.y);
    e.angle = toT;
    if (e.frostAura && d < 170) target.slow = Math.max(target.slow, 0.25);

    switch (e.type) {
      case "grunt":
        want = flank(e, toT, d, speed, world.time);
        break;
      case "sniper":
        want = sniper(world, e, target, d, toT, speed);
        break;
      default: {
        const r = e.type === "boss" ? boss(world, e, d, toT, speed) : charger(e, d, toT, speed);
        want = r.want;
        steerRate = r.steerRate;
      }
    }
  }

  // Tách đàn
  for (const o of world.enemies) {
    if (o === e || o.dead) continue;
    const dx = e.x - o.x;
    const dy = e.y - o.y;
    const min = e.radius + o.radius + 8;
    const d2 = dx * dx + dy * dy;
    if (d2 > 0.01 && d2 < min * min) {
      const dd = Math.sqrt(d2);
      want.x += (dx / dd) * speed * 0.8;
      want.y += (dy / dd) * speed * 0.8;
    }
  }

  const t = smoothing(steerRate, dt);
  e.vx += (want.x - e.vx) * t;
  e.vy += (want.y - e.vy) * t;
  if (Math.hypot(e.vx, e.vy) > 20 && !target) e.angle = Math.atan2(e.vy, e.vx);
}

/** Người chơi gần nhất trong tầm; bỏ đuổi khi bị kéo quá xa ổ. Thợ Săn thì đuổi mãi. */
function pickTarget(world, e) {
  if (e.huntTarget) {
    if (!e.huntTarget.dead && world.players.has(e.huntTarget.id)) return e.huntTarget;
    e.huntTarget = null;
  }
  const m = CONFIG.monsters;
  const aggro = e.type === "boss" ? m.aggroRange * 1.4 : m.aggroRange;
  const farFromHome = dist(e.x, e.y, e.homeX, e.homeY) > m.leashRange;
  let best = null;
  let bestD = aggro;
  for (const p of world.players.values()) {
    if (p.dead || p.spawnShield > 0) continue;
    const d = dist(e.x, e.y, p.x, p.y);
    // Đang đuổi thì giữ mục tiêu xa hơn một chút
    const range = p === e.target ? bestD * 1.4 : bestD;
    if (d < range && !(farFromHome && d > aggro * 0.6)) {
      best = p;
      bestD = Math.min(d, aggro);
    }
  }
  return best;
}

function enterState(e, state, time) {
  e.state = state;
  e.stateTimer = time;
}

function wander(e, speed) {
  if (dist(e.x, e.y, e.wanderX, e.wanderY) < 40 || Math.random() < 0.003) {
    const a = rand(0, TAU);
    const r = rand(0, 260);
    e.wanderX = e.homeX + Math.cos(a) * r;
    e.wanderY = e.homeY + Math.sin(a) * r;
  }
  const a = angleTo(e.x, e.y, e.wanderX, e.wanderY);
  return { x: Math.cos(a) * speed, y: Math.sin(a) * speed };
}

/** Lính xung kích: lượn sang hai bên khi còn xa, áp sát thẳng khi đã gần. */
function flank(e, toT, d, speed, time) {
  const side = d > 160 ? e.orbitDir * 0.55 + Math.sin(time * 2.5 + e.id) * 0.25 : 0;
  return { x: Math.cos(toT + side) * speed, y: Math.sin(toT + side) * speed };
}

function sniper(world, e, target, d, toT, speed) {
  const def = e.def;
  let a = toT;
  let s = speed;
  if (d < def.range - 110) a = toT + Math.PI;
  else if (d < def.range + 60) {
    a = toT + (Math.PI / 2) * e.orbitDir;
    s *= 0.65;
    if (Math.random() < 0.005) e.orbitDir *= -1;
  }

  if (e.attackTimer <= 0 && d < def.range + 200) {
    e.attackTimer = def.fireRate * rand(0.85, 1.15);
    const lead = d / def.boltSpeed;
    const aim = angleTo(e.x, e.y, target.x + target.vx * lead, target.y + target.vy * lead);
    fireBolt(world, e, aim, def.boltSpeed, def.boltDamage * e.dmgMult);
    if (e.level >= 6) fireBolt(world, e, aim + 0.12 * e.orbitDir, def.boltSpeed, def.boltDamage * e.dmgMult);
  }
  return { x: Math.cos(a) * s, y: Math.sin(a) * s };
}

function charger(e, d, toT, speed) {
  const def = e.def;
  switch (e.state) {
    case "windup":
      e.lockedAngle = toT;
      if (e.stateTimer <= 0) enterState(e, "dash", def.dashTime);
      return { want: { x: 0, y: 0 }, steerRate: 10 };
    case "dash":
      if (e.stateTimer <= 0) enterState(e, "recover", 0.5);
      return { want: { x: Math.cos(e.lockedAngle) * def.dashSpeed, y: Math.sin(e.lockedAngle) * def.dashSpeed }, steerRate: 30 };
    case "recover":
      if (e.stateTimer <= 0) {
        enterState(e, "approach", 0);
        e.attackTimer = def.cooldown;
      }
      return { want: { x: 0, y: 0 }, steerRate: 3 };
    default:
      if (d < 380 && e.attackTimer <= 0) enterState(e, "windup", def.windup);
      return { want: { x: Math.cos(toT) * speed, y: Math.sin(toT) * speed }, steerRate: 5 };
  }
}

// ---------- Boss ----------

const BOSS_ATTACKS = ["nova", "summon", "charge", "barrage"];

function boss(world, e, d, toT, speed) {
  if (e.phase === 1 && e.hp < e.maxHp * 0.5) {
    e.phase = 2;
    e.speed *= 1.25;
    world.fx.ring(e.x, e.y, "#ff4d6d", 300, 0.7, 8);
    world.fx.banner(null, "Băng Vương nổi giận!", "", 2);
  }
  const fast = e.phase === 2 ? 0.65 : 1;

  switch (e.state) {
    case "windup":
      e.lockedAngle = toT;
      if (e.stateTimer <= 0) enterState(e, "dash", 0.7);
      return { want: { x: 0, y: 0 }, steerRate: 10 };
    case "dash":
      if (e.stateTimer <= 0) enterState(e, "recover", 0.8 * fast);
      return { want: { x: Math.cos(e.lockedAngle) * 860, y: Math.sin(e.lockedAngle) * 860 }, steerRate: 25 };
    case "barrage":
      if (e.attackTimer <= 0) {
        e.attackTimer = 0.14;
        fireBolt(world, e, toT + rand(-0.25, 0.25), 540, 13 * e.dmgMult);
      }
      if (e.stateTimer <= 0) enterState(e, "recover", 0.6);
      return { want: { x: Math.cos(toT) * speed * 0.3, y: Math.sin(toT) * speed * 0.3 }, steerRate: 4 };
    case "recover":
      if (e.stateTimer <= 0) enterState(e, "approach", rand(1.4, 2.4) * fast);
      return { want: { x: 0, y: 0 }, steerRate: 3 };
    default: {
      if (e.stateTimer <= 0) startBossAttack(world, e, fast);
      const a = d < 220 ? toT + Math.PI / 2 : toT;
      return { want: { x: Math.cos(a) * speed, y: Math.sin(a) * speed }, steerRate: 4 };
    }
  }
}

function startBossAttack(world, e, fast) {
  switch (pick(BOSS_ATTACKS)) {
    case "nova": {
      const rings = e.phase === 2 ? 2 : 1;
      for (let r = 0; r < rings; r++) {
        world.later(r * 0.35, () => {
          if (e.dead) return;
          for (let i = 0; i < 20; i++) fireBolt(world, e, (TAU * i) / 20 + r * 0.16, 380, 12 * e.dmgMult);
          world.fx.ring(e.x, e.y, "#bfe6ff", 120, 0.3, 4);
        });
      }
      enterState(e, "recover", 1.0 * fast);
      break;
    }
    case "summon":
      for (let i = 0; i < (e.phase === 2 ? 4 : 3); i++) {
        const a = rand(0, TAU);
        world.spawner.spawnEnemy("grunt", e.x + Math.cos(a) * 90, e.y + Math.sin(a) * 90, e.level, { noXp: true });
      }
      enterState(e, "recover", 0.8 * fast);
      break;
    case "charge":
      enterState(e, "windup", 0.85 * fast);
      break;
    case "barrage":
      e.attackTimer = 0;
      enterState(e, "barrage", 1.2);
      break;
  }
}

function fireBolt(world, e, angle, speed, damage) {
  world.projectiles.push(makeProjectile({
    x: e.x + Math.cos(angle) * e.radius,
    y: e.y + Math.sin(angle) * e.radius,
    angle, speed, radius: 7, damage, owner: null, life: 2.2, kind: "ice", slow: 0.8
  }));
}
