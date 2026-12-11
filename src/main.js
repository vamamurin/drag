// Điểm vào: tạo game, theo dõi kích thước cửa sổ, chạy vòng lặp.
import { Game } from "./game.js";

const canvas = document.getElementById("game");
const game = new Game(canvas);

const fit = () => game.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1));
addEventListener("resize", fit);
fit();

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); // tránh nhảy cóc khi tab bị ẩn
  last = now;
  game.frame(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Tiện debug trong console
window.game = game;
