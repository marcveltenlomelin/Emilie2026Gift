import { getAtlas, type Dir } from './atlas'
import { PAL, TILE, VIEW_H, VIEW_W, makeCanvas } from './pixel'
import type { Building, Duck, Obstacle, Particle, Pickup, RouteSample, Tree, Vec2 } from './types'
import { APARTMENT, CHEST, INN, PALACE, tileAt } from './world'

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
  car: { x: number; y: number; heading: number; speed: number; lights: boolean; brake: boolean; occupied: boolean }
  onFoot: boolean
  arrive: boolean
  turbo: boolean
  headlights: boolean
  fogPulse: number
  finishGlow: number
  showFinishName: boolean
  fridaHeart: boolean
}

let buffer: HTMLCanvasElement | null = null
let bctx: CanvasRenderingContext2D | null = null

function getBuffer(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  if (!buffer || !bctx) {
    const made = makeCanvas(VIEW_W, VIEW_H)
    buffer = made.canvas
    bctx = made.ctx
  }
  return { canvas: buffer, ctx: bctx }
}

export function facingDir(facing: number): Dir {
  const a = Math.atan2(Math.sin(facing), Math.cos(facing))
  if (a > -Math.PI / 4 && a <= Math.PI / 4) return 'right'
  if (a > Math.PI / 4 && a <= (3 * Math.PI) / 4) return 'down'
  if (a > (-3 * Math.PI) / 4 && a <= -Math.PI / 4) return 'up'
  return 'left'
}

