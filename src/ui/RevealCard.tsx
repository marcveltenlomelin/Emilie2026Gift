import { useEffect, useRef, useState } from 'react'

import type { ScoreCard } from '../game/types'

interface Props {
  visible: boolean
  score: ScoreCard
  onReplay: () => void
}

export function RevealCard({ visible, score, onReplay }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [revealed, setRevealed] = useState(false)
  const drawing = useRef(false)

  useEffect(() => {
    if (!visible) {
      setRevealed(false)
      return
    }
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      canvas.width = Math.floor(rect.width * devicePixelRatio)
      canvas.height = Math.floor(rect.height * devicePixelRatio)
      paintFoil(ctx, canvas.width, canvas.height)
    }
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [visible])

  if (!visible) return null

  const scratch = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || revealed) return
    const rect = canvas.getBoundingClientRect()
    const x = ((clientX - rect.left) / rect.width) * canvas.width
    const y = ((clientY - rect.top) / rect.height) * canvas.height
    ctx.globalCompositeOperation = 'destination-out'
    ctx.beginPath()
    ctx.arc(x, y, 28 * devicePixelRatio, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalCompositeOperation = 'source-over'
    if (scratchedRatio(ctx, canvas) > 0.45) setRevealed(true)
  }

  const revealAll = () => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height)
    setRevealed(true)
  }

  return (
    <div className={`reveal ${revealed ? 'is-open' : ''}`}>
      {revealed && <Confetti />}
      <article className="keepsake" id="keepsake-card">
        <p className="keepsake-kicker">CHRISTMAS KEEPSAKE</p>
        <div className="scorecard">
          <strong>ROAD TRIP SCORECARD</strong>
          <span>Score {score.score}</span>
          <span>Best Combo x{score.bestCombo}</span>
          <span>Ducks Honked {score.ducksHonked}</span>
          <span>Treats for Frida {score.treats}</span>
          <span>Clues {score.clues}/4</span>
        </div>
        <img className="keepsake-photo" src="/stardew-title.jpg" alt="Marc, Emilie, and Frida" />
        <div className="scratch-wrap">
          <div className="prize">
            <h2>HILL HOUSE AT TRAILBORN MENDOCINO</h2>
            <p className="prize-room">King Ocean View</p>
            <p>Friday, March 12 to Sunday, March 14, 2027 (2 Nights)</p>
            <p className="note">Merry Christmas, Emilie! Pack a cozy sweater (and Frida's leash). I took care of everything. Love, Marc</p>
          </div>
          {!revealed && (
            <canvas
              ref={canvasRef}
              className="scratch"
              onPointerDown={(e) => {
                drawing.current = true
                e.currentTarget.setPointerCapture(e.pointerId)
                scratch(e.clientX, e.clientY)
              }}
              onPointerMove={(e) => {
                if (drawing.current) scratch(e.clientX, e.clientY)
              }}
              onPointerUp={() => {
                drawing.current = false
              }}
            />
          )}
        </div>
        {!revealed && (
          <button className="ghost-btn" onClick={revealAll}>
            Scratch the gold foil
          </button>
        )}
        {revealed && (
          <div className="title-actions">
            <button className="play-btn" onClick={onReplay}>
              Replay Journey
            </button>
            <button className="ghost-btn" onClick={() => downloadKeepsake()}>
              Download Keepsake Card
            </button>
          </div>
        )}
      </article>
    </div>
  )
}

function paintFoil(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = '#d4a428'
  ctx.fillRect(0, 0, w, h)
  for (let y = 0; y < h; y += 4) {
    for (let x = 0; x < w; x += 4) {
      ctx.fillStyle = (x + y) % 8 === 0 ? '#f0d060' : '#c49828'
      ctx.fillRect(x, y, 4, 4)
    }
  }
  ctx.fillStyle = '#5a341c'
  ctx.font = `${Math.max(14, Math.floor(h * 0.1))}px "Press Start 2P", monospace`
  ctx.textAlign = 'center'
  ctx.fillText('SCRATCH', w / 2, h / 2)
}

function scratchedRatio(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement): number {
  const sample = 24
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
  let clear = 0
  let total = 0
  const stepX = Math.max(1, Math.floor(canvas.width / sample))
  const stepY = Math.max(1, Math.floor(canvas.height / sample))
  for (let y = 0; y < canvas.height; y += stepY) {
    for (let x = 0; x < canvas.width; x += stepX) {
      const a = data[(y * canvas.width + x) * 4 + 3]
      total += 1
      if (a < 40) clear += 1
    }
  }
  return clear / total
}

async function downloadKeepsake(): Promise<void> {
  const photo = await loadImage('/stardew-title.jpg')
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1620
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.fillStyle = '#3d2818'
  ctx.fillRect(0, 0, 1080, 1620)
  ctx.fillStyle = '#fce8b2'
  ctx.fillRect(40, 40, 1000, 1540)
  ctx.drawImage(photo, 90, 90, 900, 506)
  ctx.fillStyle = '#5a341c'
  ctx.font = '700 42px VT323, monospace'
  ctx.textAlign = 'center'
  ctx.fillText('HILL HOUSE AT TRAILBORN MENDOCINO', 540, 680)
  ctx.fillStyle = '#8a4434'
  ctx.font = '36px VT323, monospace'
  ctx.fillText('King Ocean View', 540, 740)
  ctx.fillStyle = '#3d2818'
  ctx.font = '32px VT323, monospace'
  ctx.fillText('Friday, March 12 to Sunday, March 14, 2027 (2 Nights)', 540, 800)
  wrapText(ctx, "Merry Christmas, Emilie! Pack a cozy sweater (and Frida's leash). I took care of everything. Love, Marc", 540, 880, 860, 40)
  const a = document.createElement('a')
  a.href = canvas.toDataURL('image/png')
  a.download = 'christmas-getaway-keepsake.png'
  a.click()
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, line: number): void {
  const words = text.split(' ')
  let row = ''
  let yy = y
  for (const word of words) {
    const test = row ? `${row} ${word}` : word
    if (ctx.measureText(test).width > max) {
      ctx.fillText(row, x, yy)
      row = word
      yy += line
    } else row = test
  }
  if (row) ctx.fillText(row, x, yy)
}

function Confetti() {
  return (
    <div className="confetti" aria-hidden>
      {Array.from({ length: 28 }, (_, i) => (
        <i
          key={i}
          style={{
            left: `${(i * 17) % 100}%`,
            animationDelay: `${(i % 8) * 0.08}s`,
            background: ['#f0d060', '#e05070', '#7eb8d8', '#fffaf0'][i % 4],
          }}
        />
      ))}
    </div>
  )
}
