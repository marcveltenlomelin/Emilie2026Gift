export const TILE = 16
export const VIEW_W = 480
export const VIEW_H = 270

export const PAL = {
  ink: '#2a1a12',
  inkSoft: '#3d2818',
  grass0: '#3f6b2c',
  grass1: '#4f8236',
  grass2: '#63a044',
  grass3: '#7fbc52',
  grassHi: '#a4d46a',
  flowerP: '#e89ab0',
  flowerY: '#f0d060',
  flowerW: '#f4efe0',
  dirt0: '#8a6238',
  dirt1: '#a67a48',
  dirt2: '#c4965c',
  sand0: '#c4a06a',
  sand1: '#d8b87e',
  sand2: '#ead09a',
  cobble0: '#8a7058',
  cobble1: '#a88868',
  cobble2: '#c4a480',
  cobble3: '#d8bc98',
  asphalt0: '#3e424c',
  asphalt1: '#4c5160',
  asphalt2: '#5c6270',
  asphaltHi: '#6e7484',
  line: '#e8c85a',
  water0: '#1e4e72',
  water1: '#2a6490',
  water2: '#3a7eae',
  water3: '#5aa0c8',
  waterHi: '#8ec8e0',
  foam: '#e4f4fa',
  wood0: '#5a341c',
  wood1: '#7a4a28',
  wood2: '#9a6434',
  wood3: '#c4884a',
  cream: '#f0e2c4',
  creamD: '#d8c4a0',
  sage: '#a8b89a',
  sageD: '#849478',
  rose: '#d4a090',
  roseD: '#b08070',
  sky: '#a8c4d4',
  skyD: '#7ea0b4',
  roof0: '#6a3428',
  roof1: '#8a4434',
  roof2: '#a85840',
  window: '#ffe08a',
  windowD: '#e0b050',
  glass: '#7ec0d8',
  palace0: '#c4a06a',
  palace1: '#d8b87e',
  palace2: '#ead4a0',
  palaceD: '#9a7848',
  bridge0: '#8a2e1e',
  bridge1: '#c4452d',
  bridge2: '#e06040',
  cable: '#e8d0a8',
  redwood0: '#4a2818',
  redwood1: '#6a3b24',
  redwood2: '#8a5430',
  canopy0: '#1a3a22',
  canopy1: '#24502c',
  canopy2: '#2f6a38',
  canopy3: '#3d8444',
  pine0: '#1e4028',
  pine1: '#2a5a34',
  pine2: '#3a7440',
  willow: '#4a8a48',
  skin: '#f0c8a0',
  skinD: '#d4a078',
  blush: '#e09080',
  emHair: '#e8c46a',
  emHairD: '#c49a40',
  emHairHi: '#f4dc90',
  marcHair: '#3a281c',
  marcHairHi: '#5a4030',
  sweater: '#f0e6d0',
  sweaterD: '#d4c4a4',
  terra: '#c47858',
  jeans: '#3a4e72',
  jeansD: '#2a3a58',
  shirt: '#f4f0e8',
  shirtD: '#d8d0c4',
  shoe: '#3a2a20',
  fridaB: '#1a1410',
  fridaT: '#c47a3a',
  fridaTd: '#9a5a28',
  collar: '#8a4a2a',
  turq: '#3ec6d8',
  car0: '#4a88a8',
  car1: '#7eb8d8',
  car2: '#a8d4ea',
  car3: '#d0eaf6',
  glassD: '#243848',
  glassHi: '#8ec0d4',
  light: '#fff4c0',
  brake: '#e03030',
  brakeD: '#8a1818',
  tire: '#1a1a1e',
  gold: '#f0d060',
  goldD: '#c49828',
  heart: '#e05070',
  white: '#fffaf0',
  shadow: 'rgba(20,12,8,0.35)',
} as const

export type PalKey = keyof typeof PAL

export function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2d context unavailable')
  ctx.imageSmoothingEnabled = false
  return { canvas, ctx }
}

export function px(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(x | 0, y | 0, 1, 1)
}

export function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(x | 0, y | 0, w | 0, h | 0)
}

export function stamp(
  ctx: CanvasRenderingContext2D,
  rows: string[],
  pal: Record<string, string>,
  ox = 0,
  oy = 0,
): void {
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y]
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]
      if (ch === '.' || ch === ' ') continue
      const color = pal[ch]
      if (color) px(ctx, ox + x, oy + y, color)
    }
  }
}

export function hash2(x: number, y: number): number {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

export function clamp(n: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, n))
}
