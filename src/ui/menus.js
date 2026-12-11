// Các màn hình phủ: bắt đầu, chọn nâng cấp, tạm dừng, thua cuộc.
import { formatTime } from "../core/math.js";

const $ = (id) => document.getElementById(id);

export class Menus {
  constructor() {
    this.start = $("start-modal");
    this.upgrade = $("upgrade-modal");
    this.pause = $("pause-modal");
    this.over = $("gameover-modal");
    this.cards = $("upgrade-cards");
    this.choices = [];
    this.onPick = null;
  }

  hideAll() {
    for (const m of [this.start, this.upgrade, this.pause, this.over]) m.classList.add("hidden");
  }

  showStart(onStart) {
    this.start.classList.remove("hidden");
    $("start-btn").onclick = onStart;
  }

  showUpgrades(choices, level, onPick) {
    this.choices = choices;
    this.onPick = onPick;
    $("upgrade-level").textContent = level;
    this.cards.innerHTML = "";
    choices.forEach((u, i) => {
      const card = document.createElement("button");
      card.className = "card";
      card.innerHTML = `
        <span class="hotkey">${i + 1}</span>
        <span class="icon">${u.icon}</span>
        <span class="title">${u.name}</span>
        <span class="desc">${u.desc}</span>`;
      card.onclick = () => this.pick(i);
      this.cards.appendChild(card);
    });
    this.upgrade.classList.remove("hidden");
  }

  pick(i) {
    const u = this.choices[i];
    if (!u || !this.onPick) return;
    const cb = this.onPick;
    this.onPick = null;
    this.upgrade.classList.add("hidden");
    cb(u);
  }

  setPaused(paused) {
    this.pause.classList.toggle("hidden", !paused);
  }

  showGameOver(game, onRestart) {
    $("final-time").textContent = formatTime(game.stats.time);
    $("final-wave").textContent = game.waves.wave;
    $("final-level").textContent = game.player.level;
    $("final-kills").textContent = game.stats.kills;
    $("restart-btn").onclick = onRestart;
    this.over.classList.remove("hidden");
  }
}
