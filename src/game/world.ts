import type { Biome, Building, Duck, Obstacle, Pickup, RouteSample, Tree, Vec2 } from './types'
import { TILE, hash2 } from './pixel'
import type { TileId } from './atlas'

export const ROAD_WIDTH = 36
export const WALK_SPEED = 52
export const DRIVE_MAX = 92
export const TURBO_MAX = 148

export const APARTMENT = { x: 28, y: 36, label: '2255 N Point St' }
export const SPAWN = { x: 78, y: 118 }
export const CAR_PARK = { x: 148, y: 108, heading: 0 }
export const CHEST = { x: 648, y: 1668 }
export const INN = { x: 548, y: 1618 }

export const CLUE_TEXTS = [
  'A golden star by the lagoon',
  'Wind and water on the bridge',
  'Cliffs, surf, and a warm fire',
  'Redwood headlands ahead',
] as const

interface Waypoint {
  x: number
  y: number
  biome: Biome
}

const WAYPOINTS: Waypoint[] = [
  { x: 148, y: 108, biome: 'marina' },
  { x: 280, y: 108, biome: 'marina' },
  { x: 400, y: 120, biome: 'marina' },
  { x: 500, y: 168, biome: 'palace' },
  { x: 560, y: 240, biome: 'palace' },
  { x: 600, y: 330, biome: 'palace' },
  { x: 628, y: 430, biome: 'bridge' },
  { x: 628, y: 540, biome: 'bridge' },
  { x: 628, y: 660, biome: 'bridge' },
  { x: 628, y: 780, biome: 'bridge' },
  { x: 628, y: 880, biome: 'headlands' },
  { x: 560, y: 980, biome: 'headlands' },
  { x: 500, y: 1080, biome: 'headlands' },
  { x: 470, y: 1180, biome: 'headlands' },
  { x: 520, y: 1280, biome: 'redwoods' },
  { x: 600, y: 1380, biome: 'redwoods' },
  { x: 640, y: 1480, biome: 'redwoods' },
  { x: 600, y: 1560, biome: 'coast' },
  { x: 560, y: 1640, biome: 'coast' },
  { x: 600, y: 1700, biome: 'coast' },
]

function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t
  const t3 = t2 * t
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
}

export function buildRoute(): RouteSample[] {
  const samples: RouteSample[] = []
  const pts = WAYPOINTS
  let dist = 0
  let prev: Vec2 | null = null

  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(pts.length - 1, i + 2)]
    const steps = 24
    for (let s = 0; s < steps; s++) {
      const t = s / steps
      const x = catmull(p0.x, p1.x, p2.x, p3.x, t)
      const y = catmull(p0.y, p1.y, p2.y, p3.y, t)
      if (prev) dist += Math.hypot(x - prev.x, y - prev.y)
      samples.push({ x, y, tx: 0, ty: 1, nx: 1, ny: 0, dist, biome: t < 0.5 ? p1.biome : p2.biome })
      prev = { x, y }
    }
  }

  const last = pts[pts.length - 1]
  if (prev) dist += Math.hypot(last.x - prev.x, last.y - prev.y)
  samples.push({ x: last.x, y: last.y, tx: 0, ty: 1, nx: 1, ny: 0, dist, biome: last.biome })

  for (let i = 0; i < samples.length; i++) {
    const a = samples[Math.max(0, i - 1)]
    const b = samples[Math.min(samples.length - 1, i + 1)]
    let tx = b.x - a.x
    let ty = b.y - a.y
    const len = Math.hypot(tx, ty) || 1
    tx /= len
    ty /= len
    samples[i].tx = tx
    samples[i].ty = ty
    samples[i].nx = -ty
    samples[i].ny = tx
  }

  return samples
}

export function routeLength(route: RouteSample[]): number {
  return route[route.length - 1]?.dist ?? 1
}

export function sampleAtDistance(route: RouteSample[], dist: number): RouteSample {
  const total = routeLength(route)
  const d = Math.max(0, Math.min(total, dist))
  let lo = 0
  let hi = route.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (route[mid].dist < d) lo = mid + 1
    else hi = mid
  }
  return route[lo]
}

