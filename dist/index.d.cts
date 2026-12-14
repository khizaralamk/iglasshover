import { G as GlassOptions } from './options-DhKY_S6s.cjs';
export { D as DEFAULTS } from './options-DhKY_S6s.cjs';

/**
 * iglasshover — liquid-glass lens that follows the mouse
 * Copyright (c) 2026 Khizar Alam (https://khizaralamk.com)
 * Released under the MIT License. https://github.com/khizaralamk/iglasshover
 */
/** Only Chromium browsers can run an SVG filter as a backdrop-filter. Everyone else gets the WebGL lens. */
declare function supportsSvgBackdrop(): boolean;

/**
 * iglasshover — liquid-glass lens that follows the mouse
 * Copyright (c) 2026 Khizar Alam (https://khizaralamk.com)
 * Released under the MIT License. https://github.com/khizaralamk/iglasshover
 */

interface GlassLens {
    /** 'svg' (Chromium backdrop filter), 'webgl' (Safari, Firefox) or 'none' (touch device / no WebGL). */
    readonly renderer: 'svg' | 'webgl' | 'none';
    /** Change any option on the fly. */
    set(options: Partial<GlassOptions>): void;
    /** Tell the lens the page changed in a way it can't see (theme switch, route change). */
    refresh(): void;
    /** Remove the lens and every listener. */
    destroy(): void;
}
/** Start a liquid-glass lens that follows the mouse over the whole page. */
declare function createGlassLens(options?: Partial<GlassOptions>): GlassLens;

export { type GlassLens, GlassOptions, createGlassLens, supportsSvgBackdrop };
