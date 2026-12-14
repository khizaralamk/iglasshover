import { defineConfig } from 'tsup'

const banner = { js: '/*! iglasshover | (c) 2026 Khizar Alam | MIT License | https://github.com/khizaralamk/iglasshover */' }

export default defineConfig([
  { entry: { index: 'src/index.ts', react: 'src/react.tsx' }, format: ['esm', 'cjs'], dts: true, clean: true, external: ['react'], minify: true, banner },
  // one file for <script> tags: window.iGlassHover.createGlassLens()
  { entry: { iglasshover: 'src/index.ts' }, format: ['iife'], globalName: 'iGlassHover', minify: true, banner, outExtension: () => ({ js: '.global.js' }) },
])
