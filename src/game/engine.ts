import { GameAudio, RADIO_ORDER } from '../audio/engine'
import type { Floater, HudSnapshot, InputState, Particle, Phase, RadioId, Toast, Vec2 } from './types'
import {
  BRIDGE_END_PROGRESS,
  BRIDGE_START,
  CAR_PARK,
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
  onfoot: 'Walk to your baby blue Honda CR-V and get in to start the Christmas road trip.',
  marina: 'Cruise through the Marina. Palace of Fine Arts is just ahead.',
  palace: 'Palace of Fine Arts on the left. Golden Gate Bridge coming up.',
  bridge: 'Crossing the Golden Gate Bridge. Destination: ???',
  turbo: 'Highway 1 north. Collect the golden clues. Destination still ???',
  clue4: 'Last clue locked in. Follow the purple GPS to the finish.',
  finish: 'You made it. Christmas getaway unlocked.',
}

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
  marc = { x: SPAWN.x - 22, y: SPAWN.y + 10, facing: 0, walk: 0 }
  frida = { x: SPAWN.x - 18, y: SPAWN.y + 24, facing: 0, walk: 0, wag: 0 }
  car = { x: CAR_PARK.x, y: CAR_PARK.y, heading: CAR_PARK.heading, speed: 0, lights: false, brake: false, occupied: false }

  camX = SPAWN.x
  camY = SPAWN.y
  zoom = 1.18
  rot = 0
  input: InputState = { up: false, down: false, left: false, right: false, enter: false, horn: false, radio: false, stickX: 0, stickY: 0 }

  clues: Array<string | null> = [null, null, null, null]
  cozy = 1
  radio: RadioId = 'sunset'
  subtitle = SUBTITLES.onfoot
  destination = '???'
  nearCar = false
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
    this.marc = { x: SPAWN.x - 22, y: SPAWN.y + 10, facing: 0, walk: 0 }
    this.frida = { x: SPAWN.x - 18, y: SPAWN.y + 24, facing: 0, walk: 0, wag: 0 }
    this.car = { x: CAR_PARK.x, y: CAR_PARK.y, heading: CAR_PARK.heading, speed: 0, lights: false, brake: false, occupied: false }
    this.camX = SPAWN.x
    this.camY = SPAWN.y
    this.zoom = 1.18
    this.rot = 0
    this.clues = [null, null, null, null]
    this.cozy = 1
    this.radio = 'sunset'
    this.subtitle = SUBTITLES.onfoot
    this.destination = '???'
    this.nearCar = false
    this.progress = 0
    this.turboBanner = 0
    this.passedTimer = 0
    this.canClaim = false
    this.fridaPop = null
    this.palaceBarked = false
    this.bridgeBarked = false
    this.slowMo = 1
    this.finishGlow = 0
    this.phase = 'title'
  }

  update(dtRaw: number): void {
    const dt = Math.min(0.033, dtRaw) * this.slowMo
    this.time += dtRaw
    if (this.phase === 'boot' || this.phase === 'title' || this.phase === 'reveal') {
      this.tickFx(dtRaw)
      return
    }

    if (this.phase === 'onfoot') this.updateFoot(dt)
    if (this.phase === 'entering') this.updateEnter(dt)
    if (this.phase === 'driving' || this.phase === 'turbo' || this.phase === 'passed') this.updateDrive(dt)

    this.tickFx(dtRaw)
    this.updateCamera(dtRaw)
    this.handleRadioHorn()
  }

  snapshot(): HudSnapshot {
    const dest = this.clues[3] ? 'MENDOCINO' : '???'
    return {
      phase: this.phase,
      subtitle: this.subtitle,
      destination: dest,
      cozyStars: this.cozy,
      clues: this.clues,
      radio: this.radio,
      muted: this.audio.muted,
      nearCar: this.nearCar,
      speedMph: Math.round(Math.abs(this.car.speed) * 0.42),
      progress: this.progress,
      toast: this.toasts[0]?.text ?? null,
      fridaPop: this.fridaPop,
      turboBanner: this.turboBanner > 0,
      canClaim: this.canClaim,
      minimap: {
        player: this.phase === 'onfoot' || this.phase === 'entering' ? { x: this.emilie.x, y: this.emilie.y } : { x: this.car.x, y: this.car.y },
        heading: this.phase === 'onfoot' ? this.emilie.facing : this.car.heading,
        route: this.route.filter((_, i) => i % 8 === 0).map((p) => ({ x: p.x, y: p.y })),
        blips: [
          { x: CAR_PARK.x, y: CAR_PARK.y, kind: 'car' },
          { x: PALACE.x, y: PALACE.y, kind: 'palace' },
          ...this.pickups.filter((p) => !p.collected && p.kind === 'clue').map((p) => ({ x: p.x, y: p.y, kind: 'clue' })),
        ],
        startLabel: '2255 N Point St',
        destLabel: dest,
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
      onFoot: this.phase === 'onfoot' || this.phase === 'entering',
      turbo: this.phase === 'turbo',
      headlights: this.car.lights,
      fogPulse: this.time,
      finishGlow: this.finishGlow,
      showFinishName: Boolean(this.clues[3]),
    }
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
    this.emilie.x = clamp(this.emilie.x, -60, 720)
    this.emilie.y = clamp(this.emilie.y, -20, 170)
    this.follow(this.marc, this.emilie.x - 22, this.emilie.y + 10, dt, 96)
    this.follow(this.frida, this.marc.x - 18, this.marc.y + 16, dt, 108)
    this.frida.wag += dt * 10
    this.nearCar = Math.hypot(this.emilie.x - this.car.x, this.emilie.y - this.car.y) < 78
    if (this.nearCar) this.subtitle = 'Press E / Space / Enter or tap ENTER CR-V to hop in.'
    else this.subtitle = SUBTITLES.onfoot

    const wantEnter = this.input.enter || this.enterQueued
    if (this.nearCar && wantEnter && !this.enterHeld) this.beginEnter()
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
    this.follow(this.emilie, this.car.x, this.car.y, dt, 160)
    this.follow(this.marc, this.car.x - 8, this.car.y + 6, dt, 160)
    this.follow(this.frida, this.car.x - 14, this.car.y + 10, dt, 160)
    this.zoom += (0.92 - this.zoom) * Math.min(1, dt * 2.2)
    if (Math.hypot(this.emilie.x - this.car.x, this.emilie.y - this.car.y) < 8) {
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
      this.car.x += Math.cos(this.car.heading) * this.car.speed * dt
      this.car.y += Math.sin(this.car.heading) * this.car.speed * dt
      this.passedTimer += dt / Math.max(0.2, this.slowMo)
      this.finishGlow = 1
      this.slowMo += (0.28 - this.slowMo) * 0.08
      if (this.passedTimer > 2.5) this.canClaim = true
      if (this.passedTimer > 5.2) this.phase = 'reveal'
      this.spawnFireworks(dt)
      return
    }

    const max = this.phase === 'turbo' ? TURBO_MAX : DRIVE_MAX
    const throttle = (this.input.up ? 1 : 0) + Math.max(0, -this.input.stickY)
    const brake = (this.input.down ? 1 : 0) + Math.max(0, this.input.stickY)
    const steer = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0) + this.input.stickX
    const auto = throttle < 0.1 && brake < 0.1 ? 0.42 : 0

    if (throttle + auto > 0) this.car.speed += (max - this.car.speed) * Math.min(1, dt * (1.4 + throttle))
    if (brake > 0.1) this.car.speed -= 420 * brake * dt
    this.car.speed *= 1 - dt * 0.35
    this.car.speed = clamp(this.car.speed, -40, max)
    this.car.brake = brake > 0.1

    const turn = steer * (1.8 + Math.abs(this.car.speed) * 0.004) * dt
    this.car.heading += turn * Math.sign(this.car.speed || 1)

    const near = nearestOnRoute(this.route, this.car.x, this.car.y)
    const roadHeading = Math.atan2(near.sample.ty, near.sample.tx)
    this.car.heading = lerpAngle(this.car.heading, roadHeading, dt * (this.phase === 'turbo' ? 1.6 : 1.15))
    this.car.x += near.sample.nx * -near.offset * Math.min(1, dt * 2.4)
    this.car.y += near.sample.ny * -near.offset * Math.min(1, dt * 2.4)

    this.car.x += Math.cos(this.car.heading) * this.car.speed * dt
    this.car.y += Math.sin(this.car.heading) * this.car.speed * dt

    if (Math.abs(steer) > 0.4 && Math.abs(this.car.speed) > 80) {
      this.tireMarks.push({ x: this.car.x, y: this.car.y })
      if (this.tireMarks.length > 80) this.tireMarks.shift()
    }

    this.progress = near.sample.dist / routeLength(this.route)
    this.audio.setEngineSpeed(Math.abs(this.car.speed) * 0.42, this.phase === 'turbo')
    this.updateStoryBeats()
    this.collectPickups()
    this.hitObstacles()
    this.respawnMissedClues()

    if (this.progress >= FINISH_PROGRESS) this.triggerPassed()
  }

  private updateStoryBeats(): void {
    if (!this.palaceBarked && Math.hypot(this.car.x - PALACE.x, this.car.y - PALACE.y) < 280) {
      this.palaceBarked = true
      this.subtitle = SUBTITLES.palace
      this.popFrida('FRIDA: Woof! Ducks at the Palace of Fine Arts!')
    }
    if (this.progress > BRIDGE_START && this.progress < BRIDGE_END_PROGRESS) this.subtitle = SUBTITLES.bridge
    if (!this.bridgeBarked && this.progress > BRIDGE_START + 0.02) {
      this.bridgeBarked = true
      this.popFrida('FRIDA: The bridge is so tall!')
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
      const reach = p.kind === 'clue' ? 58 : 34
      if (Math.hypot(p.x - this.car.x, p.y - this.car.y) > reach) continue
      p.collected = true
      if (p.kind === 'clue' && p.clueIndex !== undefined) {
        this.clues[p.clueIndex] = CLUE_TEXTS[p.clueIndex]
        this.audio.clue()
        this.pushToast(`CLUE ${p.clueIndex + 1}: ${CLUE_TEXTS[p.clueIndex]}`)
        if (p.clueIndex === 3) this.destination = 'FINISH'
        this.bumpCozy()
      } else if (p.kind === 'treat') {
        this.audio.treat()
        this.audio.bark()
        this.popFrida('FRIDA: Treat acquired. Respect +100.')
        this.spawnFloater('+100 FRIDA RESPECT', this.car.x, this.car.y - 20)
        this.bumpCozy()
      } else if (p.kind === 'coffee') {
        this.audio.clue()
        this.spawnFloater('+ ICED COFFEE', this.car.x, this.car.y - 20)
        this.pushToast('MARINA FUEL')
      } else {
        this.audio.clue()
        this.spawnFloater('+ GOLD STAR', this.car.x, this.car.y - 20)
        this.bumpCozy()
      }
    }
  }

  private respawnMissedClues(): void {
    for (const p of this.pickups) {
      if (p.collected || p.kind !== 'clue' || p.clueIndex === undefined) continue
      const clueProgress = [0.58, 0.7, 0.81, 0.9][p.clueIndex]
      if (this.progress > clueProgress + 0.035) {
        const ahead = Math.min(0.97, this.progress + 0.04)
        const pos = pointAlong(this.route, ahead, 0)
        p.x = pos.x
        p.y = pos.y
      }
    }
  }

  private hitObstacles(): void {
    for (const o of this.obstacles) {
      if (o.hit) continue
      if (Math.hypot(o.x - this.car.x, o.y - this.car.y) > 36) continue
      o.hit = true
      this.car.speed *= 0.72
      this.audio.bump()
      this.pushToast(o.kind === 'camper' ? 'CLASSIC HIGHWAY 1 TRAFFIC' : '2015 CR-V UNFAZED')
    }
  }

  private triggerPassed(): void {
    if (this.phase === 'passed' || this.phase === 'reveal') return
    for (let i = 0; i < 4; i++) {
      if (!this.clues[i]) {
        this.clues[i] = CLUE_TEXTS[i]
        const pickup = this.pickups.find((p) => p.clueIndex === i)
        if (pickup) pickup.collected = true
      }
    }
    this.phase = 'passed'
    this.slowMo = 0.35
    this.subtitle = SUBTITLES.finish
    this.audio.fanfare()
    this.audio.stopEngine()
    this.cozy = 5
    this.canClaim = false
    this.passedTimer = 0
    this.burstConfetti()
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
    const target = this.phase === 'onfoot' || this.phase === 'entering' ? this.emilie : this.car
    const look = this.phase === 'onfoot' ? 0 : 70
    const heading = this.phase === 'onfoot' ? 0 : this.car.heading
    const tx = target.x + Math.cos(heading) * look
    const ty = target.y + Math.sin(heading) * look
    this.camX += (tx - this.camX) * Math.min(1, dt * 4)
    this.camY += (ty - this.camY) * Math.min(1, dt * 4)
    const targetZoom = this.phase === 'onfoot' ? 1.05 : this.phase === 'turbo' ? 0.72 : 0.84
    this.zoom += (targetZoom - this.zoom) * Math.min(1, dt * 2)
    const targetRot = this.phase === 'onfoot' || this.phase === 'entering' ? 0 : heading - Math.PI / 2
    this.rot = lerpAngle(this.rot, targetRot, dt * 2.4)
    if (this.turboBanner > 0) this.turboBanner -= dt
  }

  private tickFx(dt: number): void {
    for (const p of this.particles) {
      p.life -= dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vy += 40 * dt
    }
    this.particles = this.particles.filter((p) => p.life > 0)
    for (const t of this.toasts) t.life -= dt
    this.toasts = this.toasts.filter((t) => t.life > 0)
    for (const f of this.floaters) {
      f.life -= dt
      f.y -= 24 * dt
    }
    this.floaters = this.floaters.filter((f) => f.life > 0)
    if (this.fridaPop) {
      this.fridaPop.life -= dt
      if (this.fridaPop.life <= 0) this.fridaPop = null
    }
    if (this.phase === 'turbo' && Math.random() < 0.4) {
      this.particles.push({
        x: this.car.x - Math.cos(this.car.heading) * 20,
        y: this.car.y - Math.sin(this.car.heading) * 20,
        vx: (Math.random() - 0.5) * 20,
        vy: (Math.random() - 0.5) * 20,
        life: 0.35,
        max: 0.35,
        size: 2,
        color: 'rgba(255,180,220,0.7)',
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
    this.audio.bark()
  }

  private pushToast(text: string): void {
    this.toasts.unshift({ id: this.toastId++, text, life: 2.4 })
  }

  private spawnFloater(text: string, x: number, y: number): void {
    this.floaters.push({ id: this.floaterId++, text, x, y, life: 1.4 })
  }

  private bumpCozy(): void {
    const got = this.clues.filter(Boolean).length + this.pickups.filter((p) => p.collected && p.kind === 'treat').length
    this.cozy = clamp(1 + Math.floor(got / 2), 1, 5)
  }

  private burstConfetti(): void {
    for (let i = 0; i < 80; i++) {
      this.particles.push({
        x: this.car.x,
        y: this.car.y,
        vx: (Math.random() - 0.5) * 220,
        vy: (Math.random() - 0.8) * 220,
        life: 2.2,
        max: 2.2,
        size: 3 + Math.random() * 3,
        color: ['#ffd56a', '#ff4f8b', '#8ec8e8', '#c44dff', '#fff'][i % 5],
        kind: 'confetti',
      })
    }
  }

  private spawnFireworks(dt: number): void {
    if (Math.random() > dt * 6) return
    const x = this.car.x + (Math.random() - 0.5) * 180
    const y = this.car.y - 80 - Math.random() * 80
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * 80,
        vy: Math.sin(a) * 80,
        life: 0.8,
        max: 0.8,
        size: 2.4,
        color: i % 2 ? '#ffd56a' : '#ff4f8b',
        kind: 'firework',
      })
    }
  }

  private radioLabel(): string {
    if (this.radio === 'sunset') return '98.1 SUNSET SYNTH FM'
    if (this.radio === 'frida') return "104.5 FRIDA'S HITS"
    if (this.radio === 'holiday') return '88.9 HOLIDAY LO-FI'
    return 'RADIO OFF'
  }
}

function clamp(n: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, n))
}

function lerpAngle(a: number, b: number, t: number): number {
  let d = b - a
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return a + d * Math.min(1, t)
}
