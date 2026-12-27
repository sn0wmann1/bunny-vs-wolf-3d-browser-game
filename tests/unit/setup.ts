import { beforeEach, vi } from 'vitest'
import { seeded } from './seeded'

/** Just enough browser for the rules, which run without a screen. */
const data = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, String(v)) },
  removeItem: (k: string) => { data.delete(k) }, clear: () => data.clear(), key: (i: number) => [...data.keys()][i] ?? null, get length() { return data.size },
})
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
vi.stubGlobal('location', { search: '', href: 'http://localhost/' })
// The same luck on every run of the tests.
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(seeded(1)) })
