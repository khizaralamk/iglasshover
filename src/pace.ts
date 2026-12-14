/**
 * iglasshover — liquid-glass lens that follows the mouse
 * Copyright (c) 2026 Khizar Alam (https://khizaralamk.com)
 * Released under the MIT License. https://github.com/khizaralamk/iglasshover
 */
/** Watches the lens's own frames. When the machine can't keep up (under ~30 fps for most of a short
 *  window while the lens is moving), it reports "slow" once per window so the renderer can step down. */
export class Pace {
  private last = 0; private seen = 0; private slow = 0
  /** Call once per frame with the rAF timestamp. Returns true when a whole window was mostly slow. */
  tick(now: number): boolean {
    const dt = this.last ? now - this.last : 0
    this.last = now
    if (!dt || dt > 250) return false // first frame, or the loop had stopped: not a measurement
    this.seen++
    if (dt > 34) this.slow++
    if (this.seen < 24) return false // under half a second: react before it feels broken
    const bad = this.slow >= 10
    this.seen = this.slow = 0
    return bad
  }
  /** The loop went idle: the next frame's gap is not a frame time. */
  rest() { this.last = 0 }
}
