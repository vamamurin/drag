// Vẽ toàn bộ thế giới lên canvas. Chỉ đọc trạng thái game, không thay đổi nó.
import { TAU } from "/shared/math.js";
import { drawDragon } from "./dragonSprite.js";

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.snow = Array.from({ length: 160 }, () => ({ x: Math.random(), y: Math.random(), s: 1 + Math.random() * 2.5, v: 0.3 + Math.random() * 0.6 }));
  }

  /** game = { state, camera, effects, input, time, aim } */
  draw(game) {
    const { ctx, canvas } = this;
    const cam = game.camera;
    const st = game.state;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#06090f";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    cam.apply(ctx);
    this.drawArena(game);
    this.drawHazards(game);
    this.drawRocks(game);
    this.drawPickups(game);
    this.drawMines(game);
    this.drawTelegraphs(game);
    for (const e of st.enemies.values()) this.drawEnemy(game, e);
    for (const p of st.players.values()) this.drawPlayer(game, p);
    this.drawSweeps(game);
    this.drawProjectiles(game);
    this.drawEffects(game);
    this.drawAim(game);

    ctx.setTransform(cam.dpr, 0, 0, cam.dpr, 0, 0);
    this.drawScreenOverlay(game);
  }

  drawArena(game) {
    const { ctx } = this;
    const R = game.state.arena.radius;

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, TAU);
    ctx.fillStyle = "#0e1520";
    ctx.fill();
    ctx.clip();

    // Lưới nền
    ctx.strokeStyle = "rgba(120,160,220,0.06)";
    ctx.lineWidth = 2;
    const step = 100;
    ctx.beginPath();
    for (let x = -R; x <= R; x += step) {
      ctx.moveTo(x, -R);
      ctx.lineTo(x, R);
    }
    for (let y = -R; y <= R; y += step) {
      ctx.moveTo(-R, y);
      ctx.lineTo(R, y);
    }
    ctx.stroke();

    // Vòng bo
    const safe = game.state.arena.safeRadius;
    if (safe < R - 2) {
      ctx.fillStyle = "rgba(125,211,252,0.16)";
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, TAU);
      ctx.arc(0, 0, safe, 0, TAU, true);
      ctx.fill();
      ctx.strokeStyle = "#7dd3fc";
      ctx.lineWidth = 5;
      ctx.setLineDash([24, 14]);
      ctx.beginPath();
      ctx.arc(0, 0, safe, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    ctx.strokeStyle = "rgba(255,148,77,0.55)";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, TAU);
    ctx.stroke();
  }

  drawRocks(game) {
    const { ctx } = this;
    for (const r of game.state.rocks) {
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(r.x + 8, r.y + 10, r.radius, r.radius * 0.9, 0, 0, TAU);
      ctx.fill();

      ctx.fillStyle = "#2a3444";
      ctx.strokeStyle = "#3d4a5e";
      ctx.lineWidth = 4;
      ctx.beginPath();
      r.shape.forEach((k, i) => {
        const a = (TAU * i) / r.shape.length;
        const px = r.x + Math.cos(a) * r.radius * k;
        const py = r.y + Math.sin(a) * r.radius * k;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  drawHazards(game) {
    const { ctx } = this;
    for (const h of game.state.hazards) {
      if (h.kind === "lava") {
        const fadeIn = Math.min(1, h.age / 0.8);
        const fadeOut = Math.min(1, h.life / 1);
        const pulse = 0.85 + Math.sin(game.time * 4 + h.x) * 0.15;
        ctx.globalAlpha = fadeIn * fadeOut;
        const g = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, h.radius);
        g.addColorStop(0, "#ffd166");
        g.addColorStop(0.5, "#ff6b35");
        g.addColorStop(1, "rgba(200,40,20,0.15)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius * pulse, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (h.kind === "fireTrail") {
        ctx.globalAlpha = Math.min(1, h.life) * 0.5;
        ctx.fillStyle = "#ff6b35";
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius * 0.8, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (h.kind === "meteor") {
        const t = 1 - h.life / h.max;
        ctx.strokeStyle = "rgba(255,77,77,0.9)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = "rgba(255,77,77,0.22)";
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius * t, 0, TAU);
        ctx.fill();
        // Thiên thạch đang rơi
        const fall = (1 - t) * 400;
        ctx.fillStyle = "#ffb84d";
        ctx.beginPath();
        ctx.arc(h.x - fall * 0.5, h.y - fall, 10 + t * 8, 0, TAU);
        ctx.fill();
      }
    }
  }

  drawPickups(game) {
    const { ctx } = this;
    for (const it of game.state.pickups) {
      if (it.kind === "xp") {
        ctx.fillStyle = "rgba(128,237,153,0.3)";
        ctx.beginPath();
        ctx.arc(it.x, it.y, it.radius * 1.8, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#80ed99";
        ctx.beginPath();
        ctx.arc(it.x, it.y, it.radius, 0, TAU);
        ctx.fill();
      } else {
        const bob = Math.sin(game.time * 4) * 4;
        ctx.fillStyle = "rgba(255,209,102,0.25)";
        ctx.beginPath();
        ctx.arc(it.x, it.y, 40 + Math.sin(game.time * 6) * 6, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#ffd166";
        ctx.strokeStyle = "#fff3b0";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(it.x, it.y + bob, 14, 19, 0, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  drawMines(game) {
    const { ctx } = this;
    for (const m of game.state.mines) {
      // Trứng của người khác gần như vô hình: bẫy PvP
      ctx.globalAlpha = m.owner === game.state.myId ? 1 : 0.22;
      const blink = Math.floor(game.time * (m.age > 8 ? 12 : 4)) % 2 === 0;
      ctx.fillStyle = "#ff9e00";
      ctx.strokeStyle = blink ? "#ff4d4d" : "#fff3b0";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(m.x, m.y, m.radius * 0.85, m.radius, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  drawTelegraphs(game) {
    const { ctx } = this;
    for (const e of game.state.enemies.values()) {
      if (!e.windup) continue;
      const len = e.type === "boss" ? 600 : 340;
      ctx.strokeStyle = `rgba(255,77,77,${0.35 + Math.sin(game.time * 30) * 0.2})`;
      ctx.lineWidth = e.radius * 1.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x + Math.cos(e.lockedAngle) * len, e.y + Math.sin(e.lockedAngle) * len);
      ctx.stroke();
      ctx.lineCap = "butt";
    }
  }

  drawEnemy(game, e) {
    const { ctx } = this;
    if (e.isElite) {
      ctx.strokeStyle = e.eliteColor;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.5 + Math.sin(game.time * 6) * 0.25;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius * 1.9, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (e.frostAura) {
      ctx.fillStyle = "rgba(125,249,255,0.08)";
      ctx.beginPath();
      ctx.arc(e.x, e.y, 170, 0, TAU);
      ctx.fill();
    }
    drawDragon(ctx, e, game.time);

    if (e.stun > 0) {
      ctx.fillStyle = "#ffe066";
      for (let i = 0; i < 3; i++) {
        const a = game.time * 6 + (TAU * i) / 3;
        ctx.beginPath();
        ctx.arc(e.x + Math.cos(a) * e.radius, e.y - e.radius * 1.4 + Math.sin(a) * 5, 3, 0, TAU);
        ctx.fill();
      }
    }

    // Thanh máu (luôn hiện với boss & tinh anh)
    if (e.hp < e.maxHp || e.isElite || e.type === "boss") {
      const w = e.type === "boss" ? 140 : e.radius * 2.4;
      const y = e.y - e.radius * 1.9 - 10;
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(e.x - w / 2, y, w, 5);
      ctx.fillStyle = e.isElite ? e.eliteColor : "#38bdf8";
      ctx.fillRect(e.x - w / 2, y, (w * e.hp) / e.maxHp, 5);
      if (e.isElite || e.type === "boss") {
        ctx.font = "bold 12px system-ui";
        ctx.textAlign = "center";
        ctx.fillStyle = e.isHunter ? "#ff6b6b" : "#e6edf3";
        ctx.fillText(e.isHunter ? `☠ ${e.displayName}` : e.displayName, e.x, y - 6);
      }
    }
  }

  drawPlayer(game, p) {
    const { ctx } = this;
    const isMe = p.id === game.state.myId;
    const st = game.state;
    if (p.invuln && !isMe) {
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 1.9, 0, TAU);
      ctx.stroke();
    }
    drawDragon(ctx, p, game.time);

    // Tên, cấp, thanh máu
    const y = p.y - p.radius * 2 - 8;
    const w = Math.max(50, p.radius * 2.6);
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(p.x - w / 2, y, w, 5);
    ctx.fillStyle = isMe ? "#ff6b6b" : "#ffb84d";
    ctx.fillRect(p.x - w / 2, y, (w * p.hp) / p.maxHp, 5);
    ctx.font = "bold 13px system-ui";
    ctx.textAlign = "center";
    const crown = p.id === st.leaderId ? "♛ " : "";
    const bounty = st.marks.some((m) => m[0] === "bounty" && m[3] === p.id) ? "☠ " : "";
    ctx.fillStyle = isMe ? "#ffffff" : "#ffe0c0";
    ctx.fillText(`${bounty}${crown}${p.name} · ${p.level}`, p.x, y - 6);
  }

  drawSweeps(game) {
    const { ctx } = this;
    for (const s of game.state.sweeps) {
      const t = s.life / s.max;
      ctx.fillStyle = `rgba(0,245,212,${0.35 * t})`;
      ctx.strokeStyle = `rgba(0,245,212,${0.9 * t})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.arc(s.x, s.y, s.radius * (1.1 - t * 0.3), s.angle - s.arc / 2, s.angle + s.arc / 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  drawProjectiles(game) {
    const { ctx } = this;
    for (const p of game.state.projectiles) {
      if (p.kind === "fire") {
        ctx.fillStyle = "rgba(255,77,77,0.45)";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 1.9, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#ffe066";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, TAU);
        ctx.fill();
      } else {
        const a = Math.atan2(p.vy, p.vx);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(a);
        ctx.fillStyle = p.kind === "spike" ? "#ffb84d" : "#e0f2fe";
        ctx.strokeStyle = p.kind === "spike" ? "#ff4d4d" : "#38bdf8";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.radius * 2, 0);
        ctx.lineTo(-p.radius, -p.radius * 0.8);
        ctx.lineTo(-p.radius * 0.4, 0);
        ctx.lineTo(-p.radius, p.radius * 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  drawEffects(game) {
    const { ctx } = this;
    const fx = game.effects;
    for (const p of fx.particles) {
      ctx.globalAlpha = p.life / p.max;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * (p.life / p.max)), 0, TAU);
      ctx.fill();
    }
    for (const r of fx.rings) {
      ctx.globalAlpha = r.life / r.max;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.width;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, TAU);
      ctx.stroke();
    }
    ctx.textAlign = "center";
    for (const t of fx.texts) {
      ctx.globalAlpha = Math.min(1, (t.life / t.max) * 2);
      ctx.font = `bold ${t.size}px system-ui`;
      ctx.fillStyle = t.color;
      ctx.fillText(t.str, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  drawAim(game) {
    const you = game.state.you;
    if (!you || you.dead) return;
    const { ctx } = this;
    const m = game.camera.screenToWorld(game.input.mouse.x, game.input.mouse.y);
    ctx.strokeStyle = you.oh ? "rgba(255,77,77,0.8)" : "rgba(255,224,102,0.7)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(m.x, m.y, 10, 0, TAU);
    ctx.moveTo(m.x - 16, m.y);
    ctx.lineTo(m.x - 5, m.y);
    ctx.moveTo(m.x + 5, m.y);
    ctx.lineTo(m.x + 16, m.y);
    ctx.stroke();
  }

  drawScreenOverlay(game) {
    const { ctx } = this;
    const w = game.camera.w;
    const h = game.camera.h;

    if (game.state.blizzard) {
      ctx.fillStyle = "rgba(180,220,255,0.12)";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      for (const s of this.snow) {
        s.y += s.v * 0.006;
        s.x += 0.003 * s.v;
        if (s.y > 1) s.y -= 1;
        if (s.x > 1) s.x -= 1;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.s, 0, TAU);
        ctx.fill();
      }
    }

    // Viền đỏ khi máu thấp
    const p = game.state.you;
    if (p && !p.dead && p.hp / p.maxHp < 0.3) {
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.7);
      g.addColorStop(0, "rgba(255,0,0,0)");
      g.addColorStop(1, `rgba(255,0,0,${0.25 + Math.sin(game.time * 5) * 0.1})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  }
}
