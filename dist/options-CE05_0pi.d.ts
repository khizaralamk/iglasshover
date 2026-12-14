/**
 * iglasshover — liquid-glass lens that follows the mouse
 * Copyright (c) 2026 Khizar Alam (https://khizaralamk.com)
 * Released under the MIT License. https://github.com/khizaralamk/iglasshover
 */
/** Look and feel of the lens. Every field is optional when you pass options in. */
interface GlassOptions {
    /** Lens width in px at a 1440px-wide window (it scales with the window). Default 420. */
    size: number;
    /** Magnification in the middle. 1 = none. Default 1.4. */
    magnify: number;
    /** How hard the rim bends the page. Negative bulges outward. Default -0.55. */
    bend: number;
    /** How deep the rim reaches, 0..1 of the lens height. Default 0.75. */
    edge: number;
    /** Colour split at the rim, px. Default 4. */
    rainbow: number;
    /** Jelly stretch while moving, 0..1. Default 0.55. */
    wobble: number;
    /** How tightly the lens trails the mouse, 0.05 (lazy) .. 1 (glued). Default 0.2. */
    follow: number;
    /** Turn the lens off without destroying it. Default true. */
    enabled: boolean;
    /** Start in the light mode (no colour split, lower resolution) instead of waiting for the lens to notice a slow machine. Default: on for devices that report 2 cores or 2 GB or less. */
    lowPower: boolean;
    /** Scale the lens with the window width (clamped 0.45..1.15 of 1440px). Default true. */
    responsive: boolean;
    /** Element whose content the WebGL path paints. Default document.body. */
    root: Element | (() => Element);
    /** Background used where the page has none. Default: root's background, else #fff. */
    background?: string;
    /** z-index of the lens layer. Default 2147483000. */
    zIndex: number;
    /** 'auto' picks SVG backdrop filters on Chromium and WebGL elsewhere. Default 'auto'. */
    renderer: 'auto' | 'svg' | 'webgl';
}
declare const DEFAULTS: GlassOptions;

export { DEFAULTS as D, type GlassOptions as G };
