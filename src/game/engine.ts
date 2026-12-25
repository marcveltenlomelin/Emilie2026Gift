import { GameAudio, RADIO_LABELS, RADIO_ORDER } from '../audio/engine'
import { loadAssets, type GameAssets } from './assets'
import {
  CLUE_TEXTS,
  GIFT,
  HIGHWAY_HINTS,
  HIGHWAY_PATH,
  MARINA_BAG,
  MARINA_BONE,
  MARINA_CAR,
  MARINA_LATTE,
  MARINA_SPAWN,
  MENDOCINO_DRIVE,
  MENDOCINO_PARK,
  PALACE_PATH,
  samplePath,
  type ActId,
  type PathPoint,
} from './acts'
import { curveAt, makeBridgeRun, makeHighwayRun, upcomingCurve, type OutrunState } from './outrun'
import type {
  Actor,
  DialogueLine,
  Floater,
  HudSnapshot,
  InputState,
  PackItem,
  PalaceDuck,
  PalacePickup,
  Particle,
  PawPrint,
  Phase,
  RadioId,
  ScoreCard,
} from './types'

const OPENING: DialogueLine[] = [
  { speaker: 'marc', text: 'Christmas morning! Frida already stole the CR-V keys. Catch her, then we pack!' },
  { speaker: 'frida', text: 'HEHE! CATCH ME!' },
]

const LOCATIONS: Record<ActId, string> = {
  marina: '2255 N Point St',
  palace: 'Palace of Fine Arts',
  bridge: 'Golden Gate Bridge',
  highway1: 'Highway 1 · Turbo',
  mendocino: '??? Coastal Overlook',
}

