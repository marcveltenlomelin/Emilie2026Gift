import { STAGE_H, STAGE_W, type GameAssets } from './assets'
import { GIFT } from './acts'
import { curveAt, type OutrunState } from './outrun'
import type { Actor, Floater, PackItem, PalaceDuck, PalacePickup, Particle } from './types'
import { fridaSprite, personSprite, spriteFacesLeft } from './walk'
import type { ActId } from './acts'

export interface RenderState {
  time: number
  assets: GameAssets | null
  act: ActId
  nextAct: ActId | null
  fade: number
  phase: string
  emilie: Actor
  marc: Actor
  frida: Actor
  car: { x: number; y: number; heading: number; speed: number; scale: number; lights: boolean; occupied: boolean; flip: boolean }
  pathT: number
  clues: Array<string | null>
  particles: Particle[]
  floaters: Floater[]
  onFoot: boolean
  width: number
  height: number
  pack: PackItem[]
  carrying: boolean
  caffeine: number
  toss: { x: number; y: number; t: number } | null
  ducks: PalaceDuck[]
  palacePickups: PalacePickup[]
  honkWave: number
  launchReady: boolean
  outrun: OutrunState | null
  shake: number
  packedReady: boolean
  zoomies: number
}

export function renderGame(ctx: CanvasRenderingContext2D, s: RenderState): void {
  const { width, height } = s
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.fillStyle = '#1a120c'
  ctx.fillRect(0, 0, width, height)

  const scale = Math.min(width / STAGE_W, height / STAGE_H)
  const ox = (width - STAGE_W * scale) / 2
  const oy = (height - STAGE_H * scale) / 2
  const shakeX = s.shake > 0 ? (Math.random() - 0.5) * s.shake * 14 : 0
  const shakeY = s.shake > 0 ? (Math.random() - 0.5) * s.shake * 10 : 0
  ctx.setTransform(scale, 0, 0, scale, ox + shakeX * scale, oy + shakeY * scale)
  ctx.imageSmoothingEnabled = false

  if (!s.assets) {
    ctx.fillStyle = '#2a180c'
    ctx.fillRect(0, 0, STAGE_W, STAGE_H)
    return
  }

  const racing = (s.act === 'bridge' || s.act === 'highway1') && !!s.outrun && !s.onFoot
  if (racing && s.outrun) {
    drawOutrun(ctx, s.assets, s, s.outrun)
  } else {
    drawMap(ctx, s.assets, s.act)
    if (s.nextAct && s.fade > 0) {
      ctx.globalAlpha = 1 - Math.min(1, s.fade / 0.9)
      if (s.nextAct === 'bridge' || s.nextAct === 'highway1') drawHorizon(ctx, s.assets, s.nextAct)
      else drawMap(ctx, s.assets, s.nextAct)
      ctx.globalAlpha = 1
    }
    drawAmbient(ctx, s)
    if (s.act === 'marina') {
      drawAddressSign(ctx)
      drawPackItems(ctx, s)
    }
    if (s.act === 'palace') drawPalaceToys(ctx, s)
    if (s.act === 'mendocino' && s.phase === 'arrive') drawGiftPulse(ctx, s)
    drawActors(ctx, s)
  }

  drawParticles(ctx, s.particles)
  drawFloaters(ctx, s.floaters)

  if (s.fade > 0) {
    ctx.fillStyle = `rgba(18, 10, 6, ${Math.min(0.85, s.fade)})`
    ctx.fillRect(0, 0, STAGE_W, STAGE_H)
  }
}

function drawMap(ctx: CanvasRenderingContext2D, assets: GameAssets, act: ActId): void {
  ctx.drawImage(assets.maps[act], 0, 0, STAGE_W, STAGE_H)
}

function drawHorizon(ctx: CanvasRenderingContext2D, assets: GameAssets, act: ActId): void {
  const map = act === 'highway1' ? assets.maps.highway1 : assets.maps.bridge
  ctx.drawImage(map, 0, 0, map.width, map.height * 0.48, 0, 0, STAGE_W, 340)
}

