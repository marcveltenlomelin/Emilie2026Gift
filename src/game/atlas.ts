import { PAL, hash2, makeCanvas, px, rect, stamp } from './pixel'

export type Dir = 'down' | 'up' | 'left' | 'right'
export type TileId =
  | 'grass'
  | 'grass2'
  | 'grass3'
  | 'flower'
  | 'dirt'
  | 'sand'
  | 'cobble'
  | 'asphalt'
  | 'asphaltLine'
  | 'water'
  | 'bridge'
  | 'redwoodFloor'
  | 'cliff'
  | 'sidewalk'

export interface Atlas {
  tiles: Record<TileId, HTMLCanvasElement[]>
  emilie: Record<Dir, HTMLCanvasElement[]>
  marc: Record<Dir, HTMLCanvasElement[]>
  frida: Record<Dir, HTMLCanvasElement[]>
  car: Record<Dir, HTMLCanvasElement>
  houses: HTMLCanvasElement[]
  apartment: HTMLCanvasElement
  palace: HTMLCanvasElement
  tower: HTMLCanvasElement
  willow: HTMLCanvasElement
  pine: HTMLCanvasElement
  cypress: HTMLCanvasElement
  redwood: HTMLCanvasElement
  duck: HTMLCanvasElement[]
  sailboat: HTMLCanvasElement
  clue: HTMLCanvasElement[]
  treat: HTMLCanvasElement
  coffee: HTMLCanvasElement
  star: HTMLCanvasElement
  camper: HTMLCanvasElement
  chest: HTMLCanvasElement
  inn: HTMLCanvasElement
  bench: HTMLCanvasElement
  plaque: HTMLCanvasElement
  heart: HTMLCanvasElement
  woof: HTMLCanvasElement
  sun: HTMLCanvasElement
  dust: HTMLCanvasElement
}

let cached: Atlas | null = null

export function getAtlas(): Atlas {
  if (!cached) cached = bakeAtlas()
  return cached
}

function bakeAtlas(): Atlas {
  return {
    tiles: {
      grass: [bakeGrass(0), bakeGrass(1)],
      grass2: [bakeGrass(2), bakeGrass(3)],
      grass3: [bakeGrass(4), bakeGrass(5)],
      flower: [bakeFlower(0), bakeFlower(1)],
      dirt: [bakeDirt()],
      sand: [bakeSand()],
      cobble: [bakeCobble()],
      asphalt: [bakeAsphalt(false)],
      asphaltLine: [bakeAsphalt(true)],
      water: [bakeWater(0), bakeWater(1), bakeWater(2), bakeWater(3)],
      bridge: [bakeBridgeDeck()],
      redwoodFloor: [bakeRedwoodFloor()],
      cliff: [bakeCliff()],
      sidewalk: [bakeSidewalk()],
    },
    emilie: bakePerson('emilie'),
    marc: bakePerson('marc'),
    frida: bakeFrida(),
    car: {
      down: bakeCar('down'),
      up: bakeCar('up'),
      left: bakeCar('left'),
      right: bakeCar('right'),
    },
    houses: [bakeHouse('cream'), bakeHouse('sage'), bakeHouse('rose'), bakeHouse('sky')],
    apartment: bakeApartment(),
    palace: bakePalace(),
    tower: bakeTower(),
    willow: bakeWillow(),
    pine: bakePine(),
    cypress: bakeCypress(),
    redwood: bakeRedwood(),
    duck: [bakeDuck(0), bakeDuck(1)],
    sailboat: bakeSailboat(),
    clue: [bakeClue(0), bakeClue(1)],
    treat: bakeTreat(),
    coffee: bakeCoffee(),
    star: bakeStar(),
    camper: bakeCamper(),
    chest: bakeChest(),
    inn: bakeInn(),
    bench: bakeBench(),
    plaque: bakePlaque(),
    heart: bakeHeart(),
    woof: bakeWoof(),
    sun: bakeSun(),
    dust: bakeDust(),
  }
}

function bakeGrass(seed: number): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(16, 16)
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const n = hash2(x + seed * 17, y + seed * 9)
      let c: string = PAL.grass2
      if (n < 0.18) c = PAL.grass1
      else if (n > 0.82) c = PAL.grass3
      if ((x + y + seed) % 7 === 0 && n > 0.4) c = PAL.grass0
      px(ctx, x, y, c)
    }
  }
  for (let i = 0; i < 7; i++) {
    const x = Math.floor(hash2(i, seed + 3) * 15)
    const y = Math.floor(hash2(seed + 5, i) * 14)
    px(ctx, x, y, PAL.grassHi)
    px(ctx, x, y + 1, PAL.grass3)
    if (hash2(i, seed) > 0.55) px(ctx, x + 1, y + 1, PAL.grass0)
  }
  return canvas
}

