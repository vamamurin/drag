# Hỏa Long Đấu Trường

Game PvP nhiều người chơi trên trình duyệt. Săn Rồng Băng để lên cấp, hạ rồng của người chơi khác để cướp toàn bộ kinh nghiệm của họ.

## Chạy server

Cần Node.js 18+.

```bash
npm install
npm start            # mặc định cổng 8000, nghe mọi địa chỉ
PORT=9000 npm start  # đổi cổng
```

Server in ra các địa chỉ LAN, ví dụ `http://192.168.1.9:8000`. Bạn bè cùng mạng chỉ cần mở địa chỉ đó.
Nếu không vào được, mở cổng trên firewall (ví dụ `sudo ufw allow 8000/tcp`).

### Host trên VPS
Chạy giống như trên (nên dùng `pm2` hoặc systemd để tự khởi động lại). Nếu đặt sau Nginx/HTTPS, cần proxy cả WebSocket `/ws`:

```nginx
location / {
  proxy_pass http://127.0.0.1:8000;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
}
```

Client tự dùng `wss://` khi trang chạy trên HTTPS.

## Lối chơi

| Phím | Hành động |
|---|---|
| WASD | Bay |
| Chuột | Ngắm |
| Chuột trái | Phun lửa (tăng **nhiệt**; quá nhiệt thì tắt lửa đến khi nguội) |
| Space / Shift | Lướt, bất tử ngắn |
| Chuột phải / R | Quét đuôi phía sau, đánh bật đạn |
| Q | Trứng nổ: bẫy, người khác gần như không nhìn thấy |
| E | Gầm: đẩy lùi, làm choáng, xoá đạn |
| 1 2 3 | Chọn thẻ nâng cấp (game **không** dừng lại) |

- **Quái = kinh nghiệm.** Càng gần tâm đấu trường, quái càng mạnh (cấp 1–10), càng nhiều tinh anh và cho càng nhiều kinh nghiệm.
- **PvP.** Hạ người chơi khác thì nhận 100% tổng kinh nghiệm của họ, cộng thêm 25% máu. Chết vì quái hoặc môi trường thì rơi 50% kinh nghiệm thành ngọc. Nếu chết vì môi trường trong vòng 4 giây sau khi bị người khác đánh, công hạ gục vẫn tính cho người đó.
- **Chống "vô địch".**
  - Người dẫn đầu (♛) khi bị hạ cho thêm 50% thưởng.
  - Rồng to dần theo cấp nên dễ bị bắn trúng hơn.
  - Sự kiện **Truy Nã** làm lộ vị trí kẻ mạnh nhất cho cả server và thưởng gấp đôi khi hạ được.
  - Sự kiện **Thợ Săn** thả một quái tinh anh đuổi theo kẻ mạnh nhất.
- **Sương mù.** Minimap chỉ hiện người chơi trong tầm nhìn, trừ boss, trứng vàng và mục tiêu bị truy nã.
- **Sự kiện bản đồ** (khoảng 40–65 giây một lần): Mưa Thiên Thạch, Bão Tuyết, Vòng Bo, Dung Nham, Trứng Rồng Vàng, Truy Nã, Thợ Săn.
- **Boss Băng Vương** xuất hiện ở tâm khoảng mỗi 150 giây. Hạ nó sẽ rơi Trứng Rồng Vàng.
- Vừa hồi sinh được miễn nhiễm 3 giây, mất ngay khi bạn tấn công.

## Cấu trúc

```
shared/               Dùng chung server + client
  config.js           TẤT CẢ số liệu cân bằng
  math.js
server/               Node.js: server quyết định mọi thứ (chống gian lận)
  index.js            HTTP tĩnh + WebSocket + vòng lặp 60 tick/giây, gửi 30 snapshot/giây
  world.js            Trạng thái trận, hạ gục PvP, đóng gói snapshot theo tầm nhìn từng người
  entities/           Dragon, Player, Enemy, projectile
  systems/            abilities, ai, combat, physics, spawner, events, upgrades, pickups
client/               Trình duyệt: chỉ gửi input và vẽ
  index.html, css/
  js/main.js          Vòng lặp client, gửi input, phát hiệu ứng
  js/net.js           WebSocket
  js/state.js         Dựng thế giới từ snapshot, làm mượt chuyển động
  js/renderer.js, dragonSprite.js, effects.js, camera.js, input.js, hud.js, menus.js
legacy/test.html      Prototype cũ kiểu rắn
```

Băng thông: khoảng 4 KB mỗi snapshot, tức khoảng 130 KB/s cho mỗi người chơi. Trong LAN thì thoải mái; trên VPS với nhiều người có thể giảm `sendRate` trong `shared/config.js`.
