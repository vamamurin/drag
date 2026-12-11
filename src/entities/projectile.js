// Đạn: cầu lửa (người chơi), gai đuôi (người chơi), băng tiễn (kẻ địch).

export function makeProjectile({
  x, y, angle, speed, radius, damage, team, life, kind,
  pierce = 0, chain = 0, slow = 0
}) {
  return {
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    speed, radius, damage, team, life, kind,
    pierce, chain, slow,
    hit: new Set(),
    dead: false
  };
}
