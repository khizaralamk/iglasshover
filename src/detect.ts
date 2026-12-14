/**
 * iglasshover — liquid-glass lens that follows the mouse
 * Copyright (c) 2026 Khizar Alam (https://khizaralamk.com)
 * Released under the MIT License. https://github.com/khizaralamk/iglasshover
 */
/** Only Chromium browsers can run an SVG filter as a backdrop-filter. Everyone else gets the WebGL lens. */
export function supportsSvgBackdrop(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  return /Chrome\/|Chromium\/|Edg\//.test(ua) && !/Firefox\//.test(ua)
}

/** Mouse/trackpad only: touch screens have no hover. */
export const hasFinePointer = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: fine)').matches

export const prefersReducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
