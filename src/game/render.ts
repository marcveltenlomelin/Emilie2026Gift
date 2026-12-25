import type { Building, Duck, Obstacle, Particle, Pickup, RouteSample, Tree, Vec2 } from './types'
import { APARTMENT, PALACE, ROAD_WIDTH, routeLength, sampleAtDistance } from './world'

export interface RenderState {
  time: number
  camX: number
  camY: number
  zoom: number
  rot: number
  width: number
  height: number
  dpr: number
  route: RouteSample[]
  buildings: Building[]
  trees: Tree[]
  ducks: Duck[]
  pickups: Pickup[]
  obstacles: Obstacle[]
  particles: Particle[]
  tireMarks: Vec2[]
  emilie: { x: number; y: number; facing: number; walk: number }
  marc: { x: number; y: number; facing: number; walk: number }
  frida: { x: number; y: number; facing: number; walk: number; wag: number }
  car: { x: number; y: number; heading: number; lights: boolean; brake: boolean; occupied: boolean }
  onFoot: boolean
  turbo: boolean
  headlights: boolean
  fogPulse: number
  finishGlow: number
  showFinishName: boolean
}

function biomeColors(biome: RouteSample['biome']): { ground: string; ground2: string; water?: string } {
  switch (biome) {
    case 'marina':
      return { ground: '#cbb892', ground2: '#b7a27c' }
    case 'palace':
      return { ground: '#c4b48a', ground2: '#9aaf78' }
    case 'bridge':
      return { ground: '#1d4f73', ground2: '#163e5c', water: '#1a5f86' }
    case 'headlands':
      return { ground: '#6f8a4e', ground2: '#c2a36a' }
    case 'redwoods':
      return { ground: '#3f5a32', ground2: '#2c4326' }
    case 'coast':
      return { ground: '#7d9a58', ground2: '#d7b57a' }
  }
}

export function drawWorld(ctx: CanvasRenderingContext2D, s: RenderState): void {
  const { width, height, dpr } = s
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, width, height)

  const near = s.route.reduce((best, p) => {
    const d = (p.x - s.camX) ** 2 + (p.y - s.camY) ** 2
    return d < best.d ? { d, biome: p.biome } : best
  }, { d: Infinity, biome: s.route[0].biome })
  const fill = biomeColors(near.biome)
  ctx.fillStyle = fill.water ?? fill.ground
  ctx.fillRect(0, 0, width, height)
  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.28)
  sky.addColorStop(0, 'rgba(255,122,89,0.55)')
  sky.addColorStop(1, 'rgba(255,122,89,0)')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, width, height * 0.28)

  ctx.save()
  ctx.translate(width / 2, height / 2)
  ctx.rotate(-s.rot)
  ctx.scale(s.zoom, s.zoom)
  ctx.translate(-s.camX, -s.camY)

  drawGround(ctx, s)
  drawWaterAndBridge(ctx, s)
  drawPalace(ctx, s)
  drawRoad(ctx, s)
  drawUprightLabel(ctx, 'PALACE OF FINE ARTS', PALACE.x, PALACE.y - 108, s.rot, '700 15px Oswald, sans-serif', '#fff6e4')
  drawApartment(ctx, s)
  for (const b of s.buildings) drawBuilding(ctx, b)
  for (const t of s.trees) drawTree(ctx, t, s.time)
  for (const d of s.ducks) drawDuck(ctx, d, s.time)
  drawTireMarks(ctx, s)
  for (const o of s.obstacles) drawObstacle(ctx, o, s.time)
  for (const p of s.pickups) if (!p.collected) drawPickup(ctx, p, s.time)
  drawFinish(ctx, s)
  if (!s.car.occupied) drawObjective(ctx, s)
  drawCar(ctx, s)
  if (s.onFoot) {
    drawPerson(ctx, s.marc, 'marc')
    drawPerson(ctx, s.emilie, 'emilie')
    drawFrida(ctx, s.frida)
  }
  drawParticles(ctx, s)
  ctx.restore()

  drawSpeedLines(ctx, s)
  drawVignette(ctx, s)
}

