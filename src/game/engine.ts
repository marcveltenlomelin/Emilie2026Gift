import { GameAudio } from '../audio/engine'
import { loadAssets, type GameAssets } from './assets'
import {
  BRIDGE_PATH,
  CLUE_TEXTS,
  GIFT,
  HIGHWAY_PATH,
  MARINA_CAR,
  MARINA_SPAWN,
  MENDOCINO_DRIVE,
  MENDOCINO_PARK,
  PALACE_PATH,
  samplePath,
  type ActId,
  type PathPoint,
} from './acts'
import type { DialogueLine, HudSnapshot, InputState, Particle, Phase } from './types'

const OPENING: DialogueLine[] = [
  { speaker: 'marc', text: 'Hey Emilie — hop in the baby blue CR-V. I packed a Christmas surprise.' },
  { speaker: 'frida', text: 'Woof! Road trip! I already claimed the back seat.' },
  { speaker: 'marc', text: 'The CR-V is parked at the curb. Walk over and press E.' },
]

const LOCATIONS: Record<ActId, string> = {
  marina: '2255 N Point St',
  palace: 'Palace of Fine Arts',
  bridge: 'Golden Gate Bridge',
  highway1: 'Highway 1 · Turbo',
  mendocino: '??? Coastal Overlook',
}

interface Actor {
  x: number
  y: number
  facing: number
  walk: number
}

export class GameEngine {
  readonly audio = new GameAudio()
  assets: GameAssets | null = null
  phase: Phase = 'boot'
  act: ActId = 'marina'
  nextAct: ActId | null = null
  fade = 0
  time = 0
  width = 1280
  height = 720

  emilie: Actor = { x: MARINA_SPAWN.x, y: MARINA_SPAWN.y, facing: 0, walk: 0 }
  marc: Actor = { x: MARINA_SPAWN.x - 36, y: MARINA_SPAWN.y + 8, facing: 0, walk: 0 }
  frida: Actor = { x: MARINA_SPAWN.x - 28, y: MARINA_SPAWN.y + 28, facing: 0, walk: 0 }
  car = { x: MARINA_CAR.x, y: MARINA_CAR.y, heading: 0, speed: 0, scale: 76, lights: false, occupied: false, flip: false }
  pathT = 0
  lane = 0
  clickTarget: { x: number; y: number } | null = null

  input: InputState = { up: false, down: false, left: false, right: false, enter: false, horn: false, radio: false, stickX: 0, stickY: 0 }
  clues: Array<string | null> = [null, null, null, null]
  nearCar = false
  nearChest = false
  dialogueQueue: DialogueLine[] = []
  dialogue: DialogueLine | null = null
  fridaPop: { text: string; life: number } | null = null
  turboBanner = 0
  particles: Particle[] = []
  muted = false

  private enterHeld = false
  private enterQueued = false
  private footTimer = 0
  private palaceBarked = false

  constructor() {
    void loadAssets().then((assets) => {
      this.assets = assets
    })
  }

  resize(width: number, height: number, _dpr: number): void {
    this.width = width
    this.height = height
  }

  setInput(partial: Partial<InputState>): void {
    this.input = { ...this.input, ...partial }
    if (partial.enter) this.enterQueued = true
  }

  queueEnter(): void {
    this.enterQueued = true
  }

  setClickTarget(x: number, y: number): void {
    this.clickTarget = { x, y }
  }

  async startStory(): Promise<void> {
    this.assets = await loadAssets()
    await this.audio.unlock()
    this.resetWorld()
    this.phase = 'onfoot'
    this.act = 'marina'
    this.dialogueQueue = [...OPENING]
    this.advanceDialogue()
    this.audio.setRadio('sunset')
  }

  toggleMute(): void {
    this.audio.setMuted(!this.audio.muted)
    this.muted = this.audio.muted
    if (!this.audio.muted && this.phase !== 'title' && this.phase !== 'boot') this.audio.setRadio('sunset')
  }

