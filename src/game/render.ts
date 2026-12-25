import { STAGE_H, STAGE_W, type GameAssets } from './assets'
import { BRIDGE_PATH, CLUE_TEXTS, GIFT, HIGHWAY_PATH, PALACE_PATH, samplePath, type ActId } from './acts'
import type { Particle } from './types'

export interface RenderState {
  time: number
  assets: GameAssets | null
  act: ActId
  nextAct: ActId | null
  fade: number
  phase: string
  emilie: { x: number; y: number; facing: number; walk: number }
  marc: { x: number; y: number; facing: number; walk: number }
  frida: { x: number; y: number; facing: number; walk: number }
  car: { x: number; y: number; heading: number; speed: number; scale: number; lights: boolean; occupied: boolean; flip: boolean }
  pathT: number
  clues: Array<string | null>
  particles: Particle[]
  onFoot: boolean
  width: number
  height: number
}

export function renderGame(ctx: CanvasRenderingContext2D, s: RenderState): void {
  const { width, height } = s
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.fillStyle = '#1a120c'
  ctx.fillRect(0, 0, width, height)

  const scale = Math.min(width / STAGE_W, height / STAGE_H)
  const ox = (width - STAGE_W * scale) / 2
  const oy = (height - STAGE_H * scale) / 2
  ctx.setTransform(scale, 0, 0, scale, ox, oy)
  ctx.imageSmoothingEnabled = false

  if (!s.assets) {
    ctx.fillStyle = '#2a180c'
    ctx.fillRect(0, 0, STAGE_W, STAGE_H)
    return
  }

  drawMap(ctx, s.assets, s.act)
  if (s.nextAct && s.fade > 0) {
    ctx.globalAlpha = 1 - Math.min(1, s.fade / 0.9)
    drawMap(ctx, s.assets, s.nextAct)
    ctx.globalAlpha = 1
  }

  drawAmbient(ctx, s)
  if (s.act === 'marina') drawAddressSign(ctx)
  drawClues(ctx, s)
  drawActors(ctx, s)
  drawParticles(ctx, s.particles)

  if (s.fade > 0) {
    ctx.fillStyle = `rgba(18, 10, 6, ${Math.min(0.85, s.fade)})`
    ctx.fillRect(0, 0, STAGE_W, STAGE_H)
  }
}

function drawMap(ctx: CanvasRenderingContext2D, assets: GameAssets, act: ActId): void {
  const map = assets.maps[act]
  ctx.drawImage(map, 0, 0, STAGE_W, STAGE_H)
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

  if (s.act === 'palace') {
    for (let i = 0; i < 10; i++) {
      const x = 180 + i * 42 + Math.sin(t * 1.4 + i) * 6
      const y = 250 + (i % 4) * 28 + Math.cos(t + i) * 3
      ctx.fillStyle = `rgba(255,255,255,${0.18 + 0.16 * Math.sin(t * 3 + i)})`
      ctx.fillRect(x, y, 3, 1)
    }
  }

  if (s.act === 'bridge') {
    for (let i = 0; i < 6; i++) {
      const x = ((t * 18 + i * 220) % (STAGE_W + 160)) - 80
      const y = 180 + i * 40 + Math.sin(t * 0.4 + i) * 8
      ctx.fillStyle = 'rgba(255, 244, 230, 0.12)'
      ctx.beginPath()
      ctx.ellipse(x, y, 90, 16, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

function drawClues(ctx: CanvasRenderingContext2D, s: RenderState): void {
  const spots = [
    { act: 'palace' as const, path: PALACE_PATH, t: 0.4, index: 0 },
    { act: 'bridge' as const, path: BRIDGE_PATH, t: 0.5, index: 1 },
    { act: 'highway1' as const, path: HIGHWAY_PATH, t: 0.38, index: 2 },
    { act: 'highway1' as const, path: HIGHWAY_PATH, t: 0.72, index: 3 },
  ]
  for (const spot of spots) {
    if (s.act !== spot.act || s.clues[spot.index]) continue
    const p = samplePath(spot.path, spot.t)
    const pulse = 1 + Math.sin(s.time * 4) * 0.12
    ctx.fillStyle = 'rgba(255, 214, 80, 0.35)'
    ctx.beginPath()
    ctx.arc(p.x, p.y - 18, 16 * pulse, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffe08a'
    ctx.beginPath()
    ctx.arc(p.x, p.y - 18, 6, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#3d2414'
    ctx.font = '12px VT323, monospace'
    ctx.textAlign = 'center'
    ctx.fillText(CLUE_TEXTS[spot.index].split(' ')[0] === 'A' ? 'Clue' : 'Clue', p.x, p.y - 32)
  }

  if (s.act === 'mendocino' && s.phase === 'arrive') {
    const pulse = 1 + Math.sin(s.time * 3) * 0.08
    ctx.strokeStyle = 'rgba(255, 210, 80, 0.7)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.ellipse(GIFT.x, GIFT.y, 28 * pulse, 14 * pulse, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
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
      { actor: s.frida, img: assets.frida, h: 36, shadow: 16 },
      { actor: s.marc, img: assets.marc, h: 78, shadow: 18 },
      { actor: s.emilie, img: assets.emilie, h: 72, shadow: 16 },
    ]
    people.sort((a, b) => a.actor.y - b.actor.y)
    for (const person of people) drawPerson(ctx, person.img, person.actor, person.h, person.shadow)
  }

  if (driving && s.act !== 'marina' && s.act !== 'mendocino') {
    drawCar(ctx, assets, s, false)
  }
}

function drawPerson(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  actor: { x: number; y: number; facing: number; walk: number },
  height: number,
  shadow: number,
): void {
  const bob = Math.sin(actor.walk) * 2.2
  const flip = Math.cos(actor.facing) < 0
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
  if (car.lights) {
    ctx.fillStyle = 'rgba(255, 230, 150, 0.28)'
    ctx.beginPath()
    ctx.ellipse(car.x, car.y - h * 0.72, w * 0.35, h * 0.28, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.save()
  ctx.translate(car.x, car.y)
  // chase sprite faces up; rotate around the car so it stays on the road point
  ctx.rotate(car.heading + Math.PI / 2)
  ctx.drawImage(assets.crvUp, -w / 2, -h / 2, w, h)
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
    ctx.beginPath()
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}