function drawGround(ctx: CanvasRenderingContext2D, s: RenderState): void {
  const total = routeLength(s.route)
  for (let d = 0; d < total; d += 70) {
    const sample = sampleAtDistance(s.route, d)
    const colors = biomeColors(sample.biome)
    ctx.fillStyle = colors.ground
    ctx.beginPath()
    ctx.ellipse(sample.x, sample.y, 420, 280, Math.atan2(sample.ty, sample.tx), 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = colors.ground2
    ctx.globalAlpha = 0.35
    ctx.beginPath()
    ctx.ellipse(sample.x + 40, sample.y - 20, 180, 110, 0.4, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
  }

  ctx.fillStyle = '#d8c49a'
  ctx.fillRect(-900, -180, 2300, 420)
  ctx.fillStyle = '#1d6f96'
  ctx.fillRect(-900, -820, 2300, 640)
  ctx.fillStyle = 'rgba(255,255,255,0.12)'
  for (let i = 0; i < 10; i++) ctx.fillRect(-700, -760 + i * 52, 1800, 3)
  ctx.fillStyle = '#efe2c4'
  ctx.fillRect(-900, -188, 2300, 28)
  ctx.fillStyle = '#cbb892'
  ctx.fillRect(-900, -8, 2300, 18)
}

function drawWaterAndBridge(ctx: CanvasRenderingContext2D, s: RenderState): void {
  const bridge = s.route.filter((p) => p.biome === 'bridge')
  if (bridge.length < 2) return

  ctx.fillStyle = '#1b628c'
  for (let i = 0; i < bridge.length; i += 2) {
    const p = bridge[i]
    ctx.beginPath()
    ctx.ellipse(p.x, p.y, 560, 240, Math.atan2(p.ty, p.tx), 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = 'rgba(255,255,255,0.10)'
  for (let i = 0; i < bridge.length; i += 8) {
    const p = bridge[i]
    const wobble = Math.sin(s.time * 1.4 + i) * 8
    ctx.fillRect(p.x - 280, p.y + wobble, 220, 3)
    ctx.fillRect(p.x + 70, p.y - wobble, 220, 3)
  }

  const towerAt = [bridge[Math.floor(bridge.length * 0.18)], bridge[Math.floor(bridge.length * 0.78)]]
  for (const p of towerAt) {
    const heading = Math.atan2(p.ty, p.tx)
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(p.x + p.nx * side * 78, p.y + p.ny * side * 78)
      ctx.rotate(heading)
      ctx.fillStyle = '#c4452d'
      ctx.fillRect(-16, -54, 32, 108)
      ctx.fillStyle = '#a33422'
      ctx.fillRect(-16, -18, 32, 8)
      ctx.fillRect(-16, 16, 32, 8)
      ctx.restore()
    }
    ctx.strokeStyle = '#f0d7b0'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(p.x + p.nx * -78, p.y + p.ny * -78)
    ctx.quadraticCurveTo(p.x - p.tx * 70, p.y - p.ty * 70, p.x + p.nx * 78, p.y + p.ny * 78)
    ctx.stroke()
  }

  ctx.strokeStyle = 'rgba(240, 215, 176, 0.85)'
  ctx.lineWidth = 2
  for (const side of [-1, 1]) {
    ctx.beginPath()
    for (let i = 0; i < bridge.length; i += 3) {
      const p = bridge[i]
      const x = p.x + p.nx * side * 78
      const y = p.y + p.ny * side * 78
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }

  ctx.fillStyle = 'rgba(230,230,235,0.16)'
  for (let i = 0; i < 7; i++) {
    const p = bridge[Math.min(bridge.length - 1, 8 + i * 6)]
    ctx.beginPath()
    ctx.ellipse(p.x + 160, p.y + Math.sin(s.time + i) * 10, 64, 14, 0, 0, Math.PI * 2)
    ctx.fill()
  }
}

function drawRoad(ctx: CanvasRenderingContext2D, s: RenderState): void {
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#3a3d46'
  ctx.lineWidth = ROAD_WIDTH + 18
  strokeRoute(ctx, s.route)
  ctx.strokeStyle = '#4b4f5a'
  ctx.lineWidth = ROAD_WIDTH
  strokeRoute(ctx, s.route)
  ctx.strokeStyle = 'rgba(255, 214, 90, 0.85)'
  ctx.lineWidth = 3
  ctx.setLineDash([18, 16])
  strokeRoute(ctx, s.route)
  ctx.setLineDash([])
}

function strokeRoute(ctx: CanvasRenderingContext2D, route: RouteSample[]): void {
  ctx.beginPath()
  ctx.moveTo(route[0].x, route[0].y)
  for (let i = 1; i < route.length; i++) ctx.lineTo(route[i].x, route[i].y)
  ctx.stroke()
}

function drawBuilding(ctx: CanvasRenderingContext2D, b: Building): void {
  ctx.fillStyle = 'rgba(0,0,0,0.18)'
  ctx.fillRect(b.x + 6, b.y + 8, b.w, b.h)
  ctx.fillStyle = b.color
  ctx.fillRect(b.x, b.y, b.w, b.h)
  ctx.fillStyle = b.roof
  ctx.fillRect(b.x - 4, b.y - 10, b.w + 8, 16)
  ctx.fillStyle = 'rgba(255, 214, 140, 0.55)'
  for (let x = b.x + 10; x < b.x + b.w - 12; x += 18) {
    for (let y = b.y + 14; y < b.y + b.h - 10; y += 18) {
      ctx.fillRect(x, y, 8, 10)
    }
  }
}

function drawApartment(ctx: CanvasRenderingContext2D, s: RenderState): void {
  drawUprightLabel(ctx, APARTMENT.label, APARTMENT.x + 75, APARTMENT.y - 22, s.rot, '700 18px Oswald, sans-serif', '#f4e6c8')
  drawUprightLabel(ctx, 'MARINA DISTRICT', APARTMENT.x + 75, APARTMENT.y - 6, s.rot, '600 13px Outfit, sans-serif', '#ffe08a')
}

function drawPalace(ctx: CanvasRenderingContext2D, _s: RenderState): void {
  const { x, y } = PALACE
  ctx.fillStyle = '#cbb892'
  ctx.beginPath()
  ctx.ellipse(x, y, 150, 110, -0.3, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#3aa7b5'
  ctx.beginPath()
  ctx.ellipse(x - 8, y + 18, 118, 62, -0.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#2d8d9a'
  ctx.beginPath()
  ctx.ellipse(x - 8, y + 18, 88, 42, -0.2, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = '#f0e2c4'
  ctx.lineWidth = 8
  ctx.beginPath()
  ctx.arc(x - 18, y - 16, 78, Math.PI * 0.05, Math.PI * 0.95)
  ctx.stroke()
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * 0.12 + i * 0.09
    const px = x - 18 + Math.cos(a) * 78
    const py = y - 16 + Math.sin(a) * 78
    ctx.fillStyle = '#f7edd8'
    ctx.fillRect(px - 4, py - 22, 8, 30)
  }

  ctx.fillStyle = '#efe0c0'
  ctx.fillRect(x + 36, y - 34, 64, 32)
  ctx.fillStyle = '#e7d3ae'
  ctx.beginPath()
  ctx.arc(x + 68, y - 34, 34, Math.PI, 0)
  ctx.fill()
  ctx.fillStyle = '#c4a574'
  ctx.beginPath()
  ctx.arc(x + 68, y - 34, 22, Math.PI, 0)
  ctx.fill()
}

function drawUprightLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  rot: number,
  font: string,
  color: string,
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.fillStyle = color
  ctx.font = font
  ctx.textAlign = 'center'
  ctx.fillText(text, 0, 0)
  ctx.restore()
}

function drawTree(ctx: CanvasRenderingContext2D, t: Tree, time: number): void {
  ctx.save()
  ctx.translate(t.x, t.y)
  ctx.scale(t.scale, t.scale)
  if (t.kind === 'palm') {
    ctx.fillStyle = '#8a5a32'
    ctx.fillRect(-3, -8, 6, 28)
    ctx.fillStyle = '#2f8a45'
    for (let i = 0; i < 5; i++) {
      ctx.save()
      ctx.rotate((i / 5) * Math.PI * 2 + Math.sin(time + t.x) * 0.05)
      ctx.beginPath()
      ctx.ellipse(0, -16, 5, 16, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  } else if (t.kind === 'redwood') {
    ctx.fillStyle = '#6a3b24'
    ctx.fillRect(-6, -10, 12, 36)
    ctx.fillStyle = '#1f4d2c'
    ctx.beginPath()
    ctx.moveTo(0, -62)
    ctx.lineTo(22, -8)
    ctx.lineTo(-22, -8)
    ctx.fill()
    ctx.fillStyle = '#2d6a3a'
    ctx.beginPath()
    ctx.moveTo(0, -48)
    ctx.lineTo(18, -4)
    ctx.lineTo(-18, -4)
    ctx.fill()
  } else if (t.kind === 'cypress') {
    ctx.fillStyle = '#5a3a24'
    ctx.fillRect(-3, 0, 6, 16)
    ctx.fillStyle = '#234d32'
    ctx.beginPath()
    ctx.moveTo(0, -40)
    ctx.lineTo(12, 6)
    ctx.lineTo(-12, 6)
    ctx.fill()
  } else {
    ctx.fillStyle = '#6b4428'
    ctx.fillRect(-3, 0, 6, 14)
    ctx.fillStyle = '#2f6b3c'
    ctx.beginPath()
    ctx.arc(0, -8, 14, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function drawDuck(ctx: CanvasRenderingContext2D, d: Duck, time: number): void {
  const x = d.x + Math.sin(time * 0.8 + d.phase) * 10
  const y = d.y + Math.cos(time * 0.7 + d.phase) * 6
  ctx.fillStyle = '#f2f2f2'
  ctx.beginPath()
  ctx.ellipse(x, y, 7, 4, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#2f6b3c'
  ctx.beginPath()
  ctx.arc(x + 5, y - 2, 2.4, 0, Math.PI * 2)
  ctx.fill()
}

function drawTireMarks(ctx: CanvasRenderingContext2D, s: RenderState): void {
  ctx.fillStyle = 'rgba(20,20,24,0.28)'
  for (const m of s.tireMarks) ctx.fillRect(m.x, m.y, 3, 3)
}

function drawObstacle(ctx: CanvasRenderingContext2D, o: Obstacle, time: number): void {
  ctx.save()
  ctx.translate(o.x, o.y)
  ctx.rotate(o.heading)
  if (o.kind === 'camper') {
    ctx.fillStyle = '#efe6d2'
    roundRect(ctx, -28, -14, 56, 28, 6)
    ctx.fill()
    ctx.fillStyle = '#d96b4c'
    ctx.fillRect(-20, -10, 18, 20)
    ctx.fillStyle = '#7ec8e3'
    ctx.fillRect(4, -10, 16, 10)
    ctx.fillStyle = '#222'
    ctx.beginPath()
    ctx.arc(-16, 14, 5, 0, Math.PI * 2)
    ctx.arc(16, 14, 5, 0, Math.PI * 2)
    ctx.fill()
  } else if (o.kind === 'fog') {
    ctx.fillStyle = `rgba(230,230,240,${0.28 + Math.sin(time * 2) * 0.08})`
    ctx.beginPath()
    ctx.ellipse(0, 0, 46, 22, 0, 0, Math.PI * 2)
    ctx.fill()
  } else {
    ctx.fillStyle = '#f4d27a'
    roundRect(ctx, -16, -12, 32, 24, 4)
    ctx.fill()
    ctx.fillStyle = '#1a1a1a'
    ctx.font = '700 8px Outfit, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('OTTER', 0, 3)
  }
  ctx.restore()
}

function drawPickup(ctx: CanvasRenderingContext2D, p: Pickup, time: number): void {
  const bob = Math.sin(time * 3 + p.bob) * 4
  ctx.save()
  ctx.translate(p.x, p.y + bob)
  if (p.kind === 'clue') {
    ctx.shadowColor = '#ffd56a'
    ctx.shadowBlur = 16
    ctx.fillStyle = '#ffd56a'
    ctx.beginPath()
    ctx.arc(0, 0, 12, 0, Math.PI * 2)
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.fillStyle = '#7a4b00'
    ctx.font = '700 11px Oswald, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('?', 0, 4)
  } else if (p.kind === 'treat') {
    ctx.fillStyle = '#c9844a'
    roundRect(ctx, -8, -5, 16, 10, 4)
    ctx.fill()
  } else if (p.kind === 'coffee') {
    ctx.fillStyle = '#f4f0ea'
    roundRect(ctx, -6, -8, 12, 16, 3)
    ctx.fill()
    ctx.fillStyle = '#6b3a22'
    ctx.fillRect(-4, -4, 8, 6)
  } else {
    ctx.fillStyle = '#ffe08a'
    star(ctx, 0, 0, 5, 10, 4)
    ctx.fill()
  }
  ctx.restore()
}

function drawFinish(ctx: CanvasRenderingContext2D, s: RenderState): void {
  const end = s.route[s.route.length - 1]
  const pulse = 0.55 + Math.sin(s.time * 4) * 0.25
  ctx.save()
  ctx.translate(end.x, end.y)
  ctx.strokeStyle = `rgba(196, 77, 255, ${pulse})`
  ctx.lineWidth = 8
  ctx.beginPath()
  ctx.arc(0, 0, 46 + s.finishGlow * 8, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = '#c44dff'
  ctx.fillRect(-50, -70, 10, 70)
  ctx.fillRect(40, -70, 10, 70)
  ctx.fillRect(-50, -78, 100, 12)
  ctx.restore()
  drawUprightLabel(ctx, s.showFinishName ? 'MENDOCINO' : '???', end.x, end.y - 84, s.rot, '700 12px Oswald, sans-serif', '#fff')
}

function drawObjective(ctx: CanvasRenderingContext2D, s: RenderState): void {
  const pulse = 16 + Math.sin(s.time * 5) * 4
  ctx.strokeStyle = 'rgba(255, 214, 70, 0.9)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(s.car.x, s.car.y, pulse + 34, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = '#ffd646'
  ctx.beginPath()
  ctx.moveTo(s.car.x, s.car.y - 62 + Math.sin(s.time * 6) * 4)
  ctx.lineTo(s.car.x - 12, s.car.y - 82 + Math.sin(s.time * 6) * 4)
  ctx.lineTo(s.car.x + 12, s.car.y - 82 + Math.sin(s.time * 6) * 4)
  ctx.fill()
}

function drawCar(ctx: CanvasRenderingContext2D, s: RenderState): void {
  const c = s.car
  ctx.save()
  ctx.translate(c.x, c.y)
  ctx.rotate(c.heading)
  ctx.scale(1.85, 1.85)
  ctx.fillStyle = 'rgba(0,0,0,0.25)'
  roundRect(ctx, -20, -12, 44, 26, 7)
  ctx.fill()
  ctx.fillStyle = '#8ec8e8'
  roundRect(ctx, -22, -13, 44, 26, 7)
  ctx.fill()
  ctx.fillStyle = '#6fb4d6'
  ctx.fillRect(-22, -13, 44, 4)
  ctx.fillRect(-22, 9, 44, 4)
  ctx.fillStyle = '#1d3140'
  roundRect(ctx, -8, -9, 18, 18, 3)
  ctx.fill()
  ctx.fillStyle = '#d7eef8'
  ctx.fillRect(-6, -7, 6, 14)
  ctx.fillStyle = '#cfe8f4'
  ctx.fillRect(-20, -11, 8, 3)
  ctx.fillRect(-20, 8, 8, 3)
  if (c.lights) {
    ctx.fillStyle = '#fff6c8'
    ctx.fillRect(20, -10, 4, 5)
    ctx.fillRect(20, 5, 4, 5)
    ctx.fillStyle = 'rgba(255, 244, 190, 0.18)'
    ctx.beginPath()
    ctx.moveTo(24, -10)
    ctx.lineTo(70, -22)
    ctx.lineTo(70, 22)
    ctx.lineTo(24, 10)
    ctx.fill()
  }
  ctx.fillStyle = c.brake ? '#ff3b3b' : '#a51d1d'
  ctx.fillRect(-23, -10, 3, 5)
  ctx.fillRect(-23, 5, 3, 5)
  ctx.fillStyle = '#2f8a45'
  ctx.beginPath()
  ctx.moveTo(-2, -16)
  ctx.lineTo(4, -28)
  ctx.lineTo(10, -16)
  ctx.fill()
  ctx.fillStyle = '#c4452d'
  ctx.fillRect(2, -18, 4, 3)
  ctx.restore()
}

function drawPerson(
  ctx: CanvasRenderingContext2D,
  p: { x: number; y: number; facing: number; walk: number },
  who: 'emilie' | 'marc',
): void {
  const swing = Math.sin(p.walk) * 5
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.rotate(p.facing)
  ctx.scale(1.85, 1.85)
  ctx.fillStyle = 'rgba(0,0,0,0.2)'
  ctx.beginPath()
  ctx.ellipse(0, 8, 8, 4, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = who === 'emilie' ? '#2b2b30' : '#3a4a3a'
  ctx.fillRect(-5, 2 + swing * 0.2, 4, 10)
  ctx.fillRect(1, 2 - swing * 0.2, 4, 10)
  ctx.fillStyle = who === 'emilie' ? '#d62839' : '#8aa57a'
  roundRect(ctx, -8, -10, 16, 16, 4)
  ctx.fill()
  ctx.fillStyle = '#f0c7a0'
  ctx.beginPath()
  ctx.arc(0, -14, 6, 0, Math.PI * 2)
  ctx.fill()
  if (who === 'emilie') {
    ctx.fillStyle = '#c4a06a'
    ctx.beginPath()
    ctx.ellipse(0, -16, 7, 6, 0, Math.PI, Math.PI * 2)
    ctx.fill()
    ctx.fillRect(-7, -16, 3, 10)
    ctx.fillRect(4, -16, 3, 10)
    ctx.fillStyle = '#2a2118'
    ctx.beginPath()
    ctx.arc(-2.1, -14.2, 0.7, 0, Math.PI * 2)
    ctx.arc(2.1, -14.2, 0.7, 0, Math.PI * 2)
    ctx.fill()
  } else {
    ctx.fillStyle = '#3b2a22'
    ctx.beginPath()
    ctx.ellipse(0, -17, 6.5, 5, 0, Math.PI, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(-4, -15, 2.2, 0, Math.PI * 2)
    ctx.arc(4, -14, 2, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function drawFrida(
  ctx: CanvasRenderingContext2D,
  f: { x: number; y: number; facing: number; walk: number; wag: number },
): void {
  ctx.save()
  ctx.translate(f.x, f.y)
  ctx.rotate(f.facing)
  ctx.scale(1.7, 1.7)
  ctx.fillStyle = 'rgba(0,0,0,0.18)'
  ctx.beginPath()
  ctx.ellipse(0, 5, 10, 3.5, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#1a1210'
  roundRect(ctx, -10, -4, 18, 8, 4)
  ctx.fill()
  ctx.fillStyle = '#c47a3a'
  ctx.fillRect(-6, 1, 10, 3)
  ctx.beginPath()
  ctx.arc(9, -2, 4.2, 0, Math.PI * 2)
  ctx.fillStyle = '#1a1210'
  ctx.fill()
  ctx.fillStyle = '#c47a3a'
  ctx.beginPath()
  ctx.ellipse(11, 0, 3, 2, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#1a1210'
  ctx.beginPath()
  ctx.ellipse(7, -5, 2.2, 4, -0.4, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#1a1210'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(-10, -1)
  ctx.quadraticCurveTo(-16, -6 + Math.sin(f.wag) * 3, -14, -8 + Math.sin(f.wag) * 4)
  ctx.stroke()
  ctx.strokeStyle = '#8a4a2a'
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.arc(6.2, -0.4, 4.4, -0.9, 1.6)
  ctx.stroke()
  ctx.fillStyle = '#3ec6d8'
  for (let i = 0; i < 5; i++) {
    const a = -0.7 + i * 0.42
    ctx.beginPath()
    ctx.arc(6.2 + Math.cos(a) * 4.4, -0.4 + Math.sin(a) * 4.4, 0.85, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function drawParticles(ctx: CanvasRenderingContext2D, s: RenderState): void {
  for (const p of s.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max)
    ctx.fillStyle = p.color
    if (p.kind === 'confetti') ctx.fillRect(p.x, p.y, p.size, p.size * 0.6)
    else {
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.globalAlpha = 1
}

function drawSpeedLines(ctx: CanvasRenderingContext2D, s: RenderState): void {
  if (!s.turbo) return
  ctx.save()
  ctx.strokeStyle = 'rgba(255, 180, 220, 0.28)'
  ctx.lineWidth = 2
  for (let i = 0; i < 16; i++) {
    const y = ((s.time * 420 + i * 70) % (s.height + 40)) - 20
    ctx.beginPath()
    ctx.moveTo(20 + (i % 5) * 18, y)
    ctx.lineTo(8 + (i % 5) * 18, y + 36)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(s.width - 20 - (i % 5) * 18, y)
    ctx.lineTo(s.width - 8 - (i % 5) * 18, y + 36)
    ctx.stroke()
  }
  ctx.restore()
}

function drawVignette(ctx: CanvasRenderingContext2D, s: RenderState): void {
  const g = ctx.createRadialGradient(s.width / 2, s.height / 2, s.height * 0.3, s.width / 2, s.height / 2, s.height * 0.75)
  g.addColorStop(0, 'rgba(0,0,0,0)')
  g.addColorStop(1, 'rgba(20, 8, 28, 0.38)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, s.width, s.height)
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, spikes: number, outer: number, inner: number): void {
  ctx.beginPath()
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = (i * Math.PI) / spikes - Math.PI / 2
    const px = x + Math.cos(a) * r
    const py = y + Math.sin(a) * r
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
}
