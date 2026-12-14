import { defineConfig } from 'tsup'

export default defineConfig([
  { entry: { index: 'src/index.ts', react: 'src/react.tsx' }, format: ['esm', 'cjs'], dts: true, clean: true, external: ['react'], minify: true },
  // one file for <script> tags: window.iGlassHover.createGlassLens()
  { entry: { iglasshover: 'src/index.ts' }, format: ['iife'], globalName: 'iGlassHover', minify: true, outExtension: () => ({ js: '.global.js' }) },
])
