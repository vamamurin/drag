// Sát thương, cái chết, đạn, mìn, vùng nguy hiểm, va chạm thân, vòng bo.
// "owner" = người chơi gây ra đòn (null = quái hoặc môi trường).
import { CONFIG } from "../../shared/config.js";
import { TAU, angleTo, circlesOverlap, dist2, rand } from "../../shared/math.js";

// ---------- Sát thương ----------

/**
 * @param opts.source người chơi gây sát thương (để tính công hạ gục)
 * @param opts.dot    sát thương theo thời gian: không hiện số, bỏ qua bất tử ngắn
 */
export function damage(world, target, amount, opts = {}) {
  if (target.dead || amount <= 0) return;
  const src = opts.source || null;
  if (src && src === target) return;

  if (target.isPlayer) {
    if (target.spawnShield > 0) return;            // vừa hồi sinh: miễn nhiễm hoàn toàn
    if (target.invuln > 0 && !opts.dot) return;    // lướt / vừa trúng đòn quái
    if (!opts.dot && !src) target.invuln = CONFIG.player.invulnOnHit; // chỉ đòn của quái cho bất tử ngắn
    amount *= 1 - target.stats.armor;
    if (src) {
      target.lastHitBy = src;
      target.lastHitAt = world.time;
    }
    if (!opts.dot) world.fx.shake(target, 6);
  }

  target.hp -= amount;
  if (!opts.dot) {
    world.fx.hit(target);
    world.fx.text(target.x, target.y - target.radius - 6, Math.round(amount),
      target.isPlayer ? "#ff6b6b" : "#ffe066", target.isPlayer ? 18 : 15);
  }

  if (opts.knock && opts.fromX !== undefined) {
    const a = angleTo(opts.fromX, opts.fromY, target.x, target.y);
    const k = target.type === "boss" ? opts.knock * 0.25 : opts.knock;
    target.vx += Math.cos(a) * k;
    target.vy += Math.sin(a) * k;
  }
  if (opts.stun && target.type !== "boss") target.stun = Math.max(target.stun, target.isPlayer ? opts.stun * 0.5 : opts.stun);
  if (opts.slow) target.slow = Math.max(target.slow, opts.slow);

  if (target.hp <= 0) {
    target.hp = 0;
    if (target.isPlayer) world.killPlayer(target, src);
    else killEnemy(world, target, src);
  }
}

/** Tất cả mục tiêu mà `owner` có thể đánh: quái + người chơi khác. owner null = trúng tất cả. */
export function targetsOf(world, owner) {
  const list = world.enemies.filter((e) => !e.dead);
  for (const p of world.players.values()) if (!p.dead && p !== owner) list.push(p);
  return list;
}

export function explode(world, x, y, radius, dmg, { owner = null, knock = 300, stun = 0, color = "#ff944d" } = {}) {
  world.fx.ring(x, y, color, radius, 0.35, 5);
  world.fx.burst(x, y, color, 18, radius * 3, 5, 0.45);
  world.fx.shakeNear(x, y, 5);
  for (const t of targetsOf(world, owner)) {
    if (dist2(x, y, t.x, t.y) <= (radius + t.radius) ** 2) {
      damage(world, t, dmg, { source: owner, knock, stun, fromX: x, fromY: y });
    }
  }
}

function killEnemy(world, e, killer) {
  e.dead = true;
  const big = e.type === "boss";
  world.fx.burst(e.x, e.y, "#7dd3fc", big ? 70 : 22, big ? 500 : 260, big ? 7 : 5, big ? 1 : 0.6);
  world.fx.ring(e.x, e.y, "#bfe6ff", e.radius * 3, 0.45, 4);
  if (big) {
    world.fx.shakeNear(e.x, e.y, 18);
    world.pickups.spawnTreasure(e.x, e.y);
    world.fx.banner(null, "Băng Vương đã bị hạ!", killer ? `bởi ${killer.name}` : "", 3);
  }

  world.pickups.spawnXpBurst(e.x, e.y, e.xpValue);
  if (killer && killer.stats.lifesteal > 0) killer.heal(killer.stats.lifesteal);

  if (e.splitter && !e.isSplit) {
    for (let i = 0; i < 2; i++) {
      const child = world.spawner.spawnEnemy("grunt", e.x + rand(-20, 20), e.y + rand(-20, 20), e.level, { silent: true });
      child.isSplit = true;
      child.maxHp = child.hp = Math.round(child.maxHp * 0.5);
      child.xpValue *= 0.5;
      child.radius *= 0.8;
    }
  }
}

// ---------- Đạn ----------

