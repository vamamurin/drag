// Vẽ một con rồng bằng hình học thuần: đuôi, cánh vỗ, thân, đầu có sừng.

export function drawDragon(ctx, d, time) {
  const r = d.radius;
  const pal = d.palette;
  const flash = d.hitFlash > 0;

  ctx.save();
  if (d.invuln > 0 && d.isPlayer && Math.floor(time * 20) % 2 === 0) ctx.globalAlpha = 0.45;

  // Bóng đổ
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath();
  ctx.ellipse(d.x + 6, d.y + r * 0.9, r * 1.1, r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  // Đuôi
  const n = d.tail.length;
  for (let i = n - 1; i >= 0; i--) {
    const s = d.tail[i];
    const k = 1 - i / n;
    ctx.fillStyle = flash ? "#fff" : pal.body;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r * (0.18 + 0.42 * k), 0, Math.PI * 2);
    ctx.fill();
  }
  // Mũi đuôi
  const tip = d.tail[n - 1];
  const prev = d.tail[n - 2];
  const ta = Math.atan2(tip.y - prev.y, tip.x - prev.x);
  ctx.save();
  ctx.translate(tip.x, tip.y);
  ctx.rotate(ta);
  ctx.fillStyle = pal.belly;
  ctx.beginPath();
  ctx.moveTo(r * 0.55, 0);
  ctx.lineTo(-r * 0.1, -r * 0.3);
  ctx.lineTo(-r * 0.1, r * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Cánh + thân theo hướng bodyAngle
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(d.bodyAngle);
  const flap = Math.sin(d.wingPhase);
  for (const side of [-1, 1]) {
    ctx.fillStyle = flash ? "rgba(255,255,255,0.8)" : pal.wing;
    ctx.strokeStyle = pal.body;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r * 0.2, side * r * 0.3);
    ctx.lineTo(-r * 0.2, side * r * (1.7 + flap * 0.45));
    ctx.lineTo(-r * 0.75, side * r * (1.35 + flap * 0.35));
    ctx.lineTo(-r * 1.05, side * r * (1.5 + flap * 0.3));
    ctx.lineTo(-r * 0.6, side * r * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = flash ? "#fff" : pal.body;
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 0.68, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flash ? "#fff" : pal.belly;
  ctx.globalAlpha *= 0.55;
  ctx.beginPath();
  ctx.ellipse(r * 0.05, 0, r * 0.6, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Đầu nhìn theo hướng ngắm
  const hx = d.x + Math.cos(d.angle) * r * 0.85;
  const hy = d.y + Math.sin(d.angle) * r * 0.85;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(d.angle);
  // sừng
  ctx.fillStyle = pal.belly;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, side * r * 0.3);
    ctx.lineTo(-r * 0.75, side * r * 0.62);
    ctx.lineTo(-r * 0.05, side * r * 0.12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = flash ? "#fff" : pal.head;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.6, r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  // mõm
  ctx.beginPath();
  ctx.ellipse(r * 0.45, 0, r * 0.32, r * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  // mắt
  ctx.fillStyle = pal.eye;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(r * 0.12, side * r * 0.2, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.restore();
}
