// Màn hình vào trận, bảng chọn nâng cấp (không dừng game), màn hình gục ngã.

const $ = (id) => document.getElementById(id);

export class Menus {
  constructor() {
    this.start = $("start-modal");
    this.death = $("death-modal");
    this.upgrade = $("upgrade-panel");
    this.cards = $("upgrade-cards");
    this.nameInput = $("name-input");
    this.status = $("start-status");
    this.choicesKey = "";
    this.choices = [];
    this.onPick = null;
    this.nameInput.value = localStorage.getItem("dragon-name") || "";
  }

  showStart(onJoin) {
    this.start.classList.remove("hidden");
    this.nameInput.focus();
    const go = () => {
      const name = this.nameInput.value.trim();
      localStorage.setItem("dragon-name", name);
      onJoin(name);
    };
    $("start-btn").onclick = go;
    this.nameInput.onkeydown = (e) => e.key === "Enter" && go();
  }

  setStatus(text) {
    this.status.textContent = text;
  }

  hideStart() {
    this.start.classList.add("hidden");
  }

  get startVisible() {
    return !this.start.classList.contains("hidden");
  }

  /** Cập nhật bảng nâng cấp từ snapshot (chỉ dựng lại khi lựa chọn đổi). */
  setChoices(choices, level, onPick) {
    this.onPick = onPick;
    const key = choices ? choices.map((c) => c.id).join() + level : "";
    if (key === this.choicesKey) return;
    this.choicesKey = key;
    this.choices = choices || [];
    this.upgrade.classList.toggle("hidden", !choices);
    if (!choices) return;
    $("upgrade-level").textContent = level;
    this.cards.innerHTML = "";
    choices.forEach((u, i) => {
      const card = document.createElement("button");
      card.className = "card";
      card.innerHTML = `<span class="hotkey">${i + 1}</span><span class="icon">${u.icon}</span>
        <span class="title">${u.name}</span><span class="desc">${u.desc}</span>`;
      card.onpointerdown = (e) => {
        e.stopPropagation();
        this.pick(i);
      };
      this.cards.appendChild(card);
    });
  }

  pick(i) {
    const u = this.choices[i];
    if (u && this.onPick) this.onPick(u.id);
  }

  showDeath(info, onRespawn) {
    if (!this.death.classList.contains("hidden")) return;
    $("death-by").textContent = info?.by ?? "?";
    $("death-level").textContent = info?.level ?? 1;
    $("death-xp").textContent = info?.xp ?? 0;
    $("respawn-btn").onclick = onRespawn;
    this.death.classList.remove("hidden");
  }

  hideDeath() {
    this.death.classList.add("hidden");
  }

  get deathVisible() {
    return !this.death.classList.contains("hidden");
  }
}
