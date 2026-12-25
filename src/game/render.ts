import { STAGE_H, STAGE_W, type GameAssets } from './assets'
import { GIFT } from './acts'
import { curveAt, type OutrunState } from './outrun'
import type { Actor, Floater, PackItem, PalaceDuck, PalacePickup, Particle, PawPrint } from './types'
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
  carrying: PackItem['id'] | null
  caffeine: number
  toss: { x: number; y: number; t: number; id: PackItem['id'] } | null
  ducks: PalaceDuck[]
  palacePickups: PalacePickup[]
  honkWave: number
  launchReady: boolean
  outrun: OutrunState | null
  shake: number
  packedReady: boolean
  zoomies: number
  chase: boolean
  paws: PawPrint[]
  biscuitToss: { x: number; y: number; tx: number; ty: number; t: number } | null
  polaroidWindow: number
  polaroidFlash: number
  snapReady: boolean
  curveSign: string | null
  fireworks: number
  keysCaught: boolean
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
      drawPaws(ctx, s)
      if (s.keysCaught) drawPackItems(ctx, s)
    }
    if (s.act === 'palace') drawPalaceToys(ctx, s)
    if (s.act === 'mendocino' && s.phase === 'arrive') drawGiftPulse(ctx, s)
    drawActors(ctx, s)
    if (s.act === 'palace') drawPolaroidReticle(ctx, s)
    if (s.fireworks > 0) drawFireworks(ctx, s)
  }

  drawParticles(ctx, s.particles)
  drawFloaters(ctx, s.floaters)
  if (s.polaroidFlash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.85, s.polaroidFlash * 3)})`
    ctx.fillRect(0, 0, STAGE_W, STAGE_H)
  }

  if (s.fade > 0) {
    ctx.fillStyle = `rgba(18, 10, 6, ${Math.min(0.85, s.fade)})`
    ctx.fillRect(0, 0, STAGE_W, STAGE_H)
  }
}

function drawMap(ctx: CanvasRenderingContext2D, assets: GameAssets, act: ActId): void {
  ctx.drawImage(assets.maps[act], 0, 0, STAGE_W, STAGE_H)
}

function drawHorizon(ctx: CanvasRenderingContext2D, assets: GameAssets, act: ActId): void {
  const sky = act === 'highway1' ? assets.skyHighway : assets.skyBridge
  const smoothing = ctx.imageSmoothingEnabled
  ctx.imageSmoothingEnabled = true
  ctx.drawImage(sky, 0, 0, STAGE_W, STAGE_H)
  ctx.imageSmoothingEnabled = smoothing
}

function outrunHorizon(highway: boolean): number {
  return Math.round(STAGE_H * (highway ? 0.57 : 0.56))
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
  const labels = { latte: 'ICED LATTE', bag: 'WEEKENDER', cassette: 'ROAD TAPE' }
  for (const item of s.pack) {
    if (item.taken) continue
    const bob = Math.sin(s.time * 4 + item.x) * 5
    const pulse = 1 + Math.sin(s.time * 5) * 0.08
    ctx.fillStyle = 'rgba(255, 214, 80, 0.28)'
    ctx.beginPath()
    ctx.arc(item.x, item.y + bob, 28 * pulse, 0, Math.PI * 2)
    ctx.fill()
    if (item.id === 'cassette') drawCassette(ctx, item.x, item.y + bob)
    else drawProp(ctx, item.id === 'latte' ? assets.latte : assets.bag, item.x, item.y + bob, 42)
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
    const hop = Math.abs(Math.sin(duck.hop)) * (duck.scared > 0 ? 16 : 8)
    const flip = duck.vx < 0
    drawSprite(ctx, assets.duck, duck.x, duck.y - hop, 46, flip)
    for (let i = 0; i < duck.babies; i++) {
      const bx = duck.x - Math.sign(duck.vx || 1) * (18 + i * 14)
      const by = duck.y + 8 - Math.abs(Math.sin(duck.hop + i)) * 6
      drawSprite(ctx, assets.duck, bx, by, 24, flip)
    }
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
      { actor: s.frida, idle: assets.frida, h: s.chase ? 58 : 48, shadow: 18, frida: true },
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
    if (s.carrying) drawCarried(ctx, assets, s.carrying, s.emilie.x, s.emilie.y - 86)
    if (s.toss) {
      const t = s.toss.t
      const x = s.toss.x + (s.car.x - s.toss.x) * t
      const y = s.toss.y + (s.car.y - 30 - s.toss.y) * t - Math.sin(t * Math.PI) * 70
      drawCarried(ctx, assets, s.toss.id, x, y)
    }
    if (s.chase) drawKeys(ctx, s.frida.x + 16, s.frida.y - 28)
    if (s.biscuitToss) {
      const t = s.biscuitToss.t
      const x = s.biscuitToss.x + (s.biscuitToss.tx - s.biscuitToss.x) * t
      const y = s.biscuitToss.y + (s.biscuitToss.ty - s.biscuitToss.y) * t - Math.sin(t * Math.PI) * 50
      drawProp(ctx, assets.bone, x, y, 28)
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

  const horizon = outrunHorizon(highway)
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

  if (highway) {
    drawHighwayRedwoods(ctx, run, centers, horizon)
  } else {
    drawSuspensionCables(ctx, run, centers, horizon)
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
        if (item.kind === 'clue' || item.kind === 'envelope') {
          ctx.fillStyle = item.kind === 'envelope' ? '#f0d060' : '#ffe08a'
          ctx.beginPath()
          ctx.arc(sx, sy - size * 0.45, size * 0.38, 0, Math.PI * 2)
          ctx.fill()
          if (item.kind === 'envelope') {
            ctx.fillStyle = '#8a5430'
            ctx.fillRect(sx - size * 0.28, sy - size * 0.62, size * 0.56, size * 0.38)
            ctx.fillStyle = '#fce8b2'
            ctx.fillRect(sx - size * 0.22, sy - size * 0.56, size * 0.44, size * 0.26)
          }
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
  for (const fog of run.fog) {
    const dz = fog.z - camZ
    if (dz < 80 || dz > 10000) continue
    sprites.push({
      z: dz,
      draw: () => placeOnRoad(dz, fog.lane, run, centers, horizon, (sx, sy, t) => {
        const w = 40 + 160 * t
        const h = 18 + 70 * t
        ctx.fillStyle = `rgba(236, 240, 244, ${0.28 + 0.28 * t})`
        ctx.beginPath()
        ctx.ellipse(sx, sy - h * 0.4, w, h, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.beginPath()
        ctx.ellipse(sx - w * 0.3, sy - h * 0.2, w * 0.55, h * 0.7, 0, 0, Math.PI * 2)
        ctx.fill()
      }),
    })
    if (dz > 900 && dz < 2800) {
      ctx.fillStyle = '#fce8b2'
      ctx.font = '18px VT323, monospace'
      ctx.textAlign = 'center'
      ctx.fillText('FOG AHEAD', 640, 150)
    }
  }
  sprites.sort((a, b) => b.z - a.z)
  for (const sprite of sprites) sprite.draw()

  const carH = 176 + run.bounce
  const carW = (assets.crvUp.width / assets.crvUp.height) * carH
  const carX = STAGE_W / 2 + run.playerX * 8
  const carY = 648 + run.bounce
  shadowOval(ctx, carX, carY + 8, 58, 12)
  if (run.boost > 0.2 || run.turbo > 0 || run.hyper > 0) {
    const flame = run.hyper > 0 ? 42 : 24
    ctx.fillStyle = run.hyper > 0 ? 'rgba(80, 180, 255, 0.75)' : 'rgba(80, 180, 255, 0.55)'
    ctx.beginPath()
    ctx.moveTo(carX - 16, carY - 8)
    ctx.lineTo(carX, carY + 28 + run.boost * flame)
    ctx.lineTo(carX + 16, carY - 8)
    ctx.fill()
    ctx.fillStyle = 'rgba(255, 210, 80, 0.8)'
    ctx.beginPath()
    ctx.moveTo(carX - 8, carY - 4)
    ctx.lineTo(carX, carY + 18 + run.boost * (flame * 0.7))
    ctx.lineTo(carX + 8, carY - 4)
    ctx.fill()
  }
  if (highway && run.drift > 0.2) {
    const color = run.drift > 0.78 ? '#c070ff' : run.drift > 0.42 ? '#ff9a3c' : '#4aa3ff'
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(carX - 34, carY + 10, 8 + run.drift * 10, 0, Math.PI * 2)
    ctx.arc(carX + 34, carY + 10, 8 + run.drift * 10, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fff6d8'
    ctx.beginPath()
    ctx.arc(carX - 34, carY + 10, 3 + run.drift * 3, 0, Math.PI * 2)
    ctx.arc(carX + 34, carY + 10, 3 + run.drift * 3, 0, Math.PI * 2)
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
    ctx.fillText(highway ? '155 MILES · DESTINATION REACHED!' : 'HIGHWAY 1!', 640, 120)
  }
}

function drawBridgeTower(
  ctx: CanvasRenderingContext2D,
  dz: number,
  horizon: number,
  playerX: number,
): void {
  const p = project(Math.max(30, dz), horizon)
  const scale = Math.min(8.4, 520 / Math.max(64, dz))
  const h = 90 + 250 * scale
  const w = 36 + 96 * scale
  const x = STAGE_W / 2 - playerX * p.half
  const base = p.y + 6
  const top = base - h
  const gap = w * 0.46
  const leg = Math.max(8, w * 0.15)

  ctx.fillStyle = '#8d2e12'
  ctx.fillRect(x - w / 2 - 3, top, leg + 4, h)
  ctx.fillRect(x + w / 2 - leg - 1, top, leg + 4, h)
  ctx.fillStyle = '#c4471c'
  ctx.fillRect(x - w / 2, top, leg, h)
  ctx.fillRect(x + w / 2 - leg, top, leg, h)
  ctx.fillStyle = '#e06a32'
  ctx.fillRect(x - w / 2 + 3, top, Math.max(3, leg * 0.28), h)
  ctx.fillRect(x + w / 2 - leg + 3, top, Math.max(3, leg * 0.28), h)

  ctx.fillStyle = '#a33816'
  for (let i = 0; i < 5; i++) {
    const y = top + h * (0.14 + i * 0.15)
    ctx.fillRect(x - w / 2, y, w, Math.max(5, h * 0.032))
    ctx.fillStyle = '#d4541c'
    ctx.fillRect(x - w / 2, y, w, Math.max(2, h * 0.01))
    ctx.fillStyle = '#a33816'
  }

  ctx.fillStyle = '#d4541c'
  ctx.fillRect(x - gap / 2, top - h * 0.07, gap, h * 0.07)
  ctx.fillStyle = '#e06a32'
  ctx.fillRect(x - w * 0.1, top - h * 0.16, w * 0.2, h * 0.1)
  ctx.fillStyle = '#f0a060'
  ctx.fillRect(x - w * 0.04, top - h * 0.2, w * 0.08, h * 0.05)

  if (dz < 460) {
    ctx.globalAlpha = Math.min(1, (460 - dz) / 300)
    ctx.fillStyle = '#8d2e12'
    ctx.fillRect(x - w * 0.72, 0, w * 0.24, STAGE_H)
    ctx.fillRect(x + w * 0.48, 0, w * 0.24, STAGE_H)
    ctx.fillStyle = '#c4471c'
    ctx.fillRect(x - w * 0.68, 0, w * 0.08, STAGE_H)
    ctx.fillRect(x + w * 0.6, 0, w * 0.08, STAGE_H)
    ctx.globalAlpha = 1
  }
}

function drawSuspensionCables(
  ctx: CanvasRenderingContext2D,
  run: OutrunState,
  centers: number[],
  horizon: number,
): void {
  const left: Array<{ x: number; y: number; deck: number }> = []
  const right: Array<{ x: number; y: number; deck: number }> = []
  for (let n = 72; n >= 1; n--) {
    const dz = n * 160
    const z = run.z + dz
    const p = project(dz, horizon)
    const cx = STAGE_W / 2 + centers[n] * p.t - run.playerX * p.half
    const lift = cableLift(z, run.towers)
    const rise = (28 + 210 * p.t) * (0.28 + 0.72 * lift)
    left.push({ x: cx - p.half * 1.02, y: p.y - rise, deck: p.y })
    right.push({ x: cx + p.half * 1.02, y: p.y - rise, deck: p.y })
  }

  const strokeCable = (pts: Array<{ x: number; y: number; deck: number }>) => {
    ctx.strokeStyle = '#f0a060'
    ctx.lineWidth = 2.4
    ctx.beginPath()
    pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)))
    ctx.stroke()
    ctx.strokeStyle = '#8d2e12'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y + 2) : ctx.lineTo(pt.x, pt.y + 2)))
    ctx.stroke()
    ctx.strokeStyle = 'rgba(196, 71, 28, 0.85)'
    ctx.lineWidth = 1.4
    for (let i = 0; i < pts.length; i += 2) {
      ctx.beginPath()
      ctx.moveTo(pts[i].x, pts[i].y)
      ctx.lineTo(pts[i].x, pts[i].deck - 4)
      ctx.stroke()
    }
  }
  strokeCable(left)
  strokeCable(right)
}

function cableLift(z: number, towers: number[]): number {
  let nearest = Infinity
  for (const tower of towers) nearest = Math.min(nearest, Math.abs(z - tower))
  const u = Math.min(1, nearest / 7800)
  return 1 - u * u
}

function drawHighwayRedwoods(
  ctx: CanvasRenderingContext2D,
  run: OutrunState,
  centers: number[],
  horizon: number,
): void {
  const spacing = 380
  const first = Math.floor(run.z / spacing) * spacing
  const trees: Array<{ dz: number; side: number }> = []
  for (let i = 18; i >= 1; i--) {
    const z = first + i * spacing
    trees.push({ dz: z - run.z, side: i % 3 === 0 ? 1.28 : 1.16 })
  }
  for (const tree of trees) {
    if (tree.dz < 80 || tree.dz > 9000) continue
    const p = project(tree.dz, horizon)
    const idx = Math.max(0, Math.min(centers.length - 1, Math.round(tree.dz / 160)))
    const x = STAGE_W / 2 + centers[idx] * p.t + tree.side * p.half - run.playerX * p.half
    drawRedwood(ctx, x, p.y + 4, p.t)
  }
}

function drawRedwood(ctx: CanvasRenderingContext2D, x: number, y: number, t: number): void {
  const h = 36 + 210 * t
  const trunkW = Math.max(3, 5 + 12 * t)
  ctx.fillStyle = '#4a2a16'
  ctx.fillRect(x - trunkW / 2, y - h * 0.34, trunkW, h * 0.34)
  ctx.fillStyle = '#6a3c1c'
  ctx.fillRect(x - trunkW * 0.15, y - h * 0.34, Math.max(1, trunkW * 0.28), h * 0.34)
  for (let i = 0; i < 5; i++) {
    const top = y - h + i * h * 0.13
    const width = (16 + 58 * t) * (0.38 + i * 0.16)
    ctx.fillStyle = i % 2 === 0 ? '#1b4a28' : '#246334'
    ctx.beginPath()
    ctx.moveTo(x, top)
    ctx.lineTo(x - width / 2, top + h * 0.26)
    ctx.lineTo(x + width / 2, top + h * 0.26)
    ctx.closePath()
    ctx.fill()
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
  if (highway) {
    const grass1 = Math.max(10, w1 * 0.22)
    const grass2 = Math.max(14, w2 * 0.22)
    ctx.fillStyle = n % 2 === 0 ? '#3f7a38' : '#356c32'
    quad(ctx, x1 - w1 - grass1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - grass2, y2)
    quad(ctx, x1 + w1, y1, x1 + w1 + grass1, y1, x2 + w2 + grass2, y2, x2 + w2, y2)
    ctx.fillStyle = n % 2 === 0 ? '#c2a15a' : '#b08d48'
    const sand1 = Math.max(4, w1 * 0.06)
    const sand2 = Math.max(5, w2 * 0.06)
    quad(ctx, x1 - w1 - sand1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - sand2, y2)
  }

  ctx.fillStyle = n % 2 === 0 ? '#3a3a3e' : '#323236'
  quad(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2)

  const rail1 = Math.max(6, w1 * 0.08)
  const rail2 = Math.max(8, w2 * 0.08)
  if (highway) {
    const railLift1 = Math.max(5, w1 * 0.035)
    const railLift2 = Math.max(7, w2 * 0.035)
    ctx.fillStyle = '#8a5a2c'
    quad(ctx, x1 - w1 - rail1, y1 - railLift1, x1 - w1, y1 - railLift1, x2 - w2, y2 - railLift2, x2 - w2 - rail2, y2 - railLift2)
    ctx.fillStyle = '#6a4220'
    quad(ctx, x1 + w1, y1, x1 + w1 + rail1 * 0.7, y1, x2 + w2 + rail2 * 0.7, y2, x2 + w2, y2)
    if (n % 2 === 0) {
      const postH1 = Math.max(10, w1 * 0.09)
      const postH2 = Math.max(14, w2 * 0.09)
      const postW1 = Math.max(3, w1 * 0.025)
      const postW2 = Math.max(5, w2 * 0.025)
      ctx.fillStyle = '#5a3418'
      quad(
        ctx,
        x1 - w1 - rail1 * 0.72,
        y1 - postH1,
        x1 - w1 - rail1 * 0.72 + postW1,
        y1 - postH1,
        x2 - w2 - rail2 * 0.72 + postW2,
        y2 - railLift2,
        x2 - w2 - rail2 * 0.72,
        y2 - railLift2,
      )
      ctx.fillRect(x2 - w2 - rail2 * 0.72, y2 - postH2 - railLift2, postW2, postH2)
    }
  } else {
    ctx.fillStyle = '#d4541c'
    quad(ctx, x1 - w1 - rail1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - rail2, y2)
    quad(ctx, x1 + w1, y1, x1 + w1 + rail1, y1, x2 + w2 + rail2, y2, x2 + w2, y2)
    ctx.fillStyle = '#8d2e12'
    const brace = Math.max(2, w2 * 0.012)
    ctx.fillRect(x2 - w2 - rail2, y2 - Math.max(6, w2 * 0.05), rail2, brace)
    ctx.fillRect(x2 + w2, y2 - Math.max(6, w2 * 0.05), rail2, brace)
    ctx.strokeStyle = '#f0a060'
    ctx.lineWidth = Math.max(1, w2 * 0.008)
    ctx.beginPath()
    ctx.moveTo(x1 - w1 - rail1, y1)
    ctx.lineTo(x2 - w2, y2)
    ctx.moveTo(x1 - w1, y1)
    ctx.lineTo(x2 - w2 - rail2, y2)
    ctx.moveTo(x1 + w1, y1)
    ctx.lineTo(x2 + w2 + rail2, y2)
    ctx.moveTo(x1 + w1 + rail1, y1)
    ctx.lineTo(x2 + w2, y2)
    ctx.stroke()
  }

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

function drawPaws(ctx: CanvasRenderingContext2D, s: RenderState): void {
  for (const paw of s.paws) {
    ctx.globalAlpha = Math.max(0.35, paw.life / 1.4)
    ctx.fillStyle = '#3d2414'
    ctx.beginPath()
    ctx.ellipse(paw.x, paw.y, 8, 5.5, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(paw.x - 6, paw.y - 6, 2.4, 0, Math.PI * 2)
    ctx.arc(paw.x, paw.y - 7.5, 2.4, 0, Math.PI * 2)
    ctx.arc(paw.x + 6, paw.y - 6, 2.4, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

function drawKeys(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = '#f0d060'
  ctx.beginPath()
  ctx.arc(x, y, 6, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillRect(x + 4, y - 2, 14, 4)
  ctx.fillRect(x + 14, y - 2, 3, 8)
}

function drawCassette(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = '#3d2414'
  ctx.fillRect(x - 16, y - 22, 32, 22)
  ctx.fillStyle = '#c4884a'
  ctx.fillRect(x - 13, y - 19, 26, 16)
  ctx.fillStyle = '#fce8b2'
  ctx.beginPath()
  ctx.arc(x - 6, y - 11, 4, 0, Math.PI * 2)
  ctx.arc(x + 6, y - 11, 4, 0, Math.PI * 2)
  ctx.fill()
}

function drawCarried(
  ctx: CanvasRenderingContext2D,
  assets: GameAssets,
  id: PackItem['id'],
  x: number,
  y: number,
): void {
  if (id === 'cassette') drawCassette(ctx, x, y)
  else drawProp(ctx, id === 'latte' ? assets.latte : assets.bag, x, y, 36)
}

function drawPolaroidReticle(ctx: CanvasRenderingContext2D, s: RenderState): void {
  if (!s.snapReady) return
  const cx = 640
  const cy = 250
  const ring = 78 - s.polaroidWindow * 42
  ctx.strokeStyle = '#f0d060'
  ctx.lineWidth = 4
  ctx.strokeRect(cx - 70, cy - 48, 140, 96)
  ctx.beginPath()
  ctx.arc(cx, cy, ring, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = '#ffe08a'
  ctx.font = '20px VT323, monospace'
  ctx.textAlign = 'center'
  ctx.fillText('PRESS F or TAP SNAP!', cx, cy + 72)
}

function drawFireworks(ctx: CanvasRenderingContext2D, s: RenderState): void {
  for (let i = 0; i < 6; i++) {
    const x = 160 + i * 180
    const y = 80 + ((s.time * 40 + i * 30) % 90)
    ctx.strokeStyle = i % 2 === 0 ? '#ffe08a' : '#ff8a6a'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x, y + 40)
    ctx.lineTo(x, y)
    ctx.stroke()
  }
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