function drawAddressSign(ctx: CanvasRenderingContext2D): void {
  const x = 640
  const y = 318
  ctx.fillStyle = '#8a5430'
  ctx.fillRect(x - 62, y - 12, 124, 22)
  ctx.strokeStyle = '#3d2414'
  ctx.lineWidth = 2
  ctx.strokeRect(x - 62, y - 12, 124, 22)
  ctx.fillStyle = '#fce8b2'
  ctx.font = '14px VT323, monospace'
  ctx.textAlign = 'center'
  ctx.fillText('2255 N Point St', x, y + 4)
}

function drawAmbient(ctx: CanvasRenderingContext2D, s: RenderState): void {
  const t = Math.max(0, s.time)
  for (let i = 0; i < 18; i++) {
    const x = (i * 97 + t * (8 + (i % 5))) % STAGE_W
    const y = 80 + ((i * 53 + Math.sin(t * 0.7 + i) * 18) % 420)
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 220, 120, 0.45)' : 'rgba(255, 236, 180, 0.28)'
    ctx.beginPath()
    ctx.arc(x, y, 1.4 + (i % 2), 0, Math.PI * 2)
    ctx.fill()
  }
}

function drawPackItems(ctx: CanvasRenderingContext2D, s: RenderState): void {
  const assets = s.assets
  if (!assets) return
  const labels = { latte: 'ICED LATTE', bag: 'WEEKENDER', bone: 'FRIDA TREAT' }
  const imgs = { latte: assets.latte, bag: assets.bag, bone: assets.bone }
  for (const item of s.pack) {
    if (item.taken) continue
    const bob = Math.sin(s.time * 4 + item.x) * 5
    const pulse = 1 + Math.sin(s.time * 5) * 0.08
    ctx.fillStyle = 'rgba(255, 214, 80, 0.28)'
    ctx.beginPath()
    ctx.arc(item.x, item.y + bob, 28 * pulse, 0, Math.PI * 2)
    ctx.fill()
    drawProp(ctx, imgs[item.id], item.x, item.y + bob, 42)
    ctx.fillStyle = '#3d2414'
    ctx.font = '16px VT323, monospace'
    ctx.textAlign = 'center'
    ctx.fillText(labels[item.id], item.x, item.y - 36 + bob)
  }

  if (s.packedReady) {
    const glow = 0.45 + Math.sin(s.time * 6) * 0.2
    ctx.strokeStyle = `rgba(255, 214, 80, ${glow})`
    ctx.lineWidth = 4
    ctx.strokeRect(s.car.x - 86, s.car.y - 70, 172, 92)
    ctx.fillStyle = '#ffe08a'
    ctx.font = '20px VT323, monospace'
    ctx.fillText('HOP IN & HIT THE ROAD! [E]', s.car.x, s.car.y - 78)
  }
}

