import { CONFIG } from "../../shared/config.js";
import { Dragon } from "./dragon.js";

export const xpForLevel = (level) => Math.round(CONFIG.xp.base * Math.pow(CONFIG.xp.growth, level - 1));

export class Player extends Dragon {
  constructor(id, name) {
    super({ id, x: 0, y: 0, radius: CONFIG.player.radius, maxHp: CONFIG.player.maxHp, kind: "player" });
    this.name = name;
    this.palette = id % 8;
    this.kills = 0;
    this.bestLevel = 1;

    // Input mới nhất từ client
    this.input = { ax: 0, ay: 0, aim: 0, fire: false };
    this.pressed = new Set();

    this.dead = true; // chờ client bấm "vào trận"
    this.deathInfo = null;
    this.resetProgress();
  }

  /** Về cấp 1 với chỉ số gốc (khi mới vào hoặc hồi sinh). */
  resetProgress() {
    const c = CONFIG.player;
    this.stats = {
      speed: c.speed,
      damage: c.fire.damage,
      fireCooldown: c.fire.cooldown,
      heatPerShot: c.fire.heat,
      fireCount: 1,
      pierce: 0,
      chain: 0,
      armor: 0,
      pickupRadius: c.pickupRadius,
      dashCooldown: c.dash.cooldown,
      dashTrail: false,
      mineCluster: false,
      roarRadius: c.roar.radius,
      roarCooldown: c.roar.cooldown,
      sweepSpikes: false,
      lifesteal: 0,
      overheatNova: false
    };
    this.upgradeStacks = {};
    this.maxHp = this.hp = c.maxHp;
    this.radius = c.radius;

    this.heat = 0;
    this.overheated = false;
    this.sinceFire = 99;
    this.cd = { fire: 0, dash: 0, mine: 0, roar: 0, sweep: 0 };
    this.dashTimer = 0;
    this.trailTimer = 0;

    this.level = 1;
    this.xp = 0;
    this.totalXp = 0;
    this.xpToNext = xpForLevel(1);
    this.pendingLevelUps = 0;
    this.choices = null;

    this.lastHitBy = null;
    this.lastHitAt = -99;
  }

  /** Trả về số cấp vừa lên. */
  addXp(amount) {
    this.xp += amount;
    this.totalXp += amount;
    let gained = 0;
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level++;
      gained++;
      this.xpToNext = xpForLevel(this.level);
    }
    this.pendingLevelUps += gained;
    this.bestLevel = Math.max(this.bestLevel, this.level);
    // Rồng lớn dần theo cấp: dễ trúng hơn một chút (cái giá của việc mạnh lên)
    this.radius = CONFIG.player.radius * (1 + Math.min(0.6, (this.level - 1) * 0.025));
    return gained;
  }

  heal(amount) {
    if (this.dead) return;
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }
}
