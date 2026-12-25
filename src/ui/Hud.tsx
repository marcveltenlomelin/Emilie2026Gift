import type { HudSnapshot } from '../game/types'

interface Props {
  hud: HudSnapshot
  onMute: () => void
}

export function Hud({ hud, onMute }: Props) {
  if (hud.phase === 'boot' || hud.phase === 'title' || hud.phase === 'reveal') return null
  const clues = hud.clues.filter(Boolean).length

  return (
    <div className="hud">
      <div className="location-pill">{hud.location}</div>

      <div className="day-hud">
        <span>{hud.dayLabel}</span>
        <span>Clues {clues}/4</span>
        <button className="hud-mute" onClick={onMute}>
          {hud.muted ? 'SOUND: OFF' : 'SOUND: ON'}
        </button>
      </div>

      {hud.turboBanner && <div className="turbo-banner">TURBO COASTAL CRUISE! (Fast-forwarding Highway 1)</div>}

      {hud.fridaPop && !hud.dialogue && (
        <div className="frida-pop">
          <img src="/stardew-portrait-frida.jpg" alt="Frida" />
          <p>{hud.fridaPop.text}</p>
        </div>
      )}

      {hud.phase !== 'passed' && !hud.dialogue && !hud.fridaPop && !hud.turboBanner && (
        <div className="mission-sub">{hud.subtitle}</div>
      )}
    </div>
  )
}