function drawPalaceToys(ctx: CanvasRenderingContext2D, s: RenderState): void {
  const assets = s.assets
  if (!assets) return
  for (const item of s.palacePickups) {
    if (item.taken) continue
    const bob = Math.sin(s.time * 5 + item.id) * 6
    ctx.fillStyle = 'rgba(255, 214, 80, 0.3)'
    ctx.beginPath()
    ctx.arc(item.x, item.y + bob, 22, 0, Math.PI * 2)
    ctx.fill()
    if (item.kind === 'clue') {
      ctx.fillStyle = '#ffe08a'
      ctx.beginPath()
      ctx.arc(item.x, item.y + bob, 8, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#3d2414'
      ctx.font = '14px VT323, monospace'
      ctx.textAlign = 'center'
      ctx.fillText('CLUE', item.x, item.y - 18 + bob)
    } else {
      drawProp(ctx, item.kind === 'latte' ? assets.latte : assets.bone, item.x, item.y + bob, 34)
    }
  }

  for (const duck of s.ducks) {
    const hop = Math.abs(Math.sin(duck.hop)) * 8
    const flip = duck.vx < 0
    drawSprite(ctx, assets.duck, duck.x, duck.y - hop, 46, flip)
  }

  if (s.honkWave > 0) {
    const r = (1 - s.honkWave / 0.55) * 90
    ctx.strokeStyle = `rgba(255, 236, 180, ${s.honkWave})`
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(s.car.x, s.car.y, r, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = '#ffe08a'
    ctx.font = '22px VT323, monospace'
    ctx.textAlign = 'center'
    ctx.fillText('BEEP BEEP!', s.car.x, s.car.y - 70)
  }

  if (s.launchReady) {
    ctx.fillStyle = '#ffe08a'
    ctx.font = '22px VT323, monospace'
    ctx.textAlign = 'center'
    ctx.fillText('>>> LAUNCH PAD >>>', 1120, 90)
  }
}

function drawGiftPulse(ctx: CanvasRenderingContext2D, s: RenderState): void {
  const pulse = 1 + Math.sin(s.time * 3) * 0.08
  ctx.strokeStyle = 'rgba(255, 210, 80, 0.7)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.ellipse(GIFT.x, GIFT.y, 28 * pulse, 14 * pulse, 0, 0, Math.PI * 2)
  ctx.stroke()
}

function drawActors(ctx: CanvasRenderingContext2D, s: RenderState): void {
  const assets = s.assets
  if (!assets) return

  const driving = !s.onFoot && s.car.occupied
  if (!driving || s.act === 'marina' || s.act === 'mendocino') {
    drawCar(ctx, assets, s, s.act === 'marina' || s.act === 'mendocino' || s.phase === 'leaving')
  }

  if (s.onFoot) {
    const people = [
      { actor: s.frida, idle: assets.frida, h: 48, shadow: 18, frida: true },
      { actor: s.marc, idle: assets.marc, h: 94, shadow: 20, frida: false },
      { actor: s.emilie, idle: assets.emilie, h: 88, shadow: 18, frida: false },
    ]
    people.sort((a, b) => a.actor.y - b.actor.y)
    for (const person of people) {
      const img = person.frida
        ? fridaSprite(assets, person.actor)
        : personSprite(person.idle, person.idle === assets.emilie ? assets.emilieWalk : assets.marcWalk, person.actor)
      drawPerson(ctx, img, person.idle, person.actor, person.h, person.shadow)
    }
    if (s.carrying) drawProp(ctx, assets.bag, s.emilie.x, s.emilie.y - 86, 36)
    if (s.toss) {
      const t = s.toss.t
      const x = s.toss.x + (s.car.x - s.toss.x) * t
      const y = s.toss.y + (s.car.y - 30 - s.toss.y) * t - Math.sin(t * Math.PI) * 70
      drawProp(ctx, assets.bag, x, y, 34)
    }
  }

  if (driving && s.act !== 'marina' && s.act !== 'mendocino') {
    drawCar(ctx, assets, s, false)
  }
}

function drawPerson(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  idle: HTMLImageElement,
  actor: Actor,
  height: number,
  shadow: number,
): void {
  const bob = actor.moving ? Math.sin(actor.walk * 18) * 1.6 : 0
  const flip = spriteFacesLeft(img, idle, actor.facing)
  const w = (img.width / img.height) * height
  shadowOval(ctx, actor.x, actor.y + 2, shadow, 6)
  ctx.save()
  ctx.translate(actor.x, actor.y + bob)
  if (flip) ctx.scale(-1, 1)
  ctx.drawImage(img, -w / 2, -height, w, height)
  ctx.restore()
}

function drawCar(ctx: CanvasRenderingContext2D, assets: GameAssets, s: RenderState, side: boolean): void {
  const car = s.car
  if (side) {
    const w = 150
    const h = (assets.crvSide.height / assets.crvSide.width) * w
    shadowOval(ctx, car.x, car.y + 8, 52, 10)
    if (car.lights) headlight(ctx, car.x + (car.flip ? -70 : 70), car.y - 8, car.flip ? -1 : 1)
    ctx.save()
    ctx.translate(car.x, car.y)
    if (car.flip) ctx.scale(-1, 1)
    ctx.drawImage(assets.crvSide, -w / 2, -h + 10, w, h)
    ctx.restore()
    return
  }

  const h = car.scale
  const w = (assets.crvUp.width / assets.crvUp.height) * h
  shadowOval(ctx, car.x, car.y + 4, w * 0.42, 8)
  ctx.save()
  ctx.translate(car.x, car.y)
  ctx.rotate(car.heading + Math.PI / 2)
  ctx.drawImage(assets.crvUp, -w / 2, -h / 2, w, h)
  ctx.restore()
}

function drawOutrun(ctx: CanvasRenderingContext2D, assets: GameAssets, s: RenderState, run: OutrunState): void {
  const highway = s.act === 'highway1'
  drawHorizon(ctx, assets, s.act)
  if (highway) {
    const scroll = (run.z * 0.08) % 80
    ctx.fillStyle = '#1c4f6c'
    ctx.fillRect(0, 328, STAGE_W, 392)
    ctx.drawImage(assets.maps.highway1, 0, 180, 340, 540, 0, 328, 560, 392)
    ctx.drawImage(assets.maps.highway1, 820, 20, 460, 700, 720, 300 - scroll * 0.12, 560, 420)
  } else {
    const water = ctx.createLinearGradient(0, 328, 0, STAGE_H)
    water.addColorStop(0, '#2f6f98')
    water.addColorStop(1, '#143652')
    ctx.fillStyle = water
    ctx.fillRect(0, 328, STAGE_W, 392)
    ctx.strokeStyle = 'rgba(220, 236, 255, 0.28)'
    ctx.lineWidth = 2
    for (let i = 0; i < 9; i++) {
      const y = 360 + i * 38 + ((run.z * 0.04) % 38)
      ctx.beginPath()
      ctx.moveTo(20, y)
      ctx.quadraticCurveTo(180, y - 8, 340, y)
      ctx.moveTo(940, y + 10)
      ctx.quadraticCurveTo(1100, y + 2, 1260, y + 10)
      ctx.stroke()
    }
  }

  const horizon = 338
  const segments = 72
  const camZ = run.z
  const centers: number[] = [0]
  let curveX = 0
  let curveDX = 0
  for (let n = 1; n <= segments; n++) {
    const z = camZ + n * 160
    curveDX += curveAt(z, highway) * 0.28
    curveX += curveDX
    centers[n] = Math.max(-260, Math.min(260, curveX))
  }

  for (let n = segments; n >= 1; n--) {
    const p1 = project(n * 160, horizon)
    const p2 = project((n - 1) * 160, horizon)
    if (p2.y <= p1.y) continue
    const x1 = STAGE_W / 2 + centers[n] * p1.t - run.playerX * p1.half
    const x2 = STAGE_W / 2 + centers[n - 1] * p2.t - run.playerX * p2.half
    drawRoadSlice(ctx, x1, p1.y, p1.half, x2, p2.y, p2.half, n, highway)
  }

  if (!highway) {
    for (const towerZ of run.towers) {
      const dz = towerZ - camZ
      if (dz < -900 || dz > 14000) continue
      drawBridgeTower(ctx, dz, horizon, run.playerX)
    }
  }

  const sprites: Array<{ z: number; draw: () => void }> = []
  for (const pad of run.pads) {
    const dz = pad.z - camZ
    if (dz < 90 || dz > 9000) continue
    sprites.push({
      z: dz,
      draw: () => placeOnRoad(dz, pad.lane, run, centers, horizon, (sx, sy, t) => {
        const w = 18 + 46 * t
        const h = 10 + 22 * t
        ctx.fillStyle = pad.used > 0 ? '#fff4b0' : '#f0c040'
        ctx.beginPath()
        ctx.moveTo(sx, sy - h)
        ctx.lineTo(sx - w, sy)
        ctx.lineTo(sx + w, sy)
        ctx.closePath()
        ctx.fill()
      }),
    })
  }
  for (const item of run.pickups) {
    if (item.taken) continue
    const dz = item.z - camZ
    if (dz < 70 || dz > 9000) continue
    sprites.push({
      z: dz,
      draw: () => placeOnRoad(dz, item.lane, run, centers, horizon, (sx, sy, t) => {
        const size = 12 + 42 * t
        if (item.kind === 'clue') {
          ctx.fillStyle = '#ffe08a'
          ctx.beginPath()
          ctx.arc(sx, sy - size * 0.45, size * 0.38, 0, Math.PI * 2)
          ctx.fill()
        } else {
          drawProp(ctx, item.kind === 'latte' ? assets.latte : assets.bone, sx, sy, size)
        }
      }),
    })
  }
  for (const car of run.traffic) {
    const dz = car.z - camZ
    if (dz < 80 || dz > 10000) continue
    sprites.push({
      z: dz,
      draw: () => placeOnRoad(dz, car.lane, run, centers, horizon, (sx, sy, t) => {
        const size = (car.kind === 'duck' ? 16 : 28) + (car.kind === 'duck' ? 36 : 92) * t
        const img = car.kind === 'taxi' ? assets.taxi : car.kind === 'waymo' ? assets.waymo : assets.duck
        drawSprite(ctx, img, sx, sy, size, false)
      }),
    })
  }
  sprites.sort((a, b) => b.z - a.z)
  for (const sprite of sprites) sprite.draw()

  const carH = 176 + run.bounce
  const carW = (assets.crvUp.width / assets.crvUp.height) * carH
  const carX = STAGE_W / 2 + run.playerX * 8
  const carY = 648 + run.bounce
  shadowOval(ctx, carX, carY + 8, 58, 12)
  if (run.boost > 0.2 || run.turbo > 0) {
    ctx.fillStyle = 'rgba(80, 180, 255, 0.55)'
    ctx.beginPath()
    ctx.moveTo(carX - 16, carY - 8)
    ctx.lineTo(carX, carY + 28 + run.boost * 24)
    ctx.lineTo(carX + 16, carY - 8)
    ctx.fill()
    ctx.fillStyle = 'rgba(255, 210, 80, 0.7)'
    ctx.beginPath()
    ctx.moveTo(carX - 8, carY - 4)
    ctx.lineTo(carX, carY + 18 + run.boost * 16)
    ctx.lineTo(carX + 8, carY - 4)
    ctx.fill()
  }
  ctx.fillStyle = '#ff4a3a'
  ctx.fillRect(carX - 30, carY - 22, 10, 6)
  ctx.fillRect(carX + 20, carY - 22, 10, 6)
  ctx.save()
  ctx.translate(carX, carY)
  ctx.rotate(run.tilt)
  ctx.drawImage(assets.crvUp, -carW / 2, -carH + 8, carW, carH)
  ctx.restore()

  const pct = Math.round((run.z / run.track) * 100)
  ctx.fillStyle = '#fce8b2'
  ctx.fillRect(430, 676, 420, 22)
  ctx.fillStyle = '#c4884a'
  ctx.fillRect(434, 680, 412 * (run.z / run.track), 14)
  ctx.fillStyle = '#3d2414'
  ctx.font = '16px VT323, monospace'
  ctx.textAlign = 'center'
  ctx.fillText(highway ? `${Math.round(15 + (run.z / run.track) * 140)} MI` : `${pct}%  GOLDEN GATE`, 640, 692)

  if (run.z / run.track > 0.92) {
    ctx.fillStyle = '#ffe08a'
    ctx.font = '28px VT323, monospace'
    ctx.fillText(highway ? 'MENDOCINO AHEAD!' : 'HIGHWAY 1!', 640, 120)
  }
}

function drawBridgeTower(
  ctx: CanvasRenderingContext2D,
  dz: number,
  horizon: number,
  playerX: number,
): void {
  const p = project(Math.max(30, dz), horizon)
  const scale = Math.min(7.2, 420 / Math.max(70, dz))
  const h = 70 + 210 * scale
  const w = 28 + 78 * scale
  const x = STAGE_W / 2 - playerX * p.half
  const base = Math.min(p.y + 8, horizon + 90)
  const top = base - h
  const gap = w * 0.42
  ctx.fillStyle = '#c4471c'
  ctx.fillRect(x - w / 2, top, w * 0.16, h)
  ctx.fillRect(x + w / 2 - w * 0.16, top, w * 0.16, h)
  ctx.fillStyle = '#e06a32'
  ctx.fillRect(x - w / 2 + 3, top, w * 0.05, h)
  ctx.fillRect(x + w / 2 - w * 0.16 + 3, top, w * 0.05, h)
  ctx.fillStyle = '#a33816'
  for (let i = 0; i < 4; i++) {
    const y = top + h * (0.18 + i * 0.18)
    ctx.fillRect(x - w / 2, y, w, Math.max(4, h * 0.035))
  }
  ctx.fillStyle = '#d4541c'
  ctx.fillRect(x - gap / 2, top - h * 0.08, gap, h * 0.08)
  ctx.fillRect(x - w * 0.08, top - h * 0.16, w * 0.16, h * 0.1)
  if (dz < 420) {
    ctx.globalAlpha = Math.min(1, (420 - dz) / 280)
    ctx.fillStyle = '#8d2e12'
    ctx.fillRect(x - w * 0.7, 0, w * 0.22, STAGE_H)
    ctx.fillRect(x + w * 0.48, 0, w * 0.22, STAGE_H)
    ctx.globalAlpha = 1
  }
}

function project(dz: number, horizon: number): { y: number; half: number; t: number } {
  const t = 1 / (1 + Math.max(0, dz) / 420)
  const y = horizon + (728 - horizon) * t
  const half = 42 + 470 * t
  return { y, half, t }
}

function placeOnRoad(
  dz: number,
  lane: number,
  run: OutrunState,
  centers: number[],
  horizon: number,
  draw: (sx: number, sy: number, t: number) => void,
): void {
  const p = project(dz, horizon)
  const idx = Math.max(0, Math.min(centers.length - 1, Math.round(dz / 160)))
  const sx = STAGE_W / 2 + centers[idx] * p.t + lane * p.half - run.playerX * p.half
  draw(sx, p.y, p.t)
}

function drawRoadSlice(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  w1: number,
  x2: number,
  y2: number,
  w2: number,
  n: number,
  highway: boolean,
): void {
  ctx.fillStyle = n % 2 === 0 ? '#3a3a3e' : '#323236'
  quad(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2)
  ctx.fillStyle = highway ? '#d8c48a' : '#d4541c'
  const rail1 = Math.max(6, w1 * 0.08)
  const rail2 = Math.max(8, w2 * 0.08)
  quad(ctx, x1 - w1 - rail1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - rail2, y2)
  quad(ctx, x1 + w1, y1, x1 + w1 + rail1, y1, x2 + w2 + rail2, y2, x2 + w2, y2)
  if (n % 3 === 0) {
    ctx.fillStyle = '#f0e0a0'
    const mid1 = Math.max(2, w1 * 0.035)
    const mid2 = Math.max(3, w2 * 0.035)
    quad(ctx, x1 - mid1, y1, x1 + mid1, y1, x2 + mid2, y2, x2 - mid2, y2)
    quad(ctx, x1 - w1 * 0.34 - mid1, y1, x1 - w1 * 0.34 + mid1, y1, x2 - w2 * 0.34 + mid2, y2, x2 - w2 * 0.34 - mid2, y2)
    quad(ctx, x1 + w1 * 0.34 - mid1, y1, x1 + w1 * 0.34 + mid1, y1, x2 + w2 * 0.34 + mid2, y2, x2 + w2 * 0.34 - mid2, y2)
  }
}

function quad(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  x4: number,
  y4: number,
): void {
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.lineTo(x3, y3)
  ctx.lineTo(x4, y4)
  ctx.closePath()
  ctx.fill()
}

function drawProp(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, h: number): void {
  const w = (img.width / img.height) * h
  ctx.drawImage(img, x - w / 2, y - h, w, h)
}

function drawSprite(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  h: number,
  flip: boolean,
): void {
  const w = (img.width / img.height) * h
  shadowOval(ctx, x, y + 2, w * 0.32, 6)
  ctx.save()
  ctx.translate(x, y)
  if (flip) ctx.scale(-1, 1)
  ctx.drawImage(img, -w / 2, -h, w, h)
  ctx.restore()
}

function shadowOval(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
  ctx.fillStyle = 'rgba(20, 12, 8, 0.28)'
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
}

function headlight(ctx: CanvasRenderingContext2D, x: number, y: number, dir: number): void {
  const g = ctx.createRadialGradient(x, y, 2, x + dir * 36, y, 48)
  g.addColorStop(0, 'rgba(255, 236, 170, 0.55)')
  g.addColorStop(1, 'rgba(255, 236, 170, 0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse(x + dir * 28, y, 40, 16, 0, 0, Math.PI * 2)
  ctx.fill()
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max)
    ctx.fillStyle = p.color
    if (p.kind === 'heart') {
      ctx.font = '16px VT323, monospace'
      ctx.fillText('<3', p.x, p.y)
    } else if (p.kind === 'speed') {
      ctx.fillRect(p.x, p.y, 2, 18)
    } else {
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.globalAlpha = 1
}

function drawFloaters(ctx: CanvasRenderingContext2D, floaters: Floater[]): void {
  ctx.font = '22px VT323, monospace'
  ctx.textAlign = 'center'
  for (const f of floaters) {
    ctx.globalAlpha = Math.max(0, f.life / 1.1)
    ctx.fillStyle = '#3d2414'
    ctx.fillText(f.text, f.x + 1, f.y + 1)
    ctx.fillStyle = f.color
    ctx.fillText(f.text, f.x, f.y)
  }
  ctx.globalAlpha = 1
}