export function nearestOnRoute(route: RouteSample[], x: number, y: number): { sample: RouteSample; index: number; offset: number } {
  let best = 0
  let bestD = Infinity
  for (let i = 0; i < route.length; i += 2) {
    const dx = route[i].x - x
    const dy = route[i].y - y
    const d = dx * dx + dy * dy
    if (d < bestD) {
      bestD = d
      best = i
    }
  }
  const start = Math.max(0, best - 4)
  const end = Math.min(route.length - 1, best + 4)
  for (let i = start; i <= end; i++) {
    const dx = route[i].x - x
    const dy = route[i].y - y
    const d = dx * dx + dy * dy
    if (d < bestD) {
      bestD = d
      best = i
    }
  }
  const sample = route[best]
  const offset = (x - sample.x) * sample.nx + (y - sample.y) * sample.ny
  return { sample, index: best, offset }
}

export function pointAlong(route: RouteSample[], progress: number, lane = 0): Vec2 {
  const sample = sampleAtDistance(route, progress * routeLength(route))
  return { x: sample.x + sample.nx * lane, y: sample.y + sample.ny * lane }
}

export function buildMarina(): { buildings: Building[]; trees: Tree[]; ducks: Duck[] } {
  const buildings: Building[] = [
    { x: 8, y: 28, w: 64, h: 52, color: '#f0e2c4', roof: '#6a3428', label: '2255 N Point St' },
    { x: 84, y: 32, w: 48, h: 40, color: '#a8b89a', roof: '#8a4434' },
    { x: 144, y: 28, w: 48, h: 40, color: '#d4a090', roof: '#6a3428' },
    { x: 204, y: 32, w: 48, h: 40, color: '#a8c4d4', roof: '#8a4434' },
    { x: 264, y: 28, w: 48, h: 40, color: '#f0e2c4', roof: '#6a3428' },
    { x: 324, y: 32, w: 48, h: 40, color: '#a8b89a', roof: '#8a4434' },
    { x: 40, y: 148, w: 48, h: 40, color: '#d4a090', roof: '#6a3428' },
    { x: 100, y: 152, w: 48, h: 40, color: '#a8c4d4', roof: '#8a4434' },
    { x: 168, y: 148, w: 48, h: 40, color: '#f0e2c4', roof: '#6a3428' },
    { x: 228, y: 152, w: 48, h: 40, color: '#a8b89a', roof: '#8a4434' },
    { x: 292, y: 148, w: 48, h: 40, color: '#d4a090', roof: '#6a3428' },
  ]

  const trees: Tree[] = []
  for (let i = 0; i < 14; i++) {
    trees.push({ x: 20 + i * 28, y: 92, kind: i % 3 === 0 ? 'pine' : 'cypress', scale: 1 })
  }

  const ducks: Duck[] = [
    { x: 418, y: 234, phase: 0.2 },
    { x: 442, y: 244, phase: 1.1 },
    { x: 400, y: 248, phase: 2.0 },
    { x: 454, y: 226, phase: 0.7 },
  ]

  return { buildings, trees, ducks }
}

export function buildScenery(route: RouteSample[]): Tree[] {
  const trees: Tree[] = []
  const total = routeLength(route)
  for (let d = 900; d < total - 40; d += 22) {
    const s = sampleAtDistance(route, d)
    const side = d % 44 < 22 ? 1 : -1
    const dist = 38 + ((d * 13) % 28)
    let kind: Tree['kind'] = 'pine'
    if (s.biome === 'headlands') kind = d % 3 === 0 ? 'cypress' : 'pine'
    if (s.biome === 'redwoods') kind = 'redwood'
    if (s.biome === 'coast') kind = d % 2 === 0 ? 'cypress' : 'pine'
    if (s.biome === 'palace') kind = d % 2 === 0 ? 'willow' as Tree['kind'] : 'pine'
    trees.push({
      x: s.x + s.nx * side * dist,
      y: s.y + s.ny * side * dist,
      kind,
      scale: 1,
    })
  }
  trees.push({ x: 520, y: 230, kind: 'willow' as Tree['kind'], scale: 1 })
  trees.push({ x: 610, y: 250, kind: 'willow' as Tree['kind'], scale: 1 })
  trees.push({ x: 500, y: 290, kind: 'willow' as Tree['kind'], scale: 1 })
  return trees
}

