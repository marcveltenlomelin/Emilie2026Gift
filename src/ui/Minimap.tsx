import { useEffect, useRef } from 'react'
import type { HudSnapshot } from '../game/types'

export function Minimap({ hud }: { hud: HudSnapshot }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = false
    const w = canvas.width
    const h = canvas.height
    ctx.fillStyle = '#3d2818'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#fce8b2'
    ctx.fillRect(3, 3, w - 6, h - 6)

    const pts = hud.minimap.route
    if (pts.length < 2) return
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const p of pts) {
      minX = Math.min(minX, p.x)
      minY = Math.min(minY, p.y)
      maxX = Math.max(maxX, p.x)
      maxY = Math.max(maxY, p.y)
    }
    const pad = 10
    const sx = (w - pad * 2) / Math.max(1, maxX - minX)
    const sy = (h - pad * 2) / Math.max(1, maxY - minY)
    const scale = Math.min(sx, sy)
    const map = (x: number, y: number) => ({
      x: pad + (x - minX) * scale,
      y: pad + (y - minY) * scale,
    })

    ctx.strokeStyle = '#c47858'
    ctx.lineWidth = 2
    ctx.beginPath()
    const first = map(pts[0].x, pts[0].y)
    ctx.moveTo(first.x, first.y)
    for (const p of pts) {
      const m = map(p.x, p.y)
      ctx.lineTo(m.x, m.y)
    }
    ctx.stroke()

    for (const b of hud.minimap.blips) {
      const m = map(b.x, b.y)
      ctx.fillStyle = b.kind === 'clue' ? '#c49828' : b.kind === 'palace' ? '#3a7eae' : '#7eb8d8'
      ctx.fillRect(m.x - 2, m.y - 2, 4, 4)
    }

    const player = map(hud.minimap.player.x, hud.minimap.player.y)
    ctx.fillStyle = '#2a1a12'
    ctx.fillRect(player.x - 2, player.y - 2, 4, 4)
  }, [hud])

  return (
    <div className="minimap">
      <canvas ref={ref} width={96} height={96} />
      <div className="minimap-labels">
        <span>2255 N Point</span>
        <span>???</span>
      </div>
    </div>
  )
}
