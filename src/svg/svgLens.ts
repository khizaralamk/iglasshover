/**
 * iglasshover — liquid-glass lens that follows the mouse
 * Copyright (c) 2026 Khizar Alam (https://khizaralamk.com)
 * Released under the MIT License. https://github.com/khizaralamk/iglasshover
 */
import { unitPx, type GlassOptions } from '../options'
import { Follower } from '../motion'
import { buildMaps } from './maps'
import type { LensRenderer } from '../types'
import { Pace } from '../pace'

const NS = 'http://www.w3.org/2000/svg'
let uid = 0

/** Chromium: a fixed element whose backdrop-filter is an SVG displacement filter. The browser does the bending. */
export function svgLens(o: GlassOptions): LensRenderer {
  const id = `iglass-${++uid}`
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true')
  svg.style.position = 'absolute'
  const el = document.createElement('div'), rimEl = document.createElement('div')
  el.setAttribute('aria-hidden', 'true'); el.appendChild(rimEl)
  Object.assign(el.style, { position: 'fixed', left: '0', top: '0', pointerEvents: 'none', opacity: '0', willChange: 'transform', zIndex: String(o.zIndex) })
  Object.assign(rimEl.style, { position: 'absolute', borderRadius: '999px', boxShadow: 'inset 1.5px 1.5px 0 rgba(255,255,255,.85), inset -1px -1px 0 rgba(0,0,0,.12)' })
  document.body.append(svg, el)

  let m = buildMaps(unitPx(o), o), key = '', lite = o.lowPower // lite: slow machine, skip the colour split (3 filter passes become 1)
  // the maps are a per-pixel loop plus two PNG encodes: only redo them when something they depend on changed
  const build = () => {
    const k = [unitPx(o), o.magnify, o.bend, o.edge, o.rainbow, lite].join()
    if (k === key) return
    key = k
    m = buildMaps(unitPx(o), o)
    const C = o.rainbow * (unitPx(o) / (240 / 2.8))
    svg.innerHTML = lite ? `<filter id="${id}" x="0" y="0" width="${m.W}" height="${m.H}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
<feImage href="${m.magUrl}" x="0" y="0" width="${m.W}" height="${m.H}" result="mm" preserveAspectRatio="none"/>
<feDisplacementMap in="SourceGraphic" in2="mm" scale="${m.magScale}" xChannelSelector="R" yChannelSelector="G"/></filter>`
      : `<filter id="${id}" x="0" y="0" width="${m.W}" height="${m.H}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
<feImage href="${m.magUrl}" x="0" y="0" width="${m.W}" height="${m.H}" result="mm" preserveAspectRatio="none"/>
<feImage href="${m.rimUrl}" x="0" y="0" width="${m.W}" height="${m.H}" result="rm" preserveAspectRatio="none"/>
<feDisplacementMap in="SourceGraphic" in2="mm" scale="${m.magScale}" xChannelSelector="R" yChannelSelector="G" result="lens"/>
<feDisplacementMap in="lens" in2="rm" scale="${-C}" xChannelSelector="R" yChannelSelector="G" result="r0"/>
<feColorMatrix in="r0" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/>
<feColorMatrix in="lens" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g"/>
<feDisplacementMap in="lens" in2="rm" scale="${C}" xChannelSelector="R" yChannelSelector="G" result="b0"/>
<feColorMatrix in="b0" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b"/>
<feComposite in="r" in2="g" operator="arithmetic" k2="1" k3="1" result="rg"/>
<feComposite in="rg" in2="b" operator="arithmetic" k2="1" k3="1"/></filter>`
    el.style.width = m.W + 'px'; el.style.height = m.H + 'px'
    el.style.backdropFilter = `url(#${id})`; (el.style as unknown as Record<string, string>).webkitBackdropFilter = `url(#${id})`
    Object.assign(rimEl.style, { left: m.W / 2 - m.hx + 'px', top: m.H / 2 - m.hy + 'px', width: m.hx * 2 + 'px', height: m.hy * 2 + 'px' })
  }
  build()

  const f = new Follower()
  let raf = 0
  const pace = new Pace()
  const frame = (now: number) => {
    // can't keep up: first drop the colour split, then let the controller try the other renderer
    if (pace.tick(now)) { if (!lite) { lite = true; build() } else if (api.onSlow) { const cb = api.onSlow; api.onSlow = undefined; cb(); return } }
    const moving = f.step(o.wobble, o.follow)
    const s = f.scale, st = f.stretch, deg = (f.angle * 180) / Math.PI
    el.style.transform = `translate(${(f.x - m.W / 2).toFixed(1)}px, ${(f.y - m.H / 2).toFixed(1)}px) rotate(${deg.toFixed(1)}deg) scale(${(s * (1 + st)).toFixed(4)}, ${(s * (1 - st * 0.55)).toFixed(4)}) rotate(${(-deg).toFixed(1)}deg)`
    el.style.opacity = f.a.toFixed(3)
    raf = moving ? requestAnimationFrame(frame) : 0
    if (!raf) pace.rest()
  }
  let dead = false
  const wake = () => { if (!raf && !dead) raf = requestAnimationFrame(frame) }
  let rt = 0
  const onResize = () => { clearTimeout(rt); rt = window.setTimeout(build, 150) }
  addEventListener('resize', onResize)

  const api: LensRenderer = {
    kind: 'svg',
    move(x, y) { f.aim(x, y); wake() },
    hide() { f.hide(); wake() },
    update() { build(); wake() },
    refresh() { /* the browser repaints the backdrop itself */ },
    destroy() { dead = true; cancelAnimationFrame(raf); clearTimeout(rt); removeEventListener('resize', onResize); svg.remove(); el.remove() },
  }
  return api
}
