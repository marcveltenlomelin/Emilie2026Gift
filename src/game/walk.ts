import type { GameAssets } from './assets'
import type { Actor } from './types'

export function personSprite(
  idle: HTMLImageElement,
  walk: [HTMLImageElement, HTMLImageElement],
  actor: Actor,
): HTMLImageElement {
  if (!actor.moving) return idle
  const frame = Math.floor(actor.walk * 9) % 4
  if (frame === 0) return walk[0]
  if (frame === 2) return idle
  return walk[1]
}

export function fridaSprite(assets: GameAssets, actor: Actor): HTMLImageElement {
  if (!actor.moving) return assets.frida
  return assets.fridaWalk[Math.floor(actor.walk * 11) % 4]
}

export function spriteFacesLeft(img: HTMLImageElement, idle: HTMLImageElement, facing: number): boolean {
  if (img === idle) return false
  return Math.cos(facing) < 0
}
