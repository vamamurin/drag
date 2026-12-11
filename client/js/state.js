// Bản sao thế giới phía client, dựng từ snapshot của server và làm mượt chuyển động giữa các snapshot.
import { ENEMY_TYPES, MODIFIER_INFO, PALETTES, PLAYER_PALETTES, CONFIG } from "/shared/config.js";
import { TAU, smoothing, turnTowards } from "/shared/math.js";

const PROJ_KINDS = ["fire", "spike", "ice"];
const HAZARD_KINDS = ["lava", "fireTrail", "meteor"];
const TAIL = 6;

/** Rồng để vẽ: vị trí nội suy, đuôi, nhịp cánh. */
class DragonView {
  constructor(id, x, y, isPlayer) {
    this.id = id;
    this.isPlayer = isPlayer;
    this.x = this.tx = x;
    this.y = this.ty = y;
    this.vx = this.vy = 0;
    this.angle = this.tAngle = 0;
    this.bodyAngle = this.tBody = 0;
    this.wingPhase = Math.random() * TAU;
    this.hitFlash = 0;
    this.invuln = 0;
    this.tail = Array.from({ length: TAIL }, () => ({ x, y }));
  }

  update(dt) {
    const t = smoothing(18, dt);
    const px = this.x;
    const py = this.y;
    // Snap nếu lệch quá xa (hồi sinh / bị hất văng)
    if (Math.hypot(this.tx - this.x, this.ty - this.y) > 300) {
      this.x = this.tx;
      this.y = this.ty;
      this.tail.forEach((s) => { s.x = this.x; s.y = this.y; });
    } else {
      this.x += (this.tx - this.x) * t;
      this.y += (this.ty - this.y) * t;
    }
    this.angle = turnTowards(this.angle, this.tAngle, 20 * dt);
    this.bodyAngle = turnTowards(this.bodyAngle, this.tBody, 14 * dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt);

    const speed = Math.hypot(this.x - px, this.y - py) / Math.max(dt, 1e-3);
    this.wingPhase += dt * (7 + Math.min(speed, 600) / 55);

    const spacing = this.radius * 0.5;
    let prev = {
      x: this.x - Math.cos(this.bodyAngle) * this.radius * 0.7,
      y: this.y - Math.sin(this.bodyAngle) * this.radius * 0.7
    };
    for (const seg of this.tail) {
      const a = Math.atan2(seg.y - prev.y, seg.x - prev.x);
      seg.x = prev.x + Math.cos(a) * spacing;
      seg.y = prev.y + Math.sin(a) * spacing;
      prev = seg;
    }
  }
}

export class ClientState {
  constructor() {
    this.myId = 0;
    this.arena = { radius: CONFIG.arena.radius, safeRadius: CONFIG.arena.radius };
    this.rocks = [];
    this.players = new Map();
    this.enemies = new Map();
    this.projectiles = [];
    this.mines = [];
    this.hazards = [];
    this.pickups = [];
    this.sweeps = [];
    this.marks = [];
    this.board = [];
    this.you = null;
    this.blizzard = false;
    this.event = null;
    this.leaderId = 0;
    this.time = 0;
  }

  get me() {
    return this.players.get(this.myId) || null;
  }

  welcome(msg) {
    this.myId = msg.id;
    this.arena.radius = msg.arena;
    this.rocks = msg.rocks;
  }

  /** Áp dụng snapshot. Trả về danh sách hiệu ứng cần phát. */
  apply(s) {
    this.time = s.time;
    this.arena.safeRadius = s.safe;
    this.blizzard = !!s.bliz;
    this.event = s.ev;
    this.leaderId = s.lead;
    this.board = s.board;
    this.marks = s.marks;
    this.you = s.you;

    syncMap(this.players, s.P, (d) => {
      const [id, x, y, a, ba, hp, maxHp, r, level, pal, flags, name, vx, vy] = d;
      const v = this.players.get(id) || new DragonView(id, x, y, true);
      if (hp < v.hp) v.hitFlash = 0.08;
      Object.assign(v, { tx: x, ty: y, tAngle: a, tBody: ba, hp, maxHp, radius: r, level, name, vx, vy });
      v.palette = PLAYER_PALETTES[pal % PLAYER_PALETTES.length];
      v.dashing = !!(flags & 1);
      v.invuln = flags & 2 ? 1 : 0;
      v.stun = flags & 4 ? 1 : 0;
      v.overheated = !!(flags & 8);
      return v;
    });

    syncMap(this.enemies, s.E, (d) => {
      const [id, ti, x, y, a, ba, hp, maxHp, r, level, flags, locked, mods] = d;
      const type = ENEMY_TYPES[ti];
      const v = this.enemies.get(id) || new DragonView(id, x, y, false);
      if (hp < v.hp) v.hitFlash = 0.08;
      Object.assign(v, { tx: x, ty: y, tAngle: a, tBody: ba, hp, maxHp, radius: r, level, type, lockedAngle: locked });
      const def = CONFIG.enemies[type];
      v.palette = PALETTES[def.palette];
      v.windup = !!(flags & 1);
      v.stun = flags & 4 ? 1 : 0;
      v.isHunter = !!(flags & 8);
      v.frostAura = !!(flags & 16);
      v.modifiers = mods ? mods.split(",") : [];
      v.isElite = v.modifiers.length > 0;
      v.eliteColor = v.isElite ? MODIFIER_INFO[v.modifiers[0]].color : null;
      v.displayName = v.isElite
        ? `${def.name} · ${v.modifiers.map((m) => MODIFIER_INFO[m].label).join(" · ")}`
        : def.name;
      return v;
    });

    this.projectiles = s.B.map(([x, y, vx, vy, k, owner, r]) => ({ x, y, vx, vy, kind: PROJ_KINDS[k], owner, radius: r }));
    this.mines = s.M.map(([x, y, owner, age]) => ({ x, y, owner, age, radius: 11 }));
    this.hazards = s.H.map(([k, x, y, r, life, max, age]) => ({ kind: HAZARD_KINDS[k], x, y, radius: r, life, max, age }));
    this.pickups = s.I.map(([k, x, y, r]) => ({ kind: k ? "treasure" : "xp", x, y, radius: r }));

    return [...s.fx, ...(s.you?.fx || [])];
  }

  update(dt) {
    for (const v of this.players.values()) v.update(dt);
    for (const v of this.enemies.values()) v.update(dt);
    // Đạn bay tiếp theo vận tốc cho tới snapshot sau
    for (const p of this.projectiles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (const h of this.hazards) {
      h.life -= dt;
      h.age += dt;
    }
    for (const m of this.mines) m.age += dt;
    for (const s of this.sweeps) s.life -= dt;
    this.sweeps = this.sweeps.filter((s) => s.life > 0);
  }
}

function syncMap(map, rows, upsert) {
  const seen = new Set();
  for (const row of rows) {
    const v = upsert(row);
    map.set(v.id, v);
    seen.add(v.id);
  }
  for (const id of map.keys()) if (!seen.has(id)) map.delete(id);
}
