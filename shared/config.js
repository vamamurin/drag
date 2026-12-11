// Mọi con số cân bằng game nằm ở đây. Dùng chung cho server (mô phỏng) và client (hiển thị).

export const CONFIG = {
  net: {
    port: 8000,
    tickRate: 60,     // số bước mô phỏng/giây trên server
    sendRate: 30,     // số snapshot/giây gửi cho client
    maxPlayers: 24,
    maxNameLength: 16
  },

  arena: {
    radius: 2200,
    rockCount: 26,
    outsideSafeDps: 14
  },

  pvp: {
    killXpShare: 1.0,     // hạ người chơi: nhận 100% tổng kinh nghiệm của họ
    killBaseXp: 15,
    leaderBonus: 0.5,     // hạ người đứng đầu: thêm 50%
    deathDropShare: 0.5,  // chết vì quái/môi trường: rơi 50% kinh nghiệm thành ngọc
    creditWindow: 4,      // giây: chết vì môi trường sau khi bị người chơi bắn vẫn tính cho họ
    spawnInvuln: 3
  },

  player: {
    maxHp: 100,
    radius: 22,
    speed: 320,
    invulnOnHit: 0.35,    // chỉ áp dụng cho đòn của quái
    pickupRadius: 90,

    fire: { cooldown: 0.16, heat: 9, speed: 820, damage: 11, radius: 7, life: 0.9, spread: 0.13 },
    heat: { max: 100, coolPerSec: 42, overheatCoolPerSec: 50, recoverAt: 25 },
    dash: { cooldown: 2.2, speed: 980, duration: 0.18, invuln: 0.3 },
    mine: { cooldown: 4, damage: 38, radius: 115, fuse: 10, armTime: 0.6, trigger: 42 },
    roar: { cooldown: 10, radius: 300, push: 520, stun: 0.8, damage: 8 },
    sweep: { cooldown: 3, radius: 125, arc: 2.6, damage: 22, knock: 460 }
  },

  xp: { base: 10, growth: 1.3 },

  // Quái là nguồn kinh nghiệm. Càng vào gần tâm đấu trường quái càng mạnh, thưởng càng lớn.
  monsters: {
    base: 28,
    perPlayer: 10,
    max: 90,
    packSize: [2, 5],
    minSpawnDistFromPlayer: 650,
    spawnInterval: 0.6,
    aggroRange: 650,
    leashRange: 1000,
    maxLevel: 10,
    hpPerLevel: 0.3,
    dmgPerLevel: 0.12,
    xpPerLevel: 0.35,
    eliteChanceCenter: 0.35,
    eliteChanceEdge: 0.04,
    bossInterval: 150,     // giây giữa các lần Băng Vương xuất hiện
    bossFirstAt: 90
  },

  events: {
    firstAt: 45,
    interval: [40, 65],
    warning: 3
  },

  enemies: {
    grunt: { name: "Băng Non", hp: 36, speed: 215, radius: 16, contact: 13, xp: 3, palette: "ice" },
    sniper: {
      name: "Băng Xạ", hp: 30, speed: 180, radius: 15, contact: 9, xp: 5, palette: "frost",
      range: 400, fireRate: 1.45, boltSpeed: 520, boltDamage: 11
    },
    charger: {
      name: "Băng Giáp", hp: 80, speed: 165, radius: 21, contact: 24, xp: 7, palette: "violet",
      windup: 0.55, dashSpeed: 820, dashTime: 0.45, cooldown: 1.9
    },
    boss: { name: "Băng Vương", hp: 2200, speed: 140, radius: 50, contact: 30, xp: 150, palette: "king" }
  }
};

export const PALETTES = {
  fire: { body: "#e8553a", belly: "#ffb84d", wing: "rgba(255,140,60,0.75)", head: "#ff7a45", eye: "#fff3b0" },
  ice: { body: "#3b8fd9", belly: "#bfe6ff", wing: "rgba(120,200,255,0.55)", head: "#5fb4ff", eye: "#e0f7ff" },
  frost: { body: "#1fa39e", belly: "#b8fff4", wing: "rgba(90,240,220,0.5)", head: "#2bc8c0", eye: "#ffffff" },
  violet: { body: "#5865d8", belly: "#c7cdff", wing: "rgba(140,150,255,0.55)", head: "#7280ff", eye: "#ffe0ff" },
  king: { body: "#8fd3ff", belly: "#ffffff", wing: "rgba(200,240,255,0.6)", head: "#c9ecff", eye: "#ff4d6d" }
};

// Màu riêng cho từng người chơi (theo id) để phân biệt trên đấu trường.
export const PLAYER_PALETTES = [
  { body: "#e8553a", belly: "#ffb84d", wing: "rgba(255,140,60,0.75)", head: "#ff7a45", eye: "#fff3b0" },
  { body: "#d4a017", belly: "#fff1a8", wing: "rgba(255,215,80,0.7)", head: "#f2c230", eye: "#3a2600" },
  { body: "#3aa655", belly: "#c8f7a8", wing: "rgba(110,220,120,0.65)", head: "#4cc36a", eye: "#fffbd0" },
  { body: "#b03a8c", belly: "#ffb3e6", wing: "rgba(240,110,200,0.65)", head: "#d14fa8", eye: "#fff0fa" },
  { body: "#444b57", belly: "#ff6b35", wing: "rgba(255,90,40,0.6)", head: "#5c6470", eye: "#ff3b1f" },
  { body: "#7a4fd6", belly: "#e3d4ff", wing: "rgba(170,130,255,0.65)", head: "#9466ff", eye: "#fff" },
  { body: "#c25b2a", belly: "#ffe0b0", wing: "rgba(255,170,100,0.7)", head: "#e07034", eye: "#fff" },
  { body: "#e6e6e6", belly: "#ff4d4d", wing: "rgba(255,255,255,0.6)", head: "#ffffff", eye: "#d00000" }
];

export const ENEMY_TYPES = ["grunt", "sniper", "charger", "boss"];
export const MODIFIER_KEYS = ["swift", "armored", "splitter", "frost", "regen"];
export const MODIFIER_INFO = {
  swift: { label: "Thần Tốc", color: "#ffe066" },
  armored: { label: "Giáp Dày", color: "#d0d6e0" },
  splitter: { label: "Phân Thân", color: "#b388ff" },
  frost: { label: "Hàn Khí", color: "#7df9ff" },
  regen: { label: "Tái Sinh", color: "#80ed99" }
};

export const ABILITIES = [
  { id: "fire", key: "Chuột trái", name: "Phun lửa" },
  { id: "dash", key: "Space", name: "Lướt" },
  { id: "sweep", key: "Chuột phải", name: "Quét đuôi" },
  { id: "mine", key: "Q", name: "Trứng nổ" },
  { id: "roar", key: "E", name: "Gầm" }
];
