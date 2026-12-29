// The Android app opens straight into the game and leaves the website's landing page and video behind.
import { renameSync, rmSync } from 'node:fs'
renameSync('dist/play.html', 'dist/index.html')
rmSync('dist/film', { recursive: true, force: true })
