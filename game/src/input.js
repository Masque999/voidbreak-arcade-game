// input.js — keyboard + mouse devices for VOIDBREAK.
// One job: turn raw DOM events into a clean per-frame input snapshot.

export const GAME_W = 960;
export const GAME_H = 640;

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: GAME_W / 2, y: GAME_H / 2, down: false };
    this.mousePressed = false;
    this.anyKey = false;
    this._onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
      this.anyKey = true;
    };
    this._onKeyUp = (e) => this.keys.delete(e.code);
    this._onMouseMove = (e) => {
      const r = this.canvas.getBoundingClientRect();
      const sx = GAME_W / r.width;
      const sy = GAME_H / r.height;
      this.mouse.x = (e.clientX - r.left) * sx;
      this.mouse.y = (e.clientY - r.top) * sy;
    };
    this._onMouseDown = (e) => {
      if (e.button !== 0 && e.button !== 2) return;
      this.mouse.down = true;
      this.mousePressed = true;
      this._onMouseMove(e);
      this.anyKey = true;
    };
    this._onMouseUp = (e) => {
      if (e.button !== 0 && e.button !== 2) return;
      this.mouse.down = false;
    };
    this._onBlur = () => {
      this.keys.clear();
      this.mouse.down = false;
    };
    this._onContext = (e) => e.preventDefault();
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    canvas.addEventListener('contextmenu', this._onContext);
  }

  // Movement axis from WASD or arrows, normalised.
  moveAxis() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  firing() {
    return this.mouse.down || this.keys.has('Space');
  }

  dashHeld() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  // Edge-triggered: true once per physical press, consumed at end of frame.
  wasPressed(code) {
    return this.pressed.has(code);
  }

  wasMousePressed() {
    return this.mousePressed;
  }

  consumeFrame() {
    this.pressed.clear();
    this.mousePressed = false;
    this.anyKey = false;
  }
}