  replay(): void {
    this.audio.stopEngine()
    this.audio.setRadio('mute')
    this.resetWorld()
    this.phase = 'title'
  }

  jumpAct(act: ActId): void {
    this.dialogue = null
    this.dialogueQueue = []
    this.fade = 0
    this.nextAct = null
    this.act = act
    if (act === 'marina') {
      this.phase = 'onfoot'
      this.car = { x: MARINA_CAR.x, y: MARINA_CAR.y, heading: 0, speed: 0, scale: 76, lights: false, occupied: false, flip: false }
      return
    }
    if (act === 'mendocino') {
      this.beginArrive()
      return
    }
    this.phase = act === 'highway1' ? 'turbo' : 'driving'
    this.car.occupied = true
    this.car.lights = true
    this.pathT = act === 'palace' ? 0.42 : act === 'bridge' ? 0.48 : 0.4
    this.placeCarOnPath()
    if (act === 'highway1') this.turboBanner = 3
    this.audio.startEngine()
  }

  jumpReveal(): void {
    this.jumpAct('mendocino')
    this.dialogue = null
    this.dialogueQueue = []
    this.phase = 'reveal'
  }

  update(dtRaw: number): void {
    const dt = Math.min(0.033, Math.max(0, dtRaw))
    this.time += dt
    if (this.turboBanner > 0) this.turboBanner -= dt
    if (this.fridaPop) {
      this.fridaPop.life -= dt
      if (this.fridaPop.life <= 0) this.fridaPop = null
    }
    this.tickParticles(dt)

    if (this.phase === 'boot' || this.phase === 'title' || this.phase === 'reveal') return

    if (this.fade > 0) {
      this.fade -= dt
      if (this.fade <= 0 && this.nextAct) this.finishTransition()
      return
    }

    if (this.dialogue) {
      const want = this.input.enter || this.enterQueued
      if (want && !this.enterHeld) this.advanceDialogue()
      this.enterHeld = this.input.enter
      if (!this.input.enter) this.enterQueued = false
      return
    }

    if (this.phase === 'onfoot' || this.phase === 'arrive') this.updateFoot(dt)
    if (this.phase === 'entering') this.updateEnter(dt)
    if (this.phase === 'driving' || this.phase === 'turbo' || this.phase === 'leaving') this.updateDrive(dt)
  }

  snapshot(): HudSnapshot {
    return {
      phase: this.phase,
      subtitle: this.subtitle(),
      destination: '???',
      cozyStars: 1 + this.clues.filter(Boolean).length,
      clues: this.clues,
      radio: 'sunset',
      muted: this.audio.muted,
      nearCar: this.nearCar,
      nearChest: this.nearChest,
      speedMph: Math.round(Math.abs(this.car.speed) * 0.55),
      progress: this.pathT,
      toast: null,
      fridaPop: this.fridaPop,
      turboBanner: this.turboBanner > 0,
      canClaim: false,
      dialogue: this.dialogue,
      dayLabel: 'Fri, Dec 25',
      hearts: 1 + this.clues.filter(Boolean).length,
      location: LOCATIONS[this.act],
      minimap: {
        player: { x: this.emilie.x, y: this.emilie.y },
        heading: 0,
        route: [],
        blips: [],
        startLabel: '2255 N Point St',
        destLabel: '???',
      },
    }
  }

  renderState() {
    return {
      time: this.time,
      assets: this.assets,
      act: this.act,
      nextAct: this.nextAct,
      fade: this.fade,
      phase: this.phase,
      emilie: this.emilie,
      marc: this.marc,
      frida: this.frida,
      car: this.car,
      pathT: this.pathT,
      clues: this.clues,
      particles: this.particles,
      onFoot: this.phase === 'onfoot' || this.phase === 'arrive' || this.phase === 'entering',
      width: this.width,
      height: this.height,
    }
  }

