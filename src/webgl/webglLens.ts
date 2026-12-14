/**
 * iglasshover — liquid-glass lens that follows the mouse
 * Copyright (c) 2026 Khizar Alam (https://khizaralamk.com)
 * Released under the MIT License. https://github.com/khizaralamk/iglasshover
 */
import { PILL, unitPx, resolveRoot, type GlassOptions } from '../options'
import { Follower } from '../motion'
import type { LensRenderer } from '../types'
import { Pace } from '../pace'
import { FS, VS } from './shader'
import { paintPage, paintedLive } from './paintPage'
import { T, TileGrid, HotAreas } from './tiles'
import { watchPage } from './watch'

const clearish = (c: string) => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c)

/** Safari, Firefox and anything else: paint the page under the lens into a texture, bend it in a shader. */
export function webglLens(o: GlassOptions): LensRenderer | null {
  const cv = document.createElement('canvas')
  cv.setAttribute('aria-hidden', 'true')
  Object.assign(cv.style, { position: 'fixed', left: '0', top: '0', pointerEvents: 'none', zIndex: String(o.zIndex) })
  const ctx = cv.getContext('webgl', { antialias: false, premultipliedAlpha: false })
  if (!ctx) return null
  const gl: WebGLRenderingContext = ctx
  document.body.appendChild(cv)

  // GL state lives in init(), so it can be rebuilt if the browser drops the context (tab in the background, GPU reset)
  const U: Record<string, WebGLUniformLocation | null> = {}
  const init = () => {
    const mk = (type: number, code: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, code); gl.compileShader(s); return s }
    const prog = gl.createProgram()!
    gl.attachShader(prog, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const al = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(al); gl.vertexAttribPointer(al, 2, gl.FLOAT, false, 0, 0)
    for (const n of ['res', 'c', 'st', 'tres', 'toff', 'box', 'gp', 't', 'S', 'band', 'k']) U[n] = gl.getUniformLocation(prog, n)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
  }
  init()

  const grid = new TileGrid(), hot = new HotAreas(), skip = new Set<Element>([cv])
  const tile = document.createElement('canvas'), tg = tile.getContext('2d')!
  const big = document.createElement('canvas'), bg = big.getContext('2d')!
  let fill = '#fff', root = resolveRoot(o)

  const paintTile = (i: number, j: number) => {
    const d = grid.dpr
    tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalAlpha = 1; tg.globalCompositeOperation = 'source-over'
    tg.fillStyle = fill; tg.fillRect(0, 0, tile.width, tile.height)
    paintPage(tg, root, { x: i * T, y: j * T, w: T, h: T }, d, skip)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, i * T * d, grid.ah - (j + 1) * T * d, gl.RGBA, gl.UNSIGNED_BYTE, tile) // rows run bottom-up
    const n = j * grid.cols + i; grid.ok[n] = 1; grid.live[n] = paintedLive() ? 1 : 0
  }
  // while scrolling everything changes every frame: paint the lens area in one go
  const paintDirect = (r: { x: number; y: number; w: number; h: number }) => {
    const d = grid.dpr
    const x0 = Math.max(0, r.x), y0 = Math.max(0, r.y), x1 = Math.min(grid.cols * T, r.x + r.w), y1 = Math.min(grid.rows * T, r.y + r.h)
    if (x1 <= x0 || y1 <= y0) return
    const W = Math.round((x1 - x0) * d), H = Math.round((y1 - y0) * d)
    if (big.width !== W || big.height !== H) { big.width = W; big.height = H }
    bg.setTransform(1, 0, 0, 1, 0, 0); bg.globalAlpha = 1; bg.fillStyle = fill; bg.fillRect(0, 0, W, H)
    paintPage(bg, root, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, d, skip)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, Math.round(x0 * d), grid.ah - Math.round(y0 * d) - H, gl.RGBA, gl.UNSIGNED_BYTE, big)
  }

  const f = new Follower()
  let raf = 0, idleRaf = 0, lastScroll = 0, dead = false, lost = false
  let maxDpr = o.lowPower ? 1 : 2 // sharpness cap; lowered when the machine can't keep up
  const pace = new Pace()
  let starved = !!o.lowPower // the machine is busy: spend less on painting ahead
  const wake = () => { if (!raf && !dead && !lost) raf = requestAnimationFrame(frame) }
  // when calm, paint the rest of the screen ahead of time, nearest the lens first, ~4ms per frame
  const idle = () => { if (!idleRaf && !dead && !lost) idleRaf = requestAnimationFrame(idleStep) }
  const idleStep = () => {
    idleRaf = 0
    if (dead || lost || !grid.dpr || f.a < 0.01 || performance.now() - lastScroll < 300) return // no pre-painting while the lens is away
    const t0 = performance.now(), ci = f.x / T, cj = f.y / T, todo: [number, number, number][] = []
    for (let j = 0; j < grid.rows; j++) for (let i = 0; i < grid.cols; i++) if (!grid.ok[j * grid.cols + i]) todo.push([i, j, (i - ci) ** 2 + (j - cj) ** 2])
    if (!todo.length) return
    todo.sort((p, q) => p[2] - q[2])
    for (const [i, j] of todo) { paintTile(i, j); if (performance.now() - t0 > (starved ? 1.5 : 4)) break }
    idleRaf = requestAnimationFrame(idleStep)
  }

  function frame(now: number) {
    raf = 0
    if (dead || lost) return
    // Can't keep up: fewer pixels to paint, upload and shade. 2 -> 1.5 -> 1 -> 0.75 (soft, but it keeps moving).
    if (pace.tick(now) && maxDpr > 0.75) { maxDpr = maxDpr > 1.5 ? 1.5 : maxDpr > 1 ? 1 : 0.75; starved = true }
    const moving = f.step(o.wobble, o.follow)
    const u0 = unitPx(o), u = u0 * f.scale
    const hx = PILL.hx * u, hy = PILL.hy * u, rr = Math.min(hx, hy)
    // a fixed-size region (full-size lens, biggest wobble, room for what the rim pulls in), so the canvas isn't resized every frame
    const smax = 1 + Math.min(0.5, 0.25 * o.wobble)
    const pad = Math.ceil(PILL.hy * u0 * o.edge * Math.abs(o.bend) + o.rainbow + 30)
    const ex = Math.ceil(PILL.hx * u0 * smax), ey = Math.ceil(PILL.hy * u0 * smax)
    const reg = { x: Math.floor(f.x - ex - pad), y: Math.floor(f.y - ey - pad), w: (ex + pad) * 2, h: (ey + pad) * 2 }
    const dpr = Math.min(maxDpr, devicePixelRatio || 1), W = Math.round(reg.w * dpr), H = Math.round(reg.h * dpr)
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; cv.style.width = reg.w + 'px'; cv.style.height = reg.h + 'px' }
    cv.style.transform = `translate(${reg.x}px, ${reg.y}px)`
    let live = false
    if (f.a > 0.01) {
      if (grid.fit(dpr)) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, grid.aw, grid.ah, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
        tile.width = tile.height = T * dpr
      }
      const rb = getComputedStyle(root).backgroundColor, bb = getComputedStyle(document.body).backgroundColor
      fill = o.background || (!clearish(rb) ? rb : !clearish(bb) ? bb : '#fff')
      if (now - lastScroll < 200) paintDirect(reg)
      else {
        hot.apply(now, grid)
        const { i0, i1, j0, j1 } = grid.span(reg.x, reg.y, reg.w, reg.h)
        let stale = 0
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const n = j * grid.cols + i; if (!grid.ok[n] || grid.live[n]) stale++ }
        // every tile costs one walk of the page. With several to do (first hover, after a big change), one walk
        // for the whole lens area is cheaper; the tiles themselves are then filled in by the idle step.
        if (stale > 2) paintDirect(reg)
        else if (stale) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const n = j * grid.cols + i; if (!grid.ok[n] || grid.live[n]) paintTile(i, j) }
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const n = j * grid.cols + i; if (grid.live[n] || !grid.ok[n]) live = true } // unfinished tiles keep the loop alive until the idle step has them
        idle()
      }
      const ca = Math.abs(Math.cos(f.angle)), sa = Math.abs(Math.sin(f.angle)), st = f.stretch
      gl.viewport(0, 0, W, H)
      gl.uniform2f(U.tres, grid.aw, grid.ah); gl.uniform2f(U.toff, reg.x * dpr, reg.y * dpr)
      gl.uniform2f(U.res, W, H); gl.uniform2f(U.c, (f.x - reg.x) * dpr, (f.y - reg.y) * dpr)
      gl.uniform2f(U.st, 1 + st * ca - 0.55 * st * sa, 1 + st * sa - 0.55 * st * ca)
      gl.uniform3f(U.box, hx * dpr, hy * dpr, rr * dpr); gl.uniform1f(U.band, rr * dpr)
      gl.uniform3f(U.gp, o.bend, o.rainbow * (u0 / (240 / 2.8)), o.edge); gl.uniform1f(U.S, o.magnify)
      gl.uniform1f(U.t, now / 1000); gl.uniform1f(U.k, dpr)
    }
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
    if (f.a > 0.01) gl.drawArrays(gl.TRIANGLES, 0, 3)
    const busy = moving || now - lastScroll < 250 || (f.a > 0.5 && (hot.any(now) || live))
    raf = busy && (f.a > 0.01 || f.to > 0) ? requestAnimationFrame(frame) : 0
    if (!raf) pace.rest()
  }

  const onScroll = () => { lastScroll = performance.now(); grid.dirtyAll(); wake() }
  const onResize = () => { grid.dirtyAll(); wake() }
  addEventListener('scroll', onScroll, { passive: true, capture: true }); addEventListener('resize', onResize)
  const stopWatch = watchPage(() => (root = resolveRoot(o)), grid, hot, () => { if (f.a > 0.01) wake() }, skip)
  document.fonts?.ready.then(() => { if (!dead) { grid.dirtyAll(); wake() } })
  const onLost = (e: Event) => { e.preventDefault(); lost = true; cancelAnimationFrame(raf); cancelAnimationFrame(idleRaf); raf = idleRaf = 0 }
  const onRestored = () => { lost = false; init(); grid.dpr = 0; grid.cols = 0; wake() } // dpr 0 makes fit() reallocate the texture
  cv.addEventListener('webglcontextlost', onLost); cv.addEventListener('webglcontextrestored', onRestored)

  return {
    kind: 'webgl',
    move(x, y) { f.aim(x, y); wake() },
    hide() { f.hide(); wake() },
    update() { grid.dirtyAll(); wake() },
    refresh() { root = resolveRoot(o); grid.dirtyAll(); wake() },
    destroy() {
      dead = true
      cancelAnimationFrame(raf); cancelAnimationFrame(idleRaf); stopWatch()
      cv.removeEventListener('webglcontextlost', onLost); cv.removeEventListener('webglcontextrestored', onRestored)
      gl.getExtension('WEBGL_lose_context')?.loseContext() // free the GPU memory now, not at garbage collection
      removeEventListener('scroll', onScroll, { capture: true }); removeEventListener('resize', onResize); cv.remove()
    },
  }
}
