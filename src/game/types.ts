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

export type RadioId = 'sunset' | 'frida' | 'holiday' | 'mute'

export interface Vec2 {
  x: number
  y: number
}

export interface Actor {
  x: number
  y: number
  facing: number
  walk: number
  moving: boolean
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
  kind: 'spark' | 'confetti' | 'firework' | 'speed' | 'dust' | 'heart' | 'smoke' | 'wave'
}

export interface Floater {
  id: number
  text: string
  x: number
  y: number
  life: number
  color: string
}

export interface FridaPop {
  text: string
  life: number
}

export interface DialogueLine {
  speaker: 'marc' | 'frida' | 'emilie'
  text: string
}

export type PackId = 'latte' | 'bag' | 'bone'

export interface PackItem {
  id: PackId
  x: number
  y: number
  taken: boolean
  packed: boolean
}

export interface PalaceDuck {
  id: number
  x: number
  y: number
  vx: number
  hop: number
  scared: number
  honked: boolean
}

export interface PalacePickup {
  id: number
  kind: 'latte' | 'bone' | 'clue'
  x: number
  y: number
  taken: boolean
}

export interface ScoreCard {
  score: number
  bestCombo: number
  ducksHonked: number
  treats: number
  clues: number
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
  score: number
  combo: number
  packed: number
  packedReady: boolean
  caffeine: number
  carrying: boolean
  odometer: number
  honkHint: boolean
  boostHint: boolean
  scoreCard: ScoreCard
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
  boost: boolean
  radio: boolean
  stickX: number
  stickY: number
}