function bakeFlower(seed: number): HTMLCanvasElement {
  const canvas = bakeGrass(seed + 8)
  const ctx = canvas.getContext('2d')!
  const blooms = [
    [3, 4, PAL.flowerP],
    [11, 6, PAL.flowerY],
    [7, 12, PAL.flowerW],
    [13, 13, PAL.flowerP],
  ] as const
  for (const [x, y, c] of blooms) {
    px(ctx, x, y, c)
    px(ctx, x + 1, y, PAL.flowerW)
    px(ctx, x, y + 1, PAL.grass0)
  }
  return canvas
}

function bakeDirt(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(16, 16)
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const n = hash2(x, y + 40)
      px(ctx, x, y, n < 0.3 ? PAL.dirt0 : n > 0.75 ? PAL.dirt2 : PAL.dirt1)
    }
  }
  return canvas
}

function bakeSand(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(16, 16)
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const n = hash2(x + 9, y + 2)
      px(ctx, x, y, n < 0.25 ? PAL.sand0 : n > 0.8 ? PAL.sand2 : PAL.sand1)
    }
  }
  px(ctx, 4, 7, PAL.sand2)
  px(ctx, 12, 3, PAL.dirt2)
  return canvas
}

function bakeCobble(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(16, 16)
  rect(ctx, 0, 0, 16, 16, PAL.cobble1)
  for (let y = 0; y < 16; y += 4) {
    for (let x = 0; x < 16; x += 4) {
      const ox = (y / 4) % 2 === 0 ? 0 : 2
      rect(ctx, (x + ox) % 16, y, 3, 3, hash2(x, y) > 0.5 ? PAL.cobble2 : PAL.cobble0)
      px(ctx, (x + ox) % 16, y, PAL.cobble3)
    }
  }
  return canvas
}

function bakeSidewalk(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(16, 16)
  rect(ctx, 0, 0, 16, 16, PAL.cobble2)
  for (let y = 0; y < 16; y += 8) {
    rect(ctx, 0, y, 16, 1, PAL.cobble0)
    for (let x = 0; x < 16; x += 8) rect(ctx, x, y, 1, 8, PAL.cobble1)
  }
  px(ctx, 3, 3, PAL.cobble3)
  px(ctx, 11, 10, PAL.cobble3)
  return canvas
}

function bakeAsphalt(line: boolean): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(16, 16)
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const n = hash2(x + 20, y + 11)
      px(ctx, x, y, n < 0.2 ? PAL.asphalt0 : n > 0.85 ? PAL.asphaltHi : PAL.asphalt1)
    }
  }
  if (line) {
    rect(ctx, 7, 1, 2, 5, PAL.line)
    rect(ctx, 7, 10, 2, 5, PAL.line)
  }
  return canvas
}

function bakeWater(frame: number): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(16, 16)
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const band = (y + frame) % 4
      const n = hash2(x + frame * 3, y)
      let c: string = band === 0 ? PAL.water2 : band === 2 ? PAL.water0 : PAL.water1
      if (n > 0.9) c = PAL.water3
      px(ctx, x, y, c)
    }
  }
  const crest = (frame * 3) % 16
  for (let x = 0; x < 16; x++) {
    if ((x + frame) % 5 === 0) {
      px(ctx, x, (crest + (x % 3)) % 16, PAL.waterHi)
      if ((x + frame) % 10 === 0) px(ctx, x, (crest + 1) % 16, PAL.foam)
    }
  }
  return canvas
}

function bakeBridgeDeck(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(16, 16)
  rect(ctx, 0, 0, 16, 16, PAL.asphalt1)
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (hash2(x, y + 70) > 0.8) px(ctx, x, y, PAL.asphalt2)
    }
  }
  rect(ctx, 0, 0, 16, 2, PAL.bridge1)
  rect(ctx, 0, 14, 16, 2, PAL.bridge0)
  rect(ctx, 7, 4, 2, 8, PAL.line)
  return canvas
}

function bakeRedwoodFloor(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(16, 16)
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const n = hash2(x + 3, y + 90)
      px(ctx, x, y, n < 0.35 ? PAL.dirt0 : n > 0.7 ? PAL.grass0 : PAL.canopy0)
    }
  }
  px(ctx, 5, 6, PAL.redwood2)
  px(ctx, 10, 11, PAL.dirt2)
  return canvas
}

function bakeCliff(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(16, 16)
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const n = hash2(x + 12, y + 4)
      px(ctx, x, y, y < 5 ? PAL.grass1 : n < 0.4 ? PAL.dirt0 : PAL.sand0)
    }
  }
  rect(ctx, 0, 5, 16, 1, PAL.dirt1)
  return canvas
}

