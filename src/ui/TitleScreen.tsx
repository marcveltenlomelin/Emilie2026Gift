import { useEffect, useState } from 'react'

const TIPS = [
  'Tip: 2015 Honda CR-V Eco Mode is OFF.',
  'Tip: Frida\'s turquoise collar is secured.',
  'Tip: Watch for slow camper vans on Highway 1.',
  'Tip: Golden clues unlock the getaway details.',
  'Tip: Destination stays classified until the last clue.',
]

interface Props {
  loading: boolean
  muted: boolean
  onPlay: () => void
  onToggleMute: () => void
}

export function TitleScreen({ loading, muted, onPlay, onToggleMute }: Props) {
  const [progress, setProgress] = useState(loading ? 0 : 100)
  const [tip, setTip] = useState(0)

  useEffect(() => {
    if (!loading) return
    const start = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const p = Math.min(100, ((now - start) / 2400) * 100)
      setProgress(p)
      if (p < 100) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    const tips = window.setInterval(() => setTip((t) => (t + 1) % TIPS.length), 1600)
    return () => {
      cancelAnimationFrame(raf)
      window.clearInterval(tips)
    }
  }, [loading])

  return (
    <div className="title-screen">
      <div className="title-art" />
      <div className="title-vignette" />
      <div className="title-content">
        <p className="eyebrow">ROCKSTAR-STYLE CHRISTMAS STORY</p>
        <h1 className="logo">
          <span>GRAND THEFT</span>
          <span>CHRISTMAS VI</span>
        </h1>
        <p className="subtitle">SAN FRANCISCO TO ???</p>
        {loading || (progress < 100 && loading) ? (
          <div className="load-block">
            <div className="load-bar">
              <div className="load-fill" style={{ width: `${progress}%` }} />
            </div>
            <p className="tip">{TIPS[tip]}</p>
          </div>
        ) : (
          <div className="title-actions">
            <button className="play-btn" onClick={onPlay}>
              PLAY STORY MODE
            </button>
            <button className="ghost-btn" onClick={onToggleMute}>
              SOUND: {muted ? 'OFF' : 'ON'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
