import type { Biome, Building, Duck, Obstacle, Pickup, RouteSample, Tree, Vec2 } from './types'

export const ROAD_WIDTH = 118
export const WALK_SPEED = 118
export const DRIVE_MAX = 268
export const TURBO_MAX = 455

export const APARTMENT = { x: -40, y: 36, label: '2255 N Point St' }
export const SPAWN = { x: 24, y: 72 }
export const CAR_PARK = { x: 168, y: 22, heading: 0 }

export const CLUE_TEXTS = ['MAR 12-14', '2 NIGHTS', 'OCEAN VIEW', 'MENDOCINO'] as const

interface Waypoint {
  x: number
  y: number
  biome: Biome
}

const WAYPOINTS: Waypoint[] = [
  { x: 168, y: 22, biome: 'marina' },
  { x: 520, y: 22, biome: 'marina' },
  { x: 760, y: 40, biome: 'marina' },
  { x: 980, y: 120, biome: 'palace' },
  { x: 1180, y: 260, biome: 'palace' },
  { x: 1280, y: 460, biome: 'palace' },
  { x: 1320, y: 700, biome: 'bridge' },
  { x: 1320, y: 980, biome: 'bridge' },
  { x: 1320, y: 1280, biome: 'bridge' },
  { x: 1320, y: 1560, biome: 'bridge' },
  { x: 1320, y: 1780, biome: 'headlands' },
  { x: 1180, y: 2060, biome: 'headlands' },
  { x: 980, y: 2340, biome: 'headlands' },
  { x: 860, y: 2660, biome: 'headlands' },
  { x: 940, y: 3000, biome: 'redwoods' },
  { x: 1180, y: 3340, biome: 'redwoods' },
  { x: 1320, y: 3700, biome: 'redwoods' },
  { x: 1240, y: 4060, biome: 'redwoods' },
  { x: 1040, y: 4420, biome: 'coast' },
  { x: 900, y: 4780, biome: 'coast' },
  { x: 980, y: 5140, biome: 'coast' },
  { x: 1180, y: 5480, biome: 'coast' },
  { x: 1280, y: 5820, biome: 'coast' },
  { x: 1280, y: 6120, biome: 'coast' },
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
    const steps = 28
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
    { x: -120, y: -70, w: 150, h: 92, color: '#d9c4a8', roof: '#8b5a3c', label: '2255 N Point St' },
    { x: 70, y: -78, w: 88, h: 70, color: '#c9b39a', roof: '#6e4632' },
    { x: 180, y: -86, w: 96, h: 74, color: '#e2d0b8', roof: '#7a4e36' },
    { x: 300, y: -80, w: 110, h: 78, color: '#d2bba3', roof: '#6a4330' },
    { x: 440, y: -90, w: 120, h: 84, color: '#cbb59c', roof: '#754833' },
    { x: 40, y: 150, w: 100, h: 64, color: '#e8d7c2', roof: '#8a5840' },
    { x: 170, y: 158, w: 92, h: 60, color: '#d7c2aa', roof: '#6f4732' },
    { x: 300, y: 150, w: 108, h: 66, color: '#e0ccb4', roof: '#7d5038' },
    { x: 450, y: 156, w: 98, h: 62, color: '#d4bea6', roof: '#6b4430' },
    { x: 590, y: -70, w: 130, h: 80, color: '#c8b49c', roof: '#734630' },
    { x: 600, y: 150, w: 110, h: 64, color: '#e4d1ba', roof: '#805238' },
  ]

  const trees: Tree[] = []
  for (let i = 0; i < 18; i++) {
    trees.push({ x: -80 + i * 48, y: 108, kind: 'palm', scale: 0.85 + (i % 3) * 0.08 })
    trees.push({ x: -60 + i * 50, y: -18, kind: i % 2 ? 'palm' : 'pine', scale: 0.8 })
  }

  const ducks: Duck[] = [
    { x: 968, y: 318, phase: 0.2 },
    { x: 1010, y: 346, phase: 1.1 },
    { x: 934, y: 352, phase: 2.0 },
    { x: 1028, y: 304, phase: 0.7 },
  ]

  return { buildings, trees, ducks }
}

export function buildScenery(route: RouteSample[]): Tree[] {
  const trees: Tree[] = []
  const total = routeLength(route)
  for (let d = 2700; d < total - 80; d += 46) {
    const s = sampleAtDistance(route, d)
    const side = d % 92 < 46 ? 1 : -1
    const dist = 92 + ((d * 13) % 70)
    let kind: Tree['kind'] = 'pine'
    if (s.biome === 'headlands') kind = d % 3 === 0 ? 'cypress' : 'pine'
    if (s.biome === 'redwoods') kind = 'redwood'
    if (s.biome === 'coast') kind = d % 2 === 0 ? 'cypress' : 'pine'
    trees.push({
      x: s.x + s.nx * side * dist,
      y: s.y + s.ny * side * dist,
      kind,
      scale: kind === 'redwood' ? 1.5 + ((d * 7) % 10) / 12 : 0.9 + ((d * 3) % 8) / 16,
    })
  }
  return trees
}

export function buildPickups(route: RouteSample[]): Pickup[] {
  const clueAt = [0.58, 0.7, 0.81, 0.9]
  const pickups: Pickup[] = clueAt.map((p, i) => {
    const pos = pointAlong(route, p, 0)
    return { id: `clue-${i}`, kind: 'clue', x: pos.x, y: pos.y, clueIndex: i, collected: false, bob: i }
  })

  const extras: Array<{ kind: Pickup['kind']; p: number; lane: number }> = [
    { kind: 'treat', p: 0.22, lane: 22 },
    { kind: 'coffee', p: 0.33, lane: -20 },
    { kind: 'star', p: 0.41, lane: 16 },
    { kind: 'treat', p: 0.5, lane: -22 },
    { kind: 'coffee', p: 0.63, lane: 20 },
    { kind: 'star', p: 0.67, lane: -16 },
    { kind: 'treat', p: 0.75, lane: 18 },
    { kind: 'coffee', p: 0.78, lane: -18 },
    { kind: 'star', p: 0.85, lane: 14 },
    { kind: 'treat', p: 0.93, lane: -16 },
  ]

  extras.forEach((e, i) => {
    const pos = pointAlong(route, e.p, e.lane)
    pickups.push({ id: `extra-${i}`, kind: e.kind, x: pos.x, y: pos.y, collected: false, bob: i * 0.7 })
  })

  return pickups
}

export function buildObstacles(route: RouteSample[]): Obstacle[] {
  const spots: Array<{ kind: Obstacle['kind']; p: number; lane: number }> = [
    { kind: 'camper', p: 0.61, lane: 28 },
    { kind: 'fog', p: 0.66, lane: 0 },
    { kind: 'otter', p: 0.73, lane: -46 },
    { kind: 'camper', p: 0.79, lane: -26 },
    { kind: 'fog', p: 0.84, lane: 8 },
    { kind: 'camper', p: 0.88, lane: 24 },
    { kind: 'otter', p: 0.92, lane: 48 },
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

export const PALACE = { x: 980, y: 340 }
export const BRIDGE_START = 0.195
export const BRIDGE_END_PROGRESS = 0.345
export const FINISH_PROGRESS = 0.985
