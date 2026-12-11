// Di chuyển & va chạm với địa hình (đá, biên đấu trường).

export function integrate(e, dt) {
  e.x += e.vx * dt;
  e.y += e.vy * dt;
}

export function resolveTerrain(game, e) {
  for (const r of game.rocks) {
    const dx = e.x - r.x;
    const dy = e.y - r.y;
    const min = r.radius + e.radius;
    const d2 = dx * dx + dy * dy;
    if (d2 < min * min) {
      const d = Math.sqrt(d2) || 1;
      const nx = dx / d;
      const ny = dy / d;
      e.x = r.x + nx * min;
      e.y = r.y + ny * min;
      const vn = e.vx * nx + e.vy * ny;
      if (vn < 0) {
        e.vx -= vn * nx;
        e.vy -= vn * ny;
      }
    }
  }

  const R = game.arena.radius - e.radius;
  const d = Math.hypot(e.x, e.y);
  if (d > R) {
    e.x *= R / d;
    e.y *= R / d;
  }
}

/** Điểm có nằm trong khối đá nào không (dùng khi spawn). */
export function isBlocked(game, x, y, pad = 0) {
  if (Math.hypot(x, y) > game.arena.radius - pad) return true;
  return game.rocks.some((r) => (x - r.x) ** 2 + (y - r.y) ** 2 < (r.radius + pad) ** 2);
}
