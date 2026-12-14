/**
 * iglasshover — liquid-glass lens that follows the mouse
 * Copyright (c) 2026 Khizar Alam (https://khizaralamk.com)
 * Released under the MIT License. https://github.com/khizaralamk/iglasshover
 */
/* Paints the live DOM inside a viewport rectangle into a 2D canvas: background colours (with rounded corners
   and soft box-shadows), borders, images (object-fit: cover), 2D canvases, inline SVG shapes (fills, strokes,
   linear gradients, dashes, CSS mask fades), text (wrapped word by word) and simple ::before/::after boxes.
   Fixed-position elements are painted last, in z-index order. Anything it can't read (CSS gradients,
   filters, cross-origin images) is skipped, so the lens shows the page minus those details.
   Used by the WebGL lens, because Safari and Firefox can't hand a backdrop to a filter. */
export type R = { x: number; y: number; w: number; h: number }
const hit = (a: DOMRect, r: R) => a.right > r.x && a.left < r.x + r.w && a.bottom > r.y && a.top < r.y + r.h && a.width > 0 && a.height > 0

// Alpha stops of a CSS mask like "linear-gradient(to right, rgba(0, 0, 0, 0) 2%, rgb(0, 0, 0) 24%)".
function maskStops(m: string) {
  if (!m.includes('linear-gradient')) return null
  // a CSS gradient runs top to bottom unless it says otherwise
  const dir = /to (right|left)|90deg/.test(m) ? 'x' : 'y'
  const raw = [...m.matchAll(/(rgba?\(([^)]*)\)|transparent|#000|black)(?:\s+([\d.]+)%)?/g)]
  const stops: [number, number][] = raw.map((s, i) => {
    let a = 1
    if (s[1] === 'transparent') a = 0
    else if (s[2]) { const v = s[2].split(',').map(parseFloat); a = v.length > 3 ? v[3] : 1 }
    // a stop with no % sits at the start or the end
    return [s[3] != null ? parseFloat(s[3]) / 100 : i === 0 ? 0 : 1, a]
  })
  return stops.length > 1 ? { dir, stops } : null
}

// One reusable off-screen layer for masked canvases and SVGs (never used by two things at once).
let layer: HTMLCanvasElement // made on first use, so importing this file on a server is safe
function scratch(w: number, h: number) {
  layer ||= document.createElement('canvas')
  if (layer.width !== w || layer.height !== h) { layer.width = w; layer.height = h }
  const lg = layer.getContext('2d')!
  lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalAlpha = 1; lg.globalCompositeOperation = 'source-over'; lg.setLineDash([])
  lg.clearRect(0, 0, w, h)
  return lg
}

// Set by paintPage: true when the region held a canvas (a video-like canvas, a chart), which can change on its own.
let live = false
export const paintedLive = () => live

// Draw the page inside region r (viewport px) into g, scaled by dpr.
// extra: fixed things outside root, painted with the other fixed things.
export function paintPage(g: CanvasRenderingContext2D, root: Element, r: R, dpr: number, skip: Set<Element>, extra: Element[] = []) {
  live = false
  const base = () => g.setTransform(dpr, 0, 0, dpr, -r.x * dpr, -r.y * dpr)
  // Fixed things (nav, buttons) sit above the page: paint them after everything else, in z-index order.
  const later: [Element, number, number][] = []
  const walk = (el: Element, op: number, top = false) => {
    if (skip.has(el)) return
    const b = el.getBoundingClientRect()
    // whole sections off the glass are skipped without reading their styles (keeps this cheap per frame)
    if (!hit(b, r) && (el.tagName === 'SECTION' || el.tagName === 'NAV')) return
    // a leaf that is off the region has nothing to draw: skip it before the (costly) style read
    if (!top && !el.firstChild && b.width > 0 && !hit(b, r)) return
    const cs = getComputedStyle(el)
    if (cs.display === 'none' || cs.visibility === 'hidden') return
    if (!top && cs.position === 'fixed') { later.push([el, op, parseInt(cs.zIndex) || 0]); return }
    const o = op * parseFloat(cs.opacity || '1')
    if (o < 0.01) return
    if ((el as HTMLElement).dataset?.live) live = true // moves by itself (CSS animation): the glass keeps redrawing it
    const isSvg = el instanceof SVGSVGElement
    // backgrounds
    const bg = cs.backgroundColor
    if (bg && bg !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(bg) && hit(b, r)) {
      base(); g.globalAlpha = o; g.fillStyle = bg
      // a soft drop shadow (a white button on a white page is only visible by its shadow)
      const sh = cs.boxShadow && cs.boxShadow !== 'none' ? cs.boxShadow.match(/^(rgba?\([^)]*\)|#[0-9a-f]+)\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px/i) : null
      if (sh && +sh[4] > 0) { g.shadowColor = sh[1]; g.shadowOffsetX = +sh[2] * dpr; g.shadowOffsetY = +sh[3] * dpr; g.shadowBlur = +sh[4] * dpr }
      g.beginPath(); g.roundRect(b.left, b.top, b.width, b.height, Math.min(parseFloat(cs.borderTopLeftRadius) || 0, b.width / 2, b.height / 2))
      // a hole cut by a radial mask, like "radial-gradient(Rpx Rpx at Xpx Ypx, transparent 99%, #000 100%)"
      const hole = (cs.maskImage || (cs as unknown as { webkitMaskImage: string }).webkitMaskImage || '')
        .match(/radial-gradient\(\s*([\d.]+)px\s+([\d.]+)px\s+at\s+([-\d.]+)px\s+([-\d.]+)px,\s*(?:transparent|rgba\(0,\s*0,\s*0,\s*0\))/)
      if (hole) { g.moveTo(b.left + +hole[3] + +hole[1], b.top + +hole[4]); g.ellipse(b.left + +hole[3], b.top + +hole[4], +hole[1], +hole[2], 0, 0, Math.PI * 2) }
      g.fill(hole ? 'evenodd' : 'nonzero')
      g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetX = 0; g.shadowOffsetY = 0
    }
    // a thin even border 
    const bw = parseFloat(cs.borderTopWidth) || 0, bc = cs.borderTopColor
    if (bw > 0 && cs.borderTopStyle !== 'none' && bc && !/rgba\([^)]*,\s*0\)$/.test(bc) && !isSvg && hit(b, r)) {
      base(); g.globalAlpha = o; g.strokeStyle = bc; g.lineWidth = bw
      g.beginPath(); g.roundRect(b.left + bw / 2, b.top + bw / 2, b.width - bw, b.height - bw, Math.max(0, Math.min(parseFloat(cs.borderTopLeftRadius) || 0, b.width / 2, b.height / 2) - bw / 2)); g.stroke()
    }
    // range sliders : grey track, dark filled part, white knob
    if (el instanceof HTMLInputElement && el.type === 'range') {
      if (hit(b, r)) {
        const lo = parseFloat(el.min || '0'), hi = parseFloat(el.max || '100'), f = hi > lo ? (parseFloat(el.value) - lo) / (hi - lo) : 0
        const ty = b.top + b.height / 2, th = 6, kr = Math.min(9, b.height / 2), kx = b.left + kr + (b.width - 2 * kr) * f
        base(); g.globalAlpha = o
        g.fillStyle = '#e5e5e5'; g.beginPath(); g.roundRect(b.left, ty - th / 2, b.width, th, th / 2); g.fill()
        g.fillStyle = cs.accentColor && cs.accentColor !== 'auto' ? cs.accentColor : '#111'; g.beginPath(); g.roundRect(b.left, ty - th / 2, kx - b.left, th, th / 2); g.fill()
        g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 1; g.beginPath(); g.roundRect(kx - kr * 1.4, ty - kr, kr * 2.8, kr * 2, kr); g.fill(); g.stroke()
      }
      return
    }
    if (el instanceof HTMLImageElement) {
      if (hit(b, r) && el.complete && el.naturalWidth) {
        base(); g.globalAlpha = o
        // object-fit: cover
        const ir = el.naturalWidth / el.naturalHeight, br = b.width / b.height
        let sw = el.naturalWidth, sh = el.naturalHeight, sx = 0, sy = 0
        if (cs.objectFit === 'cover') { if (ir > br) { sw = sh * br; sx = (el.naturalWidth - sw) / 2 } else { sh = sw / br; sy = (el.naturalHeight - sh) / 2 } }
        g.save(); g.beginPath(); g.roundRect(b.left, b.top, b.width, b.height, parseFloat(cs.borderTopLeftRadius) || 0); g.clip()
        try { g.drawImage(el, sx, sy, sw, sh, b.left, b.top, b.width, b.height) } catch { /* not ready */ }
        g.restore()
      }
      return
    }
    if (el instanceof HTMLCanvasElement) {
      if (el.dataset.gl) return
      if (hit(b, r) && el.width) {
        live = true
        base(); g.globalAlpha = o
        const mask = maskStops(cs.maskImage || (cs as unknown as { webkitMaskImage: string }).webkitMaskImage || '')
        try {
          // a CSS filter on the canvas  is copied too
          if (!mask) { if (cs.filter && cs.filter !== 'none') g.filter = cs.filter; g.drawImage(el, b.left, b.top, b.width, b.height); g.filter = 'none' }
          else {
            // a canvas with a CSS fade : copy the part under the glass onto a layer, fade it, then draw it
            const lg = scratch(g.canvas.width, g.canvas.height), L = layer
            lg.setTransform(dpr, 0, 0, dpr, -r.x * dpr, -r.y * dpr); lg.drawImage(el, b.left, b.top, b.width, b.height)
            lg.globalCompositeOperation = 'destination-in'
            const gr = mask.dir === 'x' ? lg.createLinearGradient(b.left, 0, b.right, 0) : lg.createLinearGradient(0, b.top, 0, b.bottom)
            for (const [at, al] of mask.stops) gr.addColorStop(Math.min(1, Math.max(0, at)), `rgba(0,0,0,${al})`)
            lg.fillStyle = gr; lg.fillRect(r.x, r.y, r.w, r.h)
            g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(L, 0, 0); g.restore()
          }
        } catch { /* tainted */ }
      }
      return
    }
    if (isSvg) { if (hit(b, r)) paintSvg(g, el, cs, r, dpr, o); return }
    // clip children to this box when it clips
    const clips = cs.overflow !== 'visible' && cs.overflow !== ''
    if (clips) {
      if (!hit(b, r)) return
      g.save(); g.setTransform(dpr, 0, 0, dpr, -r.x * dpr, -r.y * dpr)
      g.beginPath(); g.roundRect(b.left, b.top, b.width, b.height, parseFloat(cs.borderTopLeftRadius) || 0); g.clip()
    }
    for (const n of el.childNodes) {
      if (n.nodeType === 3) { if (n.textContent && n.textContent.trim()) paintText(g, n as Text, el as HTMLElement, cs, r, dpr, o) }
      else if (n.nodeType === 1) walk(n as Element, o)
    }
    // simple ::before / ::after boxes (dots, badges): a filled, rounded box placed by top/left/right/bottom
    for (const ps of ['::before', '::after']) {
      const pc = getComputedStyle(el, ps)
      if (!pc.content || pc.content === 'none' || pc.display === 'none') continue
      const pbg = pc.backgroundColor
      if (!pbg || pbg === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(pbg)) continue
      const w = parseFloat(pc.width), h = parseFloat(pc.height)
      if (!(w > 0 && h > 0)) continue
      const px = (v: string) => (v === 'auto' ? NaN : parseFloat(v))
      const L = px(pc.left), T = px(pc.top), Rr = px(pc.right), Bb = px(pc.bottom)
      const left = !isNaN(L) ? b.left + L : !isNaN(Rr) ? b.right - Rr - w : b.left
      const top = !isNaN(T) ? b.top + T : !isNaN(Bb) ? b.bottom - Bb - h : b.top
      if (!hit(new DOMRect(left - 4, top - 4, w + 8, h + 8), r)) continue
      const rad = Math.min(parseFloat(pc.borderTopLeftRadius) || 0, w / 2, h / 2)
      base(); g.globalAlpha = o * parseFloat(pc.opacity || '1')
      // a box-shadow ring like "0 0 0 1.5px #fff"
      const ring = pc.boxShadow.match(/(rgba?\([^)]*\)|#[0-9a-f]+)\s+0px\s+0px\s+0px\s+([\d.]+)px/i)
      if (ring) { const sp = parseFloat(ring[2]); g.fillStyle = ring[1]; g.beginPath(); g.roundRect(left - sp, top - sp, w + sp * 2, h + sp * 2, rad + sp); g.fill() }
      g.fillStyle = pbg; g.beginPath(); g.roundRect(left, top, w, h, rad); g.fill()
    }
    if (clips) g.restore()
  }
  walk(root, 1)
  for (const el of extra) later.push([el, 1, parseInt(getComputedStyle(el).zIndex) || 0])
  for (const [el, op] of later.sort((a, b) => a[2] - b[2])) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); walk(el, op, true); g.restore() }
}

const metrics = new Map<string, [number, number]>()
function paintText(g: CanvasRenderingContext2D, t: Text, el: HTMLElement, cs: CSSStyleDeclaration, r: R, dpr: number, o: number) {
  const er = el.getBoundingClientRect()
  if (!hit(er, r)) return
  // a transform on the element (the letter lens, zooms) scales the glyphs
  const s = el.offsetHeight ? er.height / el.offsetHeight : 1
  const F = parseFloat(cs.fontSize) * s
  if (F > 1200) return // a word zoomed to thousands of px: canvas can't draw glyphs that big
  const font = `${cs.fontStyle} ${cs.fontWeight} ${F}px ${cs.fontFamily}`
  g.setTransform(dpr, 0, 0, dpr, -r.x * dpr, -r.y * dpr)
  g.font = font; g.textBaseline = 'alphabetic'; g.textAlign = 'left'
  ;(g as unknown as { letterSpacing: string }).letterSpacing = cs.letterSpacing === 'normal' ? '0px' : `${parseFloat(cs.letterSpacing) * s}px`
  g.fillStyle = cs.color; g.globalAlpha = o
  let m = metrics.get(font)
  if (!m) { const mm = g.measureText('Hg'); m = [mm.fontBoundingBoxAscent, mm.fontBoundingBoxDescent]; if (metrics.size > 400) metrics.clear(); metrics.set(font, m) } // animated font sizes would grow this forever
  const [A, D] = m
  const range = document.createRange()
  const txt = t.textContent!
  const draw = (str: string, b: DOMRect) => { if (hit(b, r)) g.fillText(str, b.left, b.top + (b.height - (A + D)) / 2 + A) }
  range.selectNodeContents(t)
  const rects = range.getClientRects()
  if (rects.length <= 1) { if (rects[0]) draw(txt.replace(/\s+/g, ' '), rects[0]); return }
  // wrapped text: word by word
  const re = /\S+/g
  let w: RegExpExecArray | null
  while ((w = re.exec(txt))) { range.setStart(t, w.index); range.setEnd(t, w.index + w[0].length); draw(w[0], range.getBoundingClientRect()) }
}

function paintSvg(g: CanvasRenderingContext2D, svg: SVGSVGElement, cs: CSSStyleDeclaration, r: R, dpr: number, o: number) {
  const mask = maskStops(cs.maskImage || (cs as unknown as { webkitMaskImage: string }).webkitMaskImage || '')
  const sb = svg.getBoundingClientRect()
  // draw onto a layer so the CSS mask (edge fade) can be applied to the whole line
  const lg = scratch(g.canvas.width, g.canvas.height), L = layer
  for (const p of svg.querySelectorAll<SVGGeometryElement>('path, circle, rect, line, polyline, ellipse')) {
    if (p.closest('defs, clipPath, mask, linearGradient')) continue
    const ps = getComputedStyle(p)
    if (ps.display === 'none' || ps.visibility === 'hidden') continue
    const ctm = p.getScreenCTM(); if (!ctm) continue
    lg.setTransform(ctm.a * dpr, ctm.b * dpr, ctm.c * dpr, ctm.d * dpr, (ctm.e - r.x) * dpr, (ctm.f - r.y) * dpr)
    let path: Path2D
    if (p.tagName === 'path') path = new Path2D(p.getAttribute('d') || '')
    else if (p.tagName === 'circle') { const c = p as SVGCircleElement; path = new Path2D(); path.arc(c.cx.baseVal.value, c.cy.baseVal.value, c.r.baseVal.value, 0, Math.PI * 2) }
    else if (p.tagName === 'rect') { const c = p as SVGRectElement; path = new Path2D(); path.roundRect(c.x.baseVal.value, c.y.baseVal.value, c.width.baseVal.value, c.height.baseVal.value, c.rx.baseVal.value) }
    else if (p.tagName === 'line') { const c = p as SVGLineElement; path = new Path2D(); path.moveTo(c.x1.baseVal.value, c.y1.baseVal.value); path.lineTo(c.x2.baseVal.value, c.y2.baseVal.value) }
    else continue
    const paint = (v: string) => {
      const m = v.match(/url\("?#([^")]+)"?\)/)
      if (!m) return v === 'none' ? null : /currentcolor/i.test(v) ? ps.color : v
      const gr = svg.ownerDocument.getElementById(m[1]) as SVGLinearGradientElement | null
      if (!gr || gr.tagName !== 'linearGradient') return '#e11d48'
      const user = gr.getAttribute('gradientUnits') === 'userSpaceOnUse'
      const bb = user ? null : p.getBBox()
      const at = (a: string, d: number) => { const v = gr.getAttribute(a); if (v == null) return d; return v.endsWith('%') ? parseFloat(v) / 100 : parseFloat(v) }
      let x1 = at('x1', 0), y1 = at('y1', 0), x2 = at('x2', 1), y2 = at('y2', 0)
      if (bb) { x1 = bb.x + x1 * bb.width; x2 = bb.x + x2 * bb.width; y1 = bb.y + y1 * bb.height; y2 = bb.y + y2 * bb.height }
      const lgr = lg.createLinearGradient(x1, y1, x2, y2)
      for (const st of gr.querySelectorAll('stop')) {
        const off = st.getAttribute('offset') || '0'
        lgr.addColorStop(Math.min(1, Math.max(0, off.endsWith('%') ? parseFloat(off) / 100 : parseFloat(off))), getComputedStyle(st).stopColor || st.getAttribute('stop-color') || '#000')
      }
      return lgr
    }
    lg.globalAlpha = parseFloat(ps.opacity || '1') * parseFloat(ps.strokeOpacity || '1')
    const fill = paint(ps.fill), stroke = paint(ps.stroke)
    if (fill) { lg.fillStyle = fill; lg.fill(path) }
    if (stroke) {
      lg.strokeStyle = stroke; lg.lineWidth = parseFloat(ps.strokeWidth) || 1
      lg.lineCap = ps.strokeLinecap as CanvasLineCap; lg.lineJoin = ps.strokeLinejoin as CanvasLineJoin
      const dash = ps.strokeDasharray
      if (dash && dash !== 'none') {
        const pl = parseFloat(p.getAttribute('pathLength') || '0'), tl = pl ? p.getTotalLength() : 1, k = pl ? tl / pl : 1
        lg.setLineDash(dash.split(/[ ,]+/).map((v) => parseFloat(v) * k)); lg.lineDashOffset = (parseFloat(ps.strokeDashoffset) || 0) * k
      } else lg.setLineDash([])
      lg.stroke(path)
    }
  }
  if (mask) {
    lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalAlpha = 1; lg.globalCompositeOperation = 'destination-in'
    const x0 = (sb.left - r.x) * dpr, y0 = (sb.top - r.y) * dpr
    const gr = mask.dir === 'x' ? lg.createLinearGradient(x0, 0, x0 + sb.width * dpr, 0) : lg.createLinearGradient(0, y0, 0, y0 + sb.height * dpr)
    for (const [at, a] of mask.stops) gr.addColorStop(at, `rgba(0,0,0,${a})`)
    lg.fillStyle = gr; lg.fillRect(0, 0, L.width, L.height)
  }
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = o; g.drawImage(L, 0, 0)
}

