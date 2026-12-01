// Keyboard + mouse input: one object owns every key and pointer, with
// edge-triggered "just pressed" queries so menus react on a single tap.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set(); // keys pressed since the last consume
    this.mouseX = null; // canvas coordinates, null until the pointer moves
    this.mouseY = null;
    this.mouseDown = false;
    this.mouseClicked = false; // a click since the last consume
    this.mouseMovedAt = 0;

    window.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) e.preventDefault();
      if (!this.keys.has(key)) this.pressed.add(key);
      this.keys.add(key);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDown = false;
    });

    const toCanvas = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * canvas.width,
        y: ((clientY - rect.top) / rect.height) * canvas.height,
      };
    };
    canvas.addEventListener('mousemove', (e) => {
      const p = toCanvas(e.clientX, e.clientY);
      this.mouseX = p.x;
      this.mouseY = p.y;
      this.mouseMovedAt = performance.now();
    });
    canvas.addEventListener('mousedown', (e) => {
      const p = toCanvas(e.clientX, e.clientY);
      this.mouseX = p.x;
      this.mouseY = p.y;
      this.mouseDown = true;
      this.mouseClicked = true;
    });
    window.addEventListener('mouseup', () => {
      this.mouseDown = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  down(key) {
    return this.keys.has(key.toLowerCase());
  }

  // True once per physical press; call once per frame after handling.
  justPressed(key) {
    return this.pressed.has(key.toLowerCase());
  }

  justClicked() {
    return this.mouseClicked;
  }

  get firing() {
    return this.down(' ') || this.mouseDown;
  }

  // The pointer steers the ship when it moved recently; otherwise keys do.
  get mouseActive() {
    return this.mouseX !== null && performance.now() - this.mouseMovedAt < 4000;
  }

  endFrame() {
    this.pressed.clear();
    this.mouseClicked = false;
  }
}
