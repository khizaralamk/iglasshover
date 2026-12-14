# Architecture

One public API, two renderers. The controller picks one and forwards mouse positions to it.

```
src/
  index.ts          createGlassLens(): picks a renderer, owns the mouse listeners
  react.tsx         <GlassLens /> wrapper (optional entry: iglasshover/react)
  options.ts        GlassOptions, DEFAULTS, lens geometry (PILL), unit helpers
  types.ts          LensRenderer: the contract both renderers implement
  detect.ts         feature checks (SVG backdrop support, fine pointer)
  motion.ts         Follower: lag, fade, jelly stretch. Shared by both renderers
  pace.ts           Pace: frame-rate meter both renderers use to step quality down
  svg/
    maps.ts         builds the two displacement maps (magnify+bend, rim normals)
    svgLens.ts      Chromium renderer: fixed div + SVG filter as backdrop-filter
  webgl/
    shader.ts       the glass fragment shader
    paintPage.ts    paints live DOM inside a rectangle into a 2D canvas
    tiles.ts        TileGrid (256px tile cache) and HotAreas (short-lived dirty zones)
    watch.ts        marks tiles stale: mutations, animations, hovers, clicks, SPA root swaps
    webglLens.ts    WebGL renderer: wires the pieces together, runs the frame loop
demo/index.html     playground with live sliders
```

## The contract

Both renderers return a `LensRenderer`:

```ts
interface LensRenderer {
  kind: 'svg' | 'webgl'
  move(x, y): void   // mouse moved
  hide(): void       // mouse left the page
  update(): void     // options changed
  refresh(): void    // page changed invisibly (theme, route)
  destroy(): void
}
```

`index.ts` knows nothing else about them. Adding a third renderer means implementing this interface.

## Shared options object

`createGlassLens` builds one `GlassOptions` object and hands the same reference to the renderer. `set()` mutates it and calls `update()`. Renderers read options every frame, so most changes need no rebuild; the SVG renderer rebuilds its displacement maps in `update()`.

## SVG renderer (Chromium)

- `maps.ts` computes, per pixel inside the pill, where the filter should sample from: a magnify term plus a push along the outward normal near the rim. That goes into a red/green image (`feImage`) used by `feDisplacementMap`.
- A second map holds only the rim normals. The filter displaces the red and blue channels by ±`rainbow` px along it and recombines, which splits the colours.
- The element is padded so bent samples never leave the area the backdrop can see.

## WebGL renderer (Safari, Firefox)

1. **Paint**: `paintPage` walks the DOM under a viewport rectangle and draws it with Canvas 2D. Fixed-position elements are collected and painted last in z-index order.
2. **Cache**: the screen is split into 256px tiles in one texture. A tile is painted once and reused until something marks it stale.
3. **Invalidate**: `watch.ts` listens for mutations, CSS animation/transition events, hovers and clicks, and dirties only the affected tiles. `HotAreas` keeps recently-touched zones repainting for a moment, because `:hover` and transitions change pixels without DOM mutations.
4. **Scroll**: while scrolling, every tile is stale every frame, so the lens area is painted directly in one pass instead.
5. **Idle**: when the page is calm, remaining tiles are painted ahead of time (about 4ms per frame), nearest the lens first.
6. **Bend**: the shader samples the texture five times per pixel with different rim pushes and colour weights.

The frame loop stops when nothing moves. An idle lens costs nothing.

## Adding support for more CSS in the lens

Everything the WebGL lens can show lives in `paintPage.ts`. To support a new thing (say, linear-gradient backgrounds), read it from `getComputedStyle` in `walk()` and draw it with the 2D context. Keep it cheap: this runs per tile.

## Performance rules the code keeps

- **Idle means zero work.** Both frame loops stop when nothing moves. The lens's own canvas is excluded from the mutation watcher, otherwise moving it would count as a page change and the loop would never stop.
- **One page walk per frame when several tiles are stale.** Each tile costs a walk of the DOM, so with more than two to do the lens area is painted once, and the idle step fills the tiles afterwards.
- **No per-frame allocations.** One scratch layer is reused for masked canvases and SVGs; the font metrics cache is capped.
- **Bounded lists.** Hot areas are pruned and capped even while the lens is hidden or disabled.
- **Batching.** A mutation batch touching more than 60 elements repaints everything instead of measuring each one.
- **Recovery.** A lost WebGL context is rebuilt; `destroy()` releases the context straight away and nothing runs after it.
- **Server-safe import.** Nothing touches `document` until `createGlassLens()` is called.
- **Self-pacing.** `Pace` flags a window of frames that was mostly under ~30 fps. The SVG renderer answers by dropping the colour split (three filter passes become one), then asks the controller to switch to WebGL (`onSlow`). The WebGL renderer answers by lowering its pixel ratio from 2 to 1.5 to 1 to 0.75, and spending less time painting tiles ahead. `lowPower` starts at the light end.
