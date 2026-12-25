import { useEffect, useRef, useState } from 'react'

import type { ScoreCard } from '../game/types'

interface Props {
  visible: boolean
  score: ScoreCard
  startRevealed?: boolean
  onReplay: () => void
}

const PHOTOS = [
  { src: '/assets/hotel-exterior.jpg', caption: 'Hill House at Trailborn Mendocino' },
  { src: '/assets/hotel-room.jpg', caption: 'King Ocean View · Newly Renovated Sanctuary' },
  { src: '/assets/hotel-ocean-balcony.jpg', caption: 'The Discovery Deck · Pacific Ocean Views' },
  { src: '/assets/hotel-grounds.jpg', caption: '10701 Palette Dr · Mendocino, CA' },
]

export function RevealCard({ visible, score, startRevealed = false, onReplay }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const glitterRef = useRef<HTMLCanvasElement>(null)
  const [revealed, setRevealed] = useState(startRevealed)
  const [photo, setPhoto] = useState(0)
  const drawing = useRef(false)
  const glitter = useRef<Array<{ x: number; y: number; vx: number; vy: number; life: number }>>([])

  useEffect(() => {
    if (!visible) {
      setRevealed(false)
      setPhoto(0)
      return
    }
    setRevealed(startRevealed)
    if (startRevealed) return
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
  }, [visible, startRevealed])

  useEffect(() => {
    if (!visible || revealed) return
    let raf = 0
    const tick = () => {
      const canvas = glitterRef.current
      const ctx = canvas?.getContext('2d')
      if (canvas && ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        glitter.current = glitter.current.filter((p) => p.life > 0)
        for (const p of glitter.current) {
          p.life -= 0.03
          p.x += p.vx
          p.y += p.vy
          p.vy += 0.08
          ctx.globalAlpha = Math.max(0, p.life)
          ctx.fillStyle = '#ffe08a'
          ctx.fillRect(p.x, p.y, 3, 3)
        }
        ctx.globalAlpha = 1
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [visible, revealed])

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
    ctx.arc(x, y, 34 * devicePixelRatio, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalCompositeOperation = 'source-over'
    const spark = glitterRef.current
    if (spark) {
      spark.width = canvas.width
      spark.height = canvas.height
      for (let i = 0; i < 5; i++) {
        glitter.current.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 4,
          vy: -1 - Math.random() * 2,
          life: 1,
        })
      }
    }
    if (scratchedRatio(ctx, canvas) > 0.45) revealAll()
  }

  const revealAll = () => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height)
    setRevealed(true)
  }

  return (
    <div className={`reveal ${revealed ? 'is-open' : ''}`}>
      <Fireworks />
      {revealed && <Confetti />}
      <article className="booking-card" id="keepsake-card">
        <p className="keepsake-kicker">MERRY CHRISTMAS, EMILIE</p>
        <div className="scratch-wrap booking-scratch">
          <div className="booking-under">
            <div className="gallery">
              <img className="gallery-hero" src={PHOTOS[photo].src} alt={PHOTOS[photo].caption} />
              <p className="gallery-caption">{PHOTOS[photo].caption}</p>
              <div className="gallery-thumbs">
                {PHOTOS.map((item, i) => (
                  <button
                    key={item.src}
                    className={i === photo ? 'is-active' : ''}
                    onClick={() => setPhoto(i)}
                    type="button"
                  >
                    <img src={item.src} alt={item.caption} />
                  </button>
                ))}
              </div>
            </div>
            <div className="confirm-pass">
              <div className="confirm-badge">
                CONFIRMED RESERVATION · Ref ZO-AX1109-02515
              </div>
              <h2>Hill House at Trailborn Mendocino</h2>
              <p className="confirm-sub">Outdoor Collection by Marriott Bonvoy</p>
              <p>10701 Palette Dr, Mendocino, CA 95460</p>
              <p className="prize-room">King Ocean View</p>
              <p>West-facing Pacific views, custom Trailborn king bed, Grown Alchemist bath amenities, Trailborn wine carrier & key</p>
              <p>
                <strong>Friday, March 12 – Sunday, March 14, 2027</strong>
              </p>
              <p>Check-in 4:00 PM · Check-out 11:00 AM · 2 Nights</p>
              <p className="highlights">
                Discovery Deck ocean views & whale spotting · Hill House Wine & Grocer picnics · Redwoods & coastal headlands
              </p>
              <p className="note">
                Merry Christmas, Emilie! Pack a cozy sweater (and Frida's leash). I took care of everything. Love, Marc
              </p>
            </div>
          </div>
          {!revealed && (
            <>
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
              <canvas ref={glitterRef} className="scratch-glitter" />
            </>
          )}
        </div>
        {!revealed && (
          <button className="ghost-btn" onClick={revealAll}>
            Reveal Full Booking
          </button>
        )}
        {revealed && (
          <>
            <div className="scorecard">
              <strong>ROAD TRIP SCORECARD</strong>
              <span>Score {score.score}</span>
              <span>Best Combo x{score.bestCombo}</span>
              <span>Close Calls {score.closeCalls}</span>
              <span>Ducks Honked {score.ducksHonked}</span>
              <span>Polaroid {score.polaroid ? 'YES' : '—'}</span>
            </div>
            <div className="title-actions">
              <a className="play-btn hotel-link" href="https://www.trailborn.com/mendocino/" target="_blank" rel="noreferrer">
                Explore Hotel Site
              </a>
              <button className="ghost-btn" onClick={() => downloadKeepsake()}>
                Download Keepsake Card
              </button>
              <button className="play-btn" onClick={onReplay}>
                Replay Journey
              </button>
            </div>
          </>
        )}
      </article>
    </div>
  )
}