function bakePerson(who: 'emilie' | 'marc'): Record<Dir, HTMLCanvasElement[]> {
  const dirs: Dir[] = ['down', 'up', 'left', 'right']
  const out = {} as Record<Dir, HTMLCanvasElement[]>
  for (const dir of dirs) {
    out[dir] = [0, 1, 2, 3].map((frame) => bakePersonFrame(who, dir, frame))
  }
  return out
}

function outlineSprite(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const img = ctx.getImageData(0, 0, w, h)
  const src = img.data
  const mark: boolean[] = []
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      mark[y * w + x] = src[i + 3] > 0
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (mark[y * w + x]) continue
      const near =
        (x > 0 && mark[y * w + x - 1]) ||
        (x < w - 1 && mark[y * w + x + 1]) ||
        (y > 0 && mark[(y - 1) * w + x]) ||
        (y < h - 1 && mark[(y + 1) * w + x])
      if (near) px(ctx, x, y, PAL.ink)
    }
  }
}

function bakePersonFrame(who: 'emilie' | 'marc', dir: Dir, frame: number): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(16, 24)
  const walk = frame === 1 ? 1 : frame === 3 ? -1 : 0
  const bob = frame % 2
  const hair = who === 'emilie' ? PAL.emHair : PAL.marcHair
  const hairD = who === 'emilie' ? PAL.emHairD : PAL.ink
  const hairHi = who === 'emilie' ? PAL.emHairHi : PAL.marcHairHi
  const shirt = who === 'emilie' ? PAL.sweater : PAL.shirt
  const shirtD = who === 'emilie' ? PAL.terra : PAL.shirtD

  rect(ctx, 4, 22, 8, 2, 'rgba(20,12,8,0.45)')

  if (dir === 'down' || dir === 'up') {
    rect(ctx, 5, 16 + bob, 2, 5, PAL.jeans)
    rect(ctx, 9, 16 + bob, 2, 5, PAL.jeans)
    rect(ctx, 5 + walk, 21 + bob, 3, 2, PAL.shoe)
    rect(ctx, 8 - walk, 21 + bob, 3, 2, PAL.shoe)
    rect(ctx, 4, 10 + bob, 8, 7, shirt)
    rect(ctx, 4, 15 + bob, 8, 2, shirtD)
    rect(ctx, 2, 11 + bob + walk, 2, 5, shirt)
    rect(ctx, 12, 11 + bob - walk, 2, 5, shirt)
    rect(ctx, 2, 15 + bob + walk, 2, 2, PAL.skin)
    rect(ctx, 12, 15 + bob - walk, 2, 2, PAL.skin)
    rect(ctx, 5, 4 + bob, 6, 6, PAL.skin)
    px(ctx, 4, 6 + bob, PAL.skin)
    px(ctx, 11, 6 + bob, PAL.skin)
    if (dir === 'down') {
      px(ctx, 6, 7 + bob, PAL.ink)
      px(ctx, 9, 7 + bob, PAL.ink)
      px(ctx, 7, 8 + bob, PAL.skinD)
      px(ctx, 5, 8 + bob, PAL.blush)
      px(ctx, 10, 8 + bob, PAL.blush)
    }
    if (who === 'emilie') {
      rect(ctx, 4, 2 + bob, 8, 4, hair)
      rect(ctx, 3, 4 + bob, 2, 10, hair)
      rect(ctx, 11, 4 + bob, 2, 10, hair)
      px(ctx, 6, 2 + bob, hairHi)
      px(ctx, 9, 3 + bob, hairHi)
      px(ctx, 3, 13 + bob, hairD)
      px(ctx, 12, 13 + bob, hairD)
      if (dir === 'up') {
        rect(ctx, 4, 3 + bob, 8, 8, hair)
        rect(ctx, 3, 5 + bob, 2, 9, hair)
        rect(ctx, 11, 5 + bob, 2, 9, hair)
      }
    } else {
      rect(ctx, 4, 2 + bob, 8, 4, hair)
      rect(ctx, 3, 3 + bob, 2, 4, hair)
      rect(ctx, 11, 3 + bob, 2, 4, hair)
      px(ctx, 5, 2 + bob, hairHi)
      px(ctx, 12, 4 + bob, hair)
      if (dir === 'up') rect(ctx, 4, 3 + bob, 8, 6, hair)
      else {
        rect(ctx, 7, 11 + bob, 2, 5, PAL.shirtD)
      }
    }
  } else {
    const right = dir === 'right'
    rect(ctx, 6, 16 + bob, 2, 5, PAL.jeans)
    rect(ctx, 8, 16 + bob, 2, 5, PAL.jeans)
    rect(ctx, 5 + walk, 21 + bob, 3, 2, PAL.shoe)
    rect(ctx, 8 - walk, 21 + bob, 3, 2, PAL.shoe)
    rect(ctx, 5, 10 + bob, 6, 7, shirt)
    rect(ctx, 5, 15 + bob, 6, 2, shirtD)
    rect(ctx, right ? 10 : 3, 11 + bob, 2, 5, shirt)
    rect(ctx, right ? 10 : 3, 15 + bob, 2, 2, PAL.skin)
    rect(ctx, right ? 6 : 4, 4 + bob, 6, 6, PAL.skin)
    px(ctx, right ? 10 : 5, 7 + bob, PAL.ink)
    if (who === 'emilie') {
      rect(ctx, right ? 5 : 4, 2 + bob, 7, 4, hair)
      rect(ctx, right ? 4 : 10, 4 + bob, 2, 10, hair)
      px(ctx, 7, 2 + bob, hairHi)
    } else {
      rect(ctx, right ? 5 : 4, 2 + bob, 7, 4, hair)
      px(ctx, right ? 11 : 4, 4 + bob, hair)
    }
  }
  outlineSprite(ctx, 16, 24)
  return canvas
}

