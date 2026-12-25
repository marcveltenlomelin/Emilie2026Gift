import { GameAudio, RADIO_ORDER } from '../audio/engine'
import type { DialogueLine, Floater, HudSnapshot, InputState, Particle, Phase, RadioId, Toast, Vec2 } from './types'
import {
  BRIDGE_END_PROGRESS,
  BRIDGE_START,
  CAR_PARK,
  CHEST,
  CLUE_TEXTS,
  DRIVE_MAX,
  FINISH_PROGRESS,
  PALACE,
  SPAWN,
  TURBO_MAX,
  WALK_SPEED,
  buildMarina,
  buildObstacles,
  buildPickups,
  buildRoute,
  buildScenery,
  nearestOnRoute,
  pointAlong,
  routeLength,
} from './world'

const SUBTITLES = {
  onfoot: 'Walk to the baby blue CR-V and press E to get in.',
  marina: 'Cruise through the Marina. Palace of Fine Arts is just ahead.',
  palace: 'Palace of Fine Arts on the left. The bridge is coming up.',
  bridge: 'Crossing the Golden Gate Bridge. Destination: ???',
  turbo: 'TURBO COASTAL CRUISE! Collect the golden clues. Destination still ???',
  clue4: 'Last clue locked in. Follow the road to the overlook.',
  arrive: 'Walk to the glowing gift chest with Marc and Frida.',
  finish: 'You made it. Open the Christmas keepsake.',
}

const OPENING: DialogueLine[] = [
  { speaker: 'marc', text: 'Hey Emilie — hop in the baby blue CR-V. I packed a Christmas surprise.' },
  { speaker: 'frida', text: 'Woof! Road trip! I already claimed the back seat.' },
  { speaker: 'marc', text: 'Walk over to the car and press E. Destination stays classified.' },
]

export class GameEngine {
  readonly audio = new GameAudio()
  phase: Phase = 'boot'
  time = 0
  width = 800
  height = 600
  dpr = 1

  route = buildRoute()
  marina = buildMarina()
  trees = [...this.marina.trees, ...buildScenery(this.route)]
  pickups = buildPickups(this.route)
  obstacles = buildObstacles(this.route)
  particles: Particle[] = []
  tireMarks: Vec2[] = []
  floaters: Floater[] = []
  toasts: Toast[] = []

  emilie = { x: SPAWN.x, y: SPAWN.y, facing: 0, walk: 0 }
  marc = { x: SPAWN.x - 16, y: SPAWN.y + 6, facing: 0, walk: 0 }
  frida = { x: SPAWN.x - 12, y: SPAWN.y + 14, facing: 0, walk: 0, wag: 0 }
  car = { x: CAR_PARK.x, y: CAR_PARK.y, heading: CAR_PARK.heading, speed: 0, lights: false, brake: false, occupied: false }

  camX = SPAWN.x
  camY = SPAWN.y
  zoom = 1
  rot = 0
  input: InputState = { up: false, down: false, left: false, right: false, enter: false, horn: false, radio: false, stickX: 0, stickY: 0 }

  clues: Array<string | null> = [null, null, null, null]
  cozy = 1
  radio: RadioId = 'sunset'
  subtitle = SUBTITLES.onfoot
  destination = '???'
  nearCar = false
  nearChest = false
  progress = 0
  turboBanner = 0
  passedTimer = 0
  canClaim = false
  fridaPop: { text: string; life: number } | null = null
  palaceBarked = false
  bridgeBarked = false
  enterLatch = false
  enterQueued = false
  hornLatch = false
  radioLatch = false
  footTimer = 0
  toastId = 1
  floaterId = 1
  slowMo = 1
  finishGlow = 0
  dialogueQueue: DialogueLine[] = []
  dialogue: DialogueLine | null = null
  fridaHeart = 0
  private enterHeld = false

  resize(width: number, height: number, dpr: number): void {
    this.width = width
    this.height = height
    this.dpr = dpr
  }

  setInput(partial: Partial<InputState>): void {
    this.input = { ...this.input, ...partial }
    if (partial.enter) this.enterQueued = true
  }

  queueEnter(): void {
    this.enterQueued = true
  }

  async startStory(): Promise<void> {
    await this.audio.unlock()
    this.audio.setMuted(this.audio.muted)
    this.phase = 'onfoot'
    this.subtitle = SUBTITLES.onfoot
    this.dialogueQueue = [...OPENING]
    this.advanceDialogue()
    this.audio.setRadio(this.radio)
  }

