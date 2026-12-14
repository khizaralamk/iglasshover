/**
 * iglasshover — liquid-glass lens that follows the mouse
 * Copyright (c) 2026 Khizar Alam (https://khizaralamk.com)
 * Released under the MIT License. https://github.com/khizaralamk/iglasshover
 */
import type { HotAreas, TileGrid } from './tiles'

/* Keeps the tile cache honest: DOM mutations, CSS animations/transitions, hovers and clicks mark the
   affected screen areas stale. Returns a stop function. */
export function watchPage(getRoot: () => Element, grid: TileGrid, hot: HotAreas, wake: () => void, ignore: Set<Element>) {
  const last = new WeakMap<Element, DOMRect>()
  const mark = (el: Element, m = 40) => {
    const b = el.getBoundingClientRect(), was = last.get(el)
    if (b.width || b.height) { grid.dirtyRect(b.left - m, b.top - m, b.width + m * 2, b.height + m * 2); last.set(el, b) }
    if (was) grid.dirtyRect(was.left - m, was.top - m, was.width + m * 2, was.height + m * 2)
  }
  // One layout read per changed element per batch. A page that changes hundreds of elements at once
  // (a big list re-rendering) is cheaper to repaint whole than to measure piece by piece.
  const MANY = 60
  const mo = new MutationObserver((ms) => {
    const seen = new Set<Element>()
    for (const m of ms) {
      const el = (m.target.nodeType === 1 ? m.target : m.target.parentElement) as Element | null
      if (!el || ignore.has(el)) continue // the lens moving itself is not a page change
      // an attribute re-set to the same value changes nothing
      if (m.type === 'attributes' && m.attributeName && m.oldValue === el.getAttribute(m.attributeName)) continue
      seen.add(el)
      if (seen.size > MANY) break
    }
    if (!seen.size) return
    if (seen.size > MANY) grid.dirtyAll()
    else for (const el of seen) { mark(el); hot.heat(el) }
    wake()
  })
  let root = getRoot()
  const observe = () => mo.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeOldValue: true })
  observe()

  const sec = (v: string) => Math.max(0, ...v.split(',').map((x) => parseFloat(x) * (x.includes('ms') ? 1 : 1000) || 0))
  const anim = (e: Event) => {
    const t = e.target
    if (!(t instanceof Element)) return
    const cs = getComputedStyle(t)
    const ms = e.type.startsWith('animation') ? sec(cs.animationDuration) + sec(cs.animationDelay) : sec(cs.transitionDuration) + sec(cs.transitionDelay)
    hot.heat(t, Math.min(ms + 150, 3000)); wake()
  }
  // once more when it ends: if the lens was hidden while it ran, no frame repainted it
  const animEnd = (e: Event) => { if (e.target instanceof Element) { hot.heat(e.target, 120); mark(e.target, 30); wake() } }
  const hov = (e: PointerEvent) => { if (e.pointerType === 'mouse') { hot.heat(e.target as Element); wake() } }
  const clk = (e: Event) => { hot.heat(e.target as Element, 900); wake() }
  const AN = ['animationstart', 'transitionrun'], AE = ['animationend', 'transitionend']
  AN.forEach((n) => document.addEventListener(n, anim, true)); AE.forEach((n) => document.addEventListener(n, animEnd, true))
  addEventListener('pointerover', hov); addEventListener('pointerout', hov); addEventListener('click', clk, true)

  // single-page apps replace the root: follow the new one
  const recheck = window.setInterval(() => {
    const r = getRoot()
    if (r !== root || !root.isConnected) { root = r; mo.disconnect(); observe(); grid.dirtyAll(); wake() }
  }, 500)

  return () => {
    clearInterval(recheck); mo.disconnect()
    AN.forEach((n) => document.removeEventListener(n, anim, true)); AE.forEach((n) => document.removeEventListener(n, animEnd, true))
    removeEventListener('pointerover', hov); removeEventListener('pointerout', hov); removeEventListener('click', clk, true)
  }
}