export function drawWorld(screen: CanvasRenderingContext2D, s: RenderState): void {
  const atlas = getAtlas()
  const { ctx } = getBuffer()
  ctx.imageSmoothingEnabled = false
  ctx.fillStyle = PAL.water0
  ctx.fillRect(0, 0, VIEW_W, VIEW_H)

  const camX = Math.round(s.camX)
  const camY = Math.round(s.camY)
  const originX = Math.round(VIEW_W / 2 - camX)
  const originY = Math.round(VIEW_H / 2 - camY)

  const startTx = Math.floor((camX - VIEW_W / 2) / TILE) - 1
  const startTy = Math.floor((camY - VIEW_H / 2) / TILE) - 1
  const endTx = startTx + Math.ceil(VIEW_W / TILE) + 3
  const endTy = startTy + Math.ceil(VIEW_H / TILE) + 3
  const waterFrame = ((Math.floor(Math.max(0, s.time) * 5) % 4) + 4) % 4

  for (let ty = startTy; ty <= endTy; ty++) {
    for (let tx = startTx; tx <= endTx; tx++) {
      const id = tileAt(s.route, tx * TILE, ty * TILE)
      const frames = atlas.tiles[id]
      const frame = (id === 'water' ? frames[waterFrame] : frames[(tx + ty) & 1]) ?? frames[0]
      if (frame) ctx.drawImage(frame, originX + tx * TILE, originY + ty * TILE)
    }
  }

  drawSmoothRoad(ctx, s, originX, originY)
  drawBridgeBits(ctx, s, originX, originY, atlas)
  drawPalace(ctx, originX, originY, atlas, s.time)
  drawMarinaWaterSparkle(ctx, s, originX, originY)

  type Sprite = { y: number; draw: () => void }
  const sprites: Sprite[] = []

  for (let i = 0; i < s.buildings.length; i++) {
    const b = s.buildings[i]
    sprites.push({
      y: b.y + b.h,
      draw: () => {
        const img = i === 0 ? atlas.apartment : atlas.houses[i % atlas.houses.length]
        ctx.drawImage(img, originX + Math.round(b.x), originY + Math.round(b.y))
      },
    })
  }

  sprites.push({
    y: APARTMENT.y + 8,
    draw: () => {
      ctx.drawImage(atlas.plaque, originX + APARTMENT.x + 8, originY + APARTMENT.y - 6)
    },
  })

  for (const t of s.trees) {
    sprites.push({
      y: t.y,
      draw: () => {
        const img =
          t.kind === 'redwood' ? atlas.redwood : t.kind === 'cypress' ? atlas.cypress : t.kind === 'willow' ? atlas.willow : atlas.pine
        ctx.drawImage(img, originX + Math.round(t.x - img.width / 2), originY + Math.round(t.y - img.height + 4))
      },
    })
  }

  for (const d of s.ducks) {
    sprites.push({
      y: d.y,
      draw: () => {
        const x = d.x + Math.sin(s.time * 0.8 + d.phase) * 6
        const y = d.y + Math.cos(s.time * 0.7 + d.phase) * 3
        const img = atlas.duck[Math.floor(s.time * 3 + d.phase) % 2]
        ctx.drawImage(img, originX + Math.round(x), originY + Math.round(y))
      },
    })
  }

  if (s.route.some((p) => p.biome === 'bridge')) {
    const mid = s.route.filter((p) => p.biome === 'bridge')
    const boat = mid[Math.floor(mid.length * 0.45)]
    if (boat) {
      sprites.push({
        y: boat.y + 40,
        draw: () => {
          ctx.drawImage(atlas.sailboat, originX + Math.round(boat.x + 48), originY + Math.round(boat.y + Math.sin(s.time) * 3))
        },
      })
    }
  }

  for (const o of s.obstacles) {
    if (o.kind === 'fog') continue
    sprites.push({
      y: o.y,
      draw: () => ctx.drawImage(atlas.camper, originX + Math.round(o.x - 20), originY + Math.round(o.y - 12)),
    })
  }

  for (const p of s.pickups) {
    if (p.collected) continue
    sprites.push({
      y: p.y,
      draw: () => {
        const bob = Math.round(Math.sin(s.time * 4 + p.bob) * 2)
        const img =
          p.kind === 'clue'
            ? atlas.clue[Math.floor(s.time * 6) % 2]
            : p.kind === 'treat'
              ? atlas.treat
              : p.kind === 'coffee'
                ? atlas.coffee
                : atlas.star
        ctx.drawImage(img, originX + Math.round(p.x - img.width / 2), originY + Math.round(p.y - img.height / 2 + bob))
      },
    })
  }

  sprites.push({
    y: INN.y + 50,
    draw: () => ctx.drawImage(atlas.inn, originX + INN.x, originY + INN.y),
  })
  sprites.push({
    y: CHEST.y,
    draw: () => {
      ctx.drawImage(atlas.bench, originX + CHEST.x + 22, originY + CHEST.y + 4)
      ctx.drawImage(atlas.chest, originX + CHEST.x, originY + CHEST.y)
      if (s.arrive) {
        const bob = Math.round(Math.sin(s.time * 5) * 2)
        ctx.drawImage(atlas.star, originX + CHEST.x + 4, originY + CHEST.y - 14 + bob)
      }
    },
  })

  const carDir = facingDir(s.car.heading)
  sprites.push({
    y: s.car.y + 8,
    draw: () => {
      const img = atlas.car[carDir]
      ctx.drawImage(img, originX + Math.round(s.car.x - img.width / 2), originY + Math.round(s.car.y - img.height / 2))
      if (s.car.lights) {
        ctx.fillStyle = PAL.light
        if (carDir === 'right') ctx.fillRect(originX + Math.round(s.car.x + 22), originY + Math.round(s.car.y - 4), 3, 2)
        if (carDir === 'left') ctx.fillRect(originX + Math.round(s.car.x - 25), originY + Math.round(s.car.y - 4), 3, 2)
      }
      if (s.car.brake) {
        ctx.fillStyle = PAL.brake
        if (carDir === 'right') ctx.fillRect(originX + Math.round(s.car.x - 24), originY + Math.round(s.car.y - 3), 2, 3)
        if (carDir === 'left') ctx.fillRect(originX + Math.round(s.car.x + 22), originY + Math.round(s.car.y - 3), 2, 3)
      }
      if (Math.abs(s.car.speed) > 40 && Math.floor(s.time * 12) % 2 === 0) {
        ctx.drawImage(
          atlas.dust,
          originX + Math.round(s.car.x - Math.cos(s.car.heading) * 18),
          originY + Math.round(s.car.y - Math.sin(s.car.heading) * 10),
        )
      }
    },
  })

  if (s.onFoot) {
    sprites.push({
      y: s.marc.y,
      draw: () => drawActor(ctx, atlas.marc, s.marc, originX, originY),
    })
    sprites.push({
      y: s.emilie.y,
      draw: () => drawActor(ctx, atlas.emilie, s.emilie, originX, originY),
    })
    sprites.push({
      y: s.frida.y,
      draw: () => {
        const dir = facingDir(s.frida.facing)
        const frames = atlas.frida[dir]
        const moving = s.frida.walk > 0.2
        const frame = moving ? Math.floor(s.frida.walk * 2) % 4 : 0
        const img = frames[frame]
        ctx.drawImage(img, originX + Math.round(s.frida.x - img.width / 2), originY + Math.round(s.frida.y - img.height + 2), img.width + 4, img.height + 2)
        if (s.fridaHeart) {
          ctx.drawImage(atlas.heart, originX + Math.round(s.frida.x + 6), originY + Math.round(s.frida.y - 16))
        }
      },
    })
  }

  sprites.sort((a, b) => a.y - b.y)
  for (const sp of sprites) sp.draw()

  for (const p of s.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max)
    ctx.fillStyle = p.color
    ctx.fillRect(originX + Math.round(p.x), originY + Math.round(p.y), Math.max(1, p.size | 0), Math.max(1, (p.size * 0.6) | 0))
    ctx.globalAlpha = 1
  }

  // golden hour wash
  ctx.fillStyle = 'rgba(255, 170, 80, 0.08)'
  ctx.fillRect(0, 0, VIEW_W, VIEW_H)
  ctx.fillStyle = 'rgba(40, 16, 24, 0.18)'
  ctx.fillRect(0, 0, VIEW_W, 10)
  ctx.fillRect(0, VIEW_H - 10, VIEW_W, 10)

  const dest = screen.canvas
  screen.setTransform(1, 0, 0, 1, 0, 0)
  screen.imageSmoothingEnabled = false
  screen.fillStyle = '#1a100c'
  screen.fillRect(0, 0, dest.width, dest.height)
  const scale = Math.min(dest.width / VIEW_W, dest.height / VIEW_H)
  const dw = Math.floor(VIEW_W * scale)
  const dh = Math.floor(VIEW_H * scale)
  const dx = Math.floor((dest.width - dw) / 2)
  const dy = Math.floor((dest.height - dh) / 2)
  screen.drawImage(buffer!, dx, dy, dw, dh)
}

