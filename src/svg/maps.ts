/**
 * iglasshover — liquid-glass lens that follows the mouse
 * Copyright (c) 2026 Khizar Alam (https://khizaralamk.com)
 * Released under the MIT License. https://github.com/khizaralamk/iglasshover
 */
import { PILL, type GlassOptions } from '../options'

/** Two displacement maps for a pill of u px per unit: `mag` (magnify + bend at the rim) and `rim`
 *  (outward direction near the edge, used to split the colours). Padded by P so bent samples stay
 *  inside what the backdrop filter can see. */
export function buildMaps(u: number, o: GlassOptions) {
  const hx = PILL.hx * u, hy = PILL.hy * u, r = Math.min(hx, hy)
  const P = Math.ceil(r * o.edge * Math.abs(o.bend) + 40 + o.rainbow)
  const W = Math.ceil(hx * 2) + P * 2, H = Math.ceil(hy * 2) + P * 2, band = r * o.edge
  const sdf = (x: number, y: number) => {
    const qx = Math.abs(x) - hx + r, qy = Math.abs(y) - hy + r
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
  }
  const mag = new Float32Array(W * H * 2), rim = new Float32Array(W * H * 2)
  let mMax = 1e-3
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = i + 0.5 - W / 2, y = j + 0.5 - H / 2, sd = sdf(x, y)
    if (sd > 0) continue
    const nx = sdf(x + 0.75, y) - sdf(x - 0.75, y), ny = sdf(x, y + 0.75) - sdf(x, y - 0.75), nl = Math.hypot(nx, ny) || 1
    const e = Math.max(0, 1 + sd / band), bend = 1 - Math.sqrt(1 - e * e), push = bend * band * o.bend
    const k = (j * W + i) * 2
    mag[k] = -x * (1 - 1 / o.magnify) + (nx / nl) * push; mag[k + 1] = -y * (1 - 1 / o.magnify) + (ny / nl) * push
    rim[k] = (nx / nl) * bend; rim[k + 1] = (ny / nl) * bend
    mMax = Math.max(mMax, Math.abs(mag[k]), Math.abs(mag[k + 1]))
  }
  const url = (f: Float32Array, scale: number) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H
    const g = c.getContext('2d')!, im = g.createImageData(W, H)
    for (let p = 0; p < W * H; p++) {
      im.data[p * 4] = Math.round(128 + (f[p * 2] / scale) * 127)
      im.data[p * 4 + 1] = Math.round(128 + (f[p * 2 + 1] / scale) * 127)
      im.data[p * 4 + 2] = 128; im.data[p * 4 + 3] = 255
    }
    g.putImageData(im, 0, 0); return c.toDataURL()
  }
  return { W, H, hx, hy, magUrl: url(mag, mMax), magScale: mMax * 2, rimUrl: url(rim, 1) }
}