export function buildPickups(route: RouteSample[]): Pickup[] {
  const clueAt = [0.16, 0.34, 0.58, 0.78]
  const pickups: Pickup[] = clueAt.map((p, i) => {
    const pos = pointAlong(route, p, 0)
    return { id: `clue-${i}`, kind: 'clue', x: pos.x, y: pos.y, clueIndex: i, collected: false, bob: i }
  })

  const extras: Array<{ kind: Pickup['kind']; p: number; lane: number }> = [
    { kind: 'treat', p: 0.22, lane: 10 },
    { kind: 'coffee', p: 0.4, lane: -10 },
    { kind: 'star', p: 0.48, lane: 8 },
    { kind: 'treat', p: 0.66, lane: -10 },
    { kind: 'coffee', p: 0.72, lane: 10 },
    { kind: 'star', p: 0.86, lane: -8 },
  ]

  extras.forEach((e, i) => {
    const pos = pointAlong(route, e.p, e.lane)
    pickups.push({ id: `extra-${i}`, kind: e.kind, x: pos.x, y: pos.y, collected: false, bob: i * 0.7 })
  })

  return pickups
}

export function buildObstacles(route: RouteSample[]): Obstacle[] {
  const spots: Array<{ kind: Obstacle['kind']; p: number; lane: number }> = [
    { kind: 'camper', p: 0.62, lane: 12 },
    { kind: 'fog', p: 0.68, lane: 0 },
    { kind: 'camper', p: 0.8, lane: -12 },
  ]
  return spots.map((s, i) => {
    const sample = sampleAtDistance(route, s.p * routeLength(route))
    return {
      id: `obs-${i}`,
      kind: s.kind,
      x: sample.x + sample.nx * s.lane,
      y: sample.y + sample.ny * s.lane,
      heading: Math.atan2(sample.ty, sample.tx),
      hit: false,
    }
  })
}

export function tileAt(route: RouteSample[], wx: number, wy: number): TileId {
  const tx = Math.floor(wx / TILE)
  const ty = Math.floor(wy / TILE)
  const cx = tx * TILE + 8
  const cy = ty * TILE + 8

  if (wy < 24 && wx < 460) return 'water'
  if (wy < 40 && wx < 460) return hash2(tx, ty) > 0.45 ? 'sand' : 'water'

  const near = nearestOnRoute(route, cx, cy)
  const dist = Math.abs(near.offset)
  const biome = near.sample.biome

  if (biome === 'bridge') {
    if (dist < 22) return dist < 4 && ty % 2 === 0 ? 'asphaltLine' : 'bridge'
    return 'water'
  }

  if (biome === 'palace') {
    const dx = cx - PALACE.x
    const dy = cy - PALACE.y
    if (dx * dx / 3600 + dy * dy / 1600 < 1) return 'water'
  }

  if (dist < 18) {
    if (biome === 'marina') return dist < 3 && ty % 2 === 0 ? 'asphaltLine' : 'asphalt'
    return dist < 3 && (tx + ty) % 2 === 0 ? 'asphaltLine' : 'asphalt'
  }
  if (dist < 28) {
    if (biome === 'marina') return 'sidewalk'
    if (biome === 'headlands' || biome === 'coast') return 'sand'
    return 'dirt'
  }

  if (biome === 'marina') {
    if (wy > 140) return hash2(tx, ty) > 0.7 ? 'flower' : 'grass'
    return 'cobble'
  }
  if (biome === 'redwoods') return hash2(tx >> 2, ty >> 2) > 0.72 ? 'redwoodFloor' : 'grass2'
  if (biome === 'headlands') return hash2(tx >> 2, ty >> 2) > 0.78 ? 'cliff' : 'grass3'
  if (biome === 'coast') {
    if (near.offset > 40) return 'water'
    return hash2(tx >> 2, ty >> 2) > 0.8 ? 'sand' : 'grass'
  }
  if (biome === 'palace') return hash2(tx, ty) > 0.75 ? 'flower' : 'grass2'
  return hash2(tx, ty) > 0.82 ? 'flower' : 'grass'
}

export const PALACE = { x: 430, y: 214 }
export const BRIDGE_START = 0.24
export const BRIDGE_END_PROGRESS = 0.46
export const FINISH_PROGRESS = 0.97