function bakeFridaFrameOutlined(dir: Dir, frame: number): HTMLCanvasElement {
  const canvas = bakeFridaFrame(dir, frame)
  const ctx = canvas.getContext('2d')!
  outlineSprite(ctx, 20, 14)
  return canvas
}

function bakeFrida(): Record<Dir, HTMLCanvasElement[]> {
  const dirs: Dir[] = ['down', 'up', 'left', 'right']
  const out = {} as Record<Dir, HTMLCanvasElement[]>
  for (const dir of dirs) {
    out[dir] = [0, 1, 2, 3].map((frame) => bakeFridaFrameOutlined(dir, frame))
  }
  return out
}

function bakeFridaFrame(dir: Dir, frame: number): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(20, 14)
  const step = frame % 2
  rect(ctx, 4, 12, 12, 2, PAL.inkSoft)
  if (dir === 'left' || dir === 'right') {
    const flip = dir === 'left'
    const bodyX = flip ? 4 : 3
    rect(ctx, bodyX, 5, 12, 5, PAL.fridaB)
    rect(ctx, bodyX + 1, 8, 10, 2, PAL.fridaT)
    rect(ctx, bodyX + 2, 9, 3, 3 + step, PAL.fridaB)
    rect(ctx, bodyX + 8, 9, 3, 3 - step, PAL.fridaB)
    const headX = flip ? 2 : 13
    rect(ctx, headX, 3, 5, 5, PAL.fridaB)
    rect(ctx, headX + (flip ? 0 : 3), 5, 3, 2, PAL.fridaT)
    px(ctx, headX + (flip ? 1 : 3), 5, PAL.ink)
    rect(ctx, headX + (flip ? 3 : 0), 2, 2, 3, PAL.fridaB)
    // collar
    rect(ctx, flip ? 6 : 11, 6, 3, 2, PAL.collar)
    px(ctx, flip ? 7 : 12, 6, PAL.turq)
    // tail
    const tailX = flip ? 16 : 2
    px(ctx, tailX, 4 - step, PAL.fridaB)
    px(ctx, tailX + (flip ? 1 : -1), 3 - step, PAL.fridaB)
  } else {
    rect(ctx, 5, 5, 10, 5, PAL.fridaB)
    rect(ctx, 6, 8, 8, 2, PAL.fridaT)
    rect(ctx, 6, 9, 2, 3 + step, PAL.fridaB)
    rect(ctx, 12, 9, 2, 3 - step, PAL.fridaB)
    rect(ctx, 7, 2, 6, 5, PAL.fridaB)
    if (dir === 'down') {
      rect(ctx, 8, 5, 4, 2, PAL.fridaT)
      px(ctx, 8, 4, PAL.ink)
      px(ctx, 11, 4, PAL.ink)
      rect(ctx, 6, 3, 2, 3, PAL.fridaB)
      rect(ctx, 12, 3, 2, 3, PAL.fridaB)
    }
    rect(ctx, 8, 6, 4, 1, PAL.collar)
    px(ctx, 9, 6, PAL.turq)
    px(ctx, 10, 6, PAL.turq)
    px(ctx, 9, 3 - step, PAL.fridaB)
  }
  return canvas
}