  toggleMute(): void {
    this.audio.setMuted(!this.audio.muted)
    if (!this.audio.muted && this.phase !== 'boot' && this.phase !== 'title') {
      this.audio.setRadio(this.radio)
    }
  }

  cycleRadio(): void {
    const i = RADIO_ORDER.indexOf(this.radio)
    this.radio = RADIO_ORDER[(i + 1) % RADIO_ORDER.length]
    this.audio.setRadio(this.radio)
    this.pushToast(this.radio === 'mute' ? 'RADIO OFF' : this.radioLabel())
  }

  claimReward(): void {
    if (this.phase === 'passed') this.phase = 'reveal'
  }

  jumpTo(progress: number, driving = true): void {
    const pos = pointAlong(this.route, progress, 0)
    const sample = nearestOnRoute(this.route, pos.x, pos.y).sample
    this.dialogue = null
    this.dialogueQueue = []
    this.car.occupied = driving
    this.car.x = pos.x
    this.car.y = pos.y
    this.car.heading = Math.atan2(sample.ty, sample.tx)
    this.car.speed = 0
    this.car.lights = driving
    this.emilie.x = pos.x
    this.emilie.y = pos.y
    this.camX = pos.x
    this.camY = pos.y
    this.progress = progress
    if (progress >= BRIDGE_END_PROGRESS) {
      this.phase = 'turbo'
      this.subtitle = SUBTITLES.turbo
    } else if (driving) {
      this.phase = 'driving'
      this.subtitle = progress > BRIDGE_START ? SUBTITLES.bridge : progress > 0.1 ? SUBTITLES.palace : SUBTITLES.marina
    } else this.phase = 'onfoot'
    if (driving) {
      this.audio.startEngine()
      this.audio.setRadio(this.radio)
    }
  }

  jumpArrive(): void {
    this.dialogue = null
    this.dialogueQueue = []
    this.phase = 'arrive'
    this.car.occupied = false
    this.car.x = INN_PARK.x
    this.car.y = INN_PARK.y
    this.car.speed = 0
    this.emilie = { x: CHEST.x - 28, y: CHEST.y + 18, facing: 0, walk: 0 }
    this.marc = { x: CHEST.x - 44, y: CHEST.y + 22, facing: 0, walk: 0 }
    this.frida = { x: CHEST.x - 36, y: CHEST.y + 30, facing: 0, walk: 0, wag: 0 }
    this.camX = CHEST.x
    this.camY = CHEST.y
    this.subtitle = SUBTITLES.arrive
    this.dialogueQueue = [
      { speaker: 'marc', text: 'We made it. Walk up to the gift chest on the overlook.' },
      { speaker: 'frida', text: 'Woof! I smell ocean air and Christmas.' },
    ]
    this.advanceDialogue()
  }

  replay(): void {
    this.audio.stopEngine()
    this.audio.setRadio('mute')
    this.route = buildRoute()
    this.marina = buildMarina()
    this.trees = [...this.marina.trees, ...buildScenery(this.route)]
    this.pickups = buildPickups(this.route)
    this.obstacles = buildObstacles(this.route)
    this.particles = []
    this.tireMarks = []
    this.floaters = []
    this.toasts = []
    this.emilie = { x: SPAWN.x, y: SPAWN.y, facing: 0, walk: 0 }
    this.marc = { x: SPAWN.x - 16, y: SPAWN.y + 6, facing: 0, walk: 0 }
    this.frida = { x: SPAWN.x - 12, y: SPAWN.y + 14, facing: 0, walk: 0, wag: 0 }
    this.car = { x: CAR_PARK.x, y: CAR_PARK.y, heading: CAR_PARK.heading, speed: 0, lights: false, brake: false, occupied: false }
    this.camX = SPAWN.x
    this.camY = SPAWN.y
    this.zoom = 1
    this.rot = 0
    this.clues = [null, null, null, null]
    this.cozy = 1
    this.radio = 'sunset'
    this.subtitle = SUBTITLES.onfoot
    this.destination = '???'
    this.nearCar = false
    this.nearChest = false
    this.progress = 0
    this.turboBanner = 0
    this.passedTimer = 0
    this.canClaim = false
    this.fridaPop = null
    this.palaceBarked = false
    this.bridgeBarked = false
    this.slowMo = 1
    this.finishGlow = 0
    this.dialogue = null
    this.dialogueQueue = []
    this.fridaHeart = 0
    this.phase = 'title'
  }