const ROUTE_STOPS: ActId[] = ['marina', 'palace', 'bridge', 'highway1', 'mendocino']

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

  emilie: Actor = idleActor(MARINA_SPAWN.x, MARINA_SPAWN.y)
  marc: Actor = idleActor(MARINA_SPAWN.x - 36, MARINA_SPAWN.y + 8)
  frida: Actor = idleActor(MARINA_SPAWN.x - 28, MARINA_SPAWN.y + 28)
  car = { x: MARINA_CAR.x, y: MARINA_CAR.y, heading: 0, speed: 0, scale: 76, lights: false, occupied: false, flip: false }
  pathT = 0
  lane = 0
  clickTarget: { x: number; y: number } | null = null

  input: InputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    enter: false,
    horn: false,
    boost: false,
    radio: false,
    snap: false,
    stickX: 0,
    stickY: 0,
  }
  clues: Array<string | null> = [null, null, null, null]
  nearCar = false
  nearChest = false
  dialogueQueue: DialogueLine[] = []
  dialogue: DialogueLine | null = null
  fridaPop: { text: string; life: number } | null = null
  turboBanner = 0
  particles: Particle[] = []
  floaters: Floater[] = []
  muted = false
  radio: RadioId = 'sunset'

  score = 0
  combo = 1
  bestCombo = 1
  comboTimer = 0
  ducksHonked = 0
  treats = 0
  closeCalls = 0
  polaroid = false
  shake = 0
  toast: string | null = null
  toastLife = 0

  pack: PackItem[] = freshPack()
  carrying: PackItem['id'] | null = null
  caffeine = 0
  zoomies = 0
  toss: { x: number; y: number; t: number; id: PackItem['id'] } | null = null
  peel = 0

  chase = false
  keysCaught = false
  paws: PawPrint[] = []
  biscuitToss: { x: number; y: number; tx: number; ty: number; t: number } | null = null
  chaseDir = 1
  chaseTimer = 0

  ducks: PalaceDuck[] = []
  palacePickups: PalacePickup[] = []
  honkWave = 0
  launchReady = false
  polaroidWindow = 0
  polaroidFlash = 0
  snapReady = false

  hintCard: string | null = null
  hintLife = 0
  curveSign: string | null = null

  outrun: OutrunState | null = null
  fireworks = 0

  private enterHeld = false
  private enterQueued = false
  private hornHeld = false
  private radioHeld = false
  private snapHeld = false
  private boostHeld = false
  private footTimer = 0
  private floaterId = 1
  private palaceBarked = false
  private lastWalkFrame = -1
  private chatter = 0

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
    if (!this.audio.muted && this.phase !== 'title' && this.phase !== 'boot') this.audio.setRadio(this.radio)
  }

  cycleRadio(): void {
    const idx = RADIO_ORDER.indexOf(this.radio)
    this.radio = RADIO_ORDER[(idx + 1) % RADIO_ORDER.length]
    this.audio.radioClick()
    this.audio.setRadio(this.muted ? 'mute' : this.radio)
    this.popToast(RADIO_LABELS[this.radio])
  }

  replay(): void {
    this.audio.stopEngine()
    this.audio.setRadio('mute')
    this.resetWorld()
    this.phase = 'title'
  }

  packedCount(): number {
    return this.pack.filter((item) => item.packed).length
  }

  scoreCard(): ScoreCard {
    return {
      score: this.score,
      bestCombo: this.bestCombo,
      ducksHonked: this.ducksHonked,
      treats: this.treats,
      clues: this.clues.filter(Boolean).length,
      closeCalls: this.closeCalls,
      polaroid: this.polaroid,
    }
  }

  jumpAct(act: ActId): void {
    this.dialogue = null
    this.dialogueQueue = []
    this.fridaPop = null
    this.toast = null
    this.toastLife = 0
    this.fade = 0
    this.nextAct = null
    this.act = act
    if (act === 'marina') {
      this.phase = 'onfoot'
      this.pack = freshPack()
      this.carrying = null
      this.keysCaught = false
      this.chase = true
      this.car = { x: MARINA_CAR.x, y: MARINA_CAR.y, heading: 0, speed: 0, scale: 76, lights: false, occupied: false, flip: false }
      this.emilie = idleActor(MARINA_SPAWN.x, MARINA_SPAWN.y)
      this.marc = idleActor(MARINA_SPAWN.x - 36, MARINA_SPAWN.y + 8)
      this.frida = idleActor(980, 390)
      this.frida.moving = true
      this.popFrida('HEHE! CATCH ME!')
      return
    }
    if (act === 'mendocino') {
      this.beginArrive()
      return
    }
    this.pack = this.pack.map((item) => ({ ...item, taken: true, packed: true }))
    this.keysCaught = true
    this.chase = false
    this.car.occupied = true
    this.car.lights = true
    this.pathT = act === 'palace' ? 0.18 : 0.12
    if (act === 'palace') {
      this.phase = 'driving'
      this.outrun = null
      this.spawnPalaceToys()
      this.placeCarOnPath()
    } else {
      this.phase = act === 'highway1' ? 'turbo' : 'driving'
      this.outrun = act === 'highway1' ? makeHighwayRun() : makeBridgeRun()
      this.outrun.z = this.outrun.track * this.pathT
      if (act === 'highway1') this.turboBanner = 3
    }
    this.audio.startEngine()
  }

  jumpReveal(): void {
    this.jumpAct('mendocino')
    this.dialogue = null
    this.dialogueQueue = []
    this.clues = this.clues.map((clue, i) => clue ?? CLUE_TEXTS[i])
    this.phase = 'reveal'
    this.fireworks = 3.2
  }

  debugWalk(frame: number): void {
    this.dialogue = null
    this.dialogueQueue = []
    this.phase = 'onfoot'
    this.act = 'marina'
    this.chase = false
    this.keysCaught = true
    this.emilie = { x: 520, y: 360, facing: 0, walk: frame, moving: true }
    this.marc = { x: 430, y: 372, facing: 0, walk: frame, moving: true }
    this.frida = { x: 350, y: 392, facing: 0, walk: frame, moving: true }
  }

  update(dtRaw: number): void {
    const dt = Math.min(0.033, Math.max(0, dtRaw))
    this.time += dt
    if (this.turboBanner > 0) this.turboBanner -= dt
    if (this.caffeine > 0) this.caffeine -= dt
    if (this.zoomies > 0) this.zoomies -= dt
    if (this.honkWave > 0) this.honkWave -= dt
    if (this.polaroidFlash > 0) this.polaroidFlash -= dt
    if (this.fireworks > 0) this.fireworks -= dt
    if (this.hintLife > 0) {
      this.hintLife -= dt
      if (this.hintLife <= 0) this.hintCard = null
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 8)
    if (this.comboTimer > 0) {
      this.comboTimer -= dt
      if (this.comboTimer <= 0) this.combo = 1
    }
    if (this.toastLife > 0) {
      this.toastLife -= dt
      if (this.toastLife <= 0) this.toast = null
    }
    if (this.fridaPop) {
      this.fridaPop.life -= dt
      if (this.fridaPop.life <= 0) this.fridaPop = null
    }
    this.tickParticles(dt)
    this.tickFloaters(dt)
    this.tickToss(dt)
    this.tickPaws(dt)
    this.tickBiscuit(dt)

    if (this.input.radio && !this.radioHeld && this.phase !== 'title' && this.phase !== 'boot' && this.phase !== 'reveal') {
      this.cycleRadio()
    }
    this.radioHeld = this.input.radio

    if (this.phase === 'boot' || this.phase === 'title' || this.phase === 'reveal') return

    if (this.fade > 0) {
      this.fade -= dt
      if (this.fade <= 0 && this.nextAct) this.finishTransition()
      return
    }

    if (this.dialogue) {
      const want = this.input.enter || this.input.boost || this.enterQueued
      if (want && !this.enterHeld) this.advanceDialogue()
      this.enterHeld = this.input.enter || this.input.boost
      if (!this.input.enter && !this.input.boost) this.enterQueued = false
      if (!this.dialogue && this.act === 'marina' && !this.keysCaught) this.startChase()
      return
    }

    if (this.phase === 'onfoot' || this.phase === 'arrive') this.updateFoot(dt)
    if (this.phase === 'entering') this.updateEnter(dt)
    if (this.phase === 'leaving') this.updateLeave(dt)
    if ((this.phase === 'driving' || this.phase === 'turbo') && this.act === 'palace') this.updatePalace(dt)
    if ((this.phase === 'driving' || this.phase === 'turbo') && (this.act === 'bridge' || this.act === 'highway1')) {
      this.updateOutrun(dt)
    }
    if ((this.phase === 'driving' || this.phase === 'leaving') && this.act === 'mendocino') this.updateMendocinoDrive(dt)
  }

  snapshot(): HudSnapshot {
    const packed = this.packedCount()
    const stop = Math.max(0, ROUTE_STOPS.indexOf(this.act))
    return {
      phase: this.phase,
      subtitle: this.subtitle(),
      destination: '???',
      cozyStars: 1 + this.clues.filter(Boolean).length,
      clues: this.clues,
      radio: this.radio,
      radioLabel: RADIO_LABELS[this.radio],
      muted: this.audio.muted,
      nearCar: this.nearCar,
      nearChest: this.nearChest,
      speedMph: this.speedMph(),
      progress: this.progress(),
      toast: this.toast,
      fridaPop: this.fridaPop,
      turboBanner: this.turboBanner > 0,
      canClaim: false,
      dialogue: this.dialogue,
      dayLabel: 'Fri, Dec 25',
      hearts: 1 + this.clues.filter(Boolean).length,
      location: LOCATIONS[this.act],
      score: this.score,
      combo: this.combo,
      packed,
      packedReady: packed >= 3 && this.keysCaught,
      caffeine: this.caffeine,
      carrying: this.carrying !== null,
      odometer: this.act === 'highway1' ? Math.round(15 + this.progress() * 140) : 0,
      honkHint: this.act === 'palace' && (this.phase === 'driving' || this.phase === 'turbo'),
      boostHint: this.act === 'bridge' || this.act === 'highway1',
      snapHint: this.snapReady,
      biscuitHint: this.chase,
      nitro: this.outrun?.nitro ?? 0,
      polaroid: this.polaroid,
      polaroidFlash: this.polaroidFlash > 0,
      hintCard: this.hintCard,
      curveSign: this.curveSign,
      chase: this.chase,
      scoreCard: this.scoreCard(),
      routeStop: stop,
      routeProgress: this.progress(),
      minimap: {
        player: { x: this.emilie.x, y: this.emilie.y },
        heading: 0,
        route: [],
        blips: [],
        startLabel: 'SF Marina',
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
      floaters: this.floaters,
      onFoot: this.phase === 'onfoot' || this.phase === 'arrive' || this.phase === 'entering',
      width: this.width,
      height: this.height,
      pack: this.pack,
      carrying: this.carrying,
      caffeine: this.caffeine,
      toss: this.toss,
      ducks: this.ducks,
      palacePickups: this.palacePickups,
      honkWave: this.honkWave,
      launchReady: this.launchReady,
      outrun: this.outrun,
      shake: this.shake + (this.outrun?.shake ?? 0),
      packedReady: this.packedCount() >= 3 && this.keysCaught,
      zoomies: this.zoomies,
      chase: this.chase,
      paws: this.paws,
      biscuitToss: this.biscuitToss,
      polaroidWindow: this.polaroidWindow,
      polaroidFlash: this.polaroidFlash,
      snapReady: this.snapReady,
      curveSign: this.curveSign,
      fireworks: this.fireworks,
      keysCaught: this.keysCaught,
    }
  }

  private resetWorld(): void {
    this.act = 'marina'
    this.nextAct = null
    this.fade = 0
    this.emilie = idleActor(MARINA_SPAWN.x, MARINA_SPAWN.y)
    this.marc = idleActor(MARINA_SPAWN.x - 36, MARINA_SPAWN.y + 8)
    this.frida = idleActor(MARINA_SPAWN.x - 28, MARINA_SPAWN.y + 28)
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
    this.floaters = []
    this.palaceBarked = false
    this.clickTarget = null
    this.score = 0
    this.combo = 1
    this.bestCombo = 1
    this.comboTimer = 0
    this.ducksHonked = 0
    this.treats = 0
    this.closeCalls = 0
    this.polaroid = false
    this.shake = 0
    this.toast = null
    this.pack = freshPack()
    this.carrying = null
    this.caffeine = 0
    this.zoomies = 0
    this.toss = null
    this.peel = 0
    this.chase = false
    this.keysCaught = false
    this.paws = []
    this.biscuitToss = null
    this.ducks = []
    this.palacePickups = []
    this.honkWave = 0
    this.launchReady = false
    this.polaroidWindow = 0
    this.polaroidFlash = 0
    this.snapReady = false
    this.hintCard = null
    this.curveSign = null
    this.outrun = null
    this.fireworks = 0
    this.radio = 'sunset'
  }

  private subtitle(): string {
    if (this.phase === 'onfoot') {
      if (this.chase) return 'Catch Frida! Chase her or press SPACE to toss a Golden Biscuit.'
      if (!this.keysCaught) return 'Catch Frida and get the CR-V keys!'
      if (this.packedCount() < 3) return `Pack the CR-V!  [${this.packedCount()}/3 PACKED]`
      return this.nearCar ? 'HOP IN & HIT THE ROAD!  [E]' : 'All packed! Walk to the CR-V.'
    }
    if (this.phase === 'arrive') return this.nearChest ? 'Press E or tap UNWRAP GIFT.' : 'Walk the lantern path to the gift.'
    if (this.phase === 'leaving') return 'Peeling out of the Marina!'
    if (this.act === 'palace') {
      if (this.snapReady) return 'SNAP THE POLAROID!  Press F or tap SNAP!'
      return 'Duck Parade! SPACE / HONK to beep the mallards.'
    }
    if (this.act === 'bridge') return 'Golden Gate OutRun! Close calls charge Nitro. SPACE hyper-boosts at 50%.'
    if (this.act === 'highway1') return 'Highway 1 Drift! Hold SPACE in the curves, release for mini-turbo.'
    if (this.act === 'mendocino') return 'Arriving at the coastal inn.'
    return 'A Christmas road trip.'
  }

  private advanceDialogue(): void {
    const next = this.dialogueQueue.shift() ?? null
    this.dialogue = next
    if (next) this.audio.blipTalk()
    else this.enterHeld = true
  }

  private startChase(): void {
    this.chase = true
    this.keysCaught = false
    this.frida.x = 980
    this.frida.y = 390
    this.frida.moving = true
    this.popFrida('HEHE! CATCH ME!')
    this.popMarc('Frida! The keys!')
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
    const speed = 188 * (this.caffeine > 0 ? 1.7 : 1)
    this.emilie.moving = mag > 0.12
    if (this.emilie.moving) {
      const nx = ix / Math.max(1, mag)
      const ny = iy / Math.max(1, mag)
      this.emilie.x += nx * speed * dt
      this.emilie.y += ny * speed * dt
      this.emilie.facing = Math.atan2(ny, nx)
      this.emilie.walk += dt * 1.15
      this.footTimer += dt
      if (this.footTimer > 0.22) {
        this.footTimer = 0
        this.audio.footstep()
        this.puff(this.emilie.x, this.emilie.y)
      }
      if (this.caffeine > 0) this.sparkle(this.emilie.x, this.emilie.y - 20)
    }
    this.clampWalker(this.emilie)

    if (this.chase) this.updateChase(dt)
    else if (this.zoomies > 0) {
      const a = this.time * 8
      this.frida.x = this.emilie.x + Math.cos(a) * 46
      this.frida.y = this.emilie.y + 18 + Math.sin(a) * 18
      this.frida.facing = a + Math.PI / 2
      this.frida.walk += dt
      this.frida.moving = true
      if (Math.random() < 0.2) this.heart(this.frida.x, this.frida.y - 16)
    } else {
      this.follow(this.marc, this.emilie.x - 34, this.emilie.y + 6, dt, 150)
      this.follow(this.frida, this.marc.x - 30, this.marc.y + 22, dt, 160)
    }
    this.clampWalker(this.marc)
    this.clampWalker(this.frida)
    this.maybeDust(this.marc)
    this.maybeDust(this.frida)
    this.maybeChatter(dt)

    if (this.phase === 'onfoot' && this.keysCaught) this.updatePacking()

    this.nearCar =
      this.phase === 'onfoot' &&
      this.keysCaught &&
      this.packedCount() >= 3 &&
      Math.hypot(this.emilie.x - this.car.x, this.emilie.y - this.car.y) < 130
    this.nearChest = this.phase === 'arrive' && Math.hypot(this.emilie.x - GIFT.x, this.emilie.y - GIFT.y) < 90

    const want = this.input.enter || this.enterQueued
    if (this.nearCar && want && !this.enterHeld) this.beginEnter()
    if (this.nearChest && want && !this.enterHeld) {
      this.phase = 'reveal'
      this.fireworks = 3.4
      this.audio.fanfare()
      this.audio.firework()
      this.burst(GIFT.x, GIFT.y)
      for (let i = 0; i < 8; i++) this.fireworkBurst(180 + i * 130, 90 + (i % 3) * 40)
    }
    this.enterHeld = this.input.enter
    if (!this.input.enter) this.enterQueued = false
  }

  private updateChase(dt: number): void {
    this.chaseTimer += dt
    if (this.chaseTimer > 0.85) {
      this.chaseTimer = 0
      this.chaseDir *= -1
    }
    const lure = this.biscuitToss && this.biscuitToss.t > 0.55
    const targetX = lure ? this.emilie.x : clamp(this.frida.x + this.chaseDir * 220, 120, 1160)
    const targetY = lure ? this.emilie.y : 360 + Math.sin(this.time * 3.2) * 48
    this.follow(this.frida, targetX, targetY, dt, lure ? 210 : 168)
    this.follow(this.marc, this.emilie.x - 34, this.emilie.y + 6, dt, 150)
    if (this.frida.moving && Math.random() < 0.35) {
      this.paws.push({ x: this.frida.x, y: this.frida.y + 4, life: 1.4 })
    }
    if (!this.fridaPop || this.fridaPop.life < 0.4) this.fridaPop = { text: 'HEHE! CATCH ME!', life: 1.2 }

    const wantBiscuit = this.input.horn || this.input.boost
    if (wantBiscuit && !this.hornHeld && !this.biscuitToss) {
      this.biscuitToss = { x: this.emilie.x, y: this.emilie.y - 30, tx: this.frida.x, ty: this.frida.y, t: 0 }
      this.audio.swoosh()
      this.popToast('GOLDEN BISCUIT!')
    }
    this.hornHeld = wantBiscuit

    if (Math.hypot(this.emilie.x - this.frida.x, this.emilie.y - this.frida.y) < 46) this.catchFrida()
  }

  private catchFrida(): void {
    if (!this.chase) return
    this.chase = false
    this.keysCaught = true
    this.biscuitToss = null
    this.treats += 1
    this.addScore(300, this.frida.x, this.frida.y - 20, '+300 GOT THE KEYS!')
    this.popToast('GOT THE KEYS!')
    this.popFrida('Okay okay! You win!')
    this.popMarc('Nice catch. Now let’s pack the CR-V.')
    for (let i = 0; i < 8; i++) this.heart(this.frida.x + (i - 4) * 8, this.frida.y - 18)
    this.audio.treat()
  }

  private updatePacking(): void {
    if (this.carrying) {
      if (Math.hypot(this.emilie.x - this.car.x, this.emilie.y - this.car.y) < 120) this.packCarried()
      return
    }
    for (const item of this.pack) {
      if (item.taken) continue
      if (Math.hypot(this.emilie.x - item.x, this.emilie.y - item.y) > 42) continue
      item.taken = true
      this.carrying = item.id
      this.audio.treat()
      if (item.id === 'latte') {
        this.caffeine = 5
        this.addScore(150, item.x, item.y, '+150 LATTE!')
        this.popToast('CAFFEINE ZOOM!')
        this.burst(item.x, item.y, '#ffe08a')
      } else if (item.id === 'cassette') {
        this.radio = 'outrun'
        this.audio.setRadio(this.muted ? 'mute' : 'outrun')
        this.addScore(80, item.x, item.y, 'RADIO ON!')
        this.popToast('FM 94 · OutRun Synth')
      } else {
        this.addScore(50, item.x, item.y, 'GOT THE BAG!')
      }
      break
    }
  }

  private packCarried(): void {
    if (!this.carrying) return
    const item = this.pack.find((entry) => entry.id === this.carrying)
    if (item) item.packed = true
    this.toss = { x: this.emilie.x, y: this.emilie.y - 50, t: 0, id: this.carrying }
    this.carrying = null
    this.addScore(250, this.car.x, this.car.y - 40, '+250 PACKED!')
    this.audio.swoosh()
  }

  private tickToss(dt: number): void {
    if (!this.toss) return
    this.toss.t += dt * 2.4
    if (this.toss.t >= 1) this.toss = null
  }

  private tickBiscuit(dt: number): void {
    if (!this.biscuitToss) return
    this.biscuitToss.t += dt * 1.8
    this.biscuitToss.tx = this.frida.x
    this.biscuitToss.ty = this.frida.y
    if (this.biscuitToss.t >= 1) {
      this.biscuitToss = null
      if (this.chase) this.catchFrida()
    }
  }

  private tickPaws(dt: number): void {
    for (const paw of this.paws) paw.life -= dt
    this.paws = this.paws.filter((paw) => paw.life > 0)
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
      this.audio.setRadio(this.muted ? 'mute' : this.radio)
      if (this.act === 'marina') {
        this.phase = 'leaving'
        this.car.heading = 0
        this.car.speed = 180
        this.peel = 0.8
        this.shake = 0.45
        for (let i = 0; i < 16; i++) this.smoke(this.car.x - 40, this.car.y + 10)
      }
    }
  }

  private updateLeave(dt: number): void {
    this.car.x += 260 * dt
    this.car.speed = 260
    this.spawnExhaust()
    if (this.peel > 0) {
      this.peel -= dt
      this.smoke(this.car.x - 50, this.car.y + 12)
    }
    if (this.car.x > 1360) this.startTransition('palace')
  }

  private updatePalace(dt: number): void {
    const turbo = this.input.boost || this.input.up
    const max = turbo ? 0.2 : 0.125
    const brake = (this.input.down ? 1 : 0) + Math.max(0, this.input.stickY)
    const steer = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0) + this.input.stickX
    this.car.speed += (max - this.car.speed) * Math.min(1, dt * 3)
    if (brake > 0.1) this.car.speed *= 1 - dt * 2.2
    this.car.speed = clamp(this.car.speed, 0.03, max)
    this.pathT = clamp(this.pathT + this.car.speed * dt, 0, 1)
    this.lane = clamp(this.lane + steer * 46 * dt, -22, 22)
    this.lane *= 1 - dt * 1.2
    this.placeCarOnPath()
    this.audio.setEngineSpeed(40 + this.car.speed * 200, turbo)
    this.spawnExhaust()
    this.updateDucks(dt)
    this.collectPalace()
    this.updatePolaroid(dt)

    const wantHonk = this.input.horn || (this.input.boost && !this.snapReady)
    if (wantHonk && !this.hornHeld) this.honk()
    this.hornHeld = wantHonk

    if (!this.palaceBarked && this.pathT > 0.22) {
      this.palaceBarked = true
      this.popFrida('Woof! Duck parade!')
    }

    this.launchReady = this.pathT > 0.9
    if (this.pathT >= 0.995) {
      this.awardClue(0, this.car.x, this.car.y - 30)
      this.startTransition('bridge')
    }
  }

  private updatePolaroid(dt: number): void {
    if (this.polaroid) {
      this.snapReady = false
      return
    }
    if (this.pathT > 0.46 && this.pathT < 0.62) {
      this.snapReady = true
      this.polaroidWindow = clamp((this.pathT - 0.46) / 0.16, 0, 1)
      const wantSnap = this.input.snap
      if (wantSnap && !this.snapHeld) this.takePolaroid()
      this.snapHeld = wantSnap
    } else {
      this.snapReady = false
      this.polaroidWindow = 0
      this.snapHeld = this.input.snap
    }
    void dt
  }

  takePolaroid(): void {
    if (this.polaroid || !this.snapReady) return
    const perfect = this.polaroidWindow > 0.28 && this.polaroidWindow < 0.78
    this.polaroid = true
    this.snapReady = false
    this.polaroidFlash = 0.28
    this.audio.shutter()
    this.addScore(perfect ? 500 : 250, this.car.x, this.car.y - 40, perfect ? 'PERFECT SHOT! +500' : 'SNAP! +250')
    this.popToast(perfect ? 'PERFECT SHOT!' : 'POLAROID!')
  }

  private spawnPalaceToys(): void {
    this.ducks = [0.18, 0.32, 0.48, 0.64, 0.8].map((t, id) => {
      const p = samplePath(PALACE_PATH, t)
      return {
        id,
        x: p.x + p.nx * (id % 2 === 0 ? -70 : 70),
        y: p.y + p.ny * (id % 2 === 0 ? -70 : 70),
        vx: id % 2 === 0 ? 38 : -38,
        hop: id,
        scared: 0,
        honked: false,
        babies: id % 2 === 0 ? 3 : 2,
      }
    })
    this.palacePickups = [
      { id: 0, kind: 'latte', ...offsetOnPath(0.26, -10), taken: false },
      { id: 1, kind: 'bone', ...offsetOnPath(0.4, 12), taken: false },
      { id: 2, kind: 'clue', ...offsetOnPath(0.52, 0), taken: false },
      { id: 3, kind: 'latte', ...offsetOnPath(0.68, -8), taken: false },
      { id: 4, kind: 'bone', ...offsetOnPath(0.82, 10), taken: false },
    ]
  }

  private updateDucks(dt: number): void {
    for (const duck of this.ducks) {
      duck.hop += dt * 8
      if (duck.scared > 0) {
        duck.scared -= dt
        duck.x += Math.sign(duck.vx || 1) * 90 * dt
        duck.y -= 28 * dt
        continue
      }
      duck.x += duck.vx * dt
      duck.y += Math.sin(duck.hop) * 10 * dt
      if (Math.hypot(duck.x - this.car.x, duck.y - this.car.y) < 46) {
        duck.scared = 1.1
        this.bonk('BONK!')
      }
    }
  }

  private honk(): void {
    this.honkWave = 0.55
    this.audio.doubleHonk()
    this.audio.bark()
    this.popFrida('WOOF!')
    for (const duck of this.ducks) {
      if (duck.honked) continue
      if (Math.hypot(duck.x - this.car.x, duck.y - this.car.y) > 190) continue
      duck.honked = true
      duck.scared = 1.4
      this.ducksHonked += 1
      this.addScore(150, duck.x, duck.y - 20, '+150 DUCK FRIEND!')
      this.heart(duck.x, duck.y - 18)
      for (let i = 0; i < duck.babies; i++) this.heart(duck.x + 16 + i * 10, duck.y - 8)
    }
  }

  private collectPalace(): void {
    for (const item of this.palacePickups) {
      if (item.taken) continue
      if (Math.hypot(item.x - this.car.x, item.y - this.car.y) > 50) continue
      item.taken = true
      if (item.kind === 'clue') this.awardClue(0, item.x, item.y)
      else if (item.kind === 'bone') {
        this.treats += 1
        this.addScore(100, item.x, item.y, '+100 TREAT!')
        this.audio.treat()
      } else {
        this.addScore(100, item.x, item.y, '+100 LATTE!')
        this.audio.treat()
      }
    }
  }

  private updateOutrun(dt: number): void {
    const run = this.outrun
    if (!run) return
    const highway = this.act === 'highway1'
    const steer = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0) + this.input.stickX
    const boosting = this.input.up
    const space = this.input.boost || this.input.horn
    const curve = curveAt(run.z, highway)
    run.playerX = clamp(run.playerX + steer * 1.35 * dt - curve * 0.05 * dt, -0.72, 0.72)
    run.tilt += (steer * 0.18 - run.tilt) * Math.min(1, dt * 8)
    run.bounce = Math.sin(this.time * (boosting || run.hyper > 0 ? 22 : 14)) * (boosting || run.hyper > 0 ? 3.2 : 1.6)

    if (highway) {
      const curveInfo = upcomingCurve(run.z)
      this.curveSign = curveInfo?.sign ?? null
      const drifting = space && Math.abs(steer) > 0.2 && Math.abs(curve) > 0.8
      if (drifting) {
        run.drift = Math.min(1, run.drift + dt * 1.15)
        run.driftHeld = true
        const color = run.drift > 0.78 ? '#c070ff' : run.drift > 0.42 ? '#ff9a3c' : '#4aa3ff'
        this.spark(520 + run.playerX * 80, 620, color)
        this.spark(560 + run.playerX * 80, 624, color)
      } else {
        if (run.driftHeld && run.drift > 0.38) {
          run.turbo = 0.95
          this.addScore(300, 640, 560, '+300 DRIFT BOOST!')
          this.audio.boost()
          this.shake = 0.28
        }
        run.driftHeld = false
        run.drift = Math.max(0, run.drift - dt * 2.4)
      }
    } else {
      this.curveSign = null
      run.nitro = clamp(run.nitro + dt * 4.5, 0, 100)
      if (space && !this.boostHeld && run.nitro >= 50) {
        run.nitro -= 50
        run.hyper = 1.6
        run.boost = 1
        this.shake = 0.7
        this.audio.hyperBoost()
        this.popToast('HYPER-BOOST!')
        this.addScore(200, 640, 540, 'HYPER-BOOST!')
      }
      this.boostHeld = space
    }

    if (boosting || space) run.boost = Math.min(1, run.boost + dt * 3)
    else run.boost = Math.max(0, run.boost - dt * 2.4)
    if (run.turbo > 0) run.turbo -= dt
    if (run.hyper > 0) run.hyper -= dt

    const cruise = highway ? 2100 : 2300
    const target = cruise + run.boost * 900 + run.turbo * 800 + run.hyper * 1400
    run.speed += (target - run.speed) * Math.min(1, dt * 3)
    if (this.input.down) run.speed *= 1 - dt * 1.6
    run.z = Math.min(run.track, run.z + run.speed * dt)
    this.pathT = run.z / run.track
    this.car.speed = run.speed / 40
    this.audio.setEngineSpeed(50 + run.speed * 0.03, boosting || run.turbo > 0 || run.hyper > 0)
    if (boosting || run.hyper > 0) this.speedLine()
    if (run.hyper > 0) this.speedLine()

    for (const pad of run.pads) {
      if (pad.used > 0) {
        pad.used -= dt
        continue
      }
      if (Math.abs(pad.z - run.z) < 280 && Math.abs(pad.lane - run.playerX) < 0.34) {
        pad.used = 1.2
        run.turbo = 0.9
        run.boost = 1
        run.nitro = clamp(run.nitro + 12, 0, 100)
        this.shake = 0.35
        this.addScore(120, 640, 540, 'BOOST!')
        this.audio.boost()
      }
    }

    for (const item of run.pickups) {
      if (item.taken) continue
      if (Math.abs(item.z - run.z) > 260) continue
      if (Math.abs(item.lane - run.playerX) > 0.36) continue
      item.taken = true
      if (item.kind === 'envelope' && item.hint) {
        this.hintCard = item.hint
        this.hintLife = 3.4
        const idx = HIGHWAY_HINTS.indexOf(item.hint as (typeof HIGHWAY_HINTS)[number])
        if (idx >= 0) this.awardClue(Math.min(3, idx + 1), 640, 420)
        this.addScore(220, 640, 400, 'MYSTERY CLUE!')
        this.audio.clue()
      } else if (item.kind === 'clue' && item.clueIndex !== undefined) this.awardClue(item.clueIndex, 640, 420)
      else if (item.kind === 'bone') {
        this.treats += 1
        this.addScore(100, 640, 430, '+100 TREAT!')
        this.audio.treat()
      } else {
        this.addScore(100, 640, 430, '+100 LATTE!')
        this.audio.treat()
      }
    }

    for (const car of run.traffic) {
      if (car.hit > 0) {
        car.hit -= dt
        continue
      }
      const dz = Math.abs(car.z - run.z)
      const dx = Math.abs(car.lane - run.playerX)
      if (dz > 240) continue
      if (dx < 0.34) {
        car.hit = 1.1
        run.playerX = clamp(run.playerX + (run.playerX >= car.lane ? 0.28 : -0.28), -0.92, 0.92)
        this.bonk(car.kind === 'waymo' ? 'WHOA! WAYMO!' : car.kind === 'duck' ? 'BONK!' : 'WHOA! TAXI!')
      } else if (!car.close && dx < 0.56 && this.act === 'bridge') {
        car.close = true
        this.closeCalls += 1
        run.nitro = clamp(run.nitro + 25, 0, 100)
        this.addScore(250, 640, 500, '+250 CLOSE CALL!!')
        this.spark(640 + run.playerX * 40, 600, '#7ad0ff')
        this.spark(660 + run.playerX * 40, 608, '#ffe08a')
        this.audio.boost()
      }
    }

    for (const fog of run.fog) {
      fog.lane += Math.sin(this.time * fog.drift + fog.id) * dt * 0.18
      fog.lane = clamp(fog.lane, -0.7, 0.7)
      if (fog.hit > 0) {
        fog.hit -= dt
        continue
      }
      if (Math.abs(fog.z - run.z) > 260) continue
      if (Math.abs(fog.lane - run.playerX) > fog.width) continue
      if (run.hyper > 0) {
        fog.hit = 1.4
        this.popToast('FOG BLAST!')
        continue
      }
      fog.hit = 1.1
      run.speed *= 0.72
      this.popToast('KARL THE FOG!')
      this.shake = 0.25
    }

    if (run.z >= run.track - 40) {
      run.finish = true
      if (this.act === 'bridge') {
        this.awardClue(1, 640, 360)
        this.startTransition('highway1')
      } else {
        this.hintCard = '155 MILES · DESTINATION REACHED!'
        this.hintLife = 2.4
        this.startTransition('mendocino')
      }
    }
  }

  private updateMendocinoDrive(dt: number): void {
    this.car.speed = 0.12
    this.pathT = clamp(this.pathT + this.car.speed * dt, 0, 1)
    this.placeCarOnPath()
    this.spawnExhaust()
    if (this.pathT >= 0.995) this.beginArrive()
  }

  private currentPath(): PathPoint[] {
    if (this.act === 'palace') return PALACE_PATH
    if (this.act === 'highway1') return HIGHWAY_PATH
    return MENDOCINO_DRIVE
  }

  placeCarOnPath(): void {
    const p = samplePath(this.currentPath(), this.pathT)
    this.car.scale = this.act === 'highway1' ? 70 : 76
    const halfH = this.act === 'mendocino' ? 42 : this.car.scale * 0.52
    const halfW = this.act === 'mendocino' ? 78 : this.car.scale * 0.42
    this.car.x = clamp(p.x + p.nx * this.lane, halfW + 4, 1280 - halfW - 4)
    this.car.y = clamp(p.y + p.ny * this.lane, halfH + 4, 720 - halfH - 4)
    this.car.heading = p.heading
    this.car.flip = this.act === 'mendocino' && Math.cos(p.heading) < 0
  }

  private awardClue(index: number, x: number, y: number): void {
    if (this.clues[index]) return
    this.clues[index] = CLUE_TEXTS[index] ?? HIGHWAY_HINTS[0]
    this.addScore(300, x, y, `CLUE ${index + 1}!`)
    this.audio.clue()
    this.fridaPop = { text: this.clues[index] ?? 'Clue!', life: 2.6 }
  }

  private addScore(base: number, x: number, y: number, label: string): void {
    if (this.comboTimer <= 0) this.combo = 1
    else this.combo = this.combo === 1 ? 2 : this.combo === 2 ? 3 : 5
    this.comboTimer = 3.4
    this.bestCombo = Math.max(this.bestCombo, this.combo)
    const gained = base * this.combo
    this.score += gained
    this.floaters.push({
      id: this.floaterId++,
      text: this.combo > 1 ? `${label}  x${this.combo}` : label,
      x,
      y,
      life: 1.1,
      color: '#ffe08a',
    })
    this.burst(x, y)
  }

  private bonk(text: string): void {
    this.shake = 0.55
    this.combo = 1
    this.comboTimer = 0
    this.popToast(text)
    this.audio.bump()
    this.audio.bark()
    this.popFrida('WOOF!')
  }

  private popToast(text: string): void {
    this.toast = text
    this.toastLife = 1.3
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
    this.launchReady = false
    this.snapReady = false
    this.curveSign = null
    if (next === 'palace') {
      this.phase = 'driving'
      this.outrun = null
      this.spawnPalaceToys()
      this.placeCarOnPath()
    } else if (next === 'bridge') {
      this.phase = 'driving'
      this.outrun = makeBridgeRun()
      this.audio.setRadio(this.muted ? 'mute' : 'outrun')
      this.radio = this.muted ? this.radio : 'outrun'
    } else if (next === 'highway1') {
      this.phase = 'turbo'
      this.turboBanner = 3.2
      this.outrun = makeHighwayRun()
    } else if (next === 'mendocino') {
      this.phase = 'driving'
      this.outrun = null
      this.placeCarOnPath()
    }
    this.car.occupied = true
    this.car.lights = true
  }

  private beginArrive(): void {
    this.act = 'mendocino'
    this.phase = 'arrive'
    this.turboBanner = 0
    this.fridaPop = null
    this.outrun = null
    this.car.occupied = false
    this.car.lights = false
    this.car.x = MENDOCINO_PARK.x
    this.car.y = MENDOCINO_PARK.y
    this.car.heading = Math.PI
    this.car.flip = true
    this.car.scale = 76
    this.emilie = idleActor(MENDOCINO_PARK.x - 40, MENDOCINO_PARK.y + 28, Math.PI)
    this.marc = idleActor(MENDOCINO_PARK.x - 70, MENDOCINO_PARK.y + 34, Math.PI)
    this.frida = idleActor(MENDOCINO_PARK.x - 54, MENDOCINO_PARK.y + 52, Math.PI)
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
    ent.moving = d > 3
    if (ent.moving) {
      ent.x += (dx / d) * Math.min(d, speed * dt)
      ent.y += (dy / d) * Math.min(d, speed * dt)
      ent.facing = Math.atan2(dy, dx)
      ent.walk += dt
    }
  }

  private maybeDust(actor: Actor): void {
    if (!actor.moving) return
    const frame = Math.floor(actor.walk * 9)
    if (frame !== this.lastWalkFrame && Math.random() < 0.4) this.puff(actor.x, actor.y)
    this.lastWalkFrame = frame
  }

  private maybeChatter(dt: number): void {
    if (this.phase !== 'onfoot' && this.phase !== 'arrive') return
    if (this.dialogue || this.chase) return
    this.chatter += dt
    if (this.chatter < 5.5) return
    this.chatter = 0
    if (this.act === 'marina') this.popMarc(this.carrying ? 'Toss it in the CR-V!' : 'Grab the glowing stuff!')
    else if (this.act === 'mendocino') this.popFrida('Almost there!')
  }

  private popFrida(text: string): void {
    this.fridaPop = { text, life: 3 }
    this.audio.bark()
  }

  private popMarc(text: string): void {
    this.floaters.push({
      id: this.floaterId++,
      text,
      x: this.marc.x,
      y: this.marc.y - 78,
      life: 1.6,
      color: '#fce8b2',
    })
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

  private puff(x: number, y: number): void {
    for (let i = 0; i < 3; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y + 2,
        vx: (Math.random() - 0.5) * 18,
        vy: -8 - Math.random() * 10,
        life: 0.35,
        max: 0.35,
        size: 2 + Math.random() * 2,
        color: 'rgba(214, 186, 140, 0.8)',
        kind: 'dust',
      })
    }
  }

  private sparkle(x: number, y: number): void {
    if (Math.random() > 0.4) return
    this.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 20,
      vy: -20,
      life: 0.4,
      max: 0.4,
      size: 2,
      color: '#ffe08a',
      kind: 'spark',
    })
  }

  private heart(x: number, y: number): void {
    this.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 12,
      vy: -24,
      life: 0.7,
      max: 0.7,
      size: 4,
      color: '#e05070',
      kind: 'heart',
    })
  }

  private smoke(x: number, y: number): void {
    this.particles.push({
      x,
      y,
      vx: -30 - Math.random() * 20,
      vy: -10 - Math.random() * 16,
      life: 0.5,
      max: 0.5,
      size: 5,
      color: 'rgba(220,220,220,0.7)',
      kind: 'smoke',
    })
  }

  private spark(x: number, y: number, color: string): void {
    this.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 40,
      vy: 20 + Math.random() * 20,
      life: 0.28,
      max: 0.28,
      size: 2.4,
      color,
      kind: 'spark',
    })
  }

  private speedLine(): void {
    if (Math.random() > 0.5) return
    this.particles.push({
      x: 200 + Math.random() * 880,
      y: 200 + Math.random() * 360,
      vx: 0,
      vy: 280,
      life: 0.18,
      max: 0.18,
      size: 2,
      color: 'rgba(255, 230, 160, 0.7)',
      kind: 'speed',
    })
  }

  private burst(x: number, y: number, color = '#ffe08a'): void {
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * 2 * i) / 10
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * 70,
        vy: Math.sin(a) * 70,
        life: 0.45,
        max: 0.45,
        size: 3,
        color,
        kind: 'spark',
      })
    }
  }

  private fireworkBurst(x: number, y: number): void {
    const colors = ['#ffe08a', '#ff7a59', '#7ad0ff', '#f0d060', '#fff6d8']
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * 2 * i) / 16
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * (50 + Math.random() * 40),
        vy: Math.sin(a) * (50 + Math.random() * 40),
        life: 0.9,
        max: 0.9,
        size: 3,
        color: colors[i % colors.length],
        kind: 'firework',
      })
    }
  }

  private tickParticles(dt: number): void {
    for (const p of this.particles) {
      p.life -= dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      if (p.kind === 'firework') p.vy += 40 * dt
    }
    this.particles = this.particles.filter((p) => p.life > 0)
  }

  private tickFloaters(dt: number): void {
    for (const f of this.floaters) {
      f.life -= dt
      f.y -= 28 * dt
    }
    this.floaters = this.floaters.filter((f) => f.life > 0)
  }

  private speedMph(): number {
    if (this.outrun) {
      const run = this.outrun
      const cruise = this.act === 'highway1' ? 2100 : 2300
      const t = clamp((run.speed - cruise * 0.7) / (cruise * 0.9), 0, 1)
      const mph = 55 + t * 70 + (run.hyper > 0 ? 18 : 0)
      return Math.round(clamp(mph, 55, 125))
    }
    return Math.round(Math.abs(this.car.speed) * 0.55)
  }

  private progress(): number {
    if (this.outrun) return this.outrun.z / this.outrun.track
    return this.pathT
  }
}

function idleActor(x: number, y: number, facing = 0): Actor {
  return { x, y, facing, walk: 0, moving: false }
}

function freshPack(): PackItem[] {
  return [
    { id: 'latte', x: MARINA_LATTE.x, y: MARINA_LATTE.y, taken: false, packed: false },
    { id: 'bag', x: MARINA_BAG.x, y: MARINA_BAG.y, taken: false, packed: false },
    { id: 'cassette', x: MARINA_BONE.x, y: MARINA_BONE.y, taken: false, packed: false },
  ]
}

function offsetOnPath(t: number, lane: number): { x: number; y: number } {
  const p = samplePath(PALACE_PATH, t)
  return { x: p.x + p.nx * lane, y: p.y + p.ny * lane }
}

function clamp(n: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, n))
}
