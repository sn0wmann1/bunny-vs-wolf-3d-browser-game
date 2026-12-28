import type { ReactNode, SVGProps } from 'react'

const INK = '#4a2c1a'
type P = SVGProps<SVGSVGElement>
export const S = ({ children, ...p }: P & { children: ReactNode }) => (
  <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" strokeLinejoin="round" strokeLinecap="round" {...p}>{children}</svg>
)

export const CarrotIcon = (p: P) => (
  <S {...p} stroke={INK} strokeWidth={2}>
    <path d="M20 12c-2-5 0-8 2-10 1 3 1 5 0 8 3-3 5-4 9-3-2 4-5 6-9 6z" fill="#5cb84a" />
    <path d="M17 10c5-2 9 2 7 7-3 6-11 11-20 13C5 21 10 13 17 10z" fill="#ff8a2a" />
    <path d="M13 15l3 3M10 21l2.5 2" strokeWidth={1.6} />
  </S>
)
export const HeartIcon = ({ full, ...p }: P & { full: boolean }) => (
  <S {...p}>
    <path d="M16 28C6 21 3 16 3 11a6.5 6.5 0 0 1 13-2 6.5 6.5 0 0 1 13 2c0 5-3 10-13 17z" fill={full ? '#ff4d5e' : '#cbb08e'} stroke={INK} strokeWidth={2.4} />
    {full && <path d="M8 11c0-2 1-3.2 2.8-3.4" stroke="#ffc2c8" strokeWidth={2.4} />}
  </S>
)
export const BunnyIcon = (p: P) => (
  <S {...p} stroke={INK} strokeWidth={2}>
    <path d="M11 14C7 8 7 2 10 2s5 6 5 11M21 14c4-6 4-12 1-12s-5 6-5 11" fill="#fff" />
    <ellipse cx="16" cy="21" rx="10" ry="8.5" fill="#fff" />
    <circle cx="12" cy="20" r="1.5" fill={INK} stroke="none" /><circle cx="20" cy="20" r="1.5" fill={INK} stroke="none" />
    <path d="M14.8 23h2.400L16 24.400z" fill="#ff8fa0" stroke="#ff8fa0" strokeWidth={1} />
  </S>
)
export const WolfIcon = (p: P) => (
  <S {...p} stroke={INK} strokeWidth={2}>
    <path d="M5 3l7 6h8l7-6 1 12-4 8-8 7-8-7-4-8z" fill="#7788aa" />
    <path d="M8 18l6 3-1 5-5-4zM24 18l-6 3 1 5 5-4z" fill="#e4eaf4" stroke="none" />
    <path d="M9 14l5 2.500M23 14l-5 2.5" strokeWidth={2.6} />
    <circle cx="12.5" cy="17.6" r="1.3" fill="#ffd93b" stroke="none" /><circle cx="19.5" cy="17.6" r="1.3" fill="#ffd93b" stroke="none" />
    <path d="M13.5 24h5L16 27z" fill={INK} />
  </S>
)
const line = { stroke: 'currentColor', strokeWidth: 3.2 }
export const PauseIcon = (p: P) => <S {...p} {...line} strokeWidth={5}><path d="M11 8v16M21 8v16" /></S>
export const PlayIcon = (p: P) => <S {...p}><path d="M10 6l16 10-16 10z" fill="currentColor" stroke="currentColor" strokeWidth={3} /></S>
export const RestartIcon = (p: P) => <S {...p} {...line}><path d="M25 17a9 9 0 1 1-3-7.5" /><path d="M23 4v6h-6" /></S>
export const HomeIcon = (p: P) => <S {...p} {...line}><path d="M5 16L16 6l11 10M9 14v12h14V14" /></S>
export const SoundIcon = ({ on, ...p }: P & { on: boolean }) => (
  <S {...p} {...line} strokeWidth={2.8}>
    <path d="M5 12v8h5l7 6V6l-7 6z" fill="currentColor" />
    {on ? <path d="M21 12c2 2 2 6 0 8M25 8c4 4 4 12 0 16" /> : <path d="M22 12l7 8M29 12l-7 8" />}
  </S>
)
export const DashIcon = (p: P) => <S {...p} {...line}><path d="M12 7l9 9-9 9M20 7l9 9-9 9M3 11h5M2 16h7M3 21h5" /></S>
export const LockIcon = (p: P) => <S {...p} {...line}><rect x="7" y="14" width="18" height="13" rx="3" fill="currentColor" /><path d="M11 14v-4a5 5 0 0 1 10 0v4" /></S>
export const HopIcon = (p: P) => <S {...p} {...line}><path d="M5 25C7 10 23 6 26 20M20 17l6 4 3-7" /></S>
export const KickIcon = (p: P) => <S {...p} {...line}><path d="M16 4l2 7 7-3-4 6 7 3-7 2 3 7-6-4-3 7-2-7-7 3 4-6-7-3 7-2-3-7 6 4z" fill="currentColor" strokeWidth={1.5} /></S>
export const SlamIcon = (p: P) => <S {...p} {...line}><path d="M16 3v14M10 12l6 6 6-6M3 26h26M7 21l-3-3M25 21l3-3" /></S>
export const actionIcon = { Hop: HopIcon, Kick: KickIcon, Slam: SlamIcon } as Record<string, (p: P) => ReactNode>
export const InstallIcon = (p: P) => <S {...p} {...line}><path d="M16 4v14M10 13l6 6 6-6M6 21v6h20v-6" /></S>
export const StarIcon = (p: P) => <S {...p} {...line} strokeWidth={2.4}><path d="M16 3.500l3.800 8 8.700 1.100-6.400 6 1.700 8.700L16 23l-7.800 4.300 1.700-8.700-6.400-6 8.700-1.100z" /></S>
/** Matches the Share button in iOS Safari. */
export const ShareIcon = (p: P) => <S {...p} {...line} strokeWidth={2.4}><path d="M16 20V4M11 8l5-5 5 5M11 13H7v15h18V13h-4" /></S>