  private resetWorld(): void {
    this.act = 'marina'
    this.nextAct = null
    this.fade = 0
    this.emilie = { x: MARINA_SPAWN.x, y: MARINA_SPAWN.y, facing: 0, walk: 0 }
    this.marc = { x: MARINA_SPAWN.x - 36, y: MARINA_SPAWN.y + 8, facing: 0, walk: 0 }
    this.frida = { x: MARINA_SPAWN.x - 28, y: MARINA_SPAWN.y + 28, facing: 0, walk: 0 }
    this.car = { x: MARINA_CAR.x, y: MARINA_CAR.y, heading: 0, speed: 0, scale: 76, lights: false, occupied: false, flip: false }
    this.pathT = 0
    this.lane = 0
    this.clues = [null, null, null, null]
    this.nearCar = false
    this.nearChest = false
    this.dialogue = null
    this.dialogueQueue = []
    this.fridaPop = null
    this.turboBanner = 0
    this.particles = []
    this.palaceBarked = false
    this.clickTarget = null
  }

  private subtitle(): string {
    if (this.phase === 'onfoot') return this.nearCar ? 'Press E or tap Get In.' : 'Walk to the baby blue CR-V.'
    if (this.phase === 'arrive') return this.nearChest ? 'Press E or tap Open Gift.' : 'Walk to the glowing gift by the overlook.'
    if (this.phase === 'leaving') return 'The CR-V is rolling out of the Marina.'
    if (this.act === 'palace') return 'Palace of Fine Arts. Follow the coastal curve.'
    if (this.act === 'bridge') return 'Crossing the Golden Gate Bridge. Destination: ???'
    if (this.act === 'highway1') return 'Turbo coastal cruise. Destination still ???'
    if (this.act === 'mendocino') return 'Arriving at the coastal inn.'
    return 'A Christmas road trip.'
  }

  private advanceDialogue(): void {
    const next = this.dialogueQueue.shift() ?? null
    this.dialogue = next
    if (next) this.audio.blipTalk()
    else this.enterHeld = true
  }

  private updateFoot(dt: number): void {
    let ix = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0) + this.input.stickX
    let iy = (this.input.down ? 1 : 0) - (this.input.up ? 1 : 0) + this.input.stickY
    if (this.clickTarget) {
      const dx = this.clickTarget.x - this.emilie.x
      const dy = this.clickTarget.y - this.emilie.y
      const d = Math.hypot(dx, dy)
      if (d < 8) this.clickTarget = null
      else {
        ix = dx / d
        iy = dy / d
      }
    }
    const mag = Math.hypot(ix, iy)
    if (mag > 0.12) {
      const nx = ix / Math.max(1, mag)
      const ny = iy / Math.max(1, mag)
      this.emilie.x += nx * 150 * dt
      this.emilie.y += ny * 150 * dt
      this.emilie.facing = Math.atan2(ny, nx)
      this.emilie.walk += dt * 10
      this.footTimer += dt
      if (this.footTimer > 0.32) {
        this.footTimer = 0
        this.audio.footstep()
      }
    }
    this.clampWalker(this.emilie)
    this.follow(this.marc, this.emilie.x - 34, this.emilie.y + 6, dt, 130)
    this.follow(this.frida, this.marc.x - 30, this.marc.y + 22, dt, 140)
    this.clampWalker(this.marc)
    this.clampWalker(this.frida)

    this.nearCar = this.phase === 'onfoot' && Math.hypot(this.emilie.x - this.car.x, this.emilie.y - this.car.y) < 130
    this.nearChest = this.phase === 'arrive' && Math.hypot(this.emilie.x - GIFT.x, this.emilie.y - GIFT.y) < 90

