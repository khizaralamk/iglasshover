/**
 * iglasshover — liquid-glass lens that follows the mouse
 * Copyright (c) 2026 Khizar Alam (https://khizaralamk.com)
 * Released under the MIT License. https://github.com/khizaralamk/iglasshover
 */
import { DEFAULTS, type GlassOptions } from './options'
import { supportsSvgBackdrop, hasFinePointer } from './detect'
import { svgLens } from './svg/svgLens'
import { webglLens } from './webgl/webglLens'
import type { LensRenderer } from './types'

export type { GlassOptions } from './options'
export { DEFAULTS } from './options'
export { supportsSvgBackdrop } from './detect'

export interface GlassLens {
  /** 'svg' (Chromium backdrop filter), 'webgl' (Safari, Firefox) or 'none' (touch device / no WebGL). */
  readonly renderer: 'svg' | 'webgl' | 'none'
  /** Change any option on the fly. */
  set(options: Partial<GlassOptions>): void
  /** Tell the lens the page changed in a way it can't see (theme switch, route change). */
  refresh(): void
  /** Remove the lens and every listener. */
  destroy(): void
}

/** Start a liquid-glass lens that follows the mouse over the whole page. */
export function createGlassLens(options: Partial<GlassOptions> = {}): GlassLens {
  const o: GlassOptions = { ...DEFAULTS, ...options }
  if (typeof window === 'undefined' || !hasFinePointer()) return { renderer: 'none', set() {}, refresh() {}, destroy() {} }

  const pick = (): LensRenderer | null => {
    const svg = o.renderer === 'svg' || (o.renderer === 'auto' && supportsSvgBackdrop())
    return svg ? svgLens(o) : webglLens(o)
  }
  let r = pick()
  const move = (e: PointerEvent) => { if (e.pointerType === 'mouse' && o.enabled) r?.move(e.clientX, e.clientY) }
  const out = () => r?.hide()
  addEventListener('pointermove', move, { passive: true })
  document.documentElement.addEventListener('pointerleave', out)

  return {
    get renderer() { return r?.kind ?? 'none' },
    set(next) {
      const before = o.renderer
      Object.assign(o, next)
      if (next.renderer && next.renderer !== before) { r?.destroy(); r = pick() } else r?.update()
      if (!o.enabled) r?.hide()
    },
    refresh() { r?.refresh() },
    destroy() {
      removeEventListener('pointermove', move); document.documentElement.removeEventListener('pointerleave', out)
      r?.destroy(); r = null
    },
  }
}
