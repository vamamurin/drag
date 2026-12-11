// Điểm vào client: đọc input → gửi server; nhận snapshot → làm mượt → vẽ.
import { rand } from "/shared/math.js";
import { Camera } from "./camera.js";
import { Effects } from "./effects.js";
import { Hud } from "./hud.js";
import { Input } from "./input.js";
import { Menus } from "./menus.js";
import { Net } from "./net.js";
import { Renderer } from "./renderer.js";
import { ClientState } from "./state.js";

const canvas = document.getElementById("game");
const input = new Input(canvas);
const camera = new Camera();
const renderer = new Renderer(canvas);
const effects = new Effects();
const hud = new Hud();
const menus = new Menus();
let state = new ClientState();
const view = { state, camera, effects, input, time: 0 };

const INPUT_RATE = 1000 / 30;
let lastInputSent = 0;
let pendingActions = new Set();
let joined = false;

const net = new Net({
  welcome(msg) {
    state = new ClientState();
    view.state = state;
    state.welcome(msg);
    joined = true;
    menus.hideStart();
  },
  snapshot(msg) {
    const events = state.apply(msg);
    for (const ev of events) playFx(ev);
    const me = state.me;
    if (me && !view.camInit) {
      camera.snap(me.x, me.y);
      view.camInit = true;
    }
  },
  close() {
    joined = false;
    menus.showStart(join);
    menus.setStatus("Mất kết nối tới server. Nhập tên và thử lại.");
  },
  full() {
    menus.setStatus("Server đã đầy người chơi.");
  }
});

function join(name) {
  menus.setStatus("Đang kết nối...");
  view.camInit = false;
  net.connect(name);
}
menus.showStart(join);

function playFx(ev) {
  switch (ev[0]) {
    case "burst": effects.burst(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6], ev[7]); break;
    case "ring": effects.ring(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6]); break;
    case "text": effects.text(ev[1], ev[2], ev[3], ev[4], ev[5]); break;
    case "sweep": state.sweeps.push({ x: ev[1], y: ev[2], angle: ev[3], arc: ev[4], radius: ev[5], life: 0.22, max: 0.22 }); break;
    case "hit": {
      const v = state.players.get(ev[1]) || state.enemies.get(ev[1]);
      if (v) v.hitFlash = 0.08;
      break;
    }
    case "feed": hud.feed(ev[1], ev[2], ev[3]); break;
    case "shake": camera.shake(ev[1]); break;
    case "banner": hud.banner(ev[1], ev[2], ev[3], ev[4]); break;
  }
}

function fit() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  camera.resize(innerWidth, innerHeight, dpr);
}
addEventListener("resize", fit);
fit();

function handleInput(now) {
  const you = state.you;
  const me = state.me;
  if (!joined || !you) return;

  if (you.dead) {
    menus.showDeath(you.death, respawn);
    if (input.wasPressed("Enter", "Space")) respawn();
    return;
  }
  if (menus.deathVisible) menus.hideDeath();

  // Gom các phím bấm một lần, gửi kèm gói input kế tiếp
  if (input.wasPressed("Space", "ShiftLeft")) pendingActions.add("dash");
  if (input.wasPressed("MouseRight", "KeyR")) pendingActions.add("sweep");
  if (input.wasPressed("KeyQ")) pendingActions.add("mine");
  if (input.wasPressed("KeyE")) pendingActions.add("roar");
  ["Digit1", "Digit2", "Digit3"].forEach((k, i) => input.wasPressed(k) && menus.pick(i));

  // Ngắm tính ngay trên client để đầu rồng phản hồi tức thì
  let aim = 0;
  if (me) {
    const m = camera.screenToWorld(input.mouse.x, input.mouse.y);
    aim = Math.atan2(m.y - me.y, m.x - me.x);
    me.tAngle = me.angle = aim;
  }

  if (now - lastInputSent >= INPUT_RATE || pendingActions.size) {
    lastInputSent = now;
    const ax = input.axis();
    net.send({ t: "i", ax: ax.x, ay: ax.y, aim, fire: input.mouse.left, act: [...pendingActions] });
    pendingActions.clear();
  }

  menus.setChoices(you.choices, you.lvl, (id) => net.send({ t: "pick", id }));
}

function respawn() {
  net.send({ t: "respawn" });
  menus.hideDeath();
  view.camInit = false;
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  view.time += dt;

  handleInput(now);
  state.update(dt);

  // Tia lửa đuôi cầu lửa (chỉ hình ảnh, tạo ở client)
  for (const p of state.projectiles) {
    if (p.kind === "fire" && Math.random() < 0.5) effects.spark(p.x, p.y, rand(-30, 30), rand(-30, 30), "#ffb84d", 3, 0.25);
  }
  for (const p of state.players.values()) {
    if (p.dashing) effects.spark(p.x, p.y, rand(-40, 40), rand(-40, 40), "#ffb84d", 5, 0.3);
    if (p.overheated && Math.random() < 0.3) effects.spark(p.x, p.y - p.radius, rand(-20, 20), -80, "#999", 4, 0.6);
  }
  effects.update(dt);

  const me = state.me;
  const you = state.you;
  if (me) camera.follow(me.x, me.y, dt);
  else if (you) camera.follow(you.x, you.y, dt);
  camera.update(dt);

  if (joined) hud.update(state, dt);
  renderer.draw(view);
  input.endFrame();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
