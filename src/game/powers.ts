/** Super powers, found in gift bubbles during Normal Mode. Rules are in `src/sim/powers.ts`. */
export type PowerId = 'friends' | 'shield' | 'magnet' | 'frost'
export interface PowerDef { id: PowerId; name: string; text: string; color: string; /** Seconds, or 0 until used. */ dur: number }

export const POWERS: PowerDef[] = [
  { id: 'friends', name: 'Bunny friends!', text: 'They bonk the wolves for you.', color: '#ff7ab8', dur: 14 },
  { id: 'shield', name: 'Shield!', text: 'Blocks the next bite.', color: '#4fc3ff', dur: 0 },
  { id: 'magnet', name: 'Carrot magnet!', text: 'Carrots fly to you.', color: '#ff8a2a', dur: 12 },
  { id: 'frost', name: 'Deep freeze!', text: 'The wolves cannot move.', color: '#a9e4ff', dur: 5 },
]
export const powerOf = (id: PowerId) => POWERS.find((p) => p.id === id)!
/** Carrots eaten for each new gift, whatever the bunny's size. */
export const GIFT_EVERY = 6
export const FRIENDS = { count: 3, speed: 7.6, damage: 2.5, stun: 0.6, rest: 2.4 }
export const MAGNET_RANGE = 9
