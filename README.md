# Hỏa Long Đấu Trường

Game hành động top-down: điều khiển Rồng Lửa sống sót qua các đợt Rồng Băng, lên cấp, chọn nâng cấp và đánh boss Băng Vương.

## Chạy game

ES modules cần chạy qua HTTP (không mở trực tiếp file):

```bash
python3 -m http.server 8000
# mở http://localhost:8000
```

## Điều khiển

| Phím | Hành động |
|---|---|
| WASD | Bay |
| Chuột | Ngắm |
| Chuột trái | Phun lửa (tăng **nhiệt**; quá nhiệt thì tắt lửa đến khi nguội) |
| Space / Shift | Lướt, bất tử ngắn |
| Chuột phải / R | Quét đuôi phía sau, đánh bật đạn băng |
| Q | Đẻ trứng nổ (mìn) |
| E | Gầm: đẩy lùi, làm choáng, xoá đạn |
| Esc / P | Tạm dừng |

## Cấu trúc

```
index.html            Khung trang + HUD/menu DOM
css/style.css         Giao diện
src/
  main.js             Điểm vào, vòng lặp requestAnimationFrame
  game.js             Điều phối: trạng thái thế giới, thứ tự các hệ thống mỗi frame
  config.js           TẤT CẢ số liệu cân bằng (máu, sát thương, hồi chiêu, đợt...)
  core/               Tiện ích không phụ thuộc game: math, input, camera
  entities/           Dữ liệu thực thể: Dragon (cơ sở), Player, Enemy (+ biến thể tinh anh), projectile
  systems/            Logic gameplay
    abilities.js      Điều khiển & kỹ năng người chơi
    ai.js             Hành vi từng loại Rồng Băng + boss
    combat.js         Sát thương, nổ, đạn, mìn, vùng nguy hiểm, va chạm thân, vòng bo
    physics.js        Di chuyển, va chạm đá & biên
    waves.js          Đợt quái, tỉ lệ tinh anh (chống snowball)
    events.js         Sự kiện bản đồ ngẫu nhiên
    upgrades.js       Thẻ nâng cấp
    pickups.js        Ngọc kinh nghiệm, trứng vàng
    effects.js        Hạt, vòng sóng, chữ sát thương (chỉ hình ảnh)
  render/             Vẽ canvas (chỉ đọc state)
  ui/                 HUD, minimap, các màn hình menu
legacy/test.html      Bản prototype cũ kiểu rắn
```

Quy ước: `render/` và `ui/` không sửa trạng thái game; mọi con số chỉnh ở `config.js`;
thêm nâng cấp/sự kiện/loại quái mới chỉ cần thêm một mục vào `upgrades.js` / `events.js` / `config.js` + `ai.js`.

## Cơ chế chống "vô địch" & tạo bất ngờ

- **Nhiệt năng**: không thể spam lửa mãi.
- **Thẻ nâng cấp ngẫu nhiên**: mỗi trận một build khác nhau.
- **Tinh anh**: quái có biến thể ngẫu nhiên (Thần Tốc, Giáp Dày, Phân Thân, Hàn Khí, Tái Sinh). Người chơi vượt cấp càng xa so với đợt thì tinh anh càng nhiều.
- **Sự kiện bản đồ** (từ đợt 2, ~mỗi 30–50 giây, báo trước 2,5 giây): Mưa Thiên Thạch, Bão Tuyết, Vòng Bo, Mạch Dung Nham, Trứng Rồng Vàng, Thợ Săn.
- **Boss Băng Vương** mỗi 5 đợt, nổi giận khi dưới 50% máu.
