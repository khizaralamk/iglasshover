<div align="center">

# iglasshover

**A liquid-glass lens that follows the mouse and bends the real page under it.**

[![npm](https://img.shields.io/npm/v/iglasshover)](https://www.npmjs.com/package/iglasshover) [![license](https://img.shields.io/npm/l/iglasshover)](LICENSE)

Works in Chrome, Edge, Safari and Firefox · Zero dependencies · ~25 KB · Vanilla JS + React

![iglasshover lens magnifying a headline](docs/preview.png)

</div>

---

## What it does

Move the mouse and a pill of glass follows it over your whole page.

- The middle **magnifies** what is under it.
- The rim **bends** the page round its edge, like the side of a thick water drop.
- Red, green and blue bend by slightly different amounts at the rim, so the **rainbow comes from your own content**.
- It **wobbles** like jelly when it moves fast.

It is your real page inside the lens: text, colours, images, SVG and canvases. Nothing to screenshot, nothing to configure.

## Contents

- [Install](#install)
- [Quick start](#quick-start)
- [Options](#options)
- [API](#api)
- [Recipes](#recipes)
- [Browser support](#browser-support)
- [How it works](#how-it-works)
- [Limits](#limits)
- [Develop](#develop)
- [License](#license)

## Install

```bash
npm i iglasshover
```

Or with a script tag, no build step:

```html
<script src="https://cdn.jsdelivr.net/npm/iglasshover/dist/iglasshover.global.js"></script>
```

## Quick start

### Plain JavaScript

```js
import { createGlassLens } from 'iglasshover'

const lens = createGlassLens()
```

That is the whole setup. The lens appears when the mouse moves.

### React

```jsx
import { GlassLens } from 'iglasshover/react'

export default function App() {
  return (
    <>
      <GlassLens size={260} magnify={1.8} rainbow={30} />
      <YourPage />
    </>
  )
}
```

Put `<GlassLens />` once, anywhere. It renders nothing itself.

> **Next.js:** the lens needs the browser. Use it inside a `'use client'` component.

### Script tag

```html
<script src="https://cdn.jsdelivr.net/npm/iglasshover/dist/iglasshover.global.js"></script>
<script>
  const lens = iGlassHover.createGlassLens({ size: 260 })
</script>
```

## Options

Every option is optional. Pass them to `createGlassLens({ ... })` or as props on `<GlassLens />`.

| Option       | Type                           | Default         | What it changes |
| ------------ | ------------------------------ | --------------- | --------------- |
| `size`       | `number`                       | `420`           | Lens width in px (at a 1440px-wide window). |
| `magnify`    | `number`                       | `1.4`           | Zoom in the middle. `1` = no zoom. |
| `bend`       | `number`                       | `-0.55`         | How hard the rim bends the page. Negative bulges outward, positive pulls inward. |
| `edge`       | `number` `0..1`                | `0.75`          | How deep the rim reaches into the lens. |
| `rainbow`    | `number`                       | `4`             | Colour split at the rim, in px. `0` = none. |
| `wobble`     | `number` `0..1`                | `0.55`          | Jelly stretch while moving. `0` = stiff. |
| `follow`     | `number` `0.05..1`             | `0.2`           | How tightly it trails the mouse. `1` = glued to it. |
| `enabled`    | `boolean`                      | `true`          | Turn the lens off without removing it. |
| `responsive` | `boolean`                      | `true`          | Shrink on narrow windows, grow a little on wide ones. |
| `root`       | `Element \| () => Element`     | `document.body` | The element whose content shows in the lens (Safari/Firefox). |
| `background` | `string`                       | page background | Colour used where the page has no background. |
| `zIndex`     | `number`                       | `2147483000`    | Stacking order of the lens. |
| `renderer`   | `'auto' \| 'svg' \| 'webgl'`   | `'auto'`        | Force one engine. Leave on `auto`. |

### Presets to try

```js
// Subtle magnifier, no colours
createGlassLens({ magnify: 1.3, bend: -0.3, rainbow: 0, wobble: 0 })

// Big, loud, very liquid
createGlassLens({ size: 360, magnify: 2.2, bend: -0.8, rainbow: 50, wobble: 1 })

// Fish-eye: pulls the page inward at the rim
createGlassLens({ bend: 0.6, edge: 1, magnify: 1 })
```

## API

```ts
const lens = createGlassLens(options?)
```

| Member                 | What it does |
| ---------------------- | ------------ |
| `lens.set(options)`    | Change any option live. |
| `lens.refresh()`       | Repaint. Call it after a change the lens cannot see, like a theme switch. |
| `lens.destroy()`       | Remove the lens and every listener. |
| `lens.renderer`        | `'svg'`, `'webgl'` or `'none'` (touch device). |

In React, props are live: change a prop and the lens updates. Pass `refreshKey` to repaint:

```jsx
<GlassLens refreshKey={theme} />
```

## Recipes

**A button that turns it on and off**

```js
const lens = createGlassLens()
let on = true
button.onclick = () => lens.set({ enabled: (on = !on) })
```

**Dark / light theme switch**

```js
document.documentElement.classList.toggle('dark')
lens.refresh()
```

**Only for people who are fine with motion**

```js
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) createGlassLens()
```

**A slider that changes the glass**

```js
slider.oninput = () => lens.set({ magnify: +slider.value })
```

## Browser support

| Browser                         | Engine used            |
| ------------------------------- | ---------------------- |
| Chrome, Edge, Brave, Arc, Opera | SVG backdrop filter    |
| Safari (macOS, iPadOS + mouse)  | WebGL                  |
| Firefox                         | WebGL                  |
| Phones and tablets (touch)      | Off: there is no hover |

The lens picks the engine itself. The look is the same in both.

## How it works

There are two engines behind one API.

**Chromium** can use an SVG filter as a `backdrop-filter`. The lens is one fixed element with a displacement map: the browser bends the real pixels behind it. Nothing is copied.

**Safari and Firefox** cannot do that. So the lens paints the part of your page that is under it into a canvas (backgrounds, borders, images, SVG, text), uploads it to the GPU, and a small shader bends it. The page is cached in 256px tiles, so moving the lens over a still page costs almost nothing. DOM changes, CSS animations, hovers and scrolling mark only the tiles they touch as stale.

More detail in [ARCHITECTURE.md](ARCHITECTURE.md).

## Limits

These apply to the WebGL engine (Safari and Firefox). Chromium has none of them.

- **CSS gradients and background images** on elements are not drawn in the lens. Solid colours are.
- **Cross-origin images** without CORS headers are skipped (the browser forbids reading them).
- **`filter`, `mix-blend-mode`, 3D transforms** are ignored inside the lens.
- **`<video>` and iframes** show as empty.
- A WebGL canvas on your page shows only if it was created with `preserveDrawingBuffer: true`.

The page itself is never changed. Only the picture inside the lens is simpler.

## Develop

```bash
git clone https://github.com/khizaralamk/iglasshover.git
cd iglasshover
npm install
npm run demo        # builds, then serves the demo at http://localhost:5190/demo/
```

| Script              | What it does |
| ------------------- | ------------ |
| `npm run build`     | Build `dist/` (ESM, CJS, script-tag bundle, types). |
| `npm run dev`       | Rebuild on every change. |
| `npm run typecheck` | Check types. |
| `npm run demo`      | Build and open the playground with live sliders. |

Issues and pull requests are welcome.

## License

[MIT](LICENSE) © Khizar Alam
