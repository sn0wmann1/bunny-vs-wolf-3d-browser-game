import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** Emits sw.js with the exact file list of this build, so the game works offline. */
function serviceWorker(): Plugin {
  return {
    name: 'service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const template = readFileSync('src/pwa/sw.js', 'utf8')
      // Only other sites show the share picture, so players need not download it.
      const statics = readdirSync('public').filter((f) => f !== 'share.jpg')
      const files = ['./', ...Object.keys(bundle).filter((f) => f !== 'index.html'), ...statics]
      const hash = createHash('sha256').update(template).update(files.join())
      hash.update(readFileSync('index.html'))
      for (const f of statics) hash.update(readFileSync(`public/${f}`))
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template
          .replace('__VERSION__', hash.digest('hex').slice(0, 12))
          .replace('/* __FILES__ */', files.map((f) => JSON.stringify(f)).join(', ')),
      })
    },
  }
}

export default defineConfig({
  // Relative URLs, so the build also works from a sub-folder.
  base: './',
  plugins: [react(), serviceWorker()],
  // Rapier inlines its WASM, so one large vendor chunk is expected.
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
})
