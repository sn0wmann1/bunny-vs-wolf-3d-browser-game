import { readFileSync, readdirSync } from 'node:fs'
import { expect, it } from 'vitest'
import { KU } from '../../src/game/ku'

const marks = (s: string) => [...s.matchAll(/\{\w+\}|\[[^\]]+\]/g)].map((m) => m[0]).sort()

it('keeps every placeholder and key name in both Kurdish dialects', () => {
  for (const [en, both] of Object.entries(KU)) for (const ku of both) {
    expect(ku.trim(), en).not.toBe('')
    expect(marks(ku), en).toEqual(marks(en))
  }
})
it('translates every fixed text in the interface', () => {
  const missing = new Set<string>()
  for (const f of readdirSync('src', { recursive: true, encoding: 'utf8' })) {
    if (!/\.tsx?$/.test(f) || f.endsWith('ku.ts')) continue
    for (const m of readFileSync(`src/${f}`, 'utf8').matchAll(/\bt\((?:'((?:[^'\\]|\\.)+)'|"([^"]+)")(?=[,)])/g)) {
      const text = (m[1] ?? m[2]).replace(/\\'/g, "'")
      if (!KU[text]) missing.add(text)
    }
  }
  expect([...missing]).toEqual([])
})
