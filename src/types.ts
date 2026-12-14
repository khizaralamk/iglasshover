/**
 * iglasshover — liquid-glass lens that follows the mouse
 * Copyright (c) 2026 Khizar Alam (https://khizaralamk.com)
 * Released under the MIT License. https://github.com/khizaralamk/iglasshover
 */
/** What both renderers (SVG backdrop and WebGL) expose to the controller in index.ts. */
export interface LensRenderer {
  kind: 'svg' | 'webgl'
  move(x: number, y: number): void
  hide(): void
  /** Options changed. */
  update(): void
  /** The page changed in a way the lens can't see (theme switch, route change): repaint. */
  refresh(): void
  destroy(): void
  /** Set by the controller: called when this renderer has no cheaper mode left and still can't keep up. */
  onSlow?: () => void
}
