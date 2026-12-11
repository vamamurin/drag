// Sự kiện bản đồ ngẫu nhiên: báo trước vài giây rồi thay đổi luật chơi tạm thời cho cả server.
import { CONFIG } from "../../shared/config.js";
import { TAU, pick, rand } from "../../shared/math.js";
import { isBlocked } from "./physics.js";

const alivePlayers = (w) => [...w.players.values()].filter((p) => !p.dead);

const EVENTS = {
  meteor: {
    title: "Mưa Thiên Thạch",
    desc: "Tránh vòng đỏ. Thiên thạch đốt cả quái lẫn người!",
    duration: 10,
    update(w, st, dt) {
      st.next = (st.next ?? 0) - dt;
      if (st.next > 0) return;
      st.next = 0.12;
      const players = alivePlayers(w);
      const near = players.length && Math.random() < 0.55 ? pick(players) : null;
      const a = rand(0, TAU);
      const r = near ? rand(0, 280) : Math.sqrt(Math.random()) * (w.arena.radius - 100);
      const x = (near ? near.x : 0) + Math.cos(a) * r;
      const y = (near ? near.y : 0) + Math.sin(a) * r;
      w.hazards.push({ kind: "meteor", x, y, radius: 85, damage: 26, life: 1.3, max: 1.3, age: 0 });
    }
  },

  blizzard: {
    title: "Bão Tuyết",
    desc: "Mọi thứ chậm lại, nhưng lửa nguội nhanh gấp đôi",
    duration: 14,
    start(w) { Object.assign(w.mods, { playerSpeedMult: 0.75, enemySpeedMult: 0.8, heatCoolMult: 2, blizzard: true }); },
    end(w) { Object.assign(w.mods, { playerSpeedMult: 1, enemySpeedMult: 1, heatCoolMult: 1, blizzard: false }); }
  },

  shrink: {
    title: "Vòng Bo Băng Giá",
    desc: "Đấu trường thu hẹp: mọi người bị dồn vào giữa",
    duration: 18,
    start(w) { w.arena.safeTarget = w.arena.radius * 0.4; },
    end(w) { w.arena.safeTarget = w.arena.radius; }
  },

  lava: {
    title: "Mạch Dung Nham",
    desc: "Dung nham phun trào, đốt bất kỳ ai đứng lên",
    duration: 18,
    start(w) {
      for (let i = 0; i < 12; i++) {
        let x = 0, y = 0;
        for (let k = 0; k < 20; k++) {
          const a = rand(0, TAU);
          const r = rand(200, w.arena.radius - 150);
          x = Math.cos(a) * r;
          y = Math.sin(a) * r;
          if (!isBlocked(w, x, y, 90) && alivePlayers(w).every((p) => Math.hypot(x - p.x, y - p.y) > 180)) break;
        }
        w.hazards.push({ kind: "lava", x, y, radius: rand(80, 150), dps: 22, life: 18, max: 18, age: 0 });
      }
    }
  },

  treasure: {
    title: "Trứng Rồng Vàng",
    desc: "Một quả trứng vàng vừa rơi: ai nhặt được sẽ lên cấp ngay!",
    duration: 3,
    start(w) {
      const pos = w.spawner.findSpawnPoint(500);
      w.pickups.spawnTreasure(pos.x, pos.y);
    }
  },

  bounty: {
    title: "Truy Nã",
    desc: "Kẻ mạnh nhất bị lộ vị trí, hạ hắn được thưởng gấp đôi",
    duration: 25,
    start(w) {
      const leader = w.leader();
      if (!leader) return;
      w.bounty = leader;
      w.fx.banner(null, `Truy nã: ${leader.name}`, `Cấp ${leader.level}, thưởng gấp đôi kinh nghiệm`, 3);
    },
    end(w) { w.bounty = null; }
  },

  hunter: {
    title: "Thợ Săn Xuất Hiện",
    desc: "Một Rồng Băng tinh anh đang săn kẻ mạnh nhất",
    duration: 3,
    start(w) {
      const leader = w.leader();
      if (!leader) return;
      const type = pick(["charger", "sniper", "grunt"]);
      const pos = w.spawner.findSpawnPoint(700);
      const e = w.spawner.spawnEnemy(type, pos.x, pos.y, CONFIG.monsters.maxLevel);
      e.makeElite(leader.level >= 12 ? 3 : 2);
      e.maxHp = e.hp = e.maxHp * 1.5;
      e.huntTarget = leader;
      e.isHunter = true;
      w.fx.banner(leader, "Thợ Săn đang đuổi theo bạn!", "", 2.5);
    }
  }
};

export class EventManager {
  constructor(world) {
    this.world = world;
    this.timer = CONFIG.events.firstAt;
    this.pending = null;
    this.active = null;
    this.last = null;
  }

  /** Thông tin hiển thị cho client. */
  get status() {
    if (this.active) return { title: EVENTS[this.active.id].title, time: this.active.time };
    return null;
  }

  update(dt) {
    const w = this.world;
    if (this.active) {
      const ev = EVENTS[this.active.id];
      this.active.time -= dt;
      ev.update?.(w, this.active.state, dt);
      if (this.active.time <= 0) {
        ev.end?.(w, this.active.state);
        this.active = null;
      }
      return;
    }
    if (this.pending) {
      this.pending.time -= dt;
      if (this.pending.time <= 0) this.begin(this.pending.id);
      return;
    }
    if (alivePlayers(w).length === 0) return;
    this.timer -= dt;
    if (this.timer <= 0) {
      const id = pick(Object.keys(EVENTS).filter((k) => k !== this.last));
      this.pending = { id, time: CONFIG.events.warning };
      w.fx.banner(null, `Sắp tới: ${EVENTS[id].title}`, EVENTS[id].desc, CONFIG.events.warning, true);
    }
  }

  begin(id) {
    const ev = EVENTS[id];
    this.pending = null;
    this.last = id;
    this.active = { id, time: ev.duration, state: {} };
    ev.start?.(this.world, this.active.state);
    this.timer = rand(...CONFIG.events.interval);
  }
}
