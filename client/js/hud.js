// Giao diện DOM: máu/nhiệt/kinh nghiệm, kỹ năng, bảng xếp hạng, bảng tin hạ gục, banner, minimap.
import { ABILITIES, CONFIG } from "/shared/config.js";
import { TAU } from "/shared/math.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export class Hud {
  constructor() {
    this.el = {
      hpFill: $("hp-fill"), hpText: $("hp-text"),
      heatFill: $("heat-fill"), heatText: $("heat-text"),
      xpFill: $("xp-fill"), level: $("level"), kills: $("kills"),
      banner: $("banner"), bannerTitle: $("banner-title"), bannerSub: $("banner-sub"),
      event: $("event-chip"), abilities: $("abilities"), board: $("board"), feed: $("feed")
    };
    this.minimap = $("minimap").getContext("2d");
    this.bannerTimer = 0;

    this.slots = ABILITIES.map((a) => {
      const slot = document.createElement("div");
      slot.className = "ability";
      slot.innerHTML = `<div class="cd"></div><span class="name">${a.name}</span><span class="key">${a.key}</span>`;
      this.el.abilities.appendChild(slot);
      return { slot, cd: slot.querySelector(".cd") };
    });
  }

  banner(title, sub = "", duration = 2, warn = false) {
    this.el.bannerTitle.textContent = title;
    this.el.bannerSub.textContent = sub;
    this.el.banner.classList.add("show");
    this.el.banner.classList.toggle("warn", !!warn);
    this.bannerTimer = duration;
  }

  feed(killer, victim, xp) {
    const row = document.createElement("div");
    row.innerHTML = killer
      ? `<b>${esc(killer)}</b> hạ <b>${esc(victim)}</b> <i>+${xp} KN</i>`
      : `<b>${esc(victim)}</b> đã gục ngã`;
    this.el.feed.prepend(row);
    while (this.el.feed.children.length > 5) this.el.feed.lastChild.remove();
    setTimeout(() => row.remove(), 7000);
  }


  update(state, dt) {
    const e = this.el;
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) e.banner.classList.remove("show", "warn");
    }

    if (state.event) {
      e.event.textContent = `⚠ ${state.event.title} · ${state.event.time}s`;
      e.event.classList.add("show");
    } else e.event.classList.remove("show");

    const y = state.you;
    if (!y) return;
    e.hpFill.style.width = `${(100 * y.hp) / y.maxHp}%`;
    e.hpText.textContent = `${Math.ceil(y.hp)} / ${y.maxHp}`;
    e.heatFill.style.width = `${(100 * y.heat) / CONFIG.player.heat.max}%`;
    e.heatFill.classList.toggle("over", y.oh);
    e.heatText.textContent = y.oh ? "QUÁ NHIỆT" : "Nhiệt";
    e.xpFill.style.width = `${(100 * y.xp) / y.xpN}%`;
    e.level.textContent = y.lvl;
    e.kills.textContent = y.kills;

    this.slots.forEach((s, i) => {
      let frac = y.cd[i];
      if (i === 0 && y.oh) frac = 1;
      s.cd.style.height = `${Math.max(0, Math.min(1, frac)) * 100}%`;
      s.slot.classList.toggle("ready", frac <= 0);
    });

    this.renderBoard(state);
    this.drawMinimap(state);
  }

  renderBoard(state) {
    const key = JSON.stringify(state.board) + state.myId;
    if (key === this.lastBoard) return;
    this.lastBoard = key;
    this.el.board.innerHTML = "<h4>Bảng xếp hạng</h4>" + state.board
      .map(([id, name, lvl, kills], i) =>
        `<div class="${id === state.myId ? "me" : ""}"><span>${i === 0 ? "♛" : i + 1}. ${esc(name)}</span><span>Cấp ${lvl} · ${kills} hạ</span></div>`)
      .join("");
  }

  drawMinimap(state) {
    const ctx = this.minimap;
    const size = ctx.canvas.width;
    const R = state.arena.radius;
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

    // Vùng nguy hiểm tăng dần vào tâm
    ctx.fillStyle = "rgba(56,189,248,0.08)";
    ctx.beginPath();
    ctx.arc(0, 0, R * k * 0.45, 0, TAU);
    ctx.fill();

    if (state.arena.safeRadius < R - 2) {
      ctx.strokeStyle = "#7dd3fc";
      ctx.beginPath();
      ctx.arc(0, 0, state.arena.safeRadius * k, 0, TAU);
      ctx.stroke();
    }
    ctx.fillStyle = "#3d4a5e";
    for (const r of state.rocks) {
      ctx.beginPath();
      ctx.arc(r.x * k, r.y * k, Math.max(1.5, r.radius * k), 0, TAU);
      ctx.fill();
    }
    // Chỉ thấy người chơi khác khi họ ở gần (trong snapshot), trừ khi bị truy nã
    for (const p of state.players.values()) {
      if (p.id === state.myId) continue;
      ctx.fillStyle = "#ffb84d";
      ctx.beginPath();
      ctx.arc(p.x * k, p.y * k, 3, 0, TAU);
      ctx.fill();
    }
    for (const [kind, x, y] of state.marks) {
      ctx.fillStyle = kind === "boss" ? "#38bdf8" : kind === "egg" ? "#ffd166" : "#ff4d4d";
      ctx.beginPath();
      ctx.arc(x * k, y * k, kind === "boss" ? 6 : 4.5, 0, TAU);
      ctx.fill();
    }
    const me = state.me;
    if (me) {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(me.x * k, me.y * k, 3.5, 0, TAU);
      ctx.fill();
    }
  }
}