function bakeCar(dir: Dir): HTMLCanvasElement {
  const vertical = dir === 'up' || dir === 'down'
  const w = vertical ? 32 : 48
  const h = vertical ? 48 : 32
  const { canvas, ctx } = makeCanvas(w, h)
  if (vertical) {
    rect(ctx, 6, 44, 20, 3, PAL.inkSoft)
    rect(ctx, 6, 6, 20, 36, PAL.car1)
    rect(ctx, 7, 7, 18, 34, PAL.car2)
    rect(ctx, 8, 8, 16, 4, PAL.car3)
    rect(ctx, 6, 6, 20, 2, PAL.car0)
    rect(ctx, 6, 40, 20, 2, PAL.car0)
    rect(ctx, 4, 12, 2, 8, PAL.tire)
    rect(ctx, 26, 12, 2, 8, PAL.tire)
    rect(ctx, 4, 30, 2, 8, PAL.tire)
    rect(ctx, 26, 30, 2, 8, PAL.tire)
    if (dir === 'up') {
      rect(ctx, 9, 12, 14, 10, PAL.glassD)
      rect(ctx, 10, 13, 6, 3, PAL.glassHi)
      rect(ctx, 9, 26, 14, 8, PAL.glassD)
      rect(ctx, 8, 6, 4, 3, PAL.light)
      rect(ctx, 20, 6, 4, 3, PAL.light)
      rect(ctx, 8, 40, 4, 2, PAL.brakeD)
      rect(ctx, 20, 40, 4, 2, PAL.brakeD)
    } else {
      rect(ctx, 9, 26, 14, 10, PAL.glassD)
      rect(ctx, 10, 28, 6, 3, PAL.glassHi)
      rect(ctx, 9, 12, 14, 8, PAL.glassD)
      rect(ctx, 8, 40, 4, 3, PAL.brake)
      rect(ctx, 20, 40, 4, 3, PAL.brake)
      rect(ctx, 8, 6, 4, 2, PAL.light)
      rect(ctx, 20, 6, 4, 2, PAL.light)
    }
    rect(ctx, 10, 22, 12, 2, PAL.car0)
    px(ctx, 15, 4, PAL.car3)
  } else {
    rect(ctx, 4, 28, 40, 3, PAL.inkSoft)
    rect(ctx, 4, 8, 40, 18, PAL.car1)
    rect(ctx, 5, 9, 38, 16, PAL.car2)
    rect(ctx, 8, 9, 20, 3, PAL.car3)
    rect(ctx, 4, 8, 40, 2, PAL.car0)
    rect(ctx, 4, 24, 40, 2, PAL.car0)
    rect(ctx, 10, 24, 8, 3, PAL.tire)
    rect(ctx, 30, 24, 8, 3, PAL.tire)
    rect(ctx, 10, 6, 8, 3, PAL.tire)
    rect(ctx, 30, 6, 8, 3, PAL.tire)
    if (dir === 'right') {
      rect(ctx, 28, 11, 10, 10, PAL.glassD)
      rect(ctx, 30, 12, 4, 3, PAL.glassHi)
      rect(ctx, 14, 11, 12, 10, PAL.glassD)
      rect(ctx, 42, 12, 3, 4, PAL.light)
      rect(ctx, 42, 18, 3, 4, PAL.light)
      rect(ctx, 4, 12, 2, 4, PAL.brakeD)
      rect(ctx, 4, 18, 2, 4, PAL.brakeD)
    } else {
      rect(ctx, 10, 11, 10, 10, PAL.glassD)
      rect(ctx, 12, 12, 4, 3, PAL.glassHi)
      rect(ctx, 22, 11, 12, 10, PAL.glassD)
      rect(ctx, 3, 12, 3, 4, PAL.light)
      rect(ctx, 3, 18, 3, 4, PAL.light)
      rect(ctx, 42, 12, 2, 4, PAL.brakeD)
      rect(ctx, 42, 18, 2, 4, PAL.brakeD)
    }
    rect(ctx, 18, 8, 12, 2, PAL.car3)
  }
  outlineSprite(ctx, w, h)
  return canvas
}

