<div align="center">

# iglasshover

A liquid glass lens that follows your mouse and bends the page under it.

[![npm](https://img.shields.io/npm/v/iglasshover?color=111&label=npm)](https://www.npmjs.com/package/iglasshover)
[![downloads](https://img.shields.io/npm/dm/iglasshover?color=111)](https://www.npmjs.com/package/iglasshover)
[![license](https://img.shields.io/npm/l/iglasshover?color=111)](https://www.npmjs.com/package/iglasshover)

![the lens over a headline](https://unpkg.com/iglasshover/docs/preview.jpg)

</div>

## What it does

Move the mouse and a pill of glass follows it over your whole page.

- The middle **magnifies** what is under it.
- The rim **bends** the page round its edge, like the side of a thick water drop.
- Red, green and blue bend by slightly different amounts at the rim, so the **rainbow comes from your own content**.
- It **wobbles** like jelly when it moves fast.

It is your real page inside the lens: text, colours, images, SVG and canvases. Nothing to screenshot, nothing to configure.

Works in Chrome, Edge, Safari and Firefox. No dependencies, no install scripts, about 25 KB. I built it for my own site, [khizaralamk.com](https://khizaralamk.com).

## Install

```bash
npm i iglasshover
```

## Use it

Plain JavaScript:

```js
import { createGlassLens } from 'iglasshover'

const lens = createGlassLens()
```

That's it. Move your mouse.

React:

```jsx
import { GlassLens } from 'iglasshover/react'

export default function App() {
  return (
    <>
      <GlassLens />
      <YourPage />
    </>
  )
}
```

Put it once, anywhere. In Next.js it has to be inside a `'use client'` component.

No build step? Use a script tag:

```html
<script src="https://cdn.jsdelivr.net/npm/iglasshover/dist/iglasshover.global.js"></script>
<script>
  const lens = iGlassHover.createGlassLens()
</script>
```

## Make it yours

Everything about the look is an option. Pass them when you create the lens, or as props in React.

```js
createGlassLens({ size: 320, magnify: 1.6, rainbow: 12, wobble: 0.4 })
```

```jsx
<GlassLens size={320} magnify={1.6} rainbow={12} wobble={0.4} />
```

| Option       | Default         | What it does |
| ------------ | --------------- | ------------ |
| `size`       | `420`           | Width of the lens in px. |
| `magnify`    | `1.4`           | Zoom in the middle. `1` is no zoom. |
| `bend`       | `-0.55`         | How hard the edge bends the page. Negative bulges out, positive pulls in. |
| `edge`       | `0.75`          | How far the bend reaches into the lens, 0 to 1. |
| `rainbow`    | `4`             | Colour split at the edge, in px. `0` turns it off. |
| `wobble`     | `0.55`          | Jelly stretch when it moves fast, 0 to 1. |
| `follow`     | `0.2`           | How closely it trails the mouse. `1` sticks to it. |
| `enabled`    | `true`          | Switch it off without removing it. |
| `lowPower`   | auto            | Start in the light mode: no colour split, lower resolution. On by default only for very small machines. |
| `responsive` | `true`          | Gets smaller on small windows. |
| `zIndex`     | `2147483000`    | Where it sits in the stack. |
| `root`       | `document.body` | The part of the page that shows in the lens (Safari and Firefox). |
| `background` | page background | Colour to use where the page has none. |
| `renderer`   | `'auto'`        | `'svg'` or `'webgl'` if you want to force one. I'd leave it. |

A few looks I like:

```js
// quiet magnifier, no colours
createGlassLens({ magnify: 1.3, bend: -0.3, rainbow: 0, wobble: 0 })

// big and very liquid
createGlassLens({ size: 520, magnify: 2, bend: -0.8, rainbow: 40, wobble: 1 })

// fish-eye
createGlassLens({ bend: 0.6, edge: 1, magnify: 1 })
```

## Changing it later

```js
lens.set({ magnify: 2 })   // change anything, any time
lens.refresh()             // redraw, see below
lens.destroy()             // remove it
lens.renderer              // 'svg', 'webgl' or 'none'
```

The lens notices scrolling, DOM changes, animations and hovers on its own. The one thing it can't notice is a pure CSS switch, like a dark mode class on `<html>`. After one of those, call `lens.refresh()`.

In React the props are live, and you can pass `refreshKey` for the same thing:

```jsx
<GlassLens refreshKey={theme} />
```

## Slow machines

The lens times its own frames. If a machine can't hold about 30 frames a second while the lens moves, it steps down by itself: first it drops the colour split, then it lowers its resolution or switches engine. You don't have to do anything.

If you already know your visitors are on weak hardware, start light:

```js
createGlassLens({ lowPower: true, size: 280 })
```

A smaller `size` helps the most. The work grows with the area of the lens.

## Browsers

| Browser                         | How it runs |
| ------------------------------- | ----------- |
| Chrome, Edge, Brave, Arc, Opera | The browser bends the page itself (SVG backdrop filter). |
| Safari, Firefox                 | WebGL. |
| Phones and tablets              | Off. There's no hover on touch. |

## What doesn't work yet

Only in Safari and Firefox, because there I redraw the page myself:

- CSS gradients and background images don't show inside the lens. Solid colours do.
- Images from another site without CORS get skipped.
- Videos and iframes show empty.
- `filter` and `mix-blend-mode` are ignored inside the lens.

Your page itself is never touched. It's only the picture inside the lens that's simpler. I'll keep chipping away at this list.

## If something's off

- **No lens.** It only shows with a mouse or trackpad.
- **It's behind my modal.** Raise `zIndex`.
- **Old colours after switching theme.** Call `lens.refresh()`.
- **`window is not defined`.** You're on the server. Create it inside `useEffect`, or use `<GlassLens />` in a client component.
- **Feels heavy.** It should step down by itself after a second. You can also make `size` smaller or pass `lowPower: true`.

## Run it locally

```bash
git clone https://github.com/khizaralamk/iglasshover.git
cd iglasshover
npm install
npm run demo
```

That opens a playground at `http://localhost:5190/demo/` with a slider for every option. I use it to find numbers I like, then copy them into code.

If you want to know how it works inside, read `ARCHITECTURE.md` in the repo.

## License

MIT. Use it anywhere. If you ship something with it, I'd love to see it.

Khizar Alam · [khizaralamk.com](https://khizaralamk.com)
