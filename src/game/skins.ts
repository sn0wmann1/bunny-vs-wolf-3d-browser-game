/** Full outfits for both characters. Looks only: nothing here may touch the rules. */
export interface Skin {
  id: string
  name: string
  who: 'bunny' | 'wolf'
  /** How to earn it. Nothing listed means it is always yours. */
  need?: { level: number } | { award: string } | { egg: string }
  /** Bunny: fur, light parts, ears and nose. Wolf: coat, pale parts, dark parts. */
  main: string
  light: string
  accent: string
  /** Just the ears, arms and feet, where they differ. */
  limbs?: string
  eyes?: string
  /** Scattered flecks of another colour, and how many (0-1). */
  fleck?: [string, number]
  shine?: number
}

const L = (level: number) => ({ level })
const b = (id: string, name: string, need: Skin['need'], main: string, light: string, accent: string, more: Partial<Skin> = {}): Skin => ({ id, name, who: 'bunny', need, main, light, accent, ...more })
const w = (id: string, name: string, need: Skin['need'], main: string, light: string, accent: string, more: Partial<Skin> = {}): Skin => ({ id, name, who: 'wolf', need, main, light, accent, ...more })

export const SKINS: Skin[] = [
  b('classic', 'Classic', undefined, '#fffaf1', '#ffffff', '#ff9fae'),
  b('honey', 'Honey', undefined, '#f2c26b', '#fff1cf', '#ff9f8a'),
  b('pebble', 'Pebble', undefined, '#a9b0bd', '#eef1f6', '#ff9fae'),
  b('cocoa', 'Cocoa', L(2), '#a5683f', '#f3d9b8', '#ffb09a'),
  b('panda', 'Panda', L(4), '#ffffff', '#ffffff', '#5b5470', { limbs: '#34303f' }),
  b('ninja', 'Ninja', L(6), '#3d4260', '#6a7096', '#e8433a', { eyes: '#ffc93c' }),
  b('zombie', 'Zombie', L(9), '#93bd6a', '#cfe0a0', '#8a4d78', { fleck: ['#5f8a4a', 0.16] }),
  b('astro', 'Astronaut', L(12), '#f2f5fb', '#ffffff', '#ff8a2a', { limbs: '#c9d3e6' }),
  b('robot', 'Robo-bun', L(15), '#a9b8cc', '#dfe8f4', '#27d3ff', { eyes: '#0fa9dc', shine: 0.3 }),
  b('galaxy', 'Galaxy', L(20), '#4b2f9e', '#8f6be8', '#ff7ae0', { limbs: '#2f2a86', fleck: ['#e6f0ff', 0.1] }),
  b('carrot', 'Carrot suit', { award: 'collector' }, '#ff8a26', '#ffc27a', '#ffd9a0', { fleck: ['#e06a10', 0.12] }),
  b('gold', 'Solid gold', { egg: 'gold' }, '#ffc21f', '#ffe685', '#ff9a1c', { shine: 0.25, fleck: ['#fff3b8', 0.08] }),
  b('snow', 'Snowball', { egg: 'snowland' }, '#d4edff', '#ffffff', '#7cc4f5', { limbs: '#a9dcfb' }),

  w('wolf', 'Classic', undefined, '#7f93b8', '#e6ecf5', '#566892'),
  w('arctic', 'Arctic', L(5), '#e3eefa', '#ffffff', '#a8c4e2', { eyes: '#6fd2ff' }),
  w('bubblegum', 'Bubblegum', L(10), '#ff9ccb', '#ffe6f2', '#e45fa3', { eyes: '#9ff0e0' }),
  w('cyber', 'Cyber wolf', L(17), '#5c6980', '#b9c7da', '#333d52', { eyes: '#ff3030', shine: 0.3 }),
  w('sheep', "Sheep's clothing", { award: 'slayer' }, '#7f93b8', '#e6ecf5', '#566892'),
  w('granny', 'Grandma', { award: 'untouchable' }, '#9c94a8', '#efe9f2', '#746c86'),
  w('ember', 'Ember', { award: 'chaoswin' }, '#40303a', '#8a4a3a', '#1f1820', { eyes: '#ffb01c', fleck: ['#ff6a14', 0.2] }),
]
export const skinOf = (who: Skin['who'], id: string) => SKINS.find((s) => s.who === who && s.id === id) ?? SKINS.find((s) => s.who === who)!

/** Does this progress own the skin? */
export function owns(s: Skin, p: { level: number; awards: string[]; eggs: string[] }) {
  if (!s.need) return true
  if ('level' in s.need) return p.level >= s.need.level
  return 'award' in s.need ? p.awards.includes(s.need.award) : p.eggs.includes(s.need.egg)
}
