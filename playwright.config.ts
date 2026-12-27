import { defineConfig } from '@playwright/test'

/** A made-up address: tests answer for it themselves, so no real database is ever contacted. */
const env = { VITE_SUPABASE_URL: 'https://db.test', VITE_SUPABASE_ANON_KEY: 'public-test-key' }
const SITE = 'node_modules/.cache/site'

export default defineConfig({
  testDir: 'tests/browser',
  // Generous, because GitHub's machines draw 3D slowly.
  timeout: 180_000,
  expect: { timeout: 45_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : 2,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    screenshot: 'only-on-failure',
    // Draws on the processor, so machines without a graphics card can run this too.
    launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  },
  webServer: [
    { command: 'npx vite --port 5183 --strictPort --host 127.0.0.1', url: 'http://127.0.0.1:5183', env, timeout: 60_000 },
    { command: `npx vite build --outDir ${SITE} --emptyOutDir && npx vite preview --outDir ${SITE} --port 4183 --strictPort --host 127.0.0.1`, url: 'http://127.0.0.1:4183', env, timeout: 120_000 },
  ],
})
