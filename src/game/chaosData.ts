/** Chaos Mode's catalogue: what can go wrong, how often, and how rude it is. Pure data. */
export type ChaosId =
  | 'REVERSE' | 'GIANTWOLF' | 'BETRAYAL' | 'QUAKE' | 'SPIN' | 'GRAVITY' | 'TINY' | 'CLONES'
  | 'DISCO' | 'LAVA' | 'FAKEWIN' | 'TELEPORT' | 'RAIN' | 'GLITCH' | 'SCRAMBLE'

export interface ChaosDef {
  id: ChaosId
  title: string
  sub: string
  dur: number
  /** Two events with the same tag never overlap. */
  tag: 'steer' | 'wolf' | 'carrots' | 'ground' | 'show'
  /** Left out when the player has asked for calm effects. */
  wild?: boolean
}

const e = (id: ChaosId, tag: ChaosDef['tag'], dur: number, title: string, sub: string, wild?: boolean): ChaosDef => ({ id, tag, dur, title, sub, wild })

export const EVENTS: ChaosDef[] = [
  e('REVERSE', 'steer', 9, 'Reverse controls', 'Left is right. Up is down. You are doing great.'),
  e('GIANTWOLF', 'wolf', 11, 'Giant wolf', 'He has been eating his vegetables. You are next.'),
  e('BETRAYAL', 'carrots', 11, 'Carrot betrayal', 'The carrots talked. Red ones bite back.'),
  e('QUAKE', 'ground', 8, 'Earthquake', 'Somebody bumped the table. It was us.'),
  e('SPIN', 'steer', 9, 'Camera spin', 'The cameraman has had seven coffees.', true),
  e('GRAVITY', 'ground', 10, 'Gravity is on a break', 'Hop responsibly.'),
  e('TINY', 'wolf', 10, 'Tiny bunny', 'All that growing. Gone. Tragic.'),
  e('CLONES', 'wolf', 11, 'Clone invasion', 'Budget wolves. Hop, dash or hit to pop them.'),
  e('DISCO', 'show', 11, 'Disco mode', 'The wolf has to dance. Contractually.'),
  e('LAVA', 'ground', 10, 'The floor is lava', 'Get to a green patch!'),
  e('FAKEWIN', 'show', 5, 'You win!', 'Congratulations!'),
  e('TELEPORT', 'wolf', 8, 'Wolf teleport', 'He found the shortcut key.'),
  e('RAIN', 'carrots', 8, 'Carrot rain', 'A gift. Do not get used to it.'),
  e('GLITCH', 'show', 7, 'S̶c̶r̶e̶e̶n̶ g1itch', 'Have you tried turning it off and on again?', true),
  e('SCRAMBLE', 'steer', 10, 'Random controls', 'Shuffled every few seconds, for freshness.'),
]
export const eventOf = (id: ChaosId) => EVENTS.find((x) => x.id === id)!

export type ChaosLevel = 1 | 2 | 3
export interface Difficulty { name: string; text: string; /** Seconds for the meter to fill by itself. */ fill: number; mult: number; stretch: number; atOnce: number; boss: number }
export const DIFFICULTY: Record<ChaosLevel, Difficulty> = {
  1: { name: 'Mildly rude', text: 'One bad idea at a time. Winning score x1.', fill: 15, mult: 1, stretch: 1, atOnce: 1, boss: 0.06 },
  2: { name: 'Unhinged', text: 'Bad ideas, faster. Winning score x1.5.', fill: 10, mult: 1.5, stretch: 1.1, atOnce: 1, boss: 0.1 },
  3: { name: 'Uninstall me', text: 'Two bad ideas at once. Winning score x2.', fill: 7, mult: 2, stretch: 1.2, atOnce: 2, boss: 0.16 },
}

/** What the narrator says, and when. */
export const LINES = {
  start: ['Oh good. You came back.', 'Welcome to the version we were told not to ship.', 'Terms and conditions apply. Mostly to you.', 'I have prepared some improvements.', 'Loading fun… fun not found.'],
  idle: ['Take your time. The wolf is certainly not.', 'Is this a strategy or a nap?', 'I can wait. I am software.', 'Blink twice if the controls are confusing.', 'Bold choice. Doing nothing.'],
  hurt: ['That was a tooth. Several, actually.', 'Have you considered dodging?', 'Ouch. Anyway.', 'I would help, but I am enjoying this.', 'The wolf says thank you.', 'That one was avoidable. I checked.'],
  last: ['One heart left. No pressure. Lots of pressure.', 'This is the part where you panic.', 'I have already drafted your game over screen.'],
  carrot: ['Mm. Orange.', 'You eat like nobody is watching. Everyone is watching.', 'Vitamin A. For Again? Really?', 'That carrot had a family.'],
  gold: ['Gold! Somebody is getting above themselves.', 'Shiny. I will be taking that personally.'],
  dodge: ['Lucky.', 'I meant to let you do that.', 'Fine. That was quite good. Do not quote me.', 'The wolf would like a rematch.'],
  bonk: ['He hit a rock. I designed that rock.', 'Bonk. My favourite sound.'],
  stage: ['Bigger target. Interesting plan.', 'You have grown. Emotionally? No.', 'Congratulations on your new hitbox.'],
  pause: ['You cannot pause your problems.', 'Taking a break? From this? How dare you.'],
  resume: ['I moved things while you were away. Probably.', 'Oh, we are doing this again.'],
  hit: ['Violence! Finally.', 'He felt that. I felt that.', 'Wolf support has been notified.'],
  survived: ['You survived. I will adjust the numbers.', 'That was meant to be harder.', 'Noted. Next one will hurt.', 'Hmm. Back to the drawing board.'],
  burn: ['The floor. Is. Lava. It is in the name.', 'Medium rare.'],
  traitor: ['Et tu, carrot?', 'Never trust a red vegetable.'],
  gullible: ['You clicked it. You actually clicked it.'],
  fake: ['Just kidding. You should see your face.', 'That was a test. You failed it.'],
  boss: ['Oh no. They saw your score.', 'I am not involved in this.'],
  bossMiss: ['Missed. They are telling people it was on purpose.', 'That mouse needs cleaning.', 'Precision engineering.'],
  bossWolf: ['They just clicked the wolf. THEY CLICKED THE WOLF.'],
  bossOut: ['The developer has gone for a walk. You broke them.'],
  win: ['You won? Let me check the code. …Unfortunately, yes.', 'Fine. Enjoy it. I am patching this tonight.'],
  lose: ['And there it is.', 'I would say good game, but I have standards.', 'Cause of death: overconfidence.', 'Same time tomorrow?'],
} satisfies Record<string, string[]>
export type LineKind = keyof typeof LINES
