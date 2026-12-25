import type { Vec2 } from './types'
import { STAGE_H, STAGE_W } from './assets'

export type ActId = 'marina' | 'palace' | 'bridge' | 'highway1' | 'mendocino'

export interface PathPoint extends Vec2 {
  scale?: number
}

export function pct(x: number, y: number): Vec2 {
  return { x: (x / 100) * STAGE_W, y: (y / 100) * STAGE_H }
}

export const MARINA_SPAWN = pct(50, 49)
export const MARINA_CAR = pct(68, 63)
export const MARINA_LATTE = pct(28, 49)
export const MARINA_BAG = pct(42, 47)
export const MARINA_BONE = pct(58, 50)
export const MENDOCINO_START = pct(75, 93)
export const MENDOCINO_PARK = pct(64, 72)
export const GIFT = pct(28, 76)

// Waypoints follow the painted asphalt, inset so the CR-V stays fully on the 1280×720 stage.
export const PALACE_PATH: PathPoint[] = [
  pct(45, 94),
  pct(50, 91),
  pct(60, 88),
  pct(72, 83),
  pct(82, 78),
  pct(87, 74),
  pct(89.5, 68),
  pct(90.8, 58),
  pct(91.2, 48),
  pct(90.6, 38),
  pct(91.5, 28),
  pct(93.5, 20),
  pct(95.0, 16),
]
export const BRIDGE_PATH: PathPoint[] = [
  { ...pct(50, 91), scale: 92 },
  { ...pct(50, 70), scale: 76 },
  { ...pct(50, 46), scale: 56 },
  { ...pct(50, 22), scale: 36 },
]
export const HIGHWAY_PATH: PathPoint[] = [
  pct(60.5, 93),
  pct(58.4, 88),
  pct(56.6, 82),
  pct(55.0, 76),
  pct(53.6, 70),
  pct(52.2, 64),
  pct(50.6, 58),
  pct(49.0, 52),
  pct(47.4, 46),
  pct(45.8, 40),
  pct(44.2, 34),
  pct(42.6, 28),
  pct(41.2, 22),
  pct(40.6, 16),
  pct(41.6, 12),
  pct(43.0, 10),
]
export const MENDOCINO_DRIVE: PathPoint[] = [pct(75, 93), pct(73, 86), pct(70, 80), pct(66, 75), pct(64, 72)]

export const CLUE_TEXTS = [
  'A golden star by the lagoon',
  'Wind and water on the bridge',
  'Clue 1: Perched above the Pacific cliffs...',
  'Clue 2: West-facing Ocean View & Discovery Deck...',
] as const

export const HIGHWAY_HINTS = [
  'Clue 1: Perched above the Pacific cliffs...',
  'Clue 2: West-facing Ocean View & Discovery Deck...',
  'Clue 3: 10701 Palette Drive...',
] as const

export function pathLength(path: PathPoint[]): number {
  let d = 0
  for (let i = 1; i < path.length; i++) d += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y)
  return d
}

export function samplePath(path: PathPoint[], t: number): PathPoint & { heading: number; nx: number; ny: number } {
  const clamped = Math.max(0, Math.min(1, t))
  const total = pathLength(path)
  let remain = clamped * total
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]
    const b = path[i]
    const seg = Math.hypot(b.x - a.x, b.y - a.y) || 1
    if (remain <= seg || i === path.length - 1) {
      const u = Math.max(0, Math.min(1, remain / seg))
      const tx = (b.x - a.x) / seg
      const ty = (b.y - a.y) / seg
      const scaleA = a.scale ?? 76
      const scaleB = b.scale ?? 76
      return {
        x: a.x + (b.x - a.x) * u,
        y: a.y + (b.y - a.y) * u,
        scale: scaleA + (scaleB - scaleA) * u,
        heading: Math.atan2(ty, tx),
        nx: -ty,
        ny: tx,
      }
    }
    remain -= seg
  }
  const last = path[path.length - 1]
  return { ...last, heading: -Math.PI / 2, nx: 1, ny: 0, scale: last.scale ?? 76 }
}

