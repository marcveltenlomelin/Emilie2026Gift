import { useEffect, useRef, useState } from 'react'

interface Props {
  visible: boolean
  onReplay: () => void
}

export function RevealCard({ visible, onReplay }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [revealed, setRevealed] = useState(false)
  const drawing = useRef(false)

  useEffect(() => {
    if (!visible) return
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
        <p className="keepsake-kicker">A CHRISTMAS KEEPSAKE</p>
        <img className="keepsake-photo" src="/assets/cover-trio.jpg" alt="Marc, Emilie, and Frida" />
        <div className="scratch-wrap">
          <div className="prize">
            <h2>Hill House at Trailborn Mendocino</h2>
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
            Tap to Reveal
          </button>
        )}
        {revealed && (
          <>
            <div className="pills">
              <span>Ocean View Room</span>
              <span>Redwoods & Headlands</span>
              <span>Frida Included</span>
            </div>
            <div className="title-actions">
              <button className="play-btn" onClick={onReplay}>
                Replay Mission
              </button>
              <button className="ghost-btn" onClick={() => downloadKeepsake()}>
                Download Keepsake Card
              </button>
            </div>
          </>
        )}
      </article>
    </div>
  )
}

function paintFoil(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, '#f6e27a')
  g.addColorStop(0.35, '#c9972a')
  g.addColorStop(0.55, '#ffe9a0')
  g.addColorStop(1, '#b8860b')
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = 'rgba(255,255,255,0.18)'
  for (let i = 0; i < 80; i++) ctx.fillRect((i * 47) % w, (i * 91) % h, 18, 2)
  ctx.fillStyle = '#6a4a10'
  ctx.font = `${Math.floor(h * 0.12)}px Bebas Neue, sans-serif`
  ctx.textAlign = 'center'
  ctx.fillText('SCRATCH TO REVEAL', w / 2, h / 2)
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
  const photo = await loadImage('/assets/cover-trio.jpg')
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1620
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const bg = ctx.createLinearGradient(0, 0, 0, 1620)
  bg.addColorStop(0, '#2a1638')
  bg.addColorStop(1, '#120814')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 1080, 1620)
  ctx.fillStyle = '#ffd56a'
  ctx.font = '700 36px Oswald, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('A CHRISTMAS KEEPSAKE', 540, 80)
  ctx.drawImage(photo, 90, 120, 900, 506)
  ctx.fillStyle = '#fff'
  ctx.font = '700 48px Bebas Neue, sans-serif'
  ctx.fillText('Hill House at Trailborn Mendocino', 540, 720)
  ctx.font = '500 32px Outfit, sans-serif'
  ctx.fillStyle = '#ffd56a'
  ctx.fillText('King Ocean View', 540, 780)
  ctx.fillStyle = '#f4e6d4'
  ctx.font = '400 26px Outfit, sans-serif'
  ctx.fillText('Friday, March 12 to Sunday, March 14, 2027 (2 Nights)', 540, 840)
  wrapText(ctx, "Merry Christmas, Emilie! Pack a cozy sweater (and Frida's leash). I took care of everything. Love, Marc", 540, 920, 860, 34)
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
        <i key={i} style={{ left: `${(i * 17) % 100}%`, animationDelay: `${(i % 8) * 0.08}s`, background: ['#ffd56a', '#ff4f8b', '#8ec8e8', '#c44dff'][i % 4] }} />
      ))}
    </div>
  )
}