function paintFoil(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.globalCompositeOperation = 'source-over'
  const g = ctx.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, '#f6e08a')
  g.addColorStop(0.35, '#d4a428')
  g.addColorStop(0.7, '#f0d060')
  g.addColorStop(1, '#b8860b')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  for (let y = 0; y < h; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255, 244, 190, 0.28)' : 'rgba(140, 96, 16, 0.16)'
    ctx.fillRect(0, y, w, 1)
  }
  ctx.fillStyle = 'rgba(255, 236, 170, 0.55)'
  for (let i = 0; i < 28; i++) {
    const x = ((i * 97) % w) + 8
    const y = ((i * 53) % h) + 8
    ctx.beginPath()
    ctx.moveTo(x, y - 5)
    ctx.lineTo(x + 2, y)
    ctx.lineTo(x, y + 5)
    ctx.lineTo(x - 2, y)
    ctx.closePath()
    ctx.fill()
  }
  ctx.fillStyle = '#5a341c'
  ctx.textAlign = 'center'
  ctx.font = `${Math.max(12, Math.floor(Math.min(w, h) * 0.045))}px "Press Start 2P", monospace`
  wrapCanvas(ctx, 'MERRY CHRISTMAS, EMILIE', w / 2, h * 0.42, w * 0.86, Math.max(18, h * 0.06))
  ctx.font = `${Math.max(11, Math.floor(Math.min(w, h) * 0.032))}px "Press Start 2P", monospace`
  wrapCanvas(ctx, 'SCRATCH TO REVEAL YOUR GIFT', w / 2, h * 0.58, w * 0.86, Math.max(16, h * 0.05))
}

function wrapCanvas(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  max: number,
  line: number,
): void {
  if (ctx.measureText(text).width <= max) {
    ctx.fillText(text, x, y)
    return
  }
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

function scratchedRatio(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement): number {
  const sample = 28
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
  const photo = await loadImage('/assets/hotel-exterior.jpg')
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
  ctx.fillText('King Ocean View  ·  ZO-AX1109-02515', 540, 740)
  ctx.fillStyle = '#3d2818'
  ctx.font = '32px VT323, monospace'
  ctx.fillText('Friday, March 12 – Sunday, March 14, 2027', 540, 800)
  ctx.fillText('10701 Palette Dr, Mendocino, CA 95460', 540, 846)
  wrapText(
    ctx,
    "Merry Christmas, Emilie! Pack a cozy sweater (and Frida's leash). I took care of everything. Love, Marc",
    540,
    920,
    860,
    40,
  )
  const a = document.createElement('a')
  a.href = canvas.toDataURL('image/png')
  a.download = 'hill-house-keepsake.png'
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
      {Array.from({ length: 36 }, (_, i) => (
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

function Fireworks() {
  return (
    <div className="reveal-fireworks" aria-hidden>
      {Array.from({ length: 8 }, (_, i) => (
        <b key={i} style={{ left: `${8 + i * 12}%`, animationDelay: `${i * 0.18}s` }} />
      ))}
    </div>
  )
}
