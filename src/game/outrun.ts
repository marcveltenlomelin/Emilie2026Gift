export const OUTRUN_LANES = [-0.62, 0, 0.62]
export const BRIDGE_TRACK = 78000
export const HIGHWAY_TRACK = 64000

export type TrafficKind = 'taxi' | 'waymo' | 'duck'
export type PickupKind = 'latte' | 'bone' | 'clue' | 'envelope'

export interface OutrunTraffic {
  id: number
  kind: TrafficKind
  z: number
  lane: number
  hit: number
  close: boolean
}

export interface OutrunPickup {
  id: number
  kind: PickupKind
  z: number
  lane: number
  taken: boolean
  clueIndex?: number
  hint?: string
}

export interface BoostPad {
  id: number
  z: number
  lane: number
  used: number
}

export interface FogBank {
  id: number
  z: number
  lane: number
  width: number
  drift: number
  hit: number
}

export interface OutrunState {
  z: number
  playerX: number
  speed: number
  tilt: number
  bounce: number
  boost: number
  drift: number
  turbo: number
  nitro: number
  hyper: number
  shake: number
  track: number
  traffic: OutrunTraffic[]
  pickups: OutrunPickup[]
  pads: BoostPad[]
  fog: FogBank[]
  towers: number[]
  finish: boolean
  driftHeld: boolean
}

export function curveAt(z: number, highway: boolean): number {
  if (!highway) return 0
  return Math.sin(z * 0.00042) * 2.8 + Math.sin(z * 0.00017 + 1.2) * 1.6
}

export function upcomingCurve(z: number): { sign: string; strength: number } | null {
  const ahead = curveAt(z + 1800, true)
  if (Math.abs(ahead) < 0.85) return null
  return {
    sign: ahead < 0 ? '<<< SHARP LEFT' : 'SHARP RIGHT >>>',
    strength: Math.abs(ahead),
  }
}

export function makeBridgeRun(): OutrunState {
  return makeRun(BRIDGE_TRACK, false, [
    { kind: 'clue', z: 28000, lane: 0, clueIndex: 1 },
    { kind: 'latte', z: 9000, lane: -0.62 },
    { kind: 'bone', z: 16000, lane: 0.62 },
    { kind: 'latte', z: 34000, lane: 0 },
    { kind: 'bone', z: 46000, lane: -0.62 },
    { kind: 'latte', z: 58000, lane: 0.62 },
    { kind: 'bone', z: 68000, lane: 0 },
  ])
}

export function makeHighwayRun(): OutrunState {
  return makeRun(HIGHWAY_TRACK, true, [
    { kind: 'envelope', z: 14000, lane: -0.5, hint: 'Clue 1: Perched above the Pacific cliffs...' },
    { kind: 'envelope', z: 30000, lane: 0.5, hint: 'Clue 2: West-facing Ocean View & Discovery Deck...' },
    { kind: 'envelope', z: 47000, lane: 0, hint: 'Clue 3: 10701 Palette Drive...' },
    { kind: 'latte', z: 8000, lane: 0 },
    { kind: 'bone', z: 18000, lane: 0.62 },
    { kind: 'latte', z: 25000, lane: -0.62 },
    { kind: 'bone', z: 38000, lane: 0 },
    { kind: 'latte', z: 52000, lane: 0.62 },
    { kind: 'bone', z: 58000, lane: -0.62 },
  ])
}

function makeRun(
  track: number,
  highway: boolean,
  pickups: Array<{ kind: PickupKind; z: number; lane: number; clueIndex?: number; hint?: string }>,
): OutrunState {
  const traffic: OutrunTraffic[] = []
  const kinds: TrafficKind[] = highway ? ['taxi', 'waymo', 'duck', 'taxi', 'waymo'] : ['taxi', 'waymo', 'taxi', 'waymo']
  const count = highway ? 16 : 18
  for (let i = 0; i < count; i++) {
    traffic.push({
      id: i,
      kind: kinds[i % kinds.length],
      z: 2600 + i * (highway ? 3600 : 4000),
      lane: OUTRUN_LANES[i % 3],
      hit: 0,
      close: false,
    })
  }
  const pads: BoostPad[] = []
  for (let i = 0; i < 8; i++) {
    pads.push({ id: i, z: 4800 + i * (highway ? 7200 : 8600), lane: OUTRUN_LANES[(i + 1) % 3], used: 0 })
  }
  const fog: FogBank[] = []
  if (!highway) {
    for (let i = 0; i < 7; i++) {
      fog.push({
        id: i,
        z: 7000 + i * 9800,
        lane: OUTRUN_LANES[(i + 2) % 3],
        width: 0.42,
        drift: 0.18 + (i % 3) * 0.08,
        hit: 0,
      })
    }
  }
  return {
    z: 0,
    playerX: 0,
    speed: highway ? 2100 : 2300,
    tilt: 0,
    bounce: 0,
    boost: 0,
    drift: 0,
    turbo: 0,
    nitro: 18,
    hyper: 0,
    shake: 0,
    track,
    traffic,
    pickups: pickups.map((p, id) => ({ id, taken: false, ...p })),
    pads,
    fog,
    towers: highway ? [] : [track * 0.34, track * 0.68],
    finish: false,
    driftHeld: false,
  }
}

export function laneIndex(x: number): number {
  if (x < -0.28) return 0
  if (x > 0.28) return 2
  return 1
}
