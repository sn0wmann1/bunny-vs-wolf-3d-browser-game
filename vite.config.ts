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
      // Not needed offline: the share picture, and folders, which hold large extras such as the clay film.
      const statics = readdirSync('public', { withFileTypes: true }).filter((f) => f.isFile() && f.name !== 'share.jpg').map((f) => f.name)
      const files = ['./', ...Object.keys(bundle).filter((f) => f !== 'index.html'), ...statics]
      const hash = createHash('sha256').update(template).update(files.join())
      for (const f of ['index.html', 'play.html']) hash.update(readFileSync(f))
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
  build: { target: 'es2022', chunkSizeWarningLimit: 4000, rolldownOptions: { input: ['index.html', 'play.html'] } },
})
