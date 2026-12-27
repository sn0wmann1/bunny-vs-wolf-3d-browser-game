import type { ReactNode } from 'react'
import { BunnyIcon, S } from './icons'

const INK = '#4a2c1a'
const pic = (children: ReactNode) => <S stroke={INK} strokeWidth={2}>{children}</S>
const CARROT = 'M17 10c5-2 9 2 7 7-3 6-11 11-20 13C5 21 10 13 17 10z'

/** One picture per cheat code. Locked cards show them as silhouettes. */
export const EMBLEMS: Record<string, ReactNode> = {
  carrots: pic(<><path d="M9 11c4-1 7 2 5 6-2 5-6 9-11 11C2 21 4 13 9 11z" fill="#ff8a2a" /><path d="M23 11c-4-1-7 2-5 6 2 5 6 9 11 11 1-7-1-15-6-17z" fill="#ffa04a" /><path d="M10 10c0-4 1-6 3-7M22 10c0-4-1-6-3-7M10 10C8 7 6 6 4 6M22 10c2-3 4-4 6-4" stroke="#3f9a3a" strokeWidth={3} /></>),
  snail: pic(<><path d="M3 26h22c4 0 5-4 4-9M29 17v-6M26 17l-2-5" fill="none" /><path d="M3 26c0-4 4-5 8-4h14c3 0 4-3 4-6l-4 1-3 5z" fill="#a9b6cf" /><circle cx="13" cy="16" r="9" fill="#ffb061" /><path d="M13 16m-4 0a4 4 0 1 1 4 4 6 6 0 0 1-6-6" fill="none" /></>),
  grow: pic(<><path d="M16 3l10 11h-6v14h-8V14H6z" fill="#7ed34f" /></>),
  moon: pic(<><path d="M21 4a12 12 0 1 0 7 17A11 11 0 0 1 21 4z" fill="#ffe99a" /><circle cx="13" cy="18" r="2" fill="#e6c65c" strokeWidth={1.4} /><path d="M26 5l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" fill="#fff" strokeWidth={1.4} /></>),
  rainbow: <S strokeWidth={3.6}><path d="M3 25a13 13 0 0 1 26 0" stroke="#f0394a" /><path d="M6.500 25a9.500 9.500 0 0 1 19 0" stroke="#ffc93c" /><path d="M10 25a6 6 0 0 1 12 0" stroke="#5cb84a" /><path d="M13.500 25a2.500 2.500 0 0 1 5 0" stroke="#3a94ea" /></S>,
  fist: pic(<><path d="M7 14c0-3 4-3 4 0 0-4 5-4 5 0 0-4 5-3 5 0 0-3 4-3 4 1v6c0 5-4 8-9 8s-9-3-9-8z" fill="#fff" /><path d="M7 19h7c3 0 3 4 0 4h-3" fill="#fff" /><path d="M16 2v4M5 5l3 3M27 5l-3 3" stroke="#f0394a" strokeWidth={3} /></>),
  shield: pic(<><path d="M16 3l11 4c0 11-3 18-11 22C8 25 5 18 5 7z" fill="#ffc93c" /><path d="M16 9v14M10 14h12" stroke="#fff" strokeWidth={3.4} /></>),
  gold: pic(<><path d="M20 12c-2-5 0-8 2-10 1 3 1 5 0 8 3-3 5-4 9-3-2 4-5 6-9 6z" fill="#5cb84a" /><path d={CARROT} fill="#ffd23f" /><path d="M8 5l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" fill="#fff" strokeWidth={1.3} /></>),
  bighead: pic(<><path d="M10 9C7 5 8 1 10 1s4 4 4 7M22 9c3-4 2-8 0-8s-4 4-4 7" fill="#fff" /><ellipse cx="16" cy="16" rx="13" ry="10" fill="#fff" /><path d="M12 26h8v4h-8z" fill="#ffb061" /><circle cx="11" cy="15" r="2" fill={INK} /><circle cx="21" cy="15" r="2" fill={INK} /><path d="M13 20q3 3 6 0" fill="none" /></>),
  note: pic(<><path d="M12 24V7l14-3v17" fill="none" strokeWidth={3} /><ellipse cx="8.500" cy="24.500" rx="4.500" ry="3.500" fill="#b28dff" /><ellipse cx="22.500" cy="21.500" rx="4.500" ry="3.500" fill="#b28dff" /></>),
  storm: pic(<><path d="M8 16a6 6 0 0 1 1-11 8 8 0 0 1 15 2 5 5 0 0 1 0 9z" fill="#cfd9ea" /><path d="M8 20l3 1-4 8zM16 21l3 1-4 8zM24 20l3 1-4 8z" fill="#ff8a2a" strokeWidth={1.500} /></>),
  dash: pic(<><path d="M10 6l10 10-10 10V20H4v-8h6z" fill="#3a94ea" /><path d="M19 6l10 10-10 10" fill="none" stroke="#3a94ea" strokeWidth={4} /></>),
  ice: pic(<><path d="M5 9l11-6 11 6v14l-11 6-11-6z" fill="#bfeaff" /><path d="M5 9l11 6 11-6M16 15v14" fill="none" /><path d="M9 14v5" stroke="#fff" strokeWidth={3} /></>),
  ghost: pic(<><path d="M9 11C6 6 7 2 9 2s4 4 4 7M20 11c3-5 2-9 0-9s-4 4-4 7" fill="#8f7fb8" /><path d="M5 29V19a10 10 0 0 1 20 0v10l-4-3-3 3-3-3-3 3-3-3z" fill="#8f7fb8" /><circle cx="12" cy="19" r="1.800" fill="#fff" stroke="none" /><circle cx="19" cy="19" r="1.800" fill="#fff" stroke="none" /></>),
  mega: pic(<><path d="M9 12C5 6 6 1 9 1s4 5 4 9M23 12c4-6 3-11 0-11s-4 5-4 9" fill="#fff" /><path d="M4 30V20c0-6 5-10 12-10s12 4 12 10v10z" fill="#fff" /><circle cx="11" cy="19" r="1.800" fill={INK} /><circle cx="21" cy="19" r="1.800" fill={INK} /><path d="M8 15l5 2M24 15l-5 2" strokeWidth={2.600} /><path d="M12 25h8" stroke="#f0394a" strokeWidth={3} /></>),
  bolt: pic(<path d="M19 2L6 18h8l-3 12 15-18h-9z" fill="#ffe45c" />),
  halo: pic(<><ellipse cx="16" cy="6" rx="8" ry="3" fill="none" stroke="#ffc93c" strokeWidth={3} /><path d="M14 28C5 28 1 20 3 12c4 0 6 2 7 4 0-2 2-3 4-3zM18 28c9 0 13-8 11-16-4 0-6 2-7 4 0-2-2-3-4-3z" fill="#fff" /></>),
  star: pic(<><path d="M19 8l3 7 7 .500-5.500 5 2 7.500-6.500-4-6.500 4 2-7.500-5.500-5 7-.500z" fill="#ffe45c" /><path d="M2 4l8 8M3 11l4 4M9 3l4 4" stroke="#7a5cff" strokeWidth={2.800} /></>),
  hat: pic(<><path d="M9 4h14v13H9z" fill="#3b3550" /><path d="M9 13h14v4H9z" fill="#f0394a" /><path d="M4 17h24v3H4z" fill="#3b3550" /><path d="M16 25c-3-3-7-2-10 1 4 2 8 2 10 0 2 2 6 2 10 0-3-3-7-4-10-1z" fill="#3b3550" /></>),
  snow: <S stroke="#4a9fd6" strokeWidth={3}><path d="M16 3v26M4.700 9.500l22.600 13M27.300 9.500l-22.600 13M12 5l4 4 4-4M12 27l4-4 4 4M4 15l5-1-1-5M28 17l-5 1 1 5M28 15l-5-1 1-5M4 17l5 1-1 5" /></S>,
}

