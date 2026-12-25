export const STAGE_W = 1280
export const STAGE_H = 720

export interface GameAssets {
  maps: Record<'marina' | 'palace' | 'bridge' | 'highway1' | 'mendocino', HTMLImageElement>
  skyBridge: HTMLImageElement
  skyHighway: HTMLImageElement
  emilie: HTMLImageElement
  marc: HTMLImageElement
  frida: HTMLImageElement
  emilieWalk: [HTMLImageElement, HTMLImageElement]
  marcWalk: [HTMLImageElement, HTMLImageElement]
  fridaWalk: [HTMLImageElement, HTMLImageElement, HTMLImageElement, HTMLImageElement]
  crvSide: HTMLImageElement
  crvUp: HTMLImageElement
  taxi: HTMLImageElement
  waymo: HTMLImageElement
  duck: HTMLImageElement
  latte: HTMLImageElement
  bag: HTMLImageElement
  bone: HTMLImageElement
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
      loadImage('/assets/sky-bridge-horizon.jpg'),
      loadImage('/assets/sky-highway1-horizon.jpg'),
      loadImage('/assets/sprite-emilie.png'),
      loadImage('/assets/sprite-marc.png'),
      loadImage('/assets/sprite-frida.png'),
      loadImage('/assets/emilie-walk-stride.png'),
      loadImage('/assets/emilie-walk-step.png'),
      loadImage('/assets/marc-walk-stride.png'),
      loadImage('/assets/marc-walk-step.png'),
      loadImage('/assets/frida-walk-1.png'),
      loadImage('/assets/frida-walk-2.png'),
      loadImage('/assets/frida-walk-3.png'),
      loadImage('/assets/frida-walk-4.png'),
      loadImage('/assets/sprite-crv-side.png'),
      loadImage('/assets/sprite-crv-up.png'),
      loadImage('/assets/prop-taxi.png'),
      loadImage('/assets/prop-waymo.png'),
      loadImage('/assets/prop-duck.png'),
      loadImage('/assets/prop-latte.png'),
      loadImage('/assets/prop-bag.png'),
      loadImage('/assets/prop-bone.png'),
    ]).then(
      ([
        marina,
        palace,
        bridge,
        highway1,
        mendocino,
        skyBridge,
        skyHighway,
        emilie,
        marc,
        frida,
        emilieStride,
        emilieStep,
        marcStride,
        marcStep,
        frida1,
        frida2,
        frida3,
        frida4,
        crvSide,
        crvUp,
        taxi,
        waymo,
        duck,
        latte,
        bag,
        bone,
      ]) => ({
        maps: { marina, palace, bridge, highway1, mendocino },
        skyBridge,
        skyHighway,
        emilie,
        marc,
        frida,
        emilieWalk: [emilieStride, emilieStep],
        marcWalk: [marcStride, marcStep],
        fridaWalk: [frida1, frida2, frida3, frida4],
        crvSide,
        crvUp,
        taxi,
        waymo,
        duck,
        latte,
        bag,
        bone,
      }),
    )
  }
  return pending
}
