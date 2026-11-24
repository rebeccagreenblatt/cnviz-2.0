import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

// Three builds from the same source:
//   npm run build          → dist/          the demo-only cnviz.com website
//   npm run build:offline  → dist-offline/  one self-contained HTML file for labs to host or open locally
//                                           (no network access; see scripts/inline-offline.mjs)
//   npm run build:library  → dist-library/  one JavaScript file to show CNViz inside another app (src/library.tsx)
export default defineConfig(({ mode }) => {
  const offline = mode === 'offline'
  const library = mode === 'library'
  return {
    base: offline ? './' : '/',
    define: {
      __CNVIZ_VERSION__: JSON.stringify(version),
      __CNVIZ_OFFLINE__: JSON.stringify(offline),
      // Library builds don't get this replaced automatically, and browsers have no `process`
      ...(library ? { 'process.env.NODE_ENV': JSON.stringify('production') } : {}),
    },
    plugins: [react()],
    publicDir: library ? false : 'public', // the demo files and favicon are not part of the library
    build: library ? {
      outDir: 'dist-library',
      copyPublicDir: false,
      minify: true,
      lib: { entry: 'src/library.tsx', formats: ['es'], fileName: () => `cnviz-${version}.js` },
      rollupOptions: { output: { codeSplitting: false, minify: true } }, // one file, Plotly and React included
    } : offline ? {
      outDir: 'dist-offline',
      assetsInlineLimit: Number.MAX_SAFE_INTEGER, // images/fonts as data: URIs
      cssCodeSplit: false,
      modulePreload: false,
      rollupOptions: { output: { inlineDynamicImports: true } }, // one JS file to inline
    } : {},
    server: {
      port: 5173,
    },
  }
})
