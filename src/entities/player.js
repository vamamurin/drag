import { CONFIG, PALETTES } from "../config.js";
import { Dragon } from "./dragon.js";

export class Player extends Dragon {
  constructor(x, y) {
    const c = CONFIG.player;
    super({ x, y, radius: c.radius, maxHp: c.maxHp, team: "player", palette: PALETTES.fire });

    // Chỉ số có thể nâng cấp. Upgrade chỉ sửa object này.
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

    this.heat = 0;
    this.overheated = false;
    this.sinceFire = 99;

    this.cd = { fire: 0, dash: 0, mine: 0, roar: 0, sweep: 0 };
    this.dashTimer = 0;
    this.trailTimer = 0;

    this.level = 1;
    this.xp = 0;
    this.xpToNext = CONFIG.xp.base;
  }

  /** Trả về số cấp vừa lên. */
  addXp(amount) {
    this.xp += amount;
    let gained = 0;
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level++;
      gained++;
      this.xpToNext = Math.round(CONFIG.xp.base * Math.pow(CONFIG.xp.growth, this.level - 1));
    }
    return gained;
  }

  heal(amount) {
    if (this.dead) return;
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }
}