  update(dtRaw: number): void {
    const dt = Math.min(0.033, Math.max(0, dtRaw)) * this.slowMo
    this.time += Math.max(0, dtRaw)
    if (this.phase === 'boot' || this.phase === 'title' || this.phase === 'reveal') {
      this.tickFx(dtRaw)
      return
    }

    if (this.dialogue) {
      const want = this.input.enter || this.enterQueued
      if (want && !this.enterHeld) this.advanceDialogue()
      this.enterHeld = this.input.enter
      if (!this.input.enter) this.enterQueued = false
      this.tickFx(dtRaw)
      this.updateCamera(dtRaw)
      return
    }

    if (this.phase === 'onfoot' || this.phase === 'arrive') this.updateFoot(dt)
    if (this.phase === 'entering') this.updateEnter(dt)
    if (this.phase === 'driving' || this.phase === 'turbo' || this.phase === 'passed') this.updateDrive(dt)

    this.tickFx(dtRaw)
    this.updateCamera(dtRaw)
    this.handleRadioHorn()
  }

  snapshot(): HudSnapshot {
    return {
      phase: this.phase,
      subtitle: this.subtitle,
      destination: '???',
      cozyStars: this.cozy,
      clues: this.clues,
      radio: this.radio,
      muted: this.audio.muted,
      nearCar: this.nearCar,
      nearChest: this.nearChest,
      speedMph: Math.round(Math.abs(this.car.speed) * 0.7),
      progress: this.progress,
      toast: this.toasts[0]?.text ?? null,
      fridaPop: this.fridaPop,
      turboBanner: this.turboBanner > 0,
      canClaim: this.canClaim,
      dialogue: this.dialogue,
      dayLabel: 'Fri. Dec 25',
      hearts: this.cozy,
      minimap: {
        player: this.phase === 'onfoot' || this.phase === 'entering' || this.phase === 'arrive' ? { x: this.emilie.x, y: this.emilie.y } : { x: this.car.x, y: this.car.y },
        heading: this.phase === 'onfoot' || this.phase === 'arrive' ? this.emilie.facing : this.car.heading,
        route: this.route.filter((_, i) => i % 8 === 0).map((p) => ({ x: p.x, y: p.y })),
        blips: [
          { x: CAR_PARK.x, y: CAR_PARK.y, kind: 'car' },
          { x: PALACE.x, y: PALACE.y, kind: 'palace' },
          ...this.pickups.filter((p) => !p.collected && p.kind === 'clue').map((p) => ({ x: p.x, y: p.y, kind: 'clue' })),
        ],
        startLabel: '2255 N Point St',
        destLabel: '???',
      },
    }
  }

  renderState() {
    return {
      time: this.time,
      camX: this.camX,
      camY: this.camY,
      zoom: this.zoom,
      rot: this.rot,
      width: this.width,
      height: this.height,
      dpr: this.dpr,
      route: this.route,
      buildings: this.marina.buildings,
      trees: this.trees,
      ducks: this.marina.ducks,
      pickups: this.pickups,
      obstacles: this.obstacles,
      particles: this.particles,
      tireMarks: this.tireMarks,
      emilie: this.emilie,
      marc: this.marc,
      frida: this.frida,
      car: this.car,
      onFoot: this.phase === 'onfoot' || this.phase === 'entering' || this.phase === 'arrive',
      arrive: this.phase === 'arrive',
      turbo: this.phase === 'turbo',
      headlights: this.car.lights,
      fogPulse: this.time,
      finishGlow: this.finishGlow,
      showFinishName: false,
      fridaHeart: this.fridaHeart > 0,
    }
  }

  private advanceDialogue(): void {
    const next = this.dialogueQueue.shift() ?? null
    this.dialogue = next
    if (next) this.audio.blipTalk()
    else this.enterHeld = true
  }

  private updateFoot(dt: number): void {
    const ix = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0) + this.input.stickX
    const iy = (this.input.down ? 1 : 0) - (this.input.up ? 1 : 0) + this.input.stickY
    const mag = Math.hypot(ix, iy)
    if (mag > 0.12) {
      const nx = ix / Math.max(1, mag)
      const ny = iy / Math.max(1, mag)
      this.emilie.x += nx * WALK_SPEED * dt
      this.emilie.y += ny * WALK_SPEED * dt
      this.emilie.facing = Math.atan2(ny, nx)
      this.emilie.walk += dt * 10
      this.footTimer += dt
      if (this.footTimer > 0.32) {
        this.footTimer = 0
        this.audio.footstep()
      }
    }
    if (this.phase === 'onfoot') {
      this.emilie.x = clamp(this.emilie.x, 24, 400)
      this.emilie.y = clamp(this.emilie.y, 88, 146)
    } else {
      this.emilie.x = clamp(this.emilie.x, 520, 680)
      this.emilie.y = clamp(this.emilie.y, 1620, 1740)
    }
    this.follow(this.marc, this.emilie.x - 14, this.emilie.y + 6, dt, 48)
    this.follow(this.frida, this.marc.x - 12, this.marc.y + 10, dt, 54)
    this.frida.wag += dt * 10
    if (this.fridaHeart > 0) this.fridaHeart -= dt
    if (Math.random() < dt * 0.15) {
      this.fridaHeart = 1.2
      this.audio.bark()
    }

