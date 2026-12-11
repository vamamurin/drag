// Server: phát file tĩnh cho trình duyệt + WebSocket để chơi chung. Chạy: npm start
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import { CONFIG } from "../shared/config.js";
import { World } from "./world.js";

const ROOT = resolve(fileURLToPath(import.meta.url), "../..");
const STATIC = { "/shared/": join(ROOT, "shared"), "/": join(ROOT, "client") };
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon" };
const PORT = Number(process.env.PORT) || CONFIG.net.port;
const HOST = process.env.HOST || "0.0.0.0";

// ---------- HTTP tĩnh ----------
const server = createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const prefix = Object.keys(STATIC).find((p) => url.startsWith(p));
  const base = STATIC[prefix];
  let file = normalize(join(base, url.slice(prefix.length) || "index.html"));
  if (!file.startsWith(base + sep) && file !== base) return send(res, 403, "Forbidden");
  try {
    if (statSync(file).isDirectory()) file = join(file, "index.html");
    statSync(file);
  } catch {
    return send(res, 404, "Not found");
  }
  res.writeHead(200, { "Content-Type": MIME[extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" });
  createReadStream(file).pipe(res);
});
const send = (res, code, text) => { res.writeHead(code, { "Content-Type": "text/plain" }); res.end(text); };

// ---------- Trận đấu ----------
const world = new World();
const clients = new Map(); // ws -> player

const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 4096 });
wss.on("connection", (ws) => {
  if (clients.size >= CONFIG.net.maxPlayers) {
    ws.send(JSON.stringify({ t: "full" }));
    ws.close();
    return;
  }

  ws.on("message", (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (!msg || typeof msg !== "object") return;
    const p = clients.get(ws);

    if (msg.t === "join" && !p) {
      const name = cleanName(msg.name);
      const player = world.addPlayer(name);
      clients.set(ws, player);
      ws.send(JSON.stringify(world.welcomeFor(player)));
      world.spawnPlayer(player);
      world.fx.banner(null, `${name} đã vào đấu trường`, "", 2);
      console.log(`+ ${name} (#${player.id}), ${clients.size} người chơi`);
      return;
    }
    if (!p) return;
    if (msg.t === "i") world.handleInput(p, msg);
    else if (msg.t === "pick") world.pickUpgrade(p, String(msg.id));
    else if (msg.t === "respawn" && p.dead && (!p.deathInfo || world.time - p.deathInfo.at > 1.5)) world.spawnPlayer(p);
  });

  ws.on("close", () => {
    const p = clients.get(ws);
    if (!p) return;
    clients.delete(ws);
    world.removePlayer(p);
    console.log(`- ${p.name}, còn ${clients.size} người chơi`);
  });
});

function cleanName(n) {
  const s = String(n ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, CONFIG.net.maxNameLength);
  return s || `Rồng ${Math.floor(Math.random() * 900 + 100)}`;
}

// ---------- Vòng lặp ----------
const STEP = 1 / CONFIG.net.tickRate;
const SEND_EVERY = Math.round(CONFIG.net.tickRate / CONFIG.net.sendRate);
let tick = 0;
let last = process.hrtime.bigint();
let acc = 0;

setInterval(() => {
  const now = process.hrtime.bigint();
  acc += Math.min(0.25, Number(now - last) / 1e9);
  last = now;
  while (acc >= STEP) {
    acc -= STEP;
    world.step(STEP);
    if (++tick % SEND_EVERY === 0) broadcast();
  }
}, 1000 / CONFIG.net.tickRate);

function broadcast() {
  if (clients.size) {
    const shared = world.buildShared();
    for (const [ws, p] of clients) {
      if (ws.readyState === ws.OPEN && ws.bufferedAmount < 1 << 20) ws.send(JSON.stringify(world.snapshotFor(p, shared)));
    }
  }
  world.fx.flush();
}

server.listen(PORT, HOST, () => {
  console.log(`Hỏa Long Đấu Trường đang chạy trên cổng ${PORT}`);
  console.log(`  Máy này:   http://localhost:${PORT}`);
  for (const list of Object.values(networkInterfaces())) {
    for (const a of list || []) {
      if (a.family === "IPv4" && !a.internal) console.log(`  Mạng LAN:  http://${a.address}:${PORT}`);
    }
  }
});