    const want = this.input.enter || this.enterQueued
    if (this.nearCar && want && !this.enterHeld) this.beginEnter()
    if (this.nearChest && want && !this.enterHeld) {
      this.phase = 'reveal'
      this.audio.fanfare()
    }
    this.enterHeld = this.input.enter
    if (!this.input.enter) this.enterQueued = false
  }

  private clampWalker(actor: Actor): void {
    if (this.act === 'marina') {
      actor.x = clamp(actor.x, 40, 1240)
      actor.y = clamp(actor.y, 300, 540)
    } else {
      actor.x = clamp(actor.x, 80, 1200)
      actor.y = clamp(actor.y, 300, 640)
    }
  }

  private beginEnter(): void {
    this.phase = 'entering'
    this.car.occupied = true
    this.audio.door()
  }

  private updateEnter(dt: number): void {
    this.follow(this.emilie, this.car.x, this.car.y, dt, 220)
    this.follow(this.marc, this.car.x, this.car.y, dt, 220)
    this.follow(this.frida, this.car.x, this.car.y, dt, 220)
    if (Math.hypot(this.emilie.x - this.car.x, this.emilie.y - this.car.y) < 10) {
      this.car.lights = true
      this.audio.engineStart()
      this.audio.startEngine()
      this.audio.setRadio('sunset')
      if (this.act === 'marina') {
        this.phase = 'leaving'
        this.car.heading = 0
        this.car.speed = 180
      }
    }
  }

  private updateDrive(dt: number): void {
    if (this.phase === 'leaving') {
      this.car.x += 220 * dt
      this.car.speed = 220
      this.spawnExhaust()
      if (this.car.x > 1360) this.startTransition('palace')
      return
    }

    const turbo = this.phase === 'turbo' || this.act === 'highway1'
    const max = turbo ? 0.22 : 0.13
    const throttle = (this.input.up ? 1 : 0) + Math.max(0, -this.input.stickY)
    const brake = (this.input.down ? 1 : 0) + Math.max(0, this.input.stickY)
    const steer = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0) + this.input.stickX
    const auto = throttle < 0.1 && brake < 0.1 ? 0.72 : 0
    this.car.speed += ((auto + throttle) * max - this.car.speed) * Math.min(1, dt * 3)
    if (brake > 0.1) this.car.speed *= 1 - dt * 2.4
    this.car.speed = clamp(this.car.speed, 0.02, max)
    this.pathT = clamp(this.pathT + this.car.speed * dt, 0, 1)
    this.lane = clamp(this.lane + steer * 40 * dt, -18, 18)
    this.lane *= 1 - dt * 1.4
    this.placeCarOnPath()
    this.audio.setEngineSpeed(40 + this.car.speed * 200, turbo)
    this.spawnExhaust()
    this.collectClues()

    if (this.act === 'palace' && !this.palaceBarked && this.pathT > 0.28) {
      this.palaceBarked = true
      this.popFrida('Woof! Ducks at the Palace of Fine Arts!')
    }

    if (this.pathT >= 0.995) {
      if (this.act === 'palace') this.startTransition('bridge')
      else if (this.act === 'bridge') this.startTransition('highway1')
      else if (this.act === 'highway1') this.startTransition('mendocino')
      else if (this.act === 'mendocino') this.beginArrive()
    }
  }

  private currentPath(): PathPoint[] {
    if (this.act === 'palace') return PALACE_PATH
    if (this.act === 'bridge') return BRIDGE_PATH
    if (this.act === 'highway1') return HIGHWAY_PATH
    return MENDOCINO_DRIVE
  }

  private placeCarOnPath(): void {
    const p = samplePath(this.currentPath(), this.pathT)
    this.car.scale = this.act === 'bridge' ? (p.scale ?? 76) : this.act === 'highway1' ? 70 : 76
    const halfH = this.act === 'mendocino' ? 42 : this.car.scale * 0.52
    const halfW = this.act === 'mendocino' ? 78 : this.car.scale * 0.42
    this.car.x = clamp(p.x + p.nx * this.lane, halfW + 4, 1280 - halfW - 4)
    this.car.y = clamp(p.y + p.ny * this.lane, halfH + 4, 720 - halfH - 4)
    this.car.heading = p.heading
    this.car.flip = this.act === 'mendocino' && Math.cos(p.heading) < 0
  }

  private collectClues(): void {
    const spots: Array<{ act: ActId; t: number; index: number }> = [
      { act: 'palace', t: 0.4, index: 0 },
      { act: 'bridge', t: 0.5, index: 1 },
      { act: 'highway1', t: 0.38, index: 2 },
      { act: 'highway1', t: 0.72, index: 3 },
    ]
    for (const spot of spots) {
      if (this.act !== spot.act || this.clues[spot.index] || Math.abs(this.pathT - spot.t) > 0.045) continue
      this.clues[spot.index] = CLUE_TEXTS[spot.index]
      this.audio.clue()
      if (spot.index === 0) this.popFrida('Woof! Ducks at the Palace of Fine Arts!')
      else this.fridaPop = { text: CLUE_TEXTS[spot.index], life: 2.6 }
    }
  }

  private startTransition(next: ActId): void {
    this.nextAct = next
    this.fade = 0.9
    this.audio.swoosh()
  }

  private finishTransition(): void {
    const next = this.nextAct
    this.nextAct = null
    this.fade = 0
    if (!next) return
    this.act = next
    this.pathT = 0
    this.lane = 0
    this.fridaPop = null
    this.turboBanner = 0
    if (next === 'highway1') {
      this.phase = 'turbo'
      this.turboBanner = 3.2
    } else {
      this.phase = 'driving'
    }
    this.placeCarOnPath()
    this.car.occupied = true
    this.car.lights = true
  }

  private beginArrive(): void {
    this.act = 'mendocino'
    this.phase = 'arrive'
    this.turboBanner = 0
    this.fridaPop = null
    this.car.occupied = false
    this.car.lights = false
    this.car.x = MENDOCINO_PARK.x
    this.car.y = MENDOCINO_PARK.y
    this.car.heading = Math.PI
    this.car.flip = true
    this.car.scale = 76
    this.emilie = { x: MENDOCINO_PARK.x - 40, y: MENDOCINO_PARK.y + 28, facing: Math.PI, walk: 0 }
    this.marc = { x: MENDOCINO_PARK.x - 70, y: MENDOCINO_PARK.y + 34, facing: Math.PI, walk: 0 }
    this.frida = { x: MENDOCINO_PARK.x - 54, y: MENDOCINO_PARK.y + 52, facing: Math.PI, walk: 0 }
    this.audio.stopEngine()
    this.dialogueQueue = [
      { speaker: 'marc', text: 'We made it. Walk up to the gift by the overlook.' },
      { speaker: 'frida', text: 'Woof! I smell ocean air and Christmas.' },
    ]
    this.advanceDialogue()
  }

  private follow(ent: Actor, tx: number, ty: number, dt: number, speed: number): void {
    const dx = tx - ent.x
    const dy = ty - ent.y
    const d = Math.hypot(dx, dy)
    if (d > 3) {
      ent.x += (dx / d) * Math.min(d, speed * dt)
      ent.y += (dy / d) * Math.min(d, speed * dt)
      ent.facing = Math.atan2(dy, dx)
      ent.walk += dt * 9
    }
  }

  private popFrida(text: string): void {
    this.fridaPop = { text, life: 3 }
    this.audio.bark()
  }

  private spawnExhaust(): void {
    if (Math.random() > 0.45) return
    this.particles.push({
      x: this.car.x - Math.cos(this.car.heading) * 28,
      y: this.car.y - Math.sin(this.car.heading) * 18,
      vx: (Math.random() - 0.5) * 12,
      vy: 8 + Math.random() * 10,
      life: 0.45,
      max: 0.45,
      size: 3,
      color: 'rgba(230,220,200,0.55)',
      kind: 'dust',
    })
  }

  private tickParticles(dt: number): void {
    for (const p of this.particles) {
      p.life -= dt
      p.x += p.vx * dt
      p.y += p.vy * dt
    }
    this.particles = this.particles.filter((p) => p.life > 0)
  }
}

function clamp(n: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, n))
}