function drawActor(
  ctx: CanvasRenderingContext2D,
  set: Record<Dir, HTMLCanvasElement[]>,
  p: { x: number; y: number; facing: number; walk: number },
  originX: number,
  originY: number,
): void {
  const dir = facingDir(p.facing)
  const frames = set[dir]
  const moving = p.walk > 0.15
  const frame = moving ? Math.floor(p.walk * 2) % 4 : 0
  const img = frames[frame]
  ctx.drawImage(img, originX + Math.round(p.x - 8), originY + Math.round(p.y - 22))
}

function drawSmoothRoad(ctx: CanvasRenderingContext2D, s: RenderState, originX: number, originY: number): void {
  const minX = s.camX - VIEW_W / 2 - 28
  const maxX = s.camX + VIEW_W / 2 + 28
  const minY = s.camY - VIEW_H / 2 - 28
  const maxY = s.camY + VIEW_H / 2 + 28
  for (let i = 0; i < s.route.length; i++) {
    const p = s.route[i]
    if (p.biome === 'marina') continue
    if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) continue
    const bridge = p.biome === 'bridge'
    const half = bridge ? 18 : 16
    for (let along = -3; along <= 3; along++) {
      for (let lane = -half; lane <= half; lane++) {
        const x = originX + Math.round(p.x + p.tx * along + p.nx * lane)
        const y = originY + Math.round(p.y + p.ty * along + p.ny * lane)
        const edge = Math.abs(lane) > half - 3
        ctx.fillStyle = bridge ? (edge ? PAL.bridge1 : PAL.asphalt1) : edge ? PAL.asphalt0 : PAL.asphalt1
        ctx.fillRect(x, y, 1, 1)
      }
    }
    if (i % 8 < 4) {
      ctx.fillStyle = PAL.line
      ctx.fillRect(originX + Math.round(p.x), originY + Math.round(p.y), 2, 2)
    }
  }
}

function drawPalace(ctx: CanvasRenderingContext2D, originX: number, originY: number, atlas: ReturnType<typeof getAtlas>, time: number): void {
  ctx.drawImage(atlas.palace, originX + PALACE.x - 80, originY + PALACE.y - 70)
  void time
}

function drawBridgeBits(
  ctx: CanvasRenderingContext2D,
  s: RenderState,
  originX: number,
  originY: number,
  atlas: ReturnType<typeof getAtlas>,
): void {
  const bridge = s.route.filter((p) => p.biome === 'bridge')
  if (bridge.length < 4) return
  const towers = [bridge[Math.floor(bridge.length * 0.2)], bridge[Math.floor(bridge.length * 0.78)]]
  for (const p of towers) {
    ctx.drawImage(atlas.tower, originX + Math.round(p.x - 52), originY + Math.round(p.y - 60))
    ctx.drawImage(atlas.tower, originX + Math.round(p.x + 28), originY + Math.round(p.y - 60))
    ctx.strokeStyle = PAL.cable
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(originX + p.x - 40, originY + p.y - 52)
    ctx.quadraticCurveTo(originX + p.x, originY + p.y - 18, originX + p.x + 40, originY + p.y - 52)
    ctx.stroke()
  }
  ctx.fillStyle = PAL.bridge1
  for (let i = 0; i < bridge.length; i += 2) {
    const p = bridge[i]
    ctx.fillRect(originX + Math.round(p.x + p.nx * 20), originY + Math.round(p.y + p.ny * 20), 2, 2)
    ctx.fillRect(originX + Math.round(p.x - p.nx * 20), originY + Math.round(p.y - p.ny * 20), 2, 2)
  }
}

function drawMarinaWaterSparkle(ctx: CanvasRenderingContext2D, s: RenderState, originX: number, originY: number): void {
  if (s.camY > 220) return
  for (let i = 0; i < 8; i++) {
    const x = 40 + i * 50 + Math.sin(s.time + i) * 4
    ctx.fillStyle = PAL.foam
    ctx.fillRect(originX + Math.round(x), originY + 18 + (i % 3), 3, 1)
  }
}

