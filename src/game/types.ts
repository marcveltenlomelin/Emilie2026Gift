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

export type RadioId = 'sunset' | 'outrun' | 'holiday' | 'mute'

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
  kind: 'spark' | 'confetti' | 'firework' | 'speed' | 'dust' | 'heart' | 'smoke' | 'wave' | 'glitter'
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

export type PackId = 'latte' | 'bag' | 'cassette'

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
  babies: number
}

export interface PalacePickup {
  id: number
  kind: 'latte' | 'bone' | 'clue'
  x: number
  y: number
  taken: boolean
}

export interface PawPrint {
  x: number
  y: number
  life: number
}

export interface ScoreCard {
  score: number
  bestCombo: number
  ducksHonked: number
  treats: number
  clues: number
  closeCalls: number
  polaroid: boolean
}

export interface HudSnapshot {
  phase: Phase
  subtitle: string
  destination: string
  cozyStars: number
  clues: Array<string | null>
  radio: RadioId
  radioLabel: string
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
  snapHint: boolean
  biscuitHint: boolean
  nitro: number
  polaroid: boolean
  polaroidFlash: boolean
  hintCard: string | null
  curveSign: string | null
  chase: boolean
  scoreCard: ScoreCard
  routeStop: number
  routeProgress: number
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
  snap: boolean
  stickX: number
  stickY: number
}