const medal = (fill: string, inner: ReactNode) => pic(<><path d="M10 18L6 30l6-2 4 3 4-3 6 2-4-12z" fill="#f0394a" /><circle cx="16" cy="13" r="11" fill={fill} />{inner}</>)
export const MEDALS: Record<string, ReactNode> = {
  first: medal('#ffd9a0', <path d="M18 9c3-1 5 1 4 4-2 3-6 5-11 6 1-5 3-9 7-10z" fill="#ff8a2a" strokeWidth={1.500} />),
  giant: medal('#c0ec74', <path d="M16 5l6 7h-3v8h-6v-8h-3z" fill="#fff" strokeWidth={1.500} />),
  slayer: medal('#a9b6cf', <path d="M9 6l4 3h6l4-3 1 7-3 5-5 3-5-3-3-5z" fill="#7788aa" strokeWidth={1.500} />),
  collector: medal('#ffc93c', <path d="M9 12h14l-2 8H11zM12 12l1-5M16 12V6M20 12l-1-5" fill="#ff8a2a" strokeWidth={1.500} />),
  speed: medal('#9fd8ff', <path d="M18 4l-8 10h5l-2 8 9-11h-6z" fill="#ffe45c" strokeWidth={1.500} />),
  hunter: medal('#d9c8ff', <><circle cx="14.500" cy="11.500" r="5" fill="#fff" /><path d="M18 15l5 5" strokeWidth={3} /></>),
  cheat: medal('#ffb0c8', <path d="M8 16l5-3 3-7 3 7 5 3-5 1-3 5-3-5z" fill="#fff" strokeWidth={1.500} />),
  coping: medal('#ffb061', <path d="M16 6v7l5 3M9 14a7 7 0 1 0 14 0 7 7 0 1 0-14 0" fill="none" strokeWidth={2.500} />),
  seenall: medal('#d9c8ff', <><path d="M7 13c4-6 14-6 18 0-4 6-14 6-18 0z" fill="#fff" strokeWidth={1.500} /><circle cx="16" cy="13" r="3" fill="#7a5cff" strokeWidth={1.500} /></>),
  gullible: medal('#ffe45c', <path d="M10 12h12v8H10zM9 9h14v3H9zM16 9v11M16 9c-5-5-6 0 0 0 5-5 6 0 0 0" fill="#f0394a" strokeWidth={1.500} />),
  floor: medal('#ff8a5a', <path d="M8 17c3-3 5 3 8 0s5 3 8 0M16 4c4 4 3 7 0 9-3-2-4-5 0-9z" fill="#ffe45c" strokeWidth={1.500} />),
  chaoswin: medal('#f0394a', <path d="M9 7l3 4c3-1 5-1 8 0l3-4c1 7-1 13-7 13S8 14 9 7z" fill="#3b3550" strokeWidth={1.500} />),
  hr: medal('#dfe6f0', <path d="M12 5v14l4-3 2 5 3-1-2-5h5z" fill="#fff" strokeWidth={1.500} />),
  uninstall: medal('#a4de5a', <path d="M10 8h12v9H10zM13 21h6M16 17v4" fill="#fff" strokeWidth={1.800} />),
  menace: medal('#ffc93c', <path d="M16 6v9M16 19v.500" strokeWidth={4} />),
  untouchable: medal('#fff3b0', <path d="M16 21C9 16 8 13 8 10.500a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 2.500-1 5.500-8 10.500z" fill="#ff4d5e" strokeWidth={1.500} />),
}
export const TABS = {
  codes: pic(<><path d="M5 5h9c2 0 2 1 2 2 0-1 0-2 2-2h9v21h-9c-2 0-2 1-2 2 0-1 0-2-2-2H5z" fill="#b28dff" /><path d="M16 7v20M10.500 11l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" fill="#ffe45c" strokeWidth={1.500} /></>),
  ranks: pic(<><path d="M9 4h14v8c0 5-3 8-7 8s-7-3-7-8zM9 7H4c0 5 2 7 6 8M23 7h5c0 5-2 7-6 8M16 20v5M10 28h12v-3H10z" fill="#ffc93c" /></>),
  awards: MEDALS.first,
  secrets: pic(<><path d="M10 11c0-9 13-8 12 0-.500 4-6 4.500-6 9" fill="none" strokeWidth={7} /><path d="M10 11c0-9 13-8 12 0-.500 4-6 4.500-6 9" fill="none" stroke="#8fdcff" strokeWidth={3} /><circle cx="16" cy="27" r="3" fill="#8fdcff" /></>),
  profile: <BunnyIcon />,
  settings: pic(<><path d="M13 3h6l1 4 3 2 4-1 3 5-3 3v2l3 3-3 5-4-1-3 2-1 3h-6l-1-3-3-2-4 1-3-5 3-3v-2l-3-3 3-5 4 1 3-2z" fill="#a9b6cf" /><circle cx="16" cy="16.5" r="4.500" fill="#fff" /></>),
}
