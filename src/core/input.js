// Gom trạng thái bàn phím & chuột. `pressed` chỉ đúng trong frame phím vừa được nhấn.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: innerWidth / 2, y: innerHeight / 2, left: false, right: false };

    addEventListener("keydown", (e) => {
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
      if (["Space", "Tab", "ArrowUp", "ArrowDown"].includes(e.code)) e.preventDefault();
    });
    addEventListener("keyup", (e) => this.keys.delete(e.code));
    addEventListener("blur", () => {
      this.keys.clear();
      this.mouse.left = this.mouse.right = false;
    });

    addEventListener("pointermove", (e) => {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
    });
    canvas.addEventListener("pointerdown", (e) => {
      if (e.button === 0) this.mouse.left = true;
      if (e.button === 2) {
        this.mouse.right = true;
        this.pressed.add("MouseRight");
      }
    });
    addEventListener("pointerup", (e) => {
      if (e.button === 0) this.mouse.left = false;
      if (e.button === 2) this.mouse.right = false;
    });
    addEventListener("contextmenu", (e) => e.preventDefault());
  }

  down(code) {
    return this.keys.has(code);
  }

  wasPressed(...codes) {
    return codes.some((c) => this.pressed.has(c));
  }

  /** Hướng di chuyển WASD / mũi tên, đã chuẩn hoá. */
  axis() {
    let x = 0, y = 0;
    if (this.down("KeyD") || this.down("ArrowRight")) x += 1;
    if (this.down("KeyA") || this.down("ArrowLeft")) x -= 1;
    if (this.down("KeyS") || this.down("ArrowDown")) y += 1;
    if (this.down("KeyW") || this.down("ArrowUp")) y -= 1;
    const len = Math.hypot(x, y) || 1;
    return { x: x / len, y: y / len, active: x !== 0 || y !== 0 };
  }

  endFrame() {
    this.pressed.clear();
  }
}
