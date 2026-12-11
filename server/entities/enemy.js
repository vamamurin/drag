import { CONFIG } from "../../shared/config.js";
import { shuffle } from "../../shared/math.js";
import { Dragon } from "./dragon.js";

const MODIFIERS = {
  swift: (e) => { e.speed *= 1.45; },
  armored: (e) => { e.maxHp *= 2.2; e.hp = e.maxHp; e.radius *= 1.15; },
  splitter: (e) => { e.splitter = true; },
  frost: (e) => { e.frostAura = true; },
  regen: (e) => { e.regen = e.maxHp * 0.05; }
};

export class Enemy extends Dragon {
  /** level: cấp quái (1..maxLevel), quyết định máu, sát thương, kinh nghiệm. */
  constructor(id, type, x, y, level) {
    const def = CONFIG.enemies[type];
    const m = CONFIG.monsters;
    super({ id, x, y, radius: def.radius, maxHp: Math.round(def.hp * (1 + (level - 1) * m.hpPerLevel)), kind: "enemy" });

    this.type = type;
    this.def = def;
    this.level = level;
    this.speed = def.speed * (1 + (level - 1) * 0.025);
    this.dmgMult = 1 + (level - 1) * m.dmgPerLevel;
    this.contact = def.contact * this.dmgMult;
    this.xpValue = def.xp * (1 + (level - 1) * m.xpPerLevel);

    this.modifiers = [];
    this.splitter = false;
    this.frostAura = false;
    this.regen = 0;

    this.homeX = x;
    this.homeY = y;
    this.wanderX = x;
    this.wanderY = y;
    this.target = null;
    this.huntTarget = null; // Thợ Săn: luôn đuổi một người cụ thể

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
    for (const k of shuffle(Object.keys(MODIFIERS)).slice(0, count)) {
      MODIFIERS[k](this);
      this.modifiers.push(k);
    }
    this.xpValue *= 1.8 + count * 0.7;
    return this;
  }
}
