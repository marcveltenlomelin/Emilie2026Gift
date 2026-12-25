import { useEffect, useRef } from 'react'
import type { HudSnapshot } from '../game/types'

export function Minimap({ hud }: { hud: HudSnapshot }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const w = canvas.width
    const h = canvas.height
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = 'rgba(8,10,18,0.82)'
    ctx.fillRect(0, 0, w, h)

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
    const pad = 16
    const sx = (w - pad * 2) / Math.max(1, maxX - minX)
    const sy = (h - pad * 2) / Math.max(1, maxY - minY)
    const scale = Math.min(sx, sy)
    const map = (x: number, y: number) => ({
      x: pad + (x - minX) * scale,
      y: pad + (y - minY) * scale,
    })

    ctx.strokeStyle = '#c44dff'
    ctx.lineWidth = 3
    ctx.shadowColor = '#c44dff'
    ctx.shadowBlur = 8
    ctx.beginPath()
    const first = map(pts[0].x, pts[0].y)
    ctx.moveTo(first.x, first.y)
    for (const p of pts) {
      const m = map(p.x, p.y)
      ctx.lineTo(m.x, m.y)
    }
    ctx.stroke()
    ctx.shadowBlur = 0

    for (const b of hud.minimap.blips) {
      const m = map(b.x, b.y)
      ctx.fillStyle = b.kind === 'clue' ? '#ffd56a' : b.kind === 'palace' ? '#7ad7e0' : '#8ec8e8'
      ctx.beginPath()
      ctx.arc(m.x, m.y, 3.2, 0, Math.PI * 2)
      ctx.fill()
    }

    const player = map(hud.minimap.player.x, hud.minimap.player.y)
    ctx.save()
    ctx.translate(player.x, player.y)
    ctx.rotate(hud.minimap.heading + Math.PI / 2)
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.moveTo(0, -6)
    ctx.lineTo(4, 5)
    ctx.lineTo(-4, 5)
    ctx.fill()
    ctx.restore()
  }, [hud])

  return (
    <div className="minimap">
      <canvas ref={ref} width={168} height={168} />
      <div className="minimap-labels">
        <span>{hud.minimap.startLabel}</span>
        <span>{hud.minimap.destLabel}</span>
      </div>
    </div>
  )
}
