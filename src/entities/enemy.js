import { CONFIG, PALETTES } from "../config.js";
import { pick, shuffle } from "../core/math.js";
import { Dragon } from "./dragon.js";

// Biến thể tinh anh: gắn ngẫu nhiên để mỗi trận có bất ngờ.
export const MODIFIERS = {
  swift: { label: "Thần Tốc", color: "#ffe066", apply: (e) => { e.speed *= 1.45; } },
  armored: {
    label: "Giáp Dày", color: "#d0d6e0",
    apply: (e) => { e.maxHp *= 2.2; e.hp = e.maxHp; e.radius *= 1.15; }
  },
  splitter: { label: "Phân Thân", color: "#b388ff", apply: (e) => { e.splitter = true; } },
  frost: { label: "Hàn Khí", color: "#7df9ff", apply: (e) => { e.frostAura = true; } },
  regen: { label: "Tái Sinh", color: "#80ed99", apply: (e) => { e.regen = e.maxHp * 0.05; } }
};

export class Enemy extends Dragon {
  constructor(type, x, y, wave) {
    const def = CONFIG.enemies[type];
    const w = CONFIG.waves;
    const hpMult = 1 + (wave - 1) * w.hpScale;
    super({ x, y, radius: def.radius, maxHp: Math.round(def.hp * hpMult), team: "enemy", palette: PALETTES[def.palette] });

    this.type = type;
    this.def = def;
    this.name = def.name;
    this.speed = def.speed;
    this.contact = def.contact * (1 + (wave - 1) * w.dmgScale);
    this.dmgMult = 1 + (wave - 1) * w.dmgScale;
    this.xpValue = def.xp;

    this.modifiers = [];
    this.splitter = false;
    this.frostAura = false;
    this.regen = 0;

    // Trạng thái AI
    this.state = "approach";
    this.stateTimer = 0;
    this.attackTimer = 0.5 + Math.random() * 1.5;
    this.lockedAngle = 0;
    this.orbitDir = Math.random() < 0.5 ? 1 : -1;
    this.contactCd = 0;
    this.phase = 1;
  }

  get isElite() {
    return this.modifiers.length > 0;
  }

  makeElite(count = 1) {
    const keys = shuffle(Object.keys(MODIFIERS)).slice(0, count);
    for (const k of keys) {
      MODIFIERS[k].apply(this);
      this.modifiers.push(k);
    }
    this.xpValue = Math.round(this.xpValue * (1.8 + count * 0.7));
    return this;
  }

  get eliteColor() {
    return this.modifiers.length ? MODIFIERS[this.modifiers[0]].color : null;
  }

  get displayName() {
    if (!this.isElite) return this.name;
    return `${this.name} · ${this.modifiers.map((m) => MODIFIERS[m].label).join(" · ")}`;
  }
}

export const randomModifierKey = () => pick(Object.keys(MODIFIERS));
