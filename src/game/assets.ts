export const STAGE_W = 1280
export const STAGE_H = 720

export interface GameAssets {
  maps: Record<'marina' | 'palace' | 'bridge' | 'highway1' | 'mendocino', HTMLImageElement>
  emilie: HTMLImageElement
  marc: HTMLImageElement
  frida: HTMLImageElement
  crvSide: HTMLImageElement
  crvUp: HTMLImageElement
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Failed to load ${src}`))
    img.src = src
  })
}

let pending: Promise<GameAssets> | null = null

export function loadAssets(): Promise<GameAssets> {
  if (!pending) {
    pending = Promise.all([
      loadImage('/assets/map-marina.jpg'),
      loadImage('/assets/map-palace.jpg'),
      loadImage('/assets/map-bridge.jpg'),
      loadImage('/assets/map-highway1.jpg'),
      loadImage('/assets/map-mendocino.jpg'),
      loadImage('/assets/sprite-emilie.png'),
      loadImage('/assets/sprite-marc.png'),
      loadImage('/assets/sprite-frida.png'),
      loadImage('/assets/sprite-crv-side.png'),
      loadImage('/assets/sprite-crv-up.png'),
    ]).then(([marina, palace, bridge, highway1, mendocino, emilie, marc, frida, crvSide, crvUp]) => ({
      maps: { marina, palace, bridge, highway1, mendocino },
      emilie,
      marc,
      frida,
      crvSide,
      crvUp,
    }))
  }
  return pending
}
