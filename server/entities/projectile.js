// Đạn: cầu lửa & gai (của người chơi, owner = Player), băng tiễn (của quái, owner = null).

export function makeProjectile({
  x, y, angle, speed, radius, damage, owner = null, life, kind,
  pierce = 0, chain = 0, slow = 0
}) {
  return {
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    speed, radius, damage, owner, life, kind,
    pierce, chain, slow,
    hit: new Set(),
    dead: false
  };
}