function bakeHouse(kind: 'cream' | 'sage' | 'rose' | 'sky'): HTMLCanvasElement {
  const wall = kind === 'cream' ? PAL.cream : kind === 'sage' ? PAL.sage : kind === 'rose' ? PAL.rose : PAL.sky
  const wallD = kind === 'cream' ? PAL.creamD : kind === 'sage' ? PAL.sageD : kind === 'rose' ? PAL.roseD : PAL.skyD
  const { canvas, ctx } = makeCanvas(48, 40)
  rect(ctx, 2, 36, 44, 3, PAL.inkSoft)
  rect(ctx, 4, 14, 40, 22, wall)
  rect(ctx, 4, 14, 40, 2, wallD)
  rect(ctx, 4, 34, 40, 2, wallD)
  // roof
  for (let y = 0; y < 12; y++) {
    const inset = Math.floor(y / 2)
    rect(ctx, 2 + inset, 4 + y, 44 - inset * 2, 1, y % 2 === 0 ? PAL.roof1 : PAL.roof2)
  }
  rect(ctx, 2, 14, 44, 2, PAL.roof0)
  // windows
  for (const x of [10, 28]) {
    rect(ctx, x, 18, 10, 10, PAL.wood0)
    rect(ctx, x + 1, 19, 8, 8, PAL.window)
    rect(ctx, x + 4, 19, 1, 8, PAL.wood1)
    rect(ctx, x + 1, 22, 8, 1, PAL.wood1)
    px(ctx, x + 2, 20, PAL.white)
  }
  // door
  rect(ctx, 20, 24, 8, 12, PAL.wood1)
  rect(ctx, 21, 25, 6, 10, PAL.wood2)
  px(ctx, 25, 30, PAL.gold)
  // flower box
  rect(ctx, 10, 28, 10, 3, PAL.wood1)
  px(ctx, 12, 27, PAL.flowerP)
  px(ctx, 15, 27, PAL.flowerY)
  px(ctx, 18, 27, PAL.flowerW)
  return canvas
}

function bakeApartment(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(64, 52)
  rect(ctx, 2, 48, 60, 3, PAL.inkSoft)
  rect(ctx, 4, 16, 56, 32, PAL.cream)
  rect(ctx, 4, 16, 56, 2, PAL.creamD)
  for (let y = 0; y < 14; y++) {
    const inset = Math.floor(y / 2)
    rect(ctx, 2 + inset, 4 + y, 60 - inset * 2, 1, y % 2 === 0 ? PAL.roof0 : PAL.roof1)
  }
  rect(ctx, 2, 16, 60, 2, PAL.roof0)
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const x = 10 + col * 16
      const y = 20 + row * 12
      rect(ctx, x, y, 10, 8, PAL.wood0)
      rect(ctx, x + 1, y + 1, 8, 6, PAL.window)
      rect(ctx, x + 4, y + 1, 1, 6, PAL.wood1)
    }
  }
  rect(ctx, 26, 36, 12, 12, PAL.wood1)
  rect(ctx, 27, 37, 10, 10, PAL.wood2)
  px(ctx, 34, 42, PAL.gold)
  return canvas
}

function bakePalace(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(160, 112)
  for (let y = 52; y < 108; y++) {
    for (let x = 10; x < 150; x++) {
      const dx = (x - 78) / 66
      const dy = (y - 80) / 26
      if (dx * dx + dy * dy < 1) {
        const n = hash2(x, y)
        px(ctx, x, y, n > 0.92 ? PAL.foam : n > 0.55 ? PAL.water2 : PAL.water1)
      } else if (dx * dx + dy * dy < 1.18) {
        px(ctx, x, y, PAL.sand1)
      }
    }
  }
  for (let i = 0; i < 13; i++) {
    const a = Math.PI * 0.08 + i * 0.07
    const cx = Math.round(76 + Math.cos(a) * 54)
    const cy = Math.round(50 + Math.sin(a) * 26)
    rect(ctx, cx - 2, cy - 20, 5, 24, PAL.palace2)
    rect(ctx, cx - 2, cy - 20, 1, 24, PAL.palace0)
    rect(ctx, cx + 2, cy - 20, 1, 24, PAL.palaceD)
    rect(ctx, cx - 3, cy - 22, 7, 3, PAL.palace1)
    rect(ctx, cx - 3, cy + 3, 7, 2, PAL.palaceD)
  }
  rect(ctx, 70, 26, 8, 4, PAL.palace1)
  rect(ctx, 108, 30, 40, 30, PAL.palace1)
  rect(ctx, 108, 30, 40, 2, PAL.palace2)
  rect(ctx, 108, 58, 40, 3, PAL.palaceD)
  for (let y = 0; y < 18; y++) {
    const half = Math.round(16 * Math.sin((y / 17) * Math.PI))
    rect(ctx, 128 - half, 12 + y, half * 2, 1, y < 7 ? PAL.palace2 : PAL.palace0)
  }
  rect(ctx, 124, 8, 8, 5, PAL.palace2)
  rect(ctx, 116, 38, 7, 9, PAL.window)
  rect(ctx, 133, 38, 7, 9, PAL.window)
  rect(ctx, 124, 46, 8, 14, PAL.wood1)
  rect(ctx, 112, 60, 32, 4, PAL.palace0)
  rect(ctx, 110, 64, 36, 3, PAL.palaceD)
  return canvas
}

