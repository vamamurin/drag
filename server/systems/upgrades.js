// Thẻ nâng cấp khi lên cấp. Thêm thẻ mới chỉ cần thêm một phần tử vào UPGRADES.
import { shuffle } from "../../shared/math.js";

export const UPGRADES = [
  { id: "twin", icon: "🔥", name: "Phun Đôi", desc: "+1 viên lửa", max: 3,
    apply: (p) => { p.stats.fireCount++; p.stats.heatPerShot *= 1.15; } },
  { id: "pierce", icon: "➶", name: "Xuyên Thấu", desc: "Lửa xuyên thêm 1 đứa", max: 3,
    apply: (p) => { p.stats.pierce++; } },
  { id: "chain", icon: "↯", name: "Lửa Nảy", desc: "Lửa nảy sang đứa gần nhất", max: 3,
    apply: (p) => { p.stats.chain++; } },
  { id: "core", icon: "✹", name: "Lửa To", desc: "+25% sát thương", max: 5,
    apply: (p) => { p.stats.damage *= 1.25; } },
  { id: "vent", icon: "❄", name: "Tản Nhiệt", desc: "Bắn đỡ nóng 20%", max: 3,
    apply: (p) => { p.stats.heatPerShot *= 0.8; } },
  { id: "rapid", icon: "»", name: "Bắn Nhanh", desc: "+20% tốc độ bắn", max: 3,
    apply: (p) => { p.stats.fireCooldown *= 0.83; } },
  { id: "scales", icon: "⛨", name: "Da Dày", desc: "+25 máu", max: 5,
    apply: (p) => { p.maxHp += 25; p.heal(25); } },
  { id: "armor", icon: "◈", name: "Mặc Giáp", desc: "Bớt đau 10%", max: 3,
    apply: (p) => { p.stats.armor += 0.1; } },
  { id: "wings", icon: "➹", name: "Chạy Lẹ", desc: "+12% tốc độ", max: 3,
    apply: (p) => { p.stats.speed *= 1.12; } },
  { id: "trail", icon: "☄", name: "Đi Đâu Cháy Đó", desc: "Lướt để lại vệt lửa", max: 1,
    apply: (p) => { p.stats.dashTrail = true; } },
  { id: "gust", icon: "≋", name: "Lướt Liên Tục", desc: "Lướt hồi nhanh hơn 25%", max: 2,
    apply: (p) => { p.stats.dashCooldown *= 0.75; } },
  { id: "cluster", icon: "✺", name: "Trứng Chùm", desc: "Trứng nổ thêm 3 phát", max: 1,
    apply: (p) => { p.stats.mineCluster = true; } },
  { id: "roar", icon: "◎", name: "Hét To", desc: "Gầm xa hơn, hồi nhanh hơn", max: 2,
    apply: (p) => { p.stats.roarRadius *= 1.3; p.stats.roarCooldown *= 0.8; } },
  { id: "spikes", icon: "⋔", name: "Đuôi Gai", desc: "Quất đuôi bắn ra 6 gai", max: 1,
    apply: (p) => { p.stats.sweepSpikes = true; } },
  { id: "magnet", icon: "⊕", name: "Nam Châm", desc: "Hút KN xa hơn 60%", max: 2,
    apply: (p) => { p.stats.pickupRadius *= 1.6; } },
  { id: "vamp", icon: "♥", name: "Ăn Mạng Hồi Máu", desc: "+2 máu mỗi mạng", max: 3,
    apply: (p) => { p.stats.lifesteal += 2; } },
  { id: "nova", icon: "✷", name: "Nóng Quá Nổ Luôn", desc: "Quá nhiệt thì tự nổ", max: 1,
    apply: (p) => { p.stats.overheatNova = true; } }
];

// Thẻ dự phòng khi đã nâng tối đa mọi thứ: không bao giờ hết thẻ.
const FALLBACK = { id: "temper", icon: "✦", name: "Tập Gym", desc: "+10 máu, +5% sát thương", max: Infinity,
  apply: (p) => { p.maxHp += 10; p.heal(10); p.stats.damage *= 1.05; } };

export const findUpgrade = (id) => (id === FALLBACK.id ? FALLBACK : UPGRADES.find((u) => u.id === id));

export function rollUpgrades(player, n = 3) {
  const available = UPGRADES.filter((u) => (player.upgradeStacks[u.id] || 0) < u.max);
  const picks = shuffle(available.slice()).slice(0, n);
  if (picks.length < n) picks.push(FALLBACK);
  return picks;
}

export function applyUpgrade(player, upgrade) {
  upgrade.apply(player);
  player.upgradeStacks[upgrade.id] = (player.upgradeStacks[upgrade.id] || 0) + 1;
}
