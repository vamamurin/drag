// Thẻ nâng cấp khi lên cấp. Thêm thẻ mới chỉ cần thêm một phần tử vào UPGRADES.
import { shuffle } from "../../shared/math.js";

export const UPGRADES = [
  { id: "twin", icon: "🔥", name: "Song Hỏa", desc: "+1 cầu lửa mỗi lần phun", max: 3,
    apply: (p) => { p.stats.fireCount++; p.stats.heatPerShot *= 1.15; } },
  { id: "pierce", icon: "➶", name: "Lửa Xuyên Giáp", desc: "Cầu lửa xuyên thêm 1 kẻ địch", max: 3,
    apply: (p) => { p.stats.pierce++; } },
  { id: "chain", icon: "↯", name: "Lửa Nảy", desc: "Cầu lửa nảy sang kẻ địch gần nhất", max: 3,
    apply: (p) => { p.stats.chain++; } },
  { id: "core", icon: "✹", name: "Lõi Dung Nham", desc: "+25% sát thương", max: 5,
    apply: (p) => { p.stats.damage *= 1.25; } },
  { id: "vent", icon: "❄", name: "Vảy Tản Nhiệt", desc: "-20% nhiệt mỗi phát phun", max: 3,
    apply: (p) => { p.stats.heatPerShot *= 0.8; } },
  { id: "rapid", icon: "»", name: "Hơi Thở Dồn Dập", desc: "+20% tốc độ phun", max: 3,
    apply: (p) => { p.stats.fireCooldown *= 0.83; } },
  { id: "scales", icon: "⛨", name: "Vảy Kim Cương", desc: "+25 máu tối đa, hồi 25 máu", max: 5,
    apply: (p) => { p.maxHp += 25; p.heal(25); } },
  { id: "armor", icon: "◈", name: "Giáp Đá", desc: "Giảm 10% sát thương nhận vào", max: 3,
    apply: (p) => { p.stats.armor += 0.1; } },
  { id: "wings", icon: "➹", name: "Cánh Bão", desc: "+12% tốc độ bay", max: 3,
    apply: (p) => { p.stats.speed *= 1.12; } },
  { id: "trail", icon: "☄", name: "Lướt Hỏa Ngục", desc: "Lướt để lại vệt lửa đốt kẻ địch", max: 1,
    apply: (p) => { p.stats.dashTrail = true; } },
  { id: "gust", icon: "≋", name: "Gió Lốc", desc: "-25% hồi chiêu Lướt", max: 2,
    apply: (p) => { p.stats.dashCooldown *= 0.75; } },
  { id: "cluster", icon: "✺", name: "Trứng Chùm", desc: "Trứng nổ thêm 3 vụ nổ nhỏ", max: 1,
    apply: (p) => { p.stats.mineCluster = true; } },
  { id: "roar", icon: "◎", name: "Gầm Thiên Địa", desc: "Gầm rộng hơn 30%, hồi nhanh hơn 20%", max: 2,
    apply: (p) => { p.stats.roarRadius *= 1.3; p.stats.roarCooldown *= 0.8; } },
  { id: "spikes", icon: "⋔", name: "Đuôi Gai", desc: "Quét đuôi bắn ra 6 gai xuyên", max: 1,
    apply: (p) => { p.stats.sweepSpikes = true; } },
  { id: "magnet", icon: "⊕", name: "Hút Linh Hồn", desc: "+60% tầm hút kinh nghiệm", max: 2,
    apply: (p) => { p.stats.pickupRadius *= 1.6; } },
  { id: "vamp", icon: "♥", name: "Huyết Long", desc: "Hồi 2 máu mỗi lần hạ gục", max: 3,
    apply: (p) => { p.stats.lifesteal += 2; } },
  { id: "nova", icon: "✷", name: "Quá Nhiệt Bùng Nổ", desc: "Khi quá nhiệt, phát nổ vòng lửa quanh thân", max: 1,
    apply: (p) => { p.stats.overheatNova = true; } }
];

// Thẻ dự phòng khi đã nâng tối đa mọi thứ: không bao giờ hết thẻ.
const FALLBACK = { id: "temper", icon: "✦", name: "Tôi Luyện", desc: "+10 máu tối đa, +5% sát thương", max: Infinity,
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
