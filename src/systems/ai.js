// Hành vi Rồng Băng theo loại: lính xung kích, xạ thủ, đột kích, và boss Băng Vương.
import { TAU, angleTo, dist, pick, rand, smoothing } from "../core/math.js";
import { makeProjectile } from "../entities/projectile.js";

export function updateEnemy(game, e, dt) {
  const p = game.player;
  e.attackTimer -= dt;
  e.stateTimer -= dt;

  if (e.regen) e.hp = Math.min(e.maxHp, e.hp + e.regen * dt);

  const d = dist(e.x, e.y, p.x, p.y);
  const toP = angleTo(e.x, e.y, p.x, p.y);
  e.angle = toP;

  if (e.frostAura && d < 170 && !p.dead) p.slow = Math.max(p.slow, 0.25);

  if (e.stun > 0) {
    const t = smoothing(4, dt);
    e.vx -= e.vx * t;
    e.vy -= e.vy * t;
    if (e.state === "windup" || e.state === "dash") enterState(e, "recover", 0.4);
    return;
  }

  const speed = e.speed * game.mods.enemySpeedMult * (e.slow > 0 ? 0.55 : 1);
  let want = { x: 0, y: 0 };
  let steerRate = 6;

  switch (e.type) {
    case "grunt":
      want = chase(e, toP, speed, game.time);
      break;
    case "sniper":
      want = sniper(game, e, d, toP, speed);
      break;
    case "charger":
    case "boss": {
      const r = e.type === "boss" ? boss(game, e, d, toP, speed) : charger(game, e, d, toP, speed);
      want = r.want;
      steerRate = r.steerRate;
      break;
    }
  }

  // Tách đàn để không chồng lên nhau
  for (const o of game.enemies) {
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
}

function enterState(e, state, time) {
  e.state = state;
  e.stateTimer = time;
}

function chase(e, toP, speed, time) {
  const wobble = Math.sin(time * 3 + e.orbitDir * 2) * 0.35;
  return { x: Math.cos(toP + wobble) * speed, y: Math.sin(toP + wobble) * speed };
}

function sniper(game, e, d, toP, speed) {
  const def = e.def;
  let a = toP;
  let s = speed;
  if (d > def.range + 60) {
    // tiến lại
  } else if (d < def.range - 90) {
    a = toP + Math.PI; // lùi ra
  } else {
    a = toP + (Math.PI / 2) * e.orbitDir; // đi vòng
    s *= 0.6;
    if (Math.random() < 0.004) e.orbitDir *= -1;
  }

  if (e.attackTimer <= 0 && d < def.range + 180) {
    e.attackTimer = def.fireRate * rand(0.85, 1.15);
    const p = game.player;
    // Ngắm đón đầu một phần
    const lead = (d / def.boltSpeed) * 0.6;
    const aim = angleTo(e.x, e.y, p.x + p.vx * lead, p.y + p.vy * lead);
    fireBolt(game, e, aim, def.boltSpeed, def.boltDamage * e.dmgMult);
  }
  return { x: Math.cos(a) * s, y: Math.sin(a) * s };
}

function charger(game, e, d, toP, speed) {
  const def = e.def;
  switch (e.state) {
    case "windup":
      // Đứng gồng, hướng khoá dần (người chơi thấy vạch cảnh báo)
      e.lockedAngle = toP;
      if (e.stateTimer <= 0) enterState(e, "dash", def.dashTime);
      return { want: { x: 0, y: 0 }, steerRate: 10 };
    case "dash":
      if (e.stateTimer <= 0) enterState(e, "recover", 0.6);
      return {
        want: { x: Math.cos(e.lockedAngle) * def.dashSpeed, y: Math.sin(e.lockedAngle) * def.dashSpeed },
        steerRate: 30
      };
    case "recover":
      if (e.stateTimer <= 0) {
        enterState(e, "approach", 0);
        e.attackTimer = def.cooldown;
      }
      return { want: { x: 0, y: 0 }, steerRate: 3 };
    default:
      if (d < 360 && e.attackTimer <= 0) enterState(e, "windup", def.windup);
      return { want: { x: Math.cos(toP) * speed, y: Math.sin(toP) * speed }, steerRate: 5 };
  }
}

// ---------- Boss ----------

const BOSS_ATTACKS = ["nova", "summon", "charge", "barrage"];

function boss(game, e, d, toP, speed) {
  if (e.phase === 1 && e.hp < e.maxHp * 0.5) {
    e.phase = 2;
    e.speed *= 1.25;
    game.effects.ring(e.x, e.y, "#ff4d6d", 300, 0.7, 8);
    game.hud.banner("Băng Vương nổi giận!", "Tấn công dồn dập hơn", 2);
  }
  const fast = e.phase === 2 ? 0.65 : 1;

  switch (e.state) {
    case "windup":
      e.lockedAngle = toP;
      if (e.stateTimer <= 0) enterState(e, "dash", 0.7);
      return { want: { x: 0, y: 0 }, steerRate: 10 };
    case "dash":
      if (e.stateTimer <= 0) enterState(e, "recover", 0.8 * fast);
      return { want: { x: Math.cos(e.lockedAngle) * 820, y: Math.sin(e.lockedAngle) * 820 }, steerRate: 25 };
    case "barrage":
      if (e.attackTimer <= 0) {
        e.attackTimer = 0.16;
        fireBolt(game, e, toP + rand(-0.25, 0.25), 520, 12 * e.dmgMult);
      }
      if (e.stateTimer <= 0) enterState(e, "recover", 0.6);
      return { want: { x: Math.cos(toP) * speed * 0.3, y: Math.sin(toP) * speed * 0.3 }, steerRate: 4 };
    case "recover":
      if (e.stateTimer <= 0) enterState(e, "approach", rand(1.6, 2.6) * fast);
      return { want: { x: 0, y: 0 }, steerRate: 3 };
    default: {
      if (e.stateTimer <= 0) startBossAttack(game, e, fast);
      const a = d < 220 ? toP + Math.PI / 2 : toP;
      return { want: { x: Math.cos(a) * speed, y: Math.sin(a) * speed }, steerRate: 4 };
    }
  }
}

function startBossAttack(game, e, fast) {
  const atk = pick(BOSS_ATTACKS);
  switch (atk) {
    case "nova": {
      const rings = e.phase === 2 ? 2 : 1;
      for (let r = 0; r < rings; r++) {
        game.later(r * 0.35, () => {
          if (e.dead) return;
          const n = 18;
          for (let i = 0; i < n; i++) fireBolt(game, e, (TAU * i) / n + r * 0.17, 360, 11 * e.dmgMult);
          game.effects.ring(e.x, e.y, "#bfe6ff", 120, 0.3, 4);
        });
      }
      enterState(e, "recover", 1.0 * fast);
      break;
    }
    case "summon":
      if (game.enemies.length < 30) {
        for (let i = 0; i < (e.phase === 2 ? 4 : 3); i++) {
          const a = rand(0, TAU);
          game.waves.spawnEnemy("grunt", e.x + Math.cos(a) * 90, e.y + Math.sin(a) * 90);
        }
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

function fireBolt(game, e, angle, speed, damage) {
  game.projectiles.push(makeProjectile({
    x: e.x + Math.cos(angle) * e.radius,
    y: e.y + Math.sin(angle) * e.radius,
    angle, speed, radius: 7, damage, team: "enemy", life: 2.2, kind: "ice", slow: 0.8
  }));
}