function bakeTower(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(28, 72)
  rect(ctx, 6, 8, 16, 60, PAL.bridge1)
  rect(ctx, 6, 8, 3, 60, PAL.bridge2)
  rect(ctx, 19, 8, 3, 60, PAL.bridge0)
  rect(ctx, 4, 4, 20, 8, PAL.bridge1)
  rect(ctx, 8, 0, 12, 6, PAL.bridge2)
  rect(ctx, 8, 20, 12, 4, PAL.bridge0)
  rect(ctx, 8, 36, 12, 4, PAL.bridge0)
  rect(ctx, 8, 52, 12, 4, PAL.bridge0)
  rect(ctx, 11, 24, 6, 8, PAL.inkSoft)
  rect(ctx, 11, 40, 6, 8, PAL.inkSoft)
  return canvas
}

function bakeWillow(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(32, 40)
  rect(ctx, 10, 36, 12, 3, PAL.inkSoft)
  rect(ctx, 14, 18, 4, 18, PAL.wood1)
  rect(ctx, 15, 18, 2, 18, PAL.wood2)
  for (let i = 0; i < 18; i++) {
    const x = 4 + (i * 7) % 24
    const y = 6 + (i * 5) % 16
    rect(ctx, x, y, 5, 4, i % 2 ? PAL.willow : PAL.canopy2)
    px(ctx, x + 1, y, PAL.grassHi)
  }
  for (let i = 0; i < 8; i++) {
    rect(ctx, 6 + i * 3, 18, 1, 10 + (i % 3) * 2, PAL.canopy1)
  }
  return canvas
}

function bakePine(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(24, 36)
  rect(ctx, 6, 32, 12, 3, PAL.inkSoft)
  rect(ctx, 10, 24, 4, 10, PAL.wood1)
  const layers = [
    [8, 4, 8],
    [5, 10, 14],
    [3, 16, 18],
    [2, 22, 20],
  ]
  for (const [x, y, w] of layers) {
    rect(ctx, x, y, w, 8, PAL.pine1)
    rect(ctx, x, y + 6, w, 2, PAL.pine0)
    rect(ctx, x + 2, y, w - 6, 2, PAL.pine2)
  }
  return canvas
}

function bakeCypress(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(16, 40)
  rect(ctx, 4, 36, 8, 3, PAL.inkSoft)
  rect(ctx, 7, 28, 3, 10, PAL.wood0)
  for (let y = 2; y < 30; y++) {
    const w = 2 + Math.floor((y < 16 ? y : 30 - y) / 3)
    rect(ctx, 8 - w, y, w * 2, 1, y % 3 === 0 ? PAL.canopy2 : PAL.canopy1)
  }
  return canvas
}

function bakeRedwood(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(32, 64)
  rect(ctx, 8, 60, 16, 3, PAL.inkSoft)
  rect(ctx, 13, 28, 6, 34, PAL.redwood1)
  rect(ctx, 13, 28, 2, 34, PAL.redwood2)
  rect(ctx, 17, 28, 2, 34, PAL.redwood0)
  const layers = [
    [10, 2, 12],
    [6, 10, 20],
    [3, 18, 26],
    [2, 26, 28],
    [4, 34, 24],
  ]
  for (const [x, y, w] of layers) {
    rect(ctx, x, y, w, 10, PAL.canopy1)
    rect(ctx, x, y + 8, w, 2, PAL.canopy0)
    rect(ctx, x + 3, y, w - 8, 2, PAL.canopy3)
  }
  return canvas
}

function bakeDuck(frame: number): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(12, 10)
  rect(ctx, 2, 4, 7, 4, PAL.white)
  rect(ctx, 3, 5, 5, 2, PAL.cream)
  rect(ctx, 8, 3, 3, 3, PAL.canopy2)
  px(ctx, 10, 4, PAL.ink)
  px(ctx, 11, 5, PAL.goldD)
  rect(ctx, 3, 8, 2, 1 + frame, PAL.goldD)
  return canvas
}

function bakeSailboat(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(20, 18)
  rect(ctx, 3, 12, 14, 3, PAL.wood2)
  rect(ctx, 9, 2, 2, 11, PAL.wood0)
  for (let y = 3; y < 12; y++) rect(ctx, 11, y, 6 - Math.floor((y - 3) / 3), 1, PAL.white)
  return canvas
}

function bakeClue(frame: number): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(16, 16)
  const rows = [
    '................',
    '.......gg.......',
    '......gGGg......',
    '.....gGGGGg.....',
    '......gGGg......',
    '.......gg.......',
    '......wwww......',
    '.....wYYYYw.....',
    '.....wYwwYw.....',
    '.....wYYYYw.....',
    '......wwww......',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]
  stamp(ctx, rows, { g: PAL.goldD, G: frame ? PAL.white : PAL.gold, w: PAL.creamD, Y: PAL.gold })
  return canvas
}

