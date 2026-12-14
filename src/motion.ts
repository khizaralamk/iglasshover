/**
 * iglasshover — liquid-glass lens that follows the mouse
 * Copyright (c) 2026 Khizar Alam (https://khizaralamk.com)
 * Released under the MIT License. https://github.com/khizaralamk/iglasshover
 */
/** The lens follows the mouse with a little lag and stretches along its path (jelly wobble). */
export class Follower {
  x = 0; y = 0; tx = 0; ty = 0; a = 0; to = 0
  private vx = 0; private vy = 0; private sv = 0; private has = false
  stretch = 0; angle = 0

  aim(x: number, y: number) { this.tx = x; this.ty = y; if (!this.has) { this.x = x; this.y = y; this.has = true }; this.to = 1 }
  hide() { this.to = 0 }

  /** Advance one frame. Returns true while anything is still moving. */
  step(wobble: number, follow = 0.2) {
    follow = Math.min(1, Math.max(0.02, follow)) // a bad value must not freeze or overshoot the lens
    const nx = this.x + (this.tx - this.x) * follow, ny = this.y + (this.ty - this.y) * follow
    this.vx += (nx - this.x - this.vx) * 0.3; this.vy += (ny - this.y - this.vy) * 0.3
    this.x = nx; this.y = ny; this.a += (this.to - this.a) * 0.16
    const sp = Math.hypot(this.vx, this.vy); if (sp > 0.4) this.angle = Math.atan2(this.vy, this.vx)
    this.sv += (Math.min(0.25, sp * 0.012) * wobble - this.stretch) * 0.14; this.sv *= 0.8; this.stretch += this.sv
    return Math.abs(this.tx - this.x) + Math.abs(this.ty - this.y) > 0.3 || Math.abs(this.to - this.a) > 0.003 || Math.abs(this.stretch) + Math.abs(this.sv) > 0.002
  }
  /** Grows from 60% while fading in. */
  get scale() { return 0.6 + 0.4 * this.a }
}
