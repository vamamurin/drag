// Giao diện DOM: thanh máu/nhiệt/kinh nghiệm, kỹ năng, banner đợt & sự kiện, minimap.
import { CONFIG } from "../config.js";
import { TAU, formatTime } from "../core/math.js";
import { ABILITIES, abilityCooldown } from "../systems/abilities.js";

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor() {
    this.el = {
      hpFill: $("hp-fill"), hpText: $("hp-text"),
      heatFill: $("heat-fill"), heatText: $("heat-text"),
      xpFill: $("xp-fill"), level: $("level"), kills: $("kills"), time: $("time"), wave: $("wave"),
      banner: $("banner"), bannerTitle: $("banner-title"), bannerSub: $("banner-sub"),
      event: $("event-chip"), abilities: $("abilities")
    };
    this.minimap = $("minimap").getContext("2d");
    this.bannerTimer = 0;
    this.eventTimer = 0;

    this.slots = {};
    for (const a of ABILITIES) {
      const slot = document.createElement("div");
      slot.className = "ability";
      slot.innerHTML = `<div class="cd"></div><span class="name">${a.name}</span><span class="key">${a.key}</span>`;
      this.el.abilities.appendChild(slot);
      this.slots[a.id] = { slot, cd: slot.querySelector(".cd") };
    }
  }

  banner(title, sub = "", duration = 2) {
    this.el.bannerTitle.textContent = title;
    this.el.bannerSub.textContent = sub;
    this.el.banner.classList.add("show");
    this.bannerTimer = duration;
  }

  eventWarning(title, desc, duration) {
    this.banner(title, desc, duration);
    this.el.banner.classList.add("warn");
  }

  eventActive(title, duration) {
    this.el.event.textContent = `⚠ ${title}`;
    this.el.event.classList.add("show");
    this.eventTimer = duration;
  }

  reset() {
    this.bannerTimer = this.eventTimer = 0;
    this.el.banner.classList.remove("show", "warn");
    this.el.event.classList.remove("show");
  }

  update(game, dt) {
    const p = game.player;
    const e = this.el;

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) e.banner.classList.remove("show", "warn");
    }
    if (this.eventTimer > 0) {
      this.eventTimer -= dt;
      e.event.dataset.time = Math.ceil(this.eventTimer);
      if (this.eventTimer <= 0) e.event.classList.remove("show");
    }

    e.hpFill.style.width = `${(100 * p.hp) / p.maxHp}%`;
    e.hpText.textContent = `${Math.ceil(p.hp)} / ${Math.round(p.maxHp)}`;
    const heatPct = (100 * p.heat) / CONFIG.player.heat.max;
    e.heatFill.style.width = `${heatPct}%`;
    e.heatFill.classList.toggle("over", p.overheated);
    e.heatText.textContent = p.overheated ? "QUÁ NHIỆT" : "Nhiệt";
    e.xpFill.style.width = `${(100 * p.xp) / p.xpToNext}%`;
    e.level.textContent = p.level;
    e.kills.textContent = game.stats.kills;
    e.time.textContent = formatTime(game.stats.time);
    e.wave.textContent = game.waves.wave;

    for (const a of ABILITIES) {
      const s = this.slots[a.id];
      let frac = p.cd[a.id] / abilityCooldown(p, a.id);
      if (a.id === "fire" && p.overheated) frac = 1;
      s.cd.style.height = `${Math.max(0, Math.min(1, frac)) * 100}%`;
      s.slot.classList.toggle("ready", frac <= 0);
    }

    this.drawMinimap(game);
  }

  drawMinimap(game) {
    const ctx = this.minimap;
    const size = ctx.canvas.width;
    const R = game.arena.radius;
    const k = (size / 2 - 4) / R;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.translate(size / 2, size / 2);

    ctx.fillStyle = "rgba(14,21,32,0.9)";
    ctx.strokeStyle = "rgba(255,148,77,0.6)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, R * k, 0, TAU);
    ctx.fill();
    ctx.stroke();

    if (game.arena.safeRadius < R - 2) {
      ctx.strokeStyle = "#7dd3fc";
      ctx.beginPath();
      ctx.arc(0, 0, game.arena.safeRadius * k, 0, TAU);
      ctx.stroke();
    }

    ctx.fillStyle = "#3d4a5e";
    for (const r of game.rocks) {
      ctx.beginPath();
      ctx.arc(r.x * k, r.y * k, Math.max(2, r.radius * k), 0, TAU);
      ctx.fill();
    }
    for (const h of game.hazards) {
      if (h.kind !== "lava") continue;
      ctx.fillStyle = "rgba(255,107,53,0.7)";
      ctx.beginPath();
      ctx.arc(h.x * k, h.y * k, Math.max(2, h.radius * k), 0, TAU);
      ctx.fill();
    }
    for (const it of game.pickups.items) {
      if (it.kind !== "treasure") continue;
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.arc(it.x * k, it.y * k, 4, 0, TAU);
      ctx.fill();
    }
    for (const e of game.enemies) {
      ctx.fillStyle = e.isElite ? e.eliteColor : "#38bdf8";
      ctx.beginPath();
      ctx.arc(e.x * k, e.y * k, e.type === "boss" ? 5 : 2.2, 0, TAU);
      ctx.fill();
    }
    const p = game.player;
    if (!p.dead) {
      ctx.fillStyle = "#ff6b6b";
      ctx.beginPath();
      ctx.arc(p.x * k, p.y * k, 3.5, 0, TAU);
      ctx.fill();
    }
  }
}