    this.nearCar = this.phase === 'onfoot' && Math.hypot(this.emilie.x - this.car.x, this.emilie.y - this.car.y) < 28
    this.nearChest = this.phase === 'arrive' && Math.hypot(this.emilie.x - CHEST.x, this.emilie.y - CHEST.y) < 26
    if (this.phase === 'onfoot') {
      this.subtitle = this.nearCar ? 'Press E or tap GET IN to hop in the CR-V.' : SUBTITLES.onfoot
    } else {
      this.subtitle = this.nearChest ? 'Press E or tap OPEN to open the Christmas gift.' : SUBTITLES.arrive
    }

    const wantEnter = this.input.enter || this.enterQueued
    if (this.nearCar && wantEnter && !this.enterHeld) this.beginEnter()
    if (this.nearChest && wantEnter && !this.enterHeld) {
      this.phase = 'reveal'
      this.audio.fanfare()
    }
    this.enterHeld = this.input.enter
    if (!this.input.enter) this.enterQueued = false
  }

  private beginEnter(): void {
    this.phase = 'entering'
    this.car.occupied = true
    this.audio.door()
    this.subtitle = 'Seatbelts on. Frida claimed the back seat.'
  }

  private updateEnter(dt: number): void {
    this.follow(this.emilie, this.car.x, this.car.y, dt, 90)
    this.follow(this.marc, this.car.x - 6, this.car.y + 4, dt, 90)
    this.follow(this.frida, this.car.x - 10, this.car.y + 8, dt, 90)
    if (Math.hypot(this.emilie.x - this.car.x, this.emilie.y - this.car.y) < 6) {
      this.phase = 'driving'
      this.car.lights = true
      this.audio.engineStart()
      this.audio.startEngine()
      this.audio.setRadio(this.radio)
      this.subtitle = SUBTITLES.marina
      this.pushToast('2015 HONDA CR-V')
    }
  }

  private updateDrive(dt: number): void {
    if (this.phase === 'passed') {
      this.car.speed *= 0.92
      this.passedTimer += dt
      if (this.passedTimer > 0.8) this.beginArrive()
      return
    }

    const max = this.phase === 'turbo' ? TURBO_MAX : DRIVE_MAX
    const throttle = (this.input.up ? 1 : 0) + Math.max(0, -this.input.stickY)
    const brake = (this.input.down ? 1 : 0) + Math.max(0, this.input.stickY)
    const steer = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0) + this.input.stickX
    const auto = throttle < 0.1 && brake < 0.1 ? 0.55 : 0

    if (throttle + auto > 0) this.car.speed += (max - this.car.speed) * Math.min(1, dt * (1.6 + throttle))
    if (brake > 0.1) this.car.speed -= 180 * brake * dt
    this.car.speed *= 1 - dt * 0.35
    this.car.speed = clamp(this.car.speed, -20, max)
    this.car.brake = brake > 0.1

    const turn = steer * (1.8 + Math.abs(this.car.speed) * 0.01) * dt
    this.car.heading += turn * Math.sign(this.car.speed || 1)

    const near = nearestOnRoute(this.route, this.car.x, this.car.y)
    const roadHeading = Math.atan2(near.sample.ty, near.sample.tx)
    this.car.heading = lerpAngle(this.car.heading, roadHeading, dt * (this.phase === 'turbo' ? 2.2 : 1.6))
    this.car.x += near.sample.nx * -near.offset * Math.min(1, dt * 3)
    this.car.y += near.sample.ny * -near.offset * Math.min(1, dt * 3)

    this.car.x += Math.cos(this.car.heading) * this.car.speed * dt
    this.car.y += Math.sin(this.car.heading) * this.car.speed * dt

    this.progress = near.sample.dist / routeLength(this.route)
    this.audio.setEngineSpeed(Math.abs(this.car.speed) * 0.7, this.phase === 'turbo')
    this.updateStoryBeats()
    this.collectPickups()
    this.hitObstacles()
    this.respawnMissedClues()

    if (this.progress >= FINISH_PROGRESS) this.triggerPassed()
  }

  private updateStoryBeats(): void {
    if (!this.palaceBarked && Math.hypot(this.car.x - PALACE.x, this.car.y - PALACE.y) < 90) {
      this.palaceBarked = true
      this.subtitle = SUBTITLES.palace
      this.popFrida('Woof! Ducks at the Palace of Fine Arts!')
    }
    if (this.progress > BRIDGE_START && this.progress < BRIDGE_END_PROGRESS) this.subtitle = SUBTITLES.bridge
    if (!this.bridgeBarked && this.progress > BRIDGE_START + 0.02) {
      this.bridgeBarked = true
      this.popFrida('The bridge is so tall!')
    }
    if (this.phase === 'driving' && this.progress >= BRIDGE_END_PROGRESS) {
      this.phase = 'turbo'
      this.turboBanner = 3.2
      this.subtitle = SUBTITLES.turbo
      this.audio.swoosh()
    }
    if (this.clues[3]) this.subtitle = SUBTITLES.clue4
    else if (this.phase === 'driving' && !this.palaceBarked && this.progress < BRIDGE_START) this.subtitle = SUBTITLES.marina
  }

  private collectPickups(): void {
    for (const p of this.pickups) {
      if (p.collected) continue
      const reach = p.kind === 'clue' ? 22 : 16
      if (Math.hypot(p.x - this.car.x, p.y - this.car.y) > reach) continue
      p.collected = true
      if (p.kind === 'clue' && p.clueIndex !== undefined) {
        this.clues[p.clueIndex] = CLUE_TEXTS[p.clueIndex]
        this.audio.clue()
        if (p.clueIndex === 0) this.popFrida('Woof! Ducks at the Palace of Fine Arts!')
        else this.pushDialogue(p.clueIndex === 1 ? 'marc' : 'frida', CLUE_TEXTS[p.clueIndex])
        this.bumpCozy()
      } else if (p.kind === 'treat') {
        this.audio.treat()
        this.audio.bark()
        this.popFrida('Treat acquired!')
        this.bumpCozy()
      } else {
        this.audio.clue()
        this.pushToast(p.kind === 'coffee' ? 'COZY COFFEE' : 'GOLD STAR')
      }
    }
  }

  private respawnMissedClues(): void {
    for (const p of this.pickups) {
      if (p.collected || p.kind !== 'clue' || p.clueIndex === undefined) continue
      const clueProgress = [0.16, 0.34, 0.58, 0.78][p.clueIndex]
      if (this.progress > clueProgress + 0.04) {
        const ahead = Math.min(0.95, this.progress + 0.03)
        const pos = pointAlong(this.route, ahead, 0)
        p.x = pos.x
        p.y = pos.y
      }
    }
  }

  private hitObstacles(): void {
    for (const o of this.obstacles) {
      if (o.hit) continue
      if (Math.hypot(o.x - this.car.x, o.y - this.car.y) > 18) continue
      o.hit = true
      this.car.speed *= 0.72
      this.audio.bump()
      this.pushToast(o.kind === 'camper' ? 'COASTAL TRAFFIC' : 'CR-V UNFAZED')
    }
  }

  private triggerPassed(): void {
    if (this.phase === 'passed' || this.phase === 'reveal' || this.phase === 'arrive') return
    for (let i = 0; i < 4; i++) {
      if (!this.clues[i]) {
        this.clues[i] = CLUE_TEXTS[i]
        const pickup = this.pickups.find((p) => p.clueIndex === i)
        if (pickup) pickup.collected = true
      }
    }
    this.phase = 'passed'
    this.subtitle = SUBTITLES.finish
    this.audio.fanfare()
    this.audio.stopEngine()
    this.cozy = 5
    this.passedTimer = 0
    this.burstConfetti()
  }

  private beginArrive(): void {
    this.phase = 'arrive'
    this.car.occupied = false
    this.car.speed = 0
    this.car.x = INN_PARK.x
    this.car.y = INN_PARK.y
    this.emilie = { x: this.car.x - 18, y: this.car.y + 16, facing: -Math.PI / 2, walk: 0 }
    this.marc = { x: this.car.x - 30, y: this.car.y + 20, facing: 0, walk: 0 }
    this.frida = { x: this.car.x - 24, y: this.car.y + 28, facing: 0, walk: 0, wag: 0 }
    this.subtitle = SUBTITLES.arrive
    this.dialogueQueue = [
      { speaker: 'marc', text: 'We made it. Walk up to the gift chest on the overlook.' },
      { speaker: 'frida', text: 'Woof! I smell ocean air and Christmas.' },
    ]
    this.advanceDialogue()
  }

  private handleRadioHorn(): void {
    if (this.input.horn && !this.hornLatch) {
      this.audio.horn()
      this.hornLatch = true
    }
    if (!this.input.horn) this.hornLatch = false
    if (this.input.radio && !this.radioLatch) {
      this.cycleRadio()
      this.radioLatch = true
    }
    if (!this.input.radio) this.radioLatch = false
  }

  private updateCamera(dt: number): void {
    const target = this.phase === 'onfoot' || this.phase === 'entering' || this.phase === 'arrive' ? this.emilie : this.car
    this.camX += (target.x - this.camX) * Math.min(1, dt * 5)
    this.camY += (target.y - this.camY) * Math.min(1, dt * 5)
    this.rot = 0
    this.zoom = 1
    if (this.turboBanner > 0) this.turboBanner -= dt
  }

  private tickFx(dt: number): void {
    for (const p of this.particles) {
      p.life -= dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vy += 20 * dt
    }
    this.particles = this.particles.filter((p) => p.life > 0)
    for (const t of this.toasts) t.life -= dt
    this.toasts = this.toasts.filter((t) => t.life > 0)
    for (const f of this.floaters) {
      f.life -= dt
      f.y -= 16 * dt
    }
    this.floaters = this.floaters.filter((f) => f.life > 0)
    if (this.fridaPop) {
      this.fridaPop.life -= dt
      if (this.fridaPop.life <= 0) this.fridaPop = null
    }
    if (this.phase === 'turbo' && Math.random() < 0.4) {
      this.particles.push({
        x: this.car.x - Math.cos(this.car.heading) * 16,
        y: this.car.y - Math.sin(this.car.heading) * 16,
        vx: (Math.random() - 0.5) * 12,
        vy: (Math.random() - 0.5) * 12,
        life: 0.35,
        max: 0.35,
        size: 2,
        color: '#f0d9a0',
        kind: 'speed',
      })
    }
  }

  private follow(ent: { x: number; y: number; facing: number; walk: number }, tx: number, ty: number, dt: number, speed: number): void {
    const dx = tx - ent.x
    const dy = ty - ent.y
    const d = Math.hypot(dx, dy)
    if (d > 2) {
      ent.x += (dx / d) * Math.min(d, speed * dt)
      ent.y += (dy / d) * Math.min(d, speed * dt)
      ent.facing = Math.atan2(dy, dx)
      ent.walk += dt * 9
    }
  }

  private popFrida(text: string): void {
    this.fridaPop = { text, life: 3.2 }
    this.fridaHeart = 1.4
    this.audio.bark()
  }

  private pushDialogue(speaker: DialogueLine['speaker'], text: string): void {
    this.dialogueQueue.push({ speaker, text })
    if (!this.dialogue) this.advanceDialogue()
  }

  private pushToast(text: string): void {
    this.toasts.unshift({ id: this.toastId++, text, life: 2.4 })
  }

  private bumpCozy(): void {
    const got = this.clues.filter(Boolean).length + this.pickups.filter((p) => p.collected && p.kind === 'treat').length
    this.cozy = clamp(1 + Math.floor(got / 2), 1, 5)
  }

  private burstConfetti(): void {
    for (let i = 0; i < 50; i++) {
      this.particles.push({
        x: this.car.x,
        y: this.car.y,
        vx: (Math.random() - 0.5) * 80,
        vy: (Math.random() - 0.8) * 80,
        life: 2.2,
        max: 2.2,
        size: 2,
        color: ['#f0d060', '#e05070', '#7eb8d8', '#fffaf0'][i % 4],
        kind: 'confetti',
      })
    }
  }

  private radioLabel(): string {
    if (this.radio === 'sunset') return 'SUNSET ROAD'
    if (this.radio === 'frida') return "FRIDA'S HITS"
    if (this.radio === 'holiday') return 'HOLIDAY LO-FI'
    return 'RADIO OFF'
  }
}

const INN_PARK = { x: 590, y: 1704 }

function clamp(n: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, n))
}

function lerpAngle(a: number, b: number, t: number): number {
  let d = b - a
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return a + d * Math.min(1, t)
}
