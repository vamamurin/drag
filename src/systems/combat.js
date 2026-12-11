// Sát thương, cái chết, đạn, mìn, vùng nguy hiểm, va chạm thân.
import { CONFIG } from "../config.js";
import { TAU, angleTo, circlesOverlap, dist2, rand } from "../core/math.js";

// ---------- Sát thương ----------

/**
 * @param opts.dot   sát thương theo thời gian: bỏ qua bất tử ngắn, không hiện số
 * @param opts.knock lực đẩy lùi, hướng từ (opts.fromX, opts.fromY)
 */
export function damage(game, target, amount, opts = {}) {
  if (target.dead || amount <= 0) return;

  if (target.isPlayer) {
    if (!opts.dot) {
      if (target.invuln > 0) return;
      target.invuln = CONFIG.player.invulnOnHit;
      game.camera.shake(7);
    }
    amount *= 1 - target.stats.armor;
  }

  target.hp -= amount;
  if (!opts.dot) {
    target.hitFlash = 0.08;
    game.effects.text(target.x, target.y - target.radius - 6, Math.round(amount),
      target.isPlayer ? "#ff6b6b" : opts.color || "#ffe066", target.isPlayer ? 18 : 15);
  }

  if (opts.knock && opts.fromX !== undefined) {
    const a = angleTo(opts.fromX, opts.fromY, target.x, target.y);
    const k = target.type === "boss" ? opts.knock * 0.25 : opts.knock;
    target.vx += Math.cos(a) * k;
    target.vy += Math.sin(a) * k;
  }
  if (opts.stun && target.type !== "boss") target.stun = Math.max(target.stun, opts.stun);
  if (opts.slow) target.slow = Math.max(target.slow, opts.slow);

  if (target.hp <= 0) {
    target.hp = 0;
    if (target.isPlayer) game.onPlayerDeath();
    else killEnemy(game, target);
  }
}

/** Vụ nổ vùng. team = phe gây ra ("player" | "enemy" | null = trúng tất cả). */
export function explode(game, x, y, radius, dmg, { team = "player", knock = 300, stun = 0, color = "#ff944d" } = {}) {
  game.effects.ring(x, y, color, radius, 0.35, 5);
  game.effects.burst(x, y, color, 18, radius * 3, 5, 0.45);
  game.camera.shake(5);

  const targets = [];
  if (team !== "enemy") targets.push(...game.enemies);
  if (team !== "player") targets.push(game.player);
  for (const t of targets) {
    if (t.dead) continue;
    if (dist2(x, y, t.x, t.y) <= (radius + t.radius) ** 2) {
      damage(game, t, dmg, { knock, stun, fromX: x, fromY: y });
    }
  }
}

function killEnemy(game, e) {
  e.dead = true;
  game.stats.kills++;
  const p = game.player;

  const big = e.type === "boss";
  game.effects.burst(e.x, e.y, e.palette.wing, big ? 70 : 22, big ? 500 : 260, big ? 7 : 5, big ? 1 : 0.6);
  game.effects.ring(e.x, e.y, e.palette.head, e.radius * 3, 0.45, 4);
  if (big) game.camera.shake(18);

  // Rơi kinh nghiệm
  const orbCount = Math.min(12, Math.ceil(e.xpValue / 3));
  const per = e.xpValue / orbCount;
  for (let i = 0; i < orbCount; i++) game.pickups.spawnXp(e.x, e.y, per);

  if (big) game.pickups.spawnTreasure(e.x, e.y);

  if (p.stats.lifesteal > 0) p.heal(p.stats.lifesteal);

  // Phân thân: tách thành 2 con nhỏ (không tách tiếp)
  if (e.splitter && !e.isSplit) {
    for (let i = 0; i < 2; i++) {
      const child = game.waves.spawnEnemy("grunt", e.x + rand(-20, 20), e.y + rand(-20, 20), { silent: true });
      if (child) {
        child.isSplit = true;
        child.maxHp = child.hp = Math.round(child.maxHp * 0.5);
        child.radius *= 0.8;
      }
    }
  }
}

// ---------- Đạn ----------

export function updateProjectiles(game, dt) {
  for (const pr of game.projectiles) {
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;

    if (pr.kind === "fire" && Math.random() < 0.5) {
      game.effects.spark(pr.x, pr.y, rand(-30, 30), rand(-30, 30), "#ffb84d", 3, 0.25);
    }

    if (pr.life <= 0 || Math.hypot(pr.x, pr.y) > game.arena.radius) {
      pr.dead = true;
      continue;
    }

    // Đá chặn đạn
    if (game.rocks.some((r) => dist2(pr.x, pr.y, r.x, r.y) < (r.radius + pr.radius) ** 2)) {
      pr.dead = true;
      game.effects.burst(pr.x, pr.y, pr.team === "player" ? "#ffb84d" : "#bfe6ff", 6, 150, 3, 0.25);
      continue;
    }

    if (pr.team === "player") {
      for (const e of game.enemies) {
        if (e.dead || pr.hit.has(e) || !circlesOverlap(pr, e)) continue;
        pr.hit.add(e);
        damage(game, e, pr.damage, { knock: 60, fromX: pr.x - pr.vx, fromY: pr.y - pr.vy });
        game.effects.burst(pr.x, pr.y, "#ff944d", 6, 160, 3, 0.3);
        onProjectileHit(game, pr);
        if (pr.dead) break;
      }
    } else {
      const p = game.player;
      if (!p.dead && circlesOverlap(pr, p)) {
        if (p.invuln <= 0) {
          damage(game, p, pr.damage);
          if (pr.slow) p.slow = Math.max(p.slow, pr.slow);
        }
        pr.dead = true;
        game.effects.burst(pr.x, pr.y, "#bfe6ff", 8, 160, 3, 0.3);
      }
    }
  }
  game.projectiles = game.projectiles.filter((p) => !p.dead);
}

