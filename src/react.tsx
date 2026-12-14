/**
 * iglasshover — liquid-glass lens that follows the mouse
 * Copyright (c) 2026 Khizar Alam (https://khizaralamk.com)
 * Released under the MIT License. https://github.com/khizaralamk/iglasshover
 */
import { useEffect, useRef } from 'react'
import { createGlassLens, type GlassLens as Lens, type GlassOptions } from './index'

export type GlassLensProps = Partial<GlassOptions> & {
  /** Change this value (theme, route) to make the lens repaint the page. */
  refreshKey?: unknown
}

/** <GlassLens /> anywhere in your app: the lens follows the mouse over the whole page. Renders nothing itself. */
export function GlassLens({ refreshKey, ...options }: GlassLensProps) {
  const lens = useRef<Lens | null>(null)
  useEffect(() => {
    lens.current = createGlassLens(options)
    return () => { lens.current?.destroy(); lens.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => { lens.current?.set(options) }, [JSON.stringify(options)])
  useEffect(() => { lens.current?.refresh() }, [refreshKey])
  return null
}

export default GlassLens
