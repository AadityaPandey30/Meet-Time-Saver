import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const root = import.meta.dirname

/**
 * MV3 forbids remote code and inline scripts, so the emitted files must be
 * flat, predictable paths: manifest.json points at content.js and
 * background.js at the extension root, and the side panel at its HTML entry.
 */
function flattenEntries(): Plugin {
  return {
    name: 'meettime-flatten-entries',
    enforce: 'post',
    generateBundle(_options, bundle) {
      for (const [fileName, chunk] of Object.entries(bundle)) {
        if (chunk.type === 'chunk' && (chunk.isEntry || chunk.isDynamicEntry)) {
          const flat = fileName.split('/').pop()!
          if (flat !== fileName) {
            chunk.fileName = flat
          }
        }
      }
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), flattenEntries()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'chrome116',
    sourcemap: false,
    modulePreload: false,
    rollupOptions: {
      input: {
        content: resolve(root, 'src/entry/content.tsx'),
        background: resolve(root, 'src/background/service-worker.ts'),
        sidebar: resolve(root, 'src/sidebar/index.html'),
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
})
