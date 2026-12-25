export type Phase =
  | 'boot'
  | 'title'
  | 'onfoot'
  | 'entering'
  | 'driving'
  | 'turbo'
  | 'leaving'
  | 'arrive'
  | 'passed'
  | 'reveal'

export type Biome = 'marina' | 'palace' | 'bridge' | 'headlands' | 'redwoods' | 'coast'

export type RadioId = 'sunset' | 'frida' | 'holiday' | 'mute'

export interface Vec2 {
  x: number
  y: number
}

export interface RouteSample {
  x: number
  y: number
  tx: number
  ty: number
  nx: number
  ny: number
  dist: number
  biome: Biome
}

export interface Building {
  x: number
  y: number
  w: number
  h: number
  color: string
  roof: string
  label?: string
}

export interface Tree {
  x: number
  y: number
  kind: 'palm' | 'pine' | 'redwood' | 'cypress' | 'willow'
  scale: number
}

export interface Duck {
  x: number
  y: number
  phase: number
}

export interface Pickup {
  id: string
  kind: 'clue' | 'treat' | 'coffee' | 'star'
  x: number
  y: number
  clueIndex?: number
  collected: boolean
  bob: number
}

export interface Obstacle {
  id: string
  kind: 'camper' | 'fog' | 'otter'
  x: number
  y: number
  heading: number
  hit: boolean
}

export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
  size: number
  color: string
  kind: 'spark' | 'confetti' | 'firework' | 'speed' | 'dust'
}

export interface Toast {
  id: number
  text: string
  life: number
}

export interface Floater {
  id: number
  text: string
  x: number
  y: number
  life: number
}

export interface FridaPop {
  text: string
  life: number
}

export interface DialogueLine {
  speaker: 'marc' | 'frida' | 'emilie'
  text: string
}

export interface HudSnapshot {
  phase: Phase
  subtitle: string
  destination: string
  cozyStars: number
  clues: Array<string | null>
  radio: RadioId
  muted: boolean
  nearCar: boolean
  nearChest: boolean
  speedMph: number
  progress: number
  toast: string | null
  fridaPop: FridaPop | null
  turboBanner: boolean
  canClaim: boolean
  dialogue: DialogueLine | null
  dayLabel: string
  hearts: number
  location: string
  minimap: {
    player: Vec2
    heading: number
    route: Vec2[]
    blips: Array<Vec2 & { kind: string }>
    startLabel: string
    destLabel: string
  }
}

export interface InputState {
  up: boolean
  down: boolean
  left: boolean
  right: boolean
  enter: boolean
  horn: boolean
  radio: boolean
  stickX: number
  stickY: number
}
