// Sự kiện bản đồ ngẫu nhiên: báo trước vài giây rồi thay đổi luật chơi tạm thời.
import { CONFIG } from "../config.js";
import { TAU, pick, rand } from "../core/math.js";
import { isBlocked } from "./physics.js";

const EVENTS = {
  meteor: {
    title: "Mưa Thiên Thạch",
    desc: "Tránh các vòng đỏ, thiên thạch đốt cả Rồng Băng!",
    duration: 8,
    start(g, st) { st.next = 0; },
    update(g, st, dt) {
      st.next -= dt;
      if (st.next > 0) return;
      st.next = 0.28;
      // Một nửa rơi gần người chơi, nửa còn lại ngẫu nhiên
      const near = Math.random() < 0.5;
      const a = rand(0, TAU);
      const r = near ? rand(0, 260) : Math.sqrt(Math.random()) * (g.arena.radius - 100);
      const x = (near ? g.player.x : 0) + Math.cos(a) * r;
      const y = (near ? g.player.y : 0) + Math.sin(a) * r;
      g.hazards.push({ kind: "meteor", x, y, radius: 85, damage: 26, life: 1.3, max: 1.3 });
    }
  },

  blizzard: {
    title: "Bão Tuyết",
    desc: "Mọi thứ chậm lại, nhưng lửa của bạn nguội nhanh gấp đôi",
    duration: 12,
    start(g) {
      g.mods.playerSpeedMult = 0.75;
      g.mods.enemySpeedMult = 0.8;
      g.mods.heatCoolMult = 2;
      g.mods.blizzard = true;
    },
    end(g) {
      g.mods.playerSpeedMult = 1;
      g.mods.enemySpeedMult = 1;
      g.mods.heatCoolMult = 1;
      g.mods.blizzard = false;
    }
  },

  shrink: {
    title: "Vòng Bo Băng Giá",
    desc: "Đấu trường thu hẹp, đứng ngoài vòng sẽ mất máu",
    duration: 14,
    start(g) { g.arena.safeTarget = g.arena.radius * 0.45; },
    end(g) { g.arena.safeTarget = g.arena.radius; }
  },

  lava: {
    title: "Mạch Dung Nham",
    desc: "Dung nham phun trào, đốt bất kỳ ai đứng lên",
    duration: 16,
    start(g) {
      for (let i = 0; i < 7; i++) {
        let x = 0, y = 0;
        for (let k = 0; k < 20; k++) {
          const a = rand(0, TAU);
          const r = rand(200, g.arena.radius - 150);
          x = Math.cos(a) * r;
          y = Math.sin(a) * r;
          if (!isBlocked(g, x, y, 90) && Math.hypot(x - g.player.x, y - g.player.y) > 180) break;
        }
        g.hazards.push({ kind: "lava", x, y, radius: rand(80, 140), dps: 22, life: 16, max: 16 });
      }
    }
  },

  treasure: {
    title: "Trứng Rồng Vàng",
    desc: "Nhặt trứng để nâng cấp miễn phí. Rồng Băng cũng hung hãn hơn!",
    duration: 15,
    start(g) {
      const p = { x: 0, y: 0 };
      for (let k = 0; k < 30; k++) {
        const a = rand(0, TAU);
        const r = rand(500, g.arena.radius - 150);
        p.x = Math.cos(a) * r;
        p.y = Math.sin(a) * r;
        if (!isBlocked(g, p.x, p.y, 40) && Math.hypot(p.x - g.player.x, p.y - g.player.y) > 450) break;
      }
      g.pickups.spawnTreasure(p.x, p.y);
      g.mods.enemySpeedMult = 1.25;
    },
    end(g) { g.mods.enemySpeedMult = 1; }
  },

  hunter: {
    title: "Thợ Săn Xuất Hiện",
    desc: "Một Rồng Băng tinh anh đang săn bạn",
    duration: 3,
    start(g) {
      const type = pick(["charger", "sniper", "grunt"]);
      const pos = g.waves.findSpawnPoint(650);
      const e = g.waves.spawnEnemy(type, pos.x, pos.y);
      e.makeElite(g.waves.wave >= 6 ? 3 : 2);
      e.maxHp = e.hp = e.maxHp * 1.5;
      e.isHunter = true;
    }
  }
};

export class EventManager {
  constructor(game) {
    this.game = game;
    this.reset();
  }

  reset() {
    this.timer = rand(...CONFIG.events.interval);
    this.pending = null;
    this.active = null;
    this.last = null;
  }

  update(dt) {
    const g = this.game;

    if (this.active) {
      const ev = EVENTS[this.active.id];
      this.active.time -= dt;
      ev.update?.(g, this.active.state, dt);
      if (this.active.time <= 0) {
        ev.end?.(g, this.active.state);
        this.active = null;
      }
      return;
    }

    if (this.pending) {
      this.pending.time -= dt;
      if (this.pending.time <= 0) this.begin(this.pending.id);
      return;
    }

    if (g.waves.wave < CONFIG.events.firstAtWave || g.waves.state !== "active") return;
    this.timer -= dt;
    if (this.timer <= 0) {
      const options = Object.keys(EVENTS).filter((k) => k !== this.last);
      const id = pick(options);
      this.pending = { id, time: CONFIG.events.warning };
      g.hud.eventWarning(`Sắp tới: ${EVENTS[id].title}`, EVENTS[id].desc, CONFIG.events.warning);
    }
  }

  begin(id) {
    const ev = EVENTS[id];
    this.pending = null;
    this.last = id;
    this.active = { id, time: ev.duration, state: {} };
    ev.start?.(this.game, this.active.state);
    this.game.hud.eventActive(ev.title, ev.duration);
    this.timer = rand(...CONFIG.events.interval);
  }

  /** Kết thúc ngay sự kiện đang chạy (khi chơi lại). */
  cancel() {
    if (this.active) EVENTS[this.active.id].end?.(this.game, this.active.state);
    this.reset();
  }
}
