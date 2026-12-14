/**
 * iglasshover — liquid-glass lens that follows the mouse
 * Copyright (c) 2026 Khizar Alam (https://khizaralamk.com)
 * Released under the MIT License. https://github.com/khizaralamk/iglasshover
 */
/* The page under the glass is kept on the GPU as a screen-sized texture made of 256px tiles. A tile is
   painted and uploaded only when it first comes under the glass or the page changed there, so moving the
   lens over a still page costs almost nothing. */
export const T = 256

export class TileGrid {
  cols = 0; rows = 0; dpr = 0; aw = 0; ah = 0
  ok = new Uint8Array(0) // per tile: up to date
  live = new Uint8Array(0) // per tile: holds something that animates by itself (a canvas)

  /** Resize for the window; true when the texture must be reallocated. */
  fit(dpr: number) {
    const c = Math.ceil(innerWidth / T), r = Math.ceil(innerHeight / T)
    if (c === this.cols && r === this.rows && dpr === this.dpr) return false
    this.cols = c; this.rows = r; this.dpr = dpr; this.aw = c * T * dpr; this.ah = r * T * dpr
    this.ok = new Uint8Array(c * r); this.live = new Uint8Array(c * r)
    return true
  }
  dirtyAll() { this.ok.fill(0) }
  dirtyRect(x: number, y: number, w: number, h: number) {
    for (let j = Math.max(0, Math.floor(y / T)); j <= Math.min(this.rows - 1, Math.floor((y + h) / T)); j++)
      for (let i = Math.max(0, Math.floor(x / T)); i <= Math.min(this.cols - 1, Math.floor((x + w) / T)); i++) this.ok[j * this.cols + i] = 0
  }
  /** Tiles a viewport rectangle covers, clamped to the grid. */
  span(x: number, y: number, w: number, h: number) {
    return {
      i0: Math.max(0, Math.floor(x / T)), i1: Math.min(this.cols - 1, Math.floor((x + w) / T)),
      j0: Math.max(0, Math.floor(y / T)), j1: Math.min(this.rows - 1, Math.floor((y + h) / T)),
    }
  }
}

/** Areas that just changed or are hovered stay "hot" for a moment: CSS transitions and :hover styles change
 *  the page without any DOM mutation, so their tiles are repainted every frame until surely done. */
export class HotAreas {
  private list: { x: number; y: number; w: number; h: number; until: number }[] = []
  heat(el: Element | null, ms = 800) {
    if (!el || !(el instanceof Element)) return
    const b = el.getBoundingClientRect()
    if (b.width * b.height > innerWidth * innerHeight * 0.4) return // a whole section, not a hover effect
    const now = performance.now()
    // nobody calls apply() while the lens is hidden or disabled: drop what expired, and never keep more than a handful
    if (this.list.length >= 48) this.list = this.list.filter((h) => h.until >= now).slice(-24)
    this.list.push({ x: b.left - 30, y: b.top - 30, w: b.width + 60, h: b.height + 60, until: now + ms })
  }
  /** Drop expired areas, dirty the rest. */
  apply(now: number, grid: TileGrid) {
    for (let k = this.list.length - 1; k >= 0; k--) {
      const h = this.list[k]
      if (h.until < now) this.list.splice(k, 1); else grid.dirtyRect(h.x, h.y, h.w, h.h)
    }
  }
  any(now: number) { return this.list.some((h) => h.until >= now) }
}
