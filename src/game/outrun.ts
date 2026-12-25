export const OUTRUN_LANES = [-0.62, 0, 0.62]
export const BRIDGE_TRACK = 46000
export const HIGHWAY_TRACK = 52000

export type TrafficKind = 'taxi' | 'waymo' | 'duck'
export type PickupKind = 'latte' | 'bone' | 'clue'

export interface OutrunTraffic {
  id: number
  kind: TrafficKind
  z: number
  lane: number
  hit: number
}

export interface OutrunPickup {
  id: number
  kind: PickupKind
  z: number
  lane: number
  taken: boolean
  clueIndex?: number
}

export interface BoostPad {
  id: number
  z: number
  lane: number
  used: number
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
  shake: number
  track: number
  traffic: OutrunTraffic[]
  pickups: OutrunPickup[]
  pads: BoostPad[]
  towers: number[]
  finish: boolean
}

export function curveAt(z: number, highway: boolean): number {
  if (!highway) return 0
  return Math.sin(z * 0.00042) * 2.8 + Math.sin(z * 0.00017 + 1.2) * 1.6
}

export function makeBridgeRun(): OutrunState {
  return makeRun(BRIDGE_TRACK, false, [
    { kind: 'clue', z: 18000, lane: 0, clueIndex: 1 },
    { kind: 'latte', z: 7000, lane: -0.62 },
    { kind: 'bone', z: 11000, lane: 0.62 },
    { kind: 'latte', z: 24000, lane: 0 },
    { kind: 'bone', z: 31000, lane: -0.62 },
    { kind: 'latte', z: 38000, lane: 0.62 },
  ])
}

export function makeHighwayRun(): OutrunState {
  return makeRun(HIGHWAY_TRACK, true, [
    { kind: 'clue', z: 16000, lane: -0.62, clueIndex: 2 },
    { kind: 'clue', z: 34000, lane: 0.62, clueIndex: 3 },
    { kind: 'latte', z: 8000, lane: 0 },
    { kind: 'bone', z: 12000, lane: 0.62 },
    { kind: 'latte', z: 22000, lane: -0.62 },
    { kind: 'bone', z: 28000, lane: 0 },
    { kind: 'latte', z: 40000, lane: 0.62 },
    { kind: 'bone', z: 46000, lane: -0.62 },
  ])
}

function makeRun(
  track: number,
  highway: boolean,
  pickups: Array<{ kind: PickupKind; z: number; lane: number; clueIndex?: number }>,
): OutrunState {
  const traffic: OutrunTraffic[] = []
  const kinds: TrafficKind[] = highway ? ['taxi', 'waymo', 'duck', 'taxi', 'waymo'] : ['taxi', 'waymo', 'taxi', 'waymo']
  for (let i = 0; i < (highway ? 14 : 12); i++) {
    traffic.push({
      id: i,
      kind: kinds[i % kinds.length],
      z: 2800 + i * (highway ? 3400 : 3200),
      lane: OUTRUN_LANES[i % 3],
      hit: 0,
    })
  }
  const pads: BoostPad[] = []
  for (let i = 0; i < 6; i++) {
    pads.push({ id: i, z: 5000 + i * (highway ? 7800 : 6800), lane: OUTRUN_LANES[(i + 1) % 3], used: 0 })
  }
  return {
    z: 0,
    playerX: 0,
    speed: 1900,
    tilt: 0,
    bounce: 0,
    boost: 0,
    drift: 0,
    turbo: 0,
    shake: 0,
    track,
    traffic,
    pickups: pickups.map((p, id) => ({ id, taken: false, ...p })),
    pads,
    towers: highway ? [] : [track * 0.34, track * 0.68],
    finish: false,
  }
}

export function laneIndex(x: number): number {
  if (x < -0.28) return 0
  if (x > 0.28) return 2
  return 1
}