export function updateProjectiles(world, dt) {
  for (const pr of world.projectiles) {
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;

    if (pr.life <= 0 || Math.hypot(pr.x, pr.y) > world.arena.radius) {
      pr.dead = true;
      continue;
    }
    if (world.rocks.some((r) => dist2(pr.x, pr.y, r.x, r.y) < (r.radius + pr.radius) ** 2)) {
      pr.dead = true;
      world.fx.burst(pr.x, pr.y, pr.owner ? "#ffb84d" : "#bfe6ff", 6, 150, 3, 0.25);
      continue;
    }

    if (pr.owner) {
      for (const t of targetsOf(world, pr.owner)) {
        if (pr.hit.has(t) || !circlesOverlap(pr, t)) continue;
        pr.hit.add(t);
        damage(world, t, pr.damage, { source: pr.owner, knock: 60, fromX: pr.x - pr.vx, fromY: pr.y - pr.vy });
        world.fx.burst(pr.x, pr.y, "#ff944d", 6, 160, 3, 0.3);
        onProjectileHit(world, pr);
        if (pr.dead) break;
      }
    } else {
      for (const p of world.players.values()) {
        if (p.dead || !circlesOverlap(pr, p)) continue;
        damage(world, p, pr.damage, { slow: pr.slow });
        pr.dead = true;
        world.fx.burst(pr.x, pr.y, "#bfe6ff", 8, 160, 3, 0.3);
        break;
      }
    }
  }
  world.projectiles = world.projectiles.filter((p) => !p.dead);
}

function onProjectileHit(world, pr) {
  if (pr.pierce > 0) {
    pr.pierce--;
    return;
  }
  if (pr.chain > 0) {
    let best = null;
    let bestD = 300 * 300;
    for (const e of targetsOf(world, pr.owner)) {
      if (pr.hit.has(e)) continue;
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

// ---------- Mìn (trứng nổ) ----------

export function updateMines(world, dt) {
  const c = CONFIG.player.mine;
  for (const m of world.mines) {
    m.age += dt;
    const armed = m.age >= c.armTime;
    const triggered = armed && targetsOf(world, m.owner).some((t) => dist2(m.x, m.y, t.x, t.y) < (c.trigger + t.radius) ** 2);
    if (!triggered && m.age < c.fuse) continue;
    m.dead = true;
    const owner = m.owner.dead ? null : m.owner;
    explode(world, m.x, m.y, c.radius, c.damage, { owner: m.owner, knock: 380, stun: 0.6 });
    if (owner?.stats.mineCluster) {
      for (let i = 0; i < 3; i++) {
        const a = (TAU * i) / 3 + rand(-0.3, 0.3);
        const x = m.x + Math.cos(a) * 95;
        const y = m.y + Math.sin(a) * 95;
        world.later(0.18 + i * 0.08, () =>
          explode(world, x, y, c.radius * 0.6, c.damage * 0.5, { owner: m.owner, knock: 200, color: "#ffe066" }));
      }
    }
  }
  world.mines = world.mines.filter((m) => !m.dead);
}

// ---------- Vùng nguy hiểm ----------

export function updateHazards(world, dt) {
  for (const h of world.hazards) {
    h.life -= dt;
    h.age += dt;

    if (h.kind === "meteor") {
      if (h.life <= 0) {
        explode(world, h.x, h.y, h.radius, h.damage, { owner: null, knock: 420, color: "#ff6b35" });
        h.dead = true;
      }
      continue;
    }
    if (h.life <= 0) {
      h.dead = true;
      continue;
    }

    // Vệt lửa chỉ đốt kẻ khác chủ của nó; dung nham đốt tất cả
    for (const t of targetsOf(world, h.owner || null)) {
      if (dist2(h.x, h.y, t.x, t.y) < (h.radius + t.radius * 0.5) ** 2) {
        damage(world, t, h.dps * dt, { dot: true, source: h.owner || null });
      }
    }
  }
  world.hazards = world.hazards.filter((h) => !h.dead);
}

// ---------- Va chạm thân với quái ----------

export function updateContacts(world, dt) {
  for (const e of world.enemies) {
    if (e.dead) continue;
    e.contactCd = Math.max(0, e.contactCd - dt);
    for (const p of world.players.values()) {
      if (p.dead || !circlesOverlap(p, e, -4)) continue;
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
        damage(world, p, e.contact * (charging ? 1.6 : 1), { knock: charging ? 700 : 380, fromX: e.x, fromY: e.y });
        e.contactCd = 0.8;
      }
    }
  }
}

// Người chơi va nhau: chỉ đẩy ra, không gây sát thương.
export function separatePlayers(world) {
  const list = [...world.players.values()].filter((p) => !p.dead);
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.radius + b.radius;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0.01 && d2 < min * min) {
        const d = Math.sqrt(d2);
        const push = (min - d) / 2;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
      }
    }
  }
}

// ---------- Vòng bo ----------

export function updateSafeZone(world, dt) {
  const ar = world.arena;
  ar.safeRadius += (ar.safeTarget - ar.safeRadius) * Math.min(1, dt * 0.8);
  if (ar.safeRadius >= ar.radius - 1) return;
  const dps = CONFIG.arena.outsideSafeDps;
  for (const t of targetsOf(world, null)) {
    if (Math.hypot(t.x, t.y) > ar.safeRadius) damage(world, t, dps * dt * (t.isPlayer ? 1 : 0.6), { dot: true });
  }
}
