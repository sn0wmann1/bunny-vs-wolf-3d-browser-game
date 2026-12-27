/** Exclusive headgear, each earned with one chaos achievement. Looks only. */
export const HATS = [
  { id: 'cone', name: 'Traffic cone', award: 'coping' },
  { id: 'shades', name: 'Disco shades', award: 'seenall' },
  { id: 'jester', name: 'Jester hat', award: 'gullible' },
  { id: 'propeller', name: 'Propeller cap', award: 'floor' },
  { id: 'horns', name: 'Chaos horns', award: 'chaoswin' },
  { id: 'cursor', name: "The developer's cursor", award: 'hr' },
  { id: 'plug', name: 'Unplugged', award: 'menace' },
] as const
export type HatId = (typeof HATS)[number]['id']