function onProjectileHit(game, pr) {
  if (pr.pierce > 0) {
    pr.pierce--;
    return;
  }
  if (pr.chain > 0) {
    let best = null;
    let bestD = 300 * 300;
    for (const e of game.enemies) {
      if (e.dead || pr.hit.has(e)) continue;
      const d = dist2(pr.x, pr.y, e.x, e.y);
      if (d < bestD) { bestD = d; best = e; }
    }
    if (best) {
      pr.chain--;
      const a = angleTo(pr.x, pr.y, best.x, best.y);
      pr.vx = Math.cos(a) * pr.speed;
      pr.vy = Math.sin(a) * pr.speed;
      pr.life = Math.max(pr.life, 0.5);
      return;
    }
  }
  pr.dead = true;
}

// ---------- Mìn ----------

export function updateMines(game, dt) {
  const c = CONFIG.player.mine;
  const s = game.player.stats;
  for (const m of game.mines) {
    m.age += dt;
    const armed = m.age >= c.armTime;
    const triggered = armed && game.enemies.some((e) => !e.dead && dist2(m.x, m.y, e.x, e.y) < (c.trigger + e.radius) ** 2);
    if (triggered || m.age >= c.fuse) {
      m.dead = true;
      explode(game, m.x, m.y, c.radius, c.damage, { knock: 380, stun: 0.6, color: "#ff944d" });
      if (s.mineCluster) {
        for (let i = 0; i < 3; i++) {
          const a = (TAU * i) / 3 + rand(-0.3, 0.3);
          const x = m.x + Math.cos(a) * 95;
          const y = m.y + Math.sin(a) * 95;
          game.later(0.18 + i * 0.08, () => explode(game, x, y, c.radius * 0.6, c.damage * 0.5, { knock: 200, color: "#ffe066" }));
        }
      }
    }
  }
  game.mines = game.mines.filter((m) => !m.dead);
}

// ---------- Vùng nguy hiểm (dung nham, thiên thạch, vệt lửa) ----------

export function updateHazards(game, dt) {
  for (const h of game.hazards) {
    h.life -= dt;
    h.age = (h.age || 0) + dt;

    if (h.kind === "meteor") {
      if (h.life <= 0) {
        explode(game, h.x, h.y, h.radius, h.damage, { team: null, knock: 420, color: "#ff6b35" });
        h.dead = true;
      }
      continue;
    }

    if (h.life <= 0) {
      h.dead = true;
      continue;
    }

    // Vết lửa của người chơi chỉ đốt địch, dung nham đốt tất cả
    const targets = h.kind === "fireTrail" ? game.enemies : [...game.enemies, game.player];
    for (const t of targets) {
      if (t.dead) continue;
      if (dist2(h.x, h.y, t.x, t.y) < (h.radius + t.radius * 0.5) ** 2) {
        damage(game, t, h.dps * dt, { dot: true });
        if (Math.random() < 0.15) game.effects.spark(t.x, t.y, rand(-40, 40), -60, "#ff944d", 3, 0.3);
      }
    }
  }
  game.hazards = game.hazards.filter((h) => !h.dead);
}

// ---------- Va chạm thân ----------

export function updateContacts(game, dt) {
  const p = game.player;
  if (p.dead) return;
  for (const e of game.enemies) {
    if (e.dead) continue;
    e.contactCd = Math.max(0, e.contactCd - dt);
    if (!circlesOverlap(p, e, -4)) continue;

    // Đẩy hai bên ra
    const a = angleTo(e.x, e.y, p.x, p.y);
    const overlap = p.radius + e.radius - Math.hypot(p.x - e.x, p.y - e.y);
    if (overlap > 0) {
      const share = e.type === "boss" ? 1 : 0.5;
      p.x += Math.cos(a) * overlap * share;
      p.y += Math.sin(a) * overlap * share;
      e.x -= Math.cos(a) * overlap * (1 - share);
      e.y -= Math.sin(a) * overlap * (1 - share);
    }

    if (e.contactCd <= 0 && e.stun <= 0 && p.dashTimer <= 0) {
      const charging = e.state === "dash";
      damage(game, p, e.contact * (charging ? 1.6 : 1), { knock: charging ? 700 : 380, fromX: e.x, fromY: e.y });
      e.contactCd = 0.8;
    }
  }
}

// ---------- Vòng bo (sự kiện) ----------

export function updateSafeZone(game, dt) {
  const ar = game.arena;
  ar.safeRadius += (ar.safeTarget - ar.safeRadius) * Math.min(1, dt * 0.8);
  if (ar.safeRadius >= ar.radius - 1) return;
  const dps = CONFIG.arena.outsideSafeDps;
  for (const t of [game.player, ...game.enemies]) {
    if (t.dead) continue;
    if (Math.hypot(t.x, t.y) > ar.safeRadius) damage(game, t, dps * dt * (t.isPlayer ? 1 : 0.6), { dot: true });
  }
}
