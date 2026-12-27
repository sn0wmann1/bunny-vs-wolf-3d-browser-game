/** The cheat code collection: one code per player level. Pure data. */
export type CodeId =
  | 'CARROTS' | 'SLOWWOLF' | 'BIGBUNNY' | 'MOONJUMP' | 'RAINBOW' | 'BUNNYPOWER' | 'GODMODE' | 'GOLDENCARROT' | 'GIANTMODE' | 'WOLFDANCE'
  | 'CARROTSTORM' | 'SUPERDASH' | 'FROZENWORLD' | 'SHADOWBUNNY' | 'MEGABUNNY' | 'ULTRASPEED' | 'HEAVENMODE' | 'COSMICBUNNY' | 'SECRETWOLF' | 'SNOWLAND'

export type Rarity = 'Common' | 'Rare' | 'Epic' | 'Legendary'
export interface Code {
  id: CodeId
  level: number
  /** Emblem drawn on the card. */
  icon: string
  desc: string
  category: 'Bunny' | 'Wolf' | 'Carrots' | 'World'
  rarity: Rarity
  /** Instant fires once, timed runs for `dur` seconds, toggle stays until switched off. */
  kind: 'instant' | 'timed' | 'toggle'
  dur: number
  cooldown: number
  color: string
  /** Its own little jingle, as MIDI notes. */
  tune: number[]
}

const c = (id: CodeId, icon: string, category: Code['category'], rarity: Rarity, kind: Code['kind'], dur: number, cooldown: number, color: string, tune: number[], desc: string) =>
  ({ id, icon, category, rarity, kind, dur, cooldown, color, tune, desc })

export const CODES: Code[] = [
  c('CARROTS', 'carrots', 'Carrots', 'Common', 'instant', 0, 20, '#ff8a2a', [72, 76, 79, 76, 79, 84], 'Eight extra carrots sprout around you.'),
  c('SLOWWOLF', 'snail', 'Wolf', 'Common', 'timed', 12, 25, '#7788aa', [67, 65, 62, 59, 55], 'The wolf wades through invisible honey.'),
  c('BIGBUNNY', 'grow', 'Bunny', 'Common', 'instant', 0, 25, '#5cb84a', [60, 64, 67, 72, 79], 'Skip the snacking: grow one whole stage.'),
  c('MOONJUMP', 'moon', 'Bunny', 'Common', 'toggle', 0, 0, '#8fb8e8', [72, 84, 79, 91], 'Hops, kicks and slams soar sky-high.'),
  c('RAINBOW', 'rainbow', 'World', 'Common', 'toggle', 0, 0, '#ff7eb0', [72, 74, 76, 79, 81, 84], 'Shimmer in every colour and leave a rainbow behind.'),
  c('BUNNYPOWER', 'fist', 'Bunny', 'Rare', 'timed', 15, 30, '#f0394a', [48, 48, 55, 60, 67], 'Every hit lands two and a half times as hard.'),
  c('GODMODE', 'shield', 'Bunny', 'Rare', 'timed', 10, 40, '#ffc93c', [67, 71, 74, 79, 83, 86], 'Nothing can hurt you. Teeth just bounce off.'),
  c('GOLDENCARROT', 'gold', 'Carrots', 'Rare', 'instant', 0, 30, '#ffd23f', [84, 88, 91, 96, 91, 96], 'Every carrot on the field turns to gold.'),
  c('GIANTMODE', 'bighead', 'World', 'Rare', 'toggle', 0, 0, '#ffb03a', [60, 72, 55, 67], 'Giant heads for everyone. Very dignified.'),
  c('WOLFDANCE', 'note', 'Wolf', 'Rare', 'timed', 7, 30, '#b28dff', [72, 72, 75, 72, 77, 75], 'The wolf cannot resist the beat.'),
  c('CARROTSTORM', 'storm', 'Carrots', 'Epic', 'timed', 8, 40, '#ff6a1c', [79, 76, 72, 79, 76, 72, 84], 'It pours carrots. Bring an appetite.'),
  c('SUPERDASH', 'dash', 'Bunny', 'Epic', 'timed', 15, 30, '#3a94ea', [67, 79, 67, 79, 91], 'Longer dashes, almost no wait, at any size.'),
  c('FROZENWORLD', 'ice', 'World', 'Epic', 'timed', 6, 35, '#8fdcff', [96, 91, 88, 84, 79], 'The wolf and the wind freeze solid. You do not.'),
  c('SHADOWBUNNY', 'ghost', 'Bunny', 'Epic', 'timed', 10, 35, '#6b5b95', [57, 60, 63, 66, 63], 'Turn see-through. The wolf chases shadows instead.'),
  c('MEGABUNNY', 'mega', 'Bunny', 'Epic', 'timed', 10, 45, '#ff5a5f', [48, 52, 55, 60, 48], 'Twice the bunny. Just walk into the wolf.'),
  c('ULTRASPEED', 'bolt', 'Bunny', 'Epic', 'timed', 10, 30, '#ffe45c', [72, 79, 84, 91, 96, 103], 'Legs become a blur.'),
  c('HEAVENMODE', 'halo', 'Bunny', 'Legendary', 'timed', 12, 45, '#fff3b0', [76, 79, 83, 88, 91, 95], 'Float on tiny wings and mend a heart every 3 seconds.'),
  c('COSMICBUNNY', 'star', 'World', 'Legendary', 'timed', 15, 45, '#7a5cff', [62, 69, 74, 78, 81, 86], 'Night falls, and shooting stars hunt the wolf.'),
  c('SECRETWOLF', 'hat', 'Wolf', 'Legendary', 'timed', 15, 40, '#3b3550', [55, 58, 62, 61, 55], 'The wolf goes undercover, far too polite to pounce.'),
  c('SNOWLAND', 'snow', 'World', 'Legendary', 'toggle', 0, 0, '#bfe6ff', [76, 83, 88, 91, 95, 98], 'Winter takes the whole table.'),
].map((x, i) => ({ ...x, level: i + 1 }))

export const codeOf = (id: string) => CODES.find((x) => x.id === id)
export const MAX_LEVEL = CODES.length
