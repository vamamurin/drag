// Kết nối WebSocket tới server (cùng địa chỉ đã tải trang).

export class Net {
  constructor(handlers) {
    this.handlers = handlers; // { welcome, snapshot, close, full }
    this.ws = null;
    this.lastSnapshotAt = 0;
    this.interval = 33;
  }

  connect(name) {
    const proto = location.protocol === "https:" ? "wss" : "ws";
    const ws = new WebSocket(`${proto}://${location.host}/ws`);
    this.ws = ws;
    ws.onopen = () => this.send({ t: "join", name });
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.t === "s") {
        const now = performance.now();
        if (this.lastSnapshotAt) this.interval = this.interval * 0.9 + (now - this.lastSnapshotAt) * 0.1;
        this.lastSnapshotAt = now;
        this.handlers.snapshot(msg);
      } else if (msg.t === "welcome") this.handlers.welcome(msg);
      else if (msg.t === "full") this.handlers.full();
    };
    ws.onclose = () => this.handlers.close();
    ws.onerror = () => {};
  }

  get open() {
    return this.ws && this.ws.readyState === WebSocket.OPEN;
  }

  send(obj) {
    if (this.open) this.ws.send(JSON.stringify(obj));
  }
}
