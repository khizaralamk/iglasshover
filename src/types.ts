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
}
