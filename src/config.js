// Mọi con số cân bằng game nằm ở đây để dễ tinh chỉnh.

export const CONFIG = {
  arena: {
    radius: 1500,
    rockCount: 14,
    outsideSafeDps: 14 // sát thương/giây khi đứng ngoài vùng an toàn (sự kiện Vòng Bo)
  },

  player: {
    maxHp: 100,
    radius: 22,
    speed: 320,
    invulnOnHit: 0.45,
    pickupRadius: 90,

    fire: { cooldown: 0.16, heat: 9, speed: 820, damage: 12, radius: 7, life: 0.9, spread: 0.13 },
    heat: { max: 100, coolPerSec: 42, overheatCoolPerSec: 50, recoverAt: 25 },
    dash: { cooldown: 2.2, speed: 980, duration: 0.18, invuln: 0.3 },
    mine: { cooldown: 4, damage: 40, radius: 115, fuse: 8, armTime: 0.4, trigger: 42 },
    roar: { cooldown: 10, radius: 300, push: 520, stun: 1.0, damage: 8 },
    sweep: { cooldown: 3, radius: 125, arc: 2.6, damage: 24, knock: 460 }
  },

  xp: { base: 10, growth: 1.32 },

  waves: {
    breakTime: 4,
    bossEvery: 5,
    spawnInterval: 0.35,
    healOnClear: 0.15, // hồi 15% máu tối đa sau mỗi đợt
    hpScale: 0.15,     // +15% máu quái mỗi đợt
    dmgScale: 0.06,
    maxEnemies: 45
  },

  events: {
    firstAtWave: 2,
    interval: [32, 50],
    warning: 2.5
  },

  enemies: {
    grunt: { name: "Băng Non", hp: 28, speed: 190, radius: 16, contact: 10, xp: 3, palette: "ice" },
    sniper: {
      name: "Băng Xạ", hp: 22, speed: 165, radius: 15, contact: 8, xp: 4, palette: "frost",
      range: 380, fireRate: 1.9, boltSpeed: 460, boltDamage: 9
    },
    charger: {
      name: "Băng Giáp", hp: 60, speed: 150, radius: 21, contact: 18, xp: 6, palette: "violet",
      windup: 0.65, dashSpeed: 760, dashTime: 0.45, cooldown: 2.2
    },
    boss: { name: "Băng Vương", hp: 700, speed: 130, radius: 48, contact: 25, xp: 60, palette: "king" }
  }
};

export const PALETTES = {
  fire: { body: "#e8553a", belly: "#ffb84d", wing: "rgba(255,140,60,0.75)", head: "#ff7a45", eye: "#fff3b0" },
  ice: { body: "#3b8fd9", belly: "#bfe6ff", wing: "rgba(120,200,255,0.55)", head: "#5fb4ff", eye: "#e0f7ff" },
  frost: { body: "#1fa39e", belly: "#b8fff4", wing: "rgba(90,240,220,0.5)", head: "#2bc8c0", eye: "#ffffff" },
  violet: { body: "#5865d8", belly: "#c7cdff", wing: "rgba(140,150,255,0.55)", head: "#7280ff", eye: "#ffe0ff" },
  king: { body: "#8fd3ff", belly: "#ffffff", wing: "rgba(200,240,255,0.6)", head: "#c9ecff", eye: "#ff4d6d" }
};