function bakeTreat(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(12, 10)
  rect(ctx, 2, 3, 8, 5, PAL.terra)
  rect(ctx, 3, 4, 6, 3, PAL.wood3)
  return canvas
}

function bakeCoffee(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(10, 12)
  rect(ctx, 2, 3, 6, 8, PAL.white)
  rect(ctx, 3, 4, 4, 3, PAL.wood1)
  rect(ctx, 8, 5, 2, 4, PAL.creamD)
  return canvas
}

function bakeStar(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(12, 12)
  stamp(
    ctx,
    ['.....g......', '....gGg.....', '.gggGGGggg..', '..gGGGGGg...', '...gGGGg....', '..gGg.gGg...', '.gg.....gg..', '............', '............', '............', '............', '............'],
    { g: PAL.goldD, G: PAL.gold },
  )
  return canvas
}

function bakeCamper(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(40, 22)
  rect(ctx, 2, 18, 36, 3, PAL.inkSoft)
  rect(ctx, 2, 6, 36, 12, PAL.cream)
  rect(ctx, 2, 6, 36, 2, PAL.creamD)
  rect(ctx, 6, 8, 10, 6, PAL.glass)
  rect(ctx, 20, 8, 8, 6, PAL.rose)
  rect(ctx, 6, 16, 6, 4, PAL.tire)
  rect(ctx, 28, 16, 6, 4, PAL.tire)
  return canvas
}

function bakeChest(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(20, 16)
  rect(ctx, 2, 6, 16, 9, PAL.wood1)
  rect(ctx, 2, 4, 16, 4, PAL.wood2)
  rect(ctx, 2, 8, 16, 1, PAL.goldD)
  rect(ctx, 8, 7, 4, 4, PAL.gold)
  px(ctx, 9, 8, PAL.goldD)
  return canvas
}

function bakeInn(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(80, 56)
  rect(ctx, 4, 52, 72, 3, PAL.inkSoft)
  rect(ctx, 6, 20, 68, 32, PAL.cream)
  for (let y = 0; y < 16; y++) {
    const inset = Math.floor(y / 2)
    rect(ctx, 4 + inset, 6 + y, 72 - inset * 2, 1, y % 2 ? PAL.roof1 : PAL.roof2)
  }
  rect(ctx, 4, 20, 72, 2, PAL.roof0)
  for (const x of [14, 34, 54]) {
    rect(ctx, x, 26, 12, 10, PAL.wood0)
    rect(ctx, x + 1, 27, 10, 8, PAL.window)
  }
  rect(ctx, 34, 38, 12, 14, PAL.wood1)
  rect(ctx, 10, 48, 8, 4, PAL.canopy2)
  rect(ctx, 62, 48, 8, 4, PAL.canopy2)
  return canvas
}

function bakeBench(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(24, 12)
  rect(ctx, 2, 4, 20, 3, PAL.wood2)
  rect(ctx, 3, 7, 2, 4, PAL.wood0)
  rect(ctx, 19, 7, 2, 4, PAL.wood0)
  return canvas
}

function bakePlaque(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(48, 12)
  rect(ctx, 0, 0, 48, 12, PAL.wood1)
  rect(ctx, 1, 1, 46, 10, PAL.wood2)
  px(ctx, 2, 2, PAL.gold)
  px(ctx, 45, 2, PAL.gold)
  px(ctx, 2, 9, PAL.gold)
  px(ctx, 45, 9, PAL.gold)
  return canvas
}

function bakeHeart(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(7, 6)
  stamp(ctx, ['.hh.hh.', 'hHHhHHh', 'hHHHHHh', '.hHHHh.', '..hHh..', '...h...'], { h: PAL.heart, H: '#f08090' })
  return canvas
}

function bakeWoof(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(22, 12)
  rect(ctx, 0, 0, 22, 10, PAL.cream)
  rect(ctx, 0, 0, 22, 1, PAL.wood1)
  rect(ctx, 0, 9, 22, 1, PAL.wood1)
  rect(ctx, 0, 0, 1, 10, PAL.wood1)
  rect(ctx, 21, 0, 1, 10, PAL.wood1)
  return canvas
}

function bakeSun(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(12, 12)
  rect(ctx, 3, 3, 6, 6, PAL.gold)
  rect(ctx, 4, 4, 4, 4, PAL.goldD)
  px(ctx, 5, 0, PAL.gold)
  px(ctx, 5, 11, PAL.gold)
  px(ctx, 0, 5, PAL.gold)
  px(ctx, 11, 5, PAL.gold)
  return canvas
}

function bakeDust(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(6, 4)
  px(ctx, 1, 1, PAL.sand2)
  px(ctx, 2, 2, PAL.sand1)
  px(ctx, 4, 1, PAL.creamD)
  return canvas
}
